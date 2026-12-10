import { ExternalLink, FileText } from 'lucide-react';
import { resolveMediaUrl } from '../../services/api.js';

/**
 * Renders a claim's submitted evidence (visible only to claimant + finder;
 * the backend gates every file endpoint and the serializer never includes
 * private item data here).
 *
 * PDFs/documents render as a link tile (new tab); images as thumbnails.
 */
export default function ClaimEvidence({ evidence, isFinderInitiated = false }) {
  if (!evidence) return null;
  const images = evidence.additionalImages || [];
  const documents = evidence.supportingDocuments || [];

  const isPdf = (file) =>
    file.contentType === 'application/pdf' ||
    (file.filename || '').toLowerCase().endsWith('.pdf');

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
              <a
                key={img._id}
                href={resolveMediaUrl(img.url)}
                target="_blank"
                rel="noreferrer"
                className="block overflow-hidden rounded-xl ring-1 ring-slate-200 transition hover:ring-primary-400"
                title={img.filename || 'Evidence photo'}
              >
                <img
                  src={resolveMediaUrl(img.url)}
                  alt={img.filename || 'Claim evidence photo'}
                  className="aspect-square w-full object-cover"
                  loading="lazy"
                />
              </a>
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
                <a
                  href={resolveMediaUrl(doc.url)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex max-w-full items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 ring-1 ring-slate-200 transition hover:bg-primary-50 hover:text-primary-800"
                >
                  {isPdf(doc) ? (
                    <FileText className="h-4 w-4 shrink-0 text-rose-500" />
                  ) : (
                    <ExternalLink className="h-4 w-4 shrink-0 text-primary-500" />
                  )}
                  <span className="truncate">{doc.filename || 'Document'}</span>
                  <span className="shrink-0 text-xs text-slate-400">Open</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
