import { EyeOff, Lock } from 'lucide-react';
import { Field, Input, Select, Textarea } from '../common/Field.jsx';
import FileUpload from '../common/FileUpload.jsx';
import { ITEM_CATEGORIES } from '../../constants/index.js';
import { todayInputValue } from '../../utils/format.js';

/**
 * Shared lost/found report form.
 *
 * Props:
 *  - values / onChange(field, value): text fields
 *      itemName, category, customCategory, description, location, date,
 *      identifyingCharacteristics, ownershipInfo, supportingEvidence,
 *      exactLocationNote
 *  - publicImages / privateImages: File[] + handlers
 *  - existingPublicImages / existingPrivateImages: saved images (edit mode),
 *    passed through to FileUpload (URLs already resolved by the caller)
 *  - errors, fileErrors { publicImages, privateImages }
 *  - disabled: locks the form (e.g. while submitting)
 *
 * The category control is a select with an "Other (custom)" escape hatch —
 * the backend accepts any free-text category (2–60 chars), so custom
 * values are preserved on submit via `customCategory`.
 */
export default function ItemForm({
  values,
  onChange,
  errors = {},
  fileErrors = {},
  publicImages = [],
  onPublicImagesChange,
  privateImages = [],
  onPrivateImagesChange,
  existingPublicImages = [],
  existingPrivateImages = [],
  showPrivate = true,
  disabled = false,
}) {
  const isCustomCategory = values.category === '__custom__';

  const handleCategorySelect = (e) => {
    const next = e.target.value;
    onChange('category', next);
    if (next !== '__custom__') onChange('customCategory', '');
  };

  const categoryValue = isCustomCategory
    ? '__custom__'
    : ITEM_CATEGORIES.includes(values.category)
      ? values.category
      : values.category
        ? '__custom__'
        : '';

  return (
    <div className="space-y-6">
      {/* Public details */}
      <section className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Item name" htmlFor="item-name" error={errors.itemName} required>
            <Input
              id="item-name"
              type="text"
              placeholder="e.g. Black leather wallet"
              value={values.itemName || ''}
              onChange={(e) => onChange('itemName', e.target.value)}
              error={errors.itemName}
              disabled={disabled}
              maxLength={120}
            />
          </Field>

          <Field label="Category" htmlFor="item-category" error={errors.category} required>
            <Select
              id="item-category"
              value={categoryValue}
              onChange={handleCategorySelect}
              error={errors.category}
              disabled={disabled}
            >
              <option value="" disabled>
                Choose a category
              </option>
              {ITEM_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
              <option value="__custom__">Other (type your own)</option>
            </Select>
          </Field>
        </div>

        {isCustomCategory || (values.customCategory && !ITEM_CATEGORIES.includes(values.category)) ? (
          <Field
            label="Your category"
            htmlFor="item-category-custom"
            error={errors.category}
            hint="2–60 characters. Use a short, clear label others can filter by."
            required
          >
            <Input
              id="item-category-custom"
              type="text"
              placeholder="e.g. Cycling gear"
              value={values.customCategory || ''}
              onChange={(e) => onChange('customCategory', e.target.value)}
              error={errors.category}
              disabled={disabled}
              maxLength={60}
            />
          </Field>
        ) : null}

        <Field
          label="Description"
          htmlFor="item-description"
          error={errors.description}
          hint={
            showPrivate
              ? 'Visible to everyone. Describe color, brand and condition — but keep identifying secrets for the private section below.'
              : 'Visible to everyone. Describe color, brand, and general condition so the owner can recognize it.'
          }
          required
        >
          <Textarea
            id="item-description"
            rows={4}
            placeholder="Describe the item in a way its owner would recognize…"
            value={values.description || ''}
            onChange={(e) => onChange('description', e.target.value)}
            error={errors.description}
            disabled={disabled}
            maxLength={2000}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Location"
            htmlFor="item-location"
            error={errors.location}
            hint="Approximate area only, e.g. “Central Library, 2nd floor”."
            required
          >
            <Input
              id="item-location"
              type="text"
              placeholder="Where was it lost/found?"
              value={values.location || ''}
              onChange={(e) => onChange('location', e.target.value)}
              error={errors.location}
              disabled={disabled}
              maxLength={200}
            />
          </Field>

          <Field label="Date" htmlFor="item-date" error={errors.date} required>
            <Input
              id="item-date"
              type="date"
              value={values.date || ''}
              max={todayInputValue()}
              onChange={(e) => onChange('date', e.target.value)}
              error={errors.date}
              disabled={disabled}
            />
          </Field>
        </div>

        <FileUpload
          label="Public photos"
          hint="Shown in listings. Up to 3 photos help the owner recognize the item."
          value={publicImages}
          onChange={onPublicImagesChange}
          existing={existingPublicImages}
          maxCount={3}
          error={fileErrors.publicImages}
          disabled={disabled}
        />
      </section>

      {/* Private details (shown for lost item reports) */}
      {showPrivate && (
        <section className="space-y-4 rounded-2xl border border-amber-200 bg-amber-50/40 p-4 sm:p-5">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <EyeOff className="h-4 w-4 text-amber-600" />
              Private details — only you can see these
            </h3>
            <p className="mt-1 flex items-start gap-1.5 text-xs leading-relaxed text-slate-500">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
              These are never shown in public listings. Use them later to verify a claim: real
              owners can confirm details that are deliberately kept out of the public description.
            </p>
          </div>

          <Field
            label="Identifying characteristics"
            htmlFor="item-identifying"
            error={errors.identifyingCharacteristics}
            hint="Scratches, stickers, engravings — details a stranger wouldn’t know."
          >
            <Textarea
              id="item-identifying"
              rows={2}
              placeholder="e.g. Small crack on the top-right corner, name sticker inside…"
              value={values.identifyingCharacteristics || ''}
              onChange={(e) => onChange('identifyingCharacteristics', e.target.value)}
              error={errors.identifyingCharacteristics}
              disabled={disabled}
              maxLength={1500}
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Ownership information" htmlFor="item-ownership" error={errors.ownershipInfo}>
              <Textarea
                id="item-ownership"
                rows={2}
                placeholder="e.g. Purchase receipt, serial number location…"
                value={values.ownershipInfo || ''}
                onChange={(e) => onChange('ownershipInfo', e.target.value)}
                error={errors.ownershipInfo}
                disabled={disabled}
                maxLength={1500}
              />
            </Field>

            <Field label="Exact location note" htmlFor="item-exact-location" error={errors.exactLocationNote}>
              <Textarea
                id="item-exact-location"
                rows={2}
                placeholder="e.g. Left bench near the main entrance…"
                value={values.exactLocationNote || ''}
                onChange={(e) => onChange('exactLocationNote', e.target.value)}
                error={errors.exactLocationNote}
                disabled={disabled}
                maxLength={500}
              />
            </Field>
          </div>

          <Field
            label="Supporting evidence notes"
            htmlFor="item-evidence"
            error={errors.supportingEvidence}
            hint="Anything else useful when judging a claim. Keep sensitive secrets out of the public description."
          >
            <Textarea
              id="item-evidence"
              rows={2}
              placeholder="e.g. I can share the purchase invoice if needed…"
              value={values.supportingEvidence || ''}
              onChange={(e) => onChange('supportingEvidence', e.target.value)}
              error={errors.supportingEvidence}
              disabled={disabled}
              maxLength={1500}
            />
          </Field>

          <FileUpload
            label="Private photos"
            hint="Never shown publicly. Up to 4 photos — useful for verifying a claim."
            value={privateImages}
            onChange={onPrivateImagesChange}
            existing={existingPrivateImages}
            maxCount={4}
            error={fileErrors.privateImages}
            disabled={disabled}
          />
        </section>
      )}
    </div>
  );
}
