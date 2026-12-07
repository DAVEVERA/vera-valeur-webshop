'use client';

import { useRef, useState } from 'react';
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
          className={`flex flex-col items-center justify-center border border-dashed px-6 py-12 text-center transition-colors sm:py-16 ${
            dragging ? 'border-outline bg-surface' : 'border-frame bg-surface/70'
          }`}
        >
          <span className="label text-accent">Stap 1 · Uw ruimte</span>
          <h2 className="h5 mt-3 text-fg">
            Upload een foto van uw <i>interieur</i>
          </h2>
          <p className="body-sm mt-3 max-w-[440px] text-fg2 text-pretty">
            Fotografeer uw eettafel, dressoir of vensterbank op ooghoogte bij daglicht. Terwijl de
            foto laadt, kunt u alvast een stuk uit de collectie kiezen.
          </p>

          <div className="mt-7 flex w-full max-w-[420px] flex-col gap-3 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="btn btn-primary btn-md w-full sm:w-auto"
            >
              Foto kiezen
            </button>
            <button
              type="button"
              onClick={() => cameraRef.current?.click()}
              className="btn btn-secondary btn-md w-full sm:hidden"
            >
              Foto maken
            </button>
          </div>

          <p className="caption mt-5">
            Sleep een foto hierheen · JPG, PNG of HEIC · maximaal 12 MB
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
          Privacy gewaarborgd: locatiegegevens (EXIF) worden direct verwijderd, uw foto verdwijnt
          automatisch na 24 uur en wordt nooit gebruikt voor AI-training.
        </span>
      </p>
    </div>
  );
}
