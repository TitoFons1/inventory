import { useQueryClient } from '@tanstack/react-query';
import { householdSchema } from '@piso/shared';
import { Home, KeyRound } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { Checkbox, Field, TextInput } from '../../components/ui/Field';
import { Card } from '../../components/ui/misc';
import { es } from '../../i18n/es';
import { api, errorMessage } from '../../lib/api';
import { useLogout } from '../auth/useLogout';

/** Primera vez: crear el piso o unirse al de la compañera con su codigo. */
export function OnboardingPage({ name }: { name: string }) {
  const client = useQueryClient();
  const logout = useLogout();
  const [pending, setPending] = useState<'create' | 'join' | null>(null);
  const [error, setError] = useState<{ form: 'create' | 'join'; message: string } | null>(null);

  const run = async (form: 'create' | 'join', action: () => Promise<unknown>) => {
    setPending(form);
    setError(null);
    try {
      await action();
      await client.invalidateQueries();
    } catch (caught) {
      setError({ form, message: errorMessage(caught) });
    } finally {
      setPending(null);
    }
  };

  const create = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void run('create', () =>
      api.post('/api/v1/household', householdSchema, {
        name: String(data.get('name') ?? ''),
        withExamples: data.get('examples') === 'on',
      }),
    );
  };

  const join = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void run('join', () =>
      api.post('/api/v1/household/join', householdSchema, { code: String(data.get('code') ?? '') }),
    );
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col justify-center gap-6 px-4 py-10">
      <header className="text-center">
        <p className="text-sm font-semibold text-primary">{es.appName}</p>
        <h1 className="mt-1 text-3xl font-semibold">¡Hola, {name}!</h1>
        <p className="mt-1 text-sm text-fg-muted">
          Crea el piso y comparte el código con tu compañera, o únete al suyo.
        </p>
      </header>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <form onSubmit={create} className="flex flex-col gap-4">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <Home aria-hidden className="size-5 text-primary" /> Crear un piso
            </h2>
            <Field label="Nombre del piso" hint="Por ejemplo: «Piso Delicias» o «Casa».">
              {({ id, describedBy }) => (
                <TextInput
                  id={id}
                  name="name"
                  required
                  maxLength={60}
                  aria-describedby={describedBy}
                />
              )}
            </Field>
            <Checkbox
              name="examples"
              defaultChecked
              label="Empezar con secciones y artículos de ejemplo"
              hint="Despensa, nevera, limpieza, baño y facturas de luz, agua, gas e internet. Se pueden cambiar o borrar."
            />
            {error?.form === 'create' ? (
              <p role="alert" className="text-sm font-medium text-danger">
                {error.message}
              </p>
            ) : null}
            <Button type="submit" loading={pending === 'create'}>
              Crear piso
            </Button>
          </form>
        </Card>

        <Card>
          <form onSubmit={join} className="flex flex-col gap-4">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <KeyRound aria-hidden className="size-5 text-primary" /> Unirme con un código
            </h2>
            <Field label="Código del piso" hint="Lo ve quien creó el piso en la pestaña «Piso».">
              {({ id, describedBy }) => (
                <TextInput
                  id={id}
                  name="code"
                  required
                  autoComplete="off"
                  autoCapitalize="characters"
                  placeholder="K7QM-4XD9"
                  className="font-mono tracking-widest uppercase"
                  aria-describedby={describedBy}
                />
              )}
            </Field>
            {error?.form === 'join' ? (
              <p role="alert" className="text-sm font-medium text-danger">
                {error.message}
              </p>
            ) : null}
            <Button type="submit" variant="secondary" loading={pending === 'join'}>
              Unirme
            </Button>
          </form>
        </Card>
      </div>

      <p className="text-center text-sm">
        <button
          className="inline-flex min-h-11 items-center px-2 text-fg-muted underline underline-offset-2"
          onClick={() => void logout()}
        >
          {es.auth.logout}
        </button>
      </p>
    </main>
  );
}
