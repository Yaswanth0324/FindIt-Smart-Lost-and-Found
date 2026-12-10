import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { ImageOff } from 'lucide-react';
import api from '../../services/api.js';

/**
 * Fetches protected media (private item photos, FOUND item photos, claim evidence)
 * through Axios so `Authorization: Bearer` is attached even when third-party cookies
 * are blocked in cross-origin deployments.
 */
export function AuthImage({ src, alt = '', className = '', loading = 'lazy', ...props }) {
  const isDirect = !src || /^(blob:|data:)/i.test(src);
  const [objectUrl, setObjectUrl] = useState(() => (isDirect ? src : ''));
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!src) {
      setObjectUrl('');
      setFailed(false);
      return undefined;
    }

    if (/^(blob:|data:)/i.test(src)) {
      setObjectUrl(src);
      setFailed(false);
      return undefined;
    }

    let cancelled = false;
    let createdUrl = '';
    setFailed(false);

    api
      .get(src, { responseType: 'blob' })
      .then((res) => {
        if (cancelled) return;
        createdUrl = URL.createObjectURL(res.data);
        setObjectUrl(createdUrl);
      })
      .catch(() => {
        if (!cancelled) {
          setObjectUrl('');
          setFailed(true);
        }
      });

    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [src]);

  if (failed) {
    return (
      <div
        className={`flex items-center justify-center bg-slate-100 text-slate-400 ${className}`}
        role="img"
        aria-label={alt || 'Image unavailable'}
      >
        <ImageOff className="h-5 w-5" />
      </div>
    );
  }

  if (!objectUrl) {
    return <div className={`skeleton ${className}`} aria-hidden="true" />;
  }

  return <img src={objectUrl} alt={alt} className={className} loading={loading} {...props} />;
}

/**
 * Opens a protected image or PDF document via an authenticated Axios blob request
 * instead of a bare browser navigation link that omits the Bearer header.
 */
export async function openAuthMedia(url, filename = 'document') {
  if (!url) return;
  try {
    const res = await api.get(url, { responseType: 'blob' });
    const blobUrl = URL.createObjectURL(res.data);
    const opened = window.open(blobUrl, '_blank', 'noopener,noreferrer');
    if (!opened) {
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
    }
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
  } catch (err) {
    toast.error(err?.message || 'Unable to open this protected file');
  }
}
