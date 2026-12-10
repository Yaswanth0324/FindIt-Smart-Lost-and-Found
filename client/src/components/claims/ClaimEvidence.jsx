import { useState } from 'react';
import { ExternalLink, FileText } from 'lucide-react';
import { AuthImage, openAuthMedia } from '../common/AuthMedia.jsx';

/**
 * Renders a claim's submitted evidence (visible only to claimant + finder;
 * the backend gates every file endpoint and the serializer never includes
 * private item data here).
 *
 * Uses authenticated blob fetches (AuthImage / openAuthMedia) so Bearer
 * tokens work reliably even when cross-origin cookies are blocked.
 */
export default function ClaimEvidence({ evidence, isFinderInitiated = false }) {
  const [openingId, setOpeningId] = useState(null);

  if (!evidence) return null;
  const images = evidence.additionalImages || [];
  const documents = evidence.supportingDocuments || [];

  const isPdf = (file) =>
    file.contentType === 'application/pdf' ||
    (file.filename || '').toLowerCase().endsWith('.pdf');

  const handleOpen = async (file) => {
    setOpeningId(file._id);
    try {
      await openAuthMedia(file.url, file.filename || 'evidence');
    } finally {
      setOpeningId(null);
    }
  };

  return (
    <div className="space-y-3">
      {evidence.ownershipDescription && (
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            {isFinderInitiated ? 'Finder’s item & location details' : 'Ownership description'}
          </h4>
          <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
            {evidence.ownershipDescription}
          </p>
        </div>
      )}

      {evidence.distinctiveInfo && (
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            {isFinderInitiated ? 'Shared finder details' : 'Private identifying details'}
          </h4>
          <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
            {evidence.distinctiveInfo}
          </p>
        </div>
      )}

      {images.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            {isFinderInitiated ? 'Owner’s private photos' : 'Evidence photos'}
          </h4>
          <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
            {images.map((img) => (
              <button
                key={img._id}
                type="button"
                onClick={() => handleOpen(img)}
                className="block overflow-hidden rounded-xl ring-1 ring-slate-200 transition hover:ring-primary-400"
                title={img.filename || 'Evidence photo'}
              >
                <AuthImage
                  src={img.url}
                  alt={img.filename || 'Claim evidence photo'}
                  className="aspect-square w-full object-cover"
                />
              </button>
            ))}
          </div>
        </div>
      )}

      {documents.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Supporting documents
          </h4>
          <ul className="mt-2 space-y-1.5">
            {documents.map((doc) => (
              <li key={doc._id}>
                <button
                  type="button"
                  disabled={openingId === doc._id}
                  onClick={() => handleOpen(doc)}
                  className="inline-flex max-w-full items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 ring-1 ring-slate-200 transition hover:bg-primary-50 hover:text-primary-800 disabled:opacity-60"
                >
                  {isPdf(doc) ? (
                    <FileText className="h-4 w-4 shrink-0 text-rose-500" />
                  ) : (
                    <ExternalLink className="h-4 w-4 shrink-0 text-primary-500" />
                  )}
                  <span className="truncate">{doc.filename || 'Document'}</span>
                  <span className="shrink-0 text-xs text-slate-400">
                    {openingId === doc._id ? 'Opening…' : 'Open'}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
