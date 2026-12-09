from __future__ import annotations

import hashlib
import threading
import time
from collections import defaultdict
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Optional

from config import Settings


@dataclass(frozen=True)
class RateLimitCheck:
    allowed: bool
    status_code: int = 200
    error_code: Optional[str] = None
    message: Optional[str] = None
    remaining_today: int = 2
    requires_email: bool = False


class UsageAndRateLimiter:
    """Enforces monthly render budget (160/mo), visitor daily cap (2/day), and hourly IP limits.

    - 2 renders/visitor/day (2nd render can require email)
    - 5 renders/hour anonymous, 30 renders/hour email-registered
    - Hard monthly cap at 160 renders (atomic counter)
    - Idempotency-Key & 24h render cache map
    """

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self._lock = threading.Lock()
        self._monthly_counts: dict[str, int] = defaultdict(int)
        # Timestamps (epoch seconds) of billed renders per bucket
        self._visitor_daily: dict[str, list[float]] = defaultdict(list)
        self._ip_hourly: dict[str, list[float]] = defaultdict(list)
        # Idempotency & cache maps
        self._idempotency: dict[str, str] = {}
        self._cache: dict[str, tuple[str, float]] = {}  # cache_key -> (job_id, expires_at)

    @staticmethod
    def current_month_key() -> str:
        return datetime.now(timezone.utc).strftime("%Y-%m")

    @staticmethod
    def hash_ip(ip: str) -> str:
        return hashlib.sha256(f"vv-ip:{ip}".encode("utf-8")).hexdigest()[:24]

    @staticmethod
    def build_cache_key(
        photo_id: str,
        skus: list[str],
        surface_id: Optional[str],
        anchor: Optional[list[float]],
        quality: str,
        lighting_override: Optional[str] = "auto",
    ) -> str:
        anchor_str = (
            f"{round(anchor[0], 2)},{round(anchor[1], 2)}" if anchor and len(anchor) == 2 else "auto"
        )
        lighting = lighting_override or "auto"
        raw = f"{photo_id}|{'+'.join(sorted(skus))}|{surface_id or 'auto'}|{anchor_str}|{quality}|{lighting}"
        return hashlib.sha256(raw.encode("utf-8")).hexdigest()

    def _prune(self, bucket: list[float], window_seconds: float, now: float) -> list[float]:
        cutoff = now - window_seconds
        return [ts for ts in bucket if ts > cutoff]

    def get_monthly_status(self) -> tuple[bool, int, int]:
        with self._lock:
            month = self.current_month_key()
            count = self._monthly_counts[month]
            limit = self.settings.monthly_render_limit
            return (count < limit, count, limit)

    def set_monthly_count_for_test(self, count: int) -> None:
        with self._lock:
            self._monthly_counts[self.current_month_key()] = count

    def lookup_idempotency(self, key: Optional[str]) -> Optional[str]:
        if not key:
            return None
        with self._lock:
            return self._idempotency.get(key)

    def store_idempotency(self, key: Optional[str], job_id: str) -> None:
        if not key:
            return
        with self._lock:
            self._idempotency[key] = job_id

    def lookup_cache(self, cache_key: str) -> Optional[str]:
        now = time.time()
        with self._lock:
            entry = self._cache.get(cache_key)
            if not entry:
                return None
            job_id, expires_at = entry
            if expires_at < now:
                self._cache.pop(cache_key, None)
                return None
            return job_id

    def store_cache(self, cache_key: str, job_id: str) -> None:
        ttl = self.settings.default_ttl_hours * 3600
        with self._lock:
            self._cache[cache_key] = (job_id, time.time() + ttl)

    def check_and_consume(
        self,
        *,
        visitor_id: str,
        ip: str,
        email: Optional[str] = None,
    ) -> RateLimitCheck:
        """Atomically check monthly cap + daily visitor limit + hourly IP limit and increment."""
        now = time.time()
        ip_key = self.hash_ip(ip)
        visitor_key = f"{visitor_id}:{ip_key}"
        has_email = bool(email and "@" in email)

        with self._lock:
            month = self.current_month_key()
            monthly_count = self._monthly_counts[month]
            if monthly_count >= self.settings.monthly_render_limit:
                return RateLimitCheck(
                    allowed=False,
                    status_code=503,
                    error_code="monthly_budget_exhausted",
                    message="De visualizer heeft het maandelijkse maximum bereikt.",
                    remaining_today=0,
                )

            # Prune sliding windows
            day_events = self._prune(self._visitor_daily[visitor_key], 86400.0, now)
            self._visitor_daily[visitor_key] = day_events

            hour_events = self._prune(self._ip_hourly[ip_key], 3600.0, now)
            self._ip_hourly[ip_key] = hour_events

            hourly_limit = (
                self.settings.hourly_email_limit if has_email else self.settings.hourly_anon_limit
            )
            daily_limit = (
                self.settings.daily_email_limit if has_email else self.settings.daily_visitor_limit
            )
            if len(hour_events) >= hourly_limit:
                return RateLimitCheck(
                    allowed=False,
                    status_code=429,
                    error_code="hourly_rate_limited",
                    message="Te veel aanvragen per uur. Probeer het later opnieuw.",
                    remaining_today=max(0, daily_limit - len(day_events)),
                )

            if len(day_events) >= daily_limit:
                if not has_email:
                    return RateLimitCheck(
                        allowed=False,
                        status_code=429,
                        error_code="email_required",
                        message="Vul uw e-mailadres in om extra visualisaties vandaag te ontgrendelen.",
                        remaining_today=0,
                        requires_email=True,
                    )
                return RateLimitCheck(
                    allowed=False,
                    status_code=429,
                    error_code="daily_limit_reached",
                    message=f"Je hebt vandaag het maximum van {daily_limit} visualisaties bereikt.",
                    remaining_today=0,
                )

            # Consume quota atomically
            self._monthly_counts[month] = monthly_count + 1
            self._visitor_daily[visitor_key].append(now)
            self._ip_hourly[ip_key].append(now)

            used_today = len(self._visitor_daily[visitor_key])
            remaining = max(0, daily_limit - used_today)
            return RateLimitCheck(
                allowed=True,
                remaining_today=remaining,
                requires_email=(remaining == 1 and not has_email),
            )

    def refund(self, *, visitor_id: str, ip: str) -> None:
        """Refund 1 consumed render quota (monthly + daily visitor + hourly IP) when a job fails or is blocked."""
        ip_key = self.hash_ip(ip)
        visitor_key = f"{visitor_id}:{ip_key}"
        with self._lock:
            month = self.current_month_key()
            if self._monthly_counts[month] > 0:
                self._monthly_counts[month] -= 1
            if self._visitor_daily[visitor_key]:
                self._visitor_daily[visitor_key].pop()
            if self._ip_hourly[ip_key]:
                self._ip_hourly[ip_key].pop()
