import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { intendedPath } from '../auth/redirect';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { validateRegister } from '../lib/authForm';
import { fromServerError, hasErrors, type FieldErrors } from '../lib/formErrors';
import { useFocusFirstInvalid } from '../lib/useFocusFirstInvalid';
import { AuthPageLayout } from './AuthPageLayout';

// The server names these fields as the form does.
const FIELDS = { name: 'name', email: 'email', password: 'password' } as const;

export function RegisterPage() {
  const { user, register } = useAuth();
  const location = useLocation();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<keyof typeof FIELDS>>({});
  const [formError, setFormError] = useState<string>();
  const [isPending, setIsPending] = useState(false);
  const { formRef, focusFirstInvalid } = useFocusFirstInvalid();

  // Covers both a visitor who is already logged in and the moment registering succeeds.
  if (user) return <Navigate to={intendedPath(location.state)} replace />;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const input = { name: name.trim(), email: email.trim(), password };
    const errors = validateRegister(input);
    setFieldErrors(errors);
    setFormError(undefined);
    if (hasErrors(errors)) {
      focusFirstInvalid();
      return;
    }

    setIsPending(true);
    try {
      await register(input);
    } catch (error) {
      const failure = fromServerError(error, FIELDS, { EMAIL_TAKEN: 'email' });
      setFieldErrors(failure.fieldErrors);
      setFormError(failure.formError);
      setIsPending(false);
      focusFirstInvalid();
    }
  }

  return (
    <AuthPageLayout
      kicker="New here"
      title="Create your account"
      intro="It takes a minute, and then every upcoming event is yours to book."
      formError={formError}
      formRef={formRef}
      onSubmit={(event) => void handleSubmit(event)}
      footer={
        <>
          Already have an account?{' '}
          <Link
            to="/login"
            state={location.state}
            className="font-medium text-accent underline decoration-1 underline-offset-[3px] hover:decoration-2"
          >
            Log in
          </Link>
        </>
      }
    >
      <Field
        label="Name"
        name="name"
        autoComplete="name"
        value={name}
        onChange={(event) => setName(event.target.value)}
        error={fieldErrors.name}
      />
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
        autoComplete="new-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        hint="At least 8 characters."
        error={fieldErrors.password}
      />
      <Button type="submit" className="mt-2" loading={isPending}>
        Create account
      </Button>
    </AuthPageLayout>
  );
}
