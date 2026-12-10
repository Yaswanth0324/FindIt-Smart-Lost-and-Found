import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Check, Eye, EyeOff, Lock, Mail, Phone, UserRound } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.js';
import AuthCardLayout from '../../components/layout/AuthCardLayout.jsx';
import Button from '../../components/common/Button.jsx';
import { Field, Input } from '../../components/common/Field.jsx';
import {
  hasErrors,
  validateEmail,
  validateName,
  validatePassword,
  validatePhone,
} from '../../utils/validate.js';

const PASSWORD_RULES = [
  { test: (pw) => pw.length >= 6, label: 'At least 6 characters' },
  { test: (pw) => pw.length <= 128, label: 'At most 128 characters' },
];

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [values, setValues] = useState({ name: '', email: '', password: '', phone: '' });
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [serverMessage, setServerMessage] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const passwordStrength = useMemo(() => {
    const pw = values.password;
    if (!pw) return 0;
    let score = 0;
    if (pw.length >= 6) score += 1;
    if (pw.length >= 10) score += 1;
    if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
    if (/\d/.test(pw)) score += 1;
    if (/[^A-Za-z0-9]/.test(pw)) score += 1;
    return score;
  }, [values.password]);

  const strengthMeta = [
    { text: '', classes: '' },
    { text: 'Weak — add length or variety', classes: 'bg-rose-500' },
    { text: 'Fair', classes: 'bg-amber-500' },
    { text: 'Good', classes: 'bg-primary-500' },
    { text: 'Strong', classes: 'bg-primary-600' },
    { text: 'Excellent', classes: 'bg-primary-700' },
  ][passwordStrength] || { text: '', classes: '' };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
    setServerMessage('');
  };

  const validate = () => {
    const next = {};
    const nameError = validateName(values.name);
    if (nameError) next.name = nameError;
    const emailError = validateEmail(values.email);
    if (emailError) next.email = emailError;
    const passwordError = validatePassword(values.password);
    if (passwordError) next.password = passwordError;
    else if (confirmPassword !== values.password) {
      next.confirmPassword = 'Passwords do not match';
    }
    const phoneError = validatePhone(values.phone);
    if (phoneError) next.phone = phoneError;
    return next;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = validate();
    setErrors(nextErrors);
    if (hasErrors(nextErrors)) return;

    setSubmitting(true);
    setServerMessage('');
    try {
      await register({
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
        phone: values.phone.trim(),
      });
      toast.success('Account created — welcome to FindIt!');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setErrors((prev) => ({ ...prev, ...(err.fieldErrors || {}) }));
      setServerMessage(err.message || 'Could not create your account. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthCardLayout
      title="Create your account"
      subtitle="Join FindIt to report items, receive matches and manage claims."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-primary-700 hover:text-primary-800">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Field label="Full name" htmlFor="register-name" error={errors.name} required>
          <div className="relative">
            <UserRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="register-name"
              name="name"
              type="text"
              autoComplete="name"
              placeholder="e.g. Yamini Kumar"
              value={values.name}
              onChange={handleChange}
              error={errors.name}
              className="pl-9"
            />
          </div>
        </Field>

        <Field label="Email address" htmlFor="register-email" error={errors.email} required>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="register-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={values.email}
              onChange={handleChange}
              error={errors.email}
              className="pl-9"
            />
          </div>
        </Field>

        <Field label="Password" htmlFor="register-password" error={errors.password} required>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="register-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="At least 6 characters"
              value={values.password}
              onChange={handleChange}
              error={errors.password}
              className="pl-9 pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:text-slate-600"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {values.password && (
            <div className="mt-2">
              <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${strengthMeta.classes}`}
                  style={{ width: `${passwordStrength * 20}%` }}
                />
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Password strength: <span className="font-medium">{strengthMeta.text}</span>
              </p>
              <ul className="mt-1.5 space-y-0.5">
                {PASSWORD_RULES.map((rule) => (
                  <li
                    key={rule.label}
                    className={`flex items-center gap-1.5 text-xs ${
                      rule.test(values.password) ? 'text-primary-700' : 'text-slate-400'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                    {rule.label}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Field>

        <Field
          label="Confirm password"
          htmlFor="register-confirm"
          error={errors.confirmPassword}
          required
        >
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="register-confirm"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Repeat your password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                setErrors((prev) => ({ ...prev, confirmPassword: '' }));
              }}
              error={errors.confirmPassword}
              className="pl-9"
            />
          </div>
        </Field>

        <Field
          label="Phone number (optional)"
          htmlFor="register-phone"
          error={errors.phone}
          hint="Only shared with a claimant after you approve their claim and consent to share it."
        >
          <div className="relative">
            <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="register-phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              placeholder="e.g. +91 98765 43210"
              value={values.phone}
              onChange={handleChange}
              error={errors.phone}
              className="pl-9"
            />
          </div>
        </Field>

        {serverMessage && (
          <div
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700"
            role="alert"
          >
            {serverMessage}
          </div>
        )}

        <Button type="submit" size="lg" loading={submitting} className="w-full">
          Create account
        </Button>

        <p className="text-center text-xs text-slate-400">
          Creating an account means you agree to use FindIt responsibly and meet safely for
          handovers.
        </p>
      </form>
    </AuthCardLayout>
  );
}
