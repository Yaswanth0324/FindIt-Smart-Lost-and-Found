import { useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { KeyRound, Mail, Phone, Save, ShieldCheck, UserRound } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.js';
import DashboardHeading from '../../components/layout/DashboardHeading.jsx';
import Avatar from '../../components/common/Avatar.jsx';
import Button from '../../components/common/Button.jsx';
import { Field, Input } from '../../components/common/Field.jsx';
import Spinner from '../../components/common/Spinner.jsx';
import { resolveMediaUrl } from '../../services/api.js';
import {
  hasErrors,
  validateFiles,
  validateName,
  validatePassword,
  validatePhone,
} from '../../utils/validate.js';
import { FILE_LIMITS } from '../../constants/index.js';
import { formatFileSize } from '../../utils/format.js';

export default function ProfilePage() {
  const { user, updateProfile } = useAuth();

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [serverMessage, setServerMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [imageError, setImageError] = useState('');
  const fileInputRef = useRef(null);

  const imagePreview = useMemo(() => {
    if (imageFile) return URL.createObjectURL(imageFile);
    return user?.profileImage?.url ? resolveMediaUrl(user.profileImage.url) : '';
  }, [imageFile, user]);

  if (!user) {
    return (
      <div>
        <div className="flex min-h-[50vh] items-center justify-center">
          <Spinner size="lg" label="Loading your profile…" />
        </div>
      </div>
    );
  }

  const handleImagePick = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const validation = validateFiles([file], {
      maxCount: 1,
      allowDocument: false,
      label: 'image',
    });
    if (validation) {
      setImageError(validation);
      return;
    }
    if (!FILE_LIMITS.IMAGE_MIME_TYPES.includes(file.type)) {
      setImageError('Profile photo must be a JPEG, PNG or WebP image');
      return;
    }
    setImageError('');
    setImageFile(file);
  };

  const validate = () => {
    const next = {};
    const nameError = validateName(name);
    if (nameError) next.name = nameError;
    const phoneError = validatePhone(phone);
    if (phoneError) next.phone = phoneError;

    const changingPassword = Boolean(newPassword || confirmNewPassword);
    if (changingPassword) {
      const pwError = validatePassword(newPassword, { field: 'New password' });
      if (pwError) next.newPassword = pwError;
      else if (newPassword !== confirmNewPassword) {
        next.confirmNewPassword = 'New passwords do not match';
      }
      if (!currentPassword) next.currentPassword = 'Current password is required to change your password';
    }
    return next;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = validate();
    setErrors(nextErrors);
    setServerMessage('');
    if (hasErrors(nextErrors) || imageError) return;

    setSaving(true);
    try {
      const fields = {
        name: name.trim(),
        phone: phone.trim(),
      };
      if (newPassword) {
        fields.currentPassword = currentPassword;
        fields.newPassword = newPassword;
      }

      await updateProfile(fields, imageFile);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setImageFile(null);
      toast.success('Profile updated');
    } catch (err) {
      setErrors((prev) => ({ ...prev, ...(err.fieldErrors || {}) }));
      setServerMessage(err.message || 'Could not update your profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <DashboardHeading
        title="My profile"
        subtitle="Manage how you appear on FindIt and keep your contact details current."
      />
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Avatar card */}
        <section className="card p-6">
          <div className="flex flex-col items-center text-center">
            {imagePreview ? (
              <img
                src={imagePreview}
                alt={user.name}
                className="h-24 w-24 rounded-full object-cover ring-2 ring-primary-100"
              />
            ) : (
              <Avatar user={user} size="xl" />
            )}
            <h2 className="mt-4 text-lg font-semibold text-slate-900">{user.name}</h2>
            <p className="flex items-center gap-1.5 text-sm text-slate-500">
              <Mail className="h-3.5 w-3.5" /> {user.email}
            </p>
            <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-primary-50 px-2.5 py-1 text-xs font-semibold text-primary-700 ring-1 ring-primary-100">
              <ShieldCheck className="h-3.5 w-3.5" /> Verified member
            </span>
          </div>

          <div className="mt-6 border-t border-slate-100 pt-5">
            <input
              ref={fileInputRef}
              type="file"
              accept={FILE_LIMITS.IMAGE_MIME_TYPES.join(',')}
              className="hidden"
              onChange={handleImagePick}
            />
            <Button
              variant="secondary"
              className="w-full gap-2"
              onClick={() => fileInputRef.current?.click()}
            >
              <UserRound className="h-4 w-4" />
              {imageFile ? 'Change photo' : 'Upload profile photo'}
            </Button>
            {imageFile && (
              <p className="mt-2 text-center text-xs text-slate-500">
                {imageFile.name} · {formatFileSize(imageFile.size)} — saved when you click “Save
                changes”.
              </p>
            )}
            {imageError && (
              <p className="mt-2 text-center text-xs font-medium text-rose-600" role="alert">
                {imageError}
              </p>
            )}
            <p className="mt-2 text-center text-xs text-slate-400">
              JPEG, PNG or WebP · max 2MB. Shown next to your reports and claims.
            </p>
          </div>
        </section>

        {/* Details form */}
        <section className="card p-6 lg:col-span-2">
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" htmlFor="profile-name" error={errors.name} required>
                <Input
                  id="profile-name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setErrors((p) => ({ ...p, name: '' }));
                  }}
                  error={errors.name}
                />
              </Field>

              <Field label="Phone number" htmlFor="profile-phone" error={errors.phone}>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    id="profile-phone"
                    type="tel"
                    autoComplete="tel"
                    placeholder="Optional"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      setErrors((p) => ({ ...p, phone: '' }));
                    }}
                    error={errors.phone}
                    className="pl-9"
                  />
                </div>
              </Field>
            </div>

            <div className="rounded-2xl bg-slate-50 p-4">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <KeyRound className="h-4 w-4 text-primary-600" /> Change password
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Leave all three fields empty to keep your current password.
              </p>

              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <Field
                  label="Current password"
                  htmlFor="profile-current-password"
                  error={errors.currentPassword}
                >
                  <Input
                    id="profile-current-password"
                    type="password"
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => {
                      setCurrentPassword(e.target.value);
                      setErrors((p) => ({ ...p, currentPassword: '' }));
                    }}
                    error={errors.currentPassword}
                  />
                </Field>

                <Field label="New password" htmlFor="profile-new-password" error={errors.newPassword}>
                  <Input
                    id="profile-new-password"
                    type="password"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      setErrors((p) => ({ ...p, newPassword: '' }));
                    }}
                    error={errors.newPassword}
                  />
                </Field>

                <Field
                  label="Confirm new password"
                  htmlFor="profile-confirm-password"
                  error={errors.confirmNewPassword}
                >
                  <Input
                    id="profile-confirm-password"
                    type="password"
                    autoComplete="new-password"
                    value={confirmNewPassword}
                    onChange={(e) => {
                      setConfirmNewPassword(e.target.value);
                      setErrors((p) => ({ ...p, confirmNewPassword: '' }));
                    }}
                    error={errors.confirmNewPassword}
                  />
                </Field>
              </div>
            </div>

            <p className="flex items-start gap-1.5 text-xs leading-relaxed text-slate-400">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary-500" />
              Your phone number stays private. It is only shared with a claimant after you approve
              their claim and explicitly consent to share contact details — never on public pages.
            </p>

            {serverMessage && (
              <div
                className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700"
                role="alert"
              >
                {serverMessage}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" size="lg" loading={saving} className="gap-2">
                <Save className="h-4 w-4" /> Save changes
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setName(user.name || '');
                  setPhone(user.phone || '');
                  setCurrentPassword('');
                  setNewPassword('');
                  setConfirmNewPassword('');
                  setImageFile(null);
                  setImageError('');
                  setErrors({});
                  setServerMessage('');
                }}
              >
                Reset form
              </Button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
