import { useEffect, useMemo, useRef, useState } from 'react';
import { FileText, ImagePlus, X } from 'lucide-react';
import { FILE_LIMITS } from '../../constants/index.js';
import { formatFileSize } from '../../utils/format.js';
import { validateFiles } from '../../utils/validate.js';
import { AuthImage } from './AuthMedia.jsx';

/**
 * Reusable file picker with previews and client-side validation that
 * mirrors the backend upload rules (MIME types + 2MB per file).
 *
 * Two modes:
 *  - Controlled files: pass `value` (File[]) + `onChange(files)`; previews
 *    come from object URLs.
 *  - Existing items: pass `existing` ([{ _id, url, filename }]) rendered
 *    alongside new picks (used on edit forms; removal of already-saved
 *    files is not supported by the backend update endpoint).
 *
 * `accept` is derived from `allowDocument` (images only vs images + PDF).
 */
export default function FileUpload({
  label = 'Upload images',
  hint,
  value = [],
  onChange,
  existing = [],
  maxCount = 3,
  allowDocument = false,
  multiple = true,
  error: externalError = '',
  disabled = false,
}) {
  const inputRef = useRef(null);
  const [localError, setLocalError] = useState('');

  const previews = useMemo(
    () =>
      (value || []).map((file) => ({
        key: `new-${file.name}-${file.size}-${file.lastModified}`,
        file,
        url: file.type.startsWith('image/') ? URL.createObjectURL(file) : '',
        isNew: true,
      })),
    [value],
  );

  useEffect(
    () => () => {
      previews.forEach((p) => {
        if (p.url) URL.revokeObjectURL(p.url);
      });
    },
    [previews],
  );

  const error = externalError || localError;
  const totalPicked = (existing?.length || 0) + (value?.length || 0);
  const remaining = Math.max(0, maxCount - totalPicked);
  const accept = allowDocument
    ? FILE_LIMITS.DOCUMENT_MIME_TYPES.join(',')
    : FILE_LIMITS.IMAGE_MIME_TYPES.join(',');

  const handleFiles = (fileList) => {
    const picked = Array.from(fileList || []);
    if (!picked.length) return;

    const allowedCount = multiple ? remaining : 1;
    const validation = validateFiles(picked.slice(0, allowedCount), {
      maxCount: allowedCount,
      allowDocument,
      label: allowDocument ? 'document' : 'image',
    });
    if (validation) {
      setLocalError(validation);
      return;
    }
    if (picked.length > allowedCount) {
      setLocalError(`You can upload at most ${maxCount} files in total`);
      return;
    }

    setLocalError('');
    onChange?.(multiple ? [...(value || []), ...picked] : picked);
  };

  const removeNew = (index) => {
    const next = (value || []).filter((_, i) => i !== index);
    onChange?.(next);
  };

  const openPicker = () => {
    if (!disabled && remaining > 0) inputRef.current?.click();
  };

  const existingPreviews = (existing || []).map((img) => ({
    key: `existing-${img._id}`,
    url: img.url,
    filename: img.filename,
    isNew: false,
  }));

  const allPreviews = [...existingPreviews, ...previews];

  return (
    <div>
      <span className="mb-1.5 block text-sm font-medium text-slate-700">{label}</span>

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        disabled={disabled}
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = '';
        }}
      />

      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        onClick={openPicker}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openPicker();
          }
        }}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-6 text-center transition
          ${
            disabled
              ? 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400'
              : error
                ? 'border-rose-300 bg-rose-50/50 hover:border-rose-400'
                : 'border-slate-300 bg-white hover:border-primary-400 hover:bg-primary-50/50'
          }`}
      >
        <ImagePlus className="mb-2 h-8 w-8 text-primary-500" />
        <p className="text-sm font-medium text-slate-700">
          {remaining > 0 ? 'Click to upload, or tap here on mobile' : 'File limit reached'}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          {allowDocument
            ? 'JPEG, PNG, WebP or PDF · max 2MB each'
            : 'JPEG, PNG or WebP · max 2MB each'}
          {` · up to ${maxCount} file${maxCount === 1 ? '' : 's'} (${totalPicked}/${maxCount} selected)`}
        </p>
      </div>

      {hint && !error && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>}
      {error && (
        <p className="mt-1.5 text-xs font-medium text-rose-600" role="alert">
          {error}
        </p>
      )}

      {allPreviews.length > 0 && (
        <ul className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4">
          {allPreviews.map((item, idx) => {
            const isDoc = !item.url || item.url.toLowerCase().endsWith('.pdf');
            return (
              <li key={item.key} className="group relative">
                <div className="flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-slate-100 ring-1 ring-slate-200">
                  {item.url && !isDoc ? (
                    item.isNew ? (
                      <img src={item.url} alt={item.filename || 'Upload preview'} className="h-full w-full object-cover" />
                    ) : (
                      <AuthImage src={item.url} alt={item.filename || 'Saved photo'} className="h-full w-full object-cover" />
                    )
                  ) : (
                    <div className="flex flex-col items-center gap-1 p-2 text-center">
                      <FileText className="h-8 w-8 text-slate-400" />
                      <span className="w-full truncate text-[11px] text-slate-500">
                        {item.filename || item.file?.name}
                      </span>
                    </div>
                  )}
                </div>
                {item.isNew && (
                  <>
                    <button
                      type="button"
                      onClick={() => removeNew(idx - existingPreviews.length)}
                      className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-white shadow hover:bg-rose-600"
                      aria-label={`Remove ${item.file?.name || 'file'}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                    <span className="mt-1 block truncate text-center text-[11px] text-slate-500">
                      {item.file?.name} · {formatFileSize(item.file?.size)}
                    </span>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
