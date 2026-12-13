import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { intendedPath } from '../auth/redirect';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { validateLogin } from '../lib/authForm';
import { fromServerError, hasErrors, type FieldErrors } from '../lib/formErrors';
import { useFocusFirstInvalid } from '../lib/useFocusFirstInvalid';
import { AuthPageLayout } from './AuthPageLayout';

// The server names these fields as the form does.
const FIELDS = { email: 'email', password: 'password' } as const;

export function LoginPage() {
  const { user, login } = useAuth();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<keyof typeof FIELDS>>({});
  const [formError, setFormError] = useState<string>();
  const [isPending, setIsPending] = useState(false);
  const { formRef, focusFirstInvalid } = useFocusFirstInvalid();

  // Covers both a visitor who is already logged in and the moment a login succeeds.
  if (user) return <Navigate to={intendedPath(location.state)} replace />;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const input = { email: email.trim(), password };
    const errors = validateLogin(input);
    setFieldErrors(errors);
    setFormError(undefined);
    if (hasErrors(errors)) {
      focusFirstInvalid();
      return;
    }

    setIsPending(true);
    try {
      await login(input);
    } catch (error) {
      const failure = fromServerError(error, FIELDS);
      setFieldErrors(failure.fieldErrors);
      setFormError(failure.formError);
      setIsPending(false);
      focusFirstInvalid();
    }
  }

  return (
    <AuthPageLayout
      kicker="Welcome back"
      title="Log in"
      intro="Log in to book tickets and manage your bookings."
      formError={formError}
      formRef={formRef}
      onSubmit={(event) => void handleSubmit(event)}
      footer={
        <>
          New here?{' '}
          <Link
            to="/register"
            state={location.state}
            className="font-medium text-accent underline decoration-1 underline-offset-[3px] hover:decoration-2"
          >
            Create an account
          </Link>
        </>
      }
    >
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        error={fieldErrors.email}
      />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        error={fieldErrors.password}
      />
      <Button type="submit" className="mt-2" loading={isPending}>
        Log in
      </Button>
    </AuthPageLayout>
  );
}
