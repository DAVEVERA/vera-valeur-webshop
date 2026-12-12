'use client';

import Link from 'next/link';
import { useRef, useState, type CSSProperties } from 'react';
import { Icon } from '@/components/Icon';

const MAX_BYTES = 12 * 1024 * 1024; // 12 MB
const ACCEPTED_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/heic',
  'image/heif',
]);
const ACCEPTED_EXT = /\.(jpe?g|png|heic|heif)$/i;

export type UploadStatus = 'idle' | 'uploading' | 'ready' | 'error';

export function PhotoUploadZone({
  previewUrl,
  uploadStatus,
  uploadError,
  onSelectFile,
  onClear,
}: {
  previewUrl: string | null;
  uploadStatus: UploadStatus;
  uploadError: string | null;
  onSelectFile: (file: File) => void;
  onClear: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const validateAndEmit = (file: File | undefined | null) => {
    if (!file) return;
    setLocalError(null);

    const typeOk =
      (file.type && ACCEPTED_TYPES.has(file.type.toLowerCase())) ||
      ACCEPTED_EXT.test(file.name);
    if (!typeOk) {
      setLocalError('Gebruik een JPG-, PNG- of HEIC-foto van uw ruimte.');
      return;
    }

    if (file.size > MAX_BYTES) {
      setLocalError('Deze foto is groter dan 12 MB. Kies een iets kleinere foto.');
      return;
    }

    onSelectFile(file);
  };

  const errorMessage = localError || uploadError;

  return (
    <div className="flex flex-col gap-3">
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/heic,image/heif,.jpg,.jpeg,.png,.heic,.heif"
        className="sr-only"
        aria-label="Upload een foto van uw interieur"
        onChange={(e) => {
          validateAndEmit(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        aria-label="Maak een foto met uw camera"
        onChange={(e) => {
          validateAndEmit(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {!previewUrl ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            validateAndEmit(e.dataTransfer.files?.[0]);
          }}
          className="flex flex-col items-center gap-10 py-4 text-center md:gap-12"
        >
          {/* Twee keuzekaarten (Figma 4:6 "Photo options"). Op mobiel onder elkaar,
              vanaf md naast elkaar zoals in het desktopontwerp. */}
          <div className="grid w-full max-w-[560px] gap-5 md:max-w-[1104px] md:grid-cols-2 md:gap-[46px]">
            <button
              type="button"
              onClick={() => cameraRef.current?.click()}
              className="vv-choice-card group"
            >
              <span className="vv-choice-art" style={{ '--vv-art': 'url(/visualizer/upload-camera.svg)' } as CSSProperties} />
              <span className="vv-choice-title">Maak een foto</span>
              <span className="vv-choice-body">
                Maak direct een foto met de camera
                <br />
                van uw telefoon of tablet
              </span>
              <span className="vv-choice-note">(opent camera van telefoon)</span>
            </button>

            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className={`vv-choice-card group ${dragging ? 'is-dragging' : ''}`}
            >
              <span className="vv-choice-art" style={{ '--vv-art': 'url(/visualizer/upload-image.svg)' } as CSSProperties} />
              <span className="vv-choice-title">Upload een foto</span>
              <span className="vv-choice-body">
                Sleep een foto van uw ruimte
                <br />
                of klik om te selecteren
              </span>
              {/* Formaten en limiet komen uit validateAndEmit hierboven, niet uit het
                  ontwerp — zie de toelichting bij ACCEPTED_TYPES en MAX_BYTES. */}
              <span className="vv-choice-note tracking-[.09em]">JPG, PNG OF HEIC (MAX. 12 MB)</span>
            </button>
          </div>

          <p className="mx-auto max-w-[640px] text-[13px] leading-[1.65] text-fg2 text-pretty">
            Deze visualisatie biedt een indicatieve weergave van onze composities in uw eigen
            interieur. Raadpleeg onze{' '}
            <Link href="/service/voorwaarden" className="u-link text-accent">
              algemene voorwaarden
            </Link>{' '}
            voor meer informatie.
          </p>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 border border-line bg-surface px-4 py-3">
          <div className="flex items-center gap-3 text-[14px]">
            <span
              className={`inline-block h-2.5 w-2.5 rounded-full ${
                uploadStatus === 'ready'
                  ? 'bg-[var(--tag-new-bg)]'
                  : uploadStatus === 'error'
                    ? 'bg-[var(--error)]'
                    : 'bg-accent animate-pulse'
              }`}
              aria-hidden="true"
            />
            <span className="text-fg">
              {uploadStatus === 'uploading' && 'Foto wordt op de achtergrond voorbereid…'}
              {uploadStatus === 'ready' && 'Foto gereed — kies uw stuk en plaatsing'}
              {uploadStatus === 'error' && 'Uploaden mislukt — probeer een andere foto'}
              {uploadStatus === 'idle' && 'Foto geselecteerd'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="btn btn-secondary btn-sm min-h-[44px]"
            >
              Andere foto
            </button>
            <button
              type="button"
              onClick={onClear}
              aria-label="Foto verwijderen"
              className="flex h-11 w-11 items-center justify-center border border-line text-muted transition-colors hover:border-outline hover:text-fg"
            >
              <Icon name="trash" size={18} />
            </button>
          </div>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-3 border border-error bg-surface px-4 py-3 text-[14px] text-error"
        >
          <Icon name="info" size={18} className="mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      <p className="caption flex items-start gap-2">
        <Icon name="lock" size={15} className="mt-0.5 text-muted" />
        <span>
          Privacy gewaarborgd: uw foto wordt na 24 uur automatisch verwijderd en nooit gebruikt voor
          AI-training.
        </span>
      </p>
    </div>
  );
}
