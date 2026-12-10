import { useCallback, useState } from 'react';
import { hasErrors, validateFiles, validateItemForm } from '../../utils/validate.js';
import { todayInputValue } from '../../utils/format.js';

const EMPTY_VALUES = {
  itemName: '',
  category: '',
  customCategory: '',
  description: '',
  location: '',
  date: todayInputValue(),
  identifyingCharacteristics: '',
  ownershipInfo: '',
  supportingEvidence: '',
  exactLocationNote: '',
};

/**
 * State + validation for ItemForm, shared by Report and Edit pages.
 *
 * - `effectiveCategory` resolves the custom-category escape hatch.
 * - `buildPayload(editingItem)` returns backend-ready fields — date as
 *   ISO-8601, empty optional fields omitted (buildItemFormData skips them),
 *   and `status` only when explicitly changing it.
 * - `validateAll()` runs validateItemForm + file checks and returns
 *   { errors, fileErrors }, or null when clean.
 */
export const useItemFormState = (initialValues = EMPTY_VALUES) => {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [fileErrors, setFileErrors] = useState({});
  const [publicImages, setPublicImages] = useState([]);
  const [privateImages, setPrivateImages] = useState([]);
  const [serverMessage, setServerMessage] = useState('');

  const handleChange = useCallback((field, value) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: '' }));
    setServerMessage('');
  }, []);

  const effectiveCategory = () =>
    values.category === '__custom__'
      ? (values.customCategory || '').trim()
      : (values.category || '').trim();

  const reset = useCallback((nextValues = EMPTY_VALUES) => {
    setValues(nextValues);
    setErrors({});
    setFileErrors({});
    setPublicImages([]);
    setPrivateImages([]);
    setServerMessage('');
  }, []);

  const validateAll = useCallback(() => {
    const merged = { ...values, category: effectiveCategory() };
    const nextErrors = validateItemForm(merged);

    const nextFileErrors = {};
    const publicError = validateFiles(publicImages, {
      maxCount: 3,
      allowDocument: false,
      label: 'image',
    });
    if (publicError) nextFileErrors.publicImages = publicError;
    const privateError = validateFiles(privateImages, {
      maxCount: 4,
      allowDocument: false,
      label: 'image',
    });
    if (privateError) nextFileErrors.privateImages = privateError;

    setErrors(nextErrors);
    setFileErrors(nextFileErrors);

    if (hasErrors(nextErrors) || hasErrors(nextFileErrors)) return null;
    return { errors: nextErrors, fileErrors: nextFileErrors };
  }, [values, publicImages, privateImages]);

  /** Backend-ready field payload. `status` is only included when provided. */
  const buildPayload = useCallback(
    ({ status, includePrivate = true } = {}) => {
      const payload = {
        itemName: values.itemName.trim(),
        category: effectiveCategory(),
        description: values.description.trim(),
        location: values.location.trim(),
        date: values.date ? new Date(`${values.date}T12:00:00`).toISOString() : '',
      };
      if (includePrivate) {
        payload.identifyingCharacteristics =
          values.identifyingCharacteristics?.trim() || undefined;
        payload.ownershipInfo = values.ownershipInfo?.trim() || undefined;
        payload.supportingEvidence = values.supportingEvidence?.trim() || undefined;
        payload.exactLocationNote = values.exactLocationNote?.trim() || undefined;
      }
      if (status) payload.status = status;
      return payload;
    },
    [values],
  );

  const applyServerError = useCallback((err) => {
    setErrors((prev) => ({ ...prev, ...(err.fieldErrors || {}) }));
    setServerMessage(err.message || 'Something went wrong. Please check the form and try again.');
  }, []);

  return {
    values,
    setValues,
    errors,
    setErrors,
    fileErrors,
    setFileErrors,
    serverMessage,
    setServerMessage,
    publicImages,
    setPublicImages,
    privateImages,
    setPrivateImages,
    handleChange,
    validateAll,
    buildPayload,
    effectiveCategory,
    reset,
    applyServerError,
  };
};

export default useItemFormState;
