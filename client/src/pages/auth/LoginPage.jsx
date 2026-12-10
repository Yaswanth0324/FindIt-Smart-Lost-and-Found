import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.js';
import AuthCardLayout from '../../components/layout/AuthCardLayout.jsx';
import Button from '../../components/common/Button.jsx';
import { Field, Input } from '../../components/common/Field.jsx';
import { hasErrors, validateEmail } from '../../utils/validate.js';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || '/dashboard';

  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [serverMessage, setServerMessage] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
    setServerMessage('');
  };

  const validate = () => {
    const next = {};
    const emailError = validateEmail(values.email);
    if (emailError) next.email = emailError;
    if (!values.password) next.password = 'Password is required';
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
      await login({ email: values.email.trim(), password: values.password });
      toast.success('Welcome back to FindIt!');
      navigate(redirectTo, { replace: true });
    } catch (err) {
      // Show field-level messages inline when the API provides them,
      // and always surface the friendly top-level message.
      setErrors((prev) => ({ ...prev, ...(err.fieldErrors || {}) }));
      setServerMessage(err.message || 'Could not log in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthCardLayout
      title="Welcome back"
      subtitle="Log in to report items, manage claims and get matched."
      footer={
        <>
          New to FindIt?{' '}
          <Link to="/register" className="font-semibold text-primary-700 hover:text-primary-800">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Field label="Email address" htmlFor="login-email" error={errors.email} required>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="login-email"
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

        <Field label="Password" htmlFor="login-password" error={errors.password} required>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Your password"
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
        </Field>

        {errors.email && (
          <p className="sr-only" aria-live="polite">
            {errors.email}
          </p>
        )}

        {serverMessage && (
          <div
            className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700"
            role="alert"
          >
            {serverMessage}
          </div>
        )}

        <Button type="submit" size="lg" loading={submitting} className="w-full">
          Log in
        </Button>

        <p className="text-center text-xs text-slate-400">
          By logging in you agree to meet safely for handovers and to share contact details only
          with consent.
        </p>
      </form>
    </AuthCardLayout>
  );
}
