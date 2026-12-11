import { useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { Button } from '../../components/ui/Button';
import { Field, TextInput } from '../../components/ui/Field';
import { useAppConfig, useHasSession } from '../../hooks/queries';
import { es } from '../../i18n/es';
import { api, ApiError, errorMessage } from '../../lib/api';
import { wipeLocalCache } from '../../lib/query';

function AuthLayout({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="brand-glow relative min-h-dvh overflow-hidden">
      <main className="relative mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-7 px-4 py-10">
        <header className="page-enter flex flex-col items-center text-center">
          <img
            src="/favicon.svg"
            alt=""
            width={56}
            height={56}
            className="size-14 rounded-2xl shadow-raised"
          />
          <p className="mt-5 text-xs font-semibold tracking-[0.12em] text-primary uppercase">
            {es.appName}
          </p>
          <h1 className="mt-1.5 text-3xl font-semibold">{title}</h1>
          <p className="mt-2 text-sm text-fg-muted">{es.auth.welcome}</p>
        </header>
        <div className="stagger flex flex-col gap-5 rounded-3xl border border-border bg-surface/90 p-6 shadow-raised backdrop-blur">
          {children}
        </div>
      </main>
    </div>
  );
}

function useAuthSubmit(path: string, buildBody: (form: FormData) => Record<string, string>) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    try {
      await api.post(path, null, buildBody(form));
      // Datos de otra cuenta que pudieran quedar en este dispositivo.
      await wipeLocalCache(client);
      await client.invalidateQueries();
      navigate('/', { replace: true });
    } catch (caught) {
      setError(
        caught instanceof ApiError && (caught.status === 401 || caught.status === 403)
          ? es.auth.invalid
          : errorMessage(caught),
      );
    } finally {
      setPending(false);
    }
  };
  return { submit, error, pending };
}

export function LoginPage() {
  const session = useHasSession();
  const { submit, error, pending } = useAuthSubmit('/api/v1/auth/sign-in/email', (form) => ({
    email: String(form.get('email') ?? ''),
    password: String(form.get('password') ?? ''),
  }));
  const config = useAppConfig();

  // Quien ya tiene sesion no necesita ver el acceso.
  if (session.data) return <Navigate to="/" replace />;

  return (
    <AuthLayout title={es.auth.loginTitle}>
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <Field label={es.auth.email}>
          {({ id, describedBy }) => (
            <TextInput
              id={id}
              name="email"
              type="email"
              autoComplete="email"
              required
              aria-describedby={describedBy}
            />
          )}
        </Field>
        <Field label={es.auth.password}>
          {({ id, describedBy }) => (
            <TextInput
              id={id}
              name="password"
              type="password"
              autoComplete="current-password"
              required
              aria-describedby={describedBy}
            />
          )}
        </Field>
        {error ? (
          <p role="alert" className="text-sm font-medium text-danger">
            {error}
          </p>
        ) : null}
        <Button type="submit" loading={pending}>
          {es.auth.login}
        </Button>
      </form>
      {config.data?.allowSignup === false ? (
        <p className="text-center text-sm text-fg-muted">{es.auth.signupClosed}</p>
      ) : (
        <p className="text-center text-sm text-fg-muted">
          {es.auth.noAccount}{' '}
          <Link
            to="/registro"
            className="inline-flex min-h-11 items-center px-1 font-semibold text-primary underline underline-offset-2"
          >
            {es.auth.register}
          </Link>
        </p>
      )}
    </AuthLayout>
  );
}

export function RegisterPage() {
  const session = useHasSession();
  const config = useAppConfig();
  const { submit, error, pending } = useAuthSubmit('/api/v1/auth/sign-up/email', (form) => ({
    name: String(form.get('name') ?? ''),
    email: String(form.get('email') ?? ''),
    password: String(form.get('password') ?? ''),
  }));

  // Quien ya tiene sesion no necesita ver el acceso.
  if (session.data) return <Navigate to="/" replace />;

  if (config.data?.allowSignup === false) {
    return (
      <AuthLayout title={es.auth.registerTitle}>
        <p role="status" className="text-center text-sm text-fg-muted">
          {es.auth.signupClosed}
        </p>
        <p className="text-center text-sm">
          <Link
            to="/login"
            className="inline-flex min-h-11 items-center px-1 font-semibold text-primary underline underline-offset-2"
          >
            {es.auth.login}
          </Link>
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title={es.auth.registerTitle}>
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <Field label={es.auth.name}>
          {({ id, describedBy }) => (
            <TextInput
              id={id}
              name="name"
              autoComplete="name"
              required
              aria-describedby={describedBy}
            />
          )}
        </Field>
        <Field label={es.auth.email}>
          {({ id, describedBy }) => (
            <TextInput
              id={id}
              name="email"
              type="email"
              autoComplete="email"
              required
              aria-describedby={describedBy}
            />
          )}
        </Field>
        <Field label={es.auth.password} hint={es.auth.passwordHint}>
          {({ id, describedBy }) => (
            <TextInput
              id={id}
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              aria-describedby={describedBy}
            />
          )}
        </Field>
        {error ? (
          <p role="alert" className="text-sm font-medium text-danger">
            {error}
          </p>
        ) : null}
        <Button type="submit" loading={pending}>
          {es.auth.register}
        </Button>
      </form>
      <p className="text-center text-sm text-fg-muted">
        {es.auth.haveAccount}{' '}
        <Link
          to="/login"
          className="inline-flex min-h-11 items-center px-1 font-semibold text-primary underline underline-offset-2"
        >
          {es.auth.login}
        </Link>
      </p>
    </AuthLayout>
  );
}
