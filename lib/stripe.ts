import 'server-only';
import Stripe from 'stripe';
import { env, hasStripe } from './env';

let client: Stripe | null = null;

export function stripe(): Stripe | null {
  if (!hasStripe()) return null;
  client ??= new Stripe(env.stripeSecretKey, { apiVersion: '2025-02-24.acacia', appInfo: { name: 'Vera & Valeur webshop' } });
  return client;
}
