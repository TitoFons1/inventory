import { useQueryClient } from '@tanstack/react-query';
import { formatJoinCode, householdSchema, meSchema, type Member } from '@piso/shared';
import {
  ChevronRight,
  Copy,
  LayoutList,
  LogOut,
  Receipt,
  RefreshCw,
  Moon,
  MoonStar,
  Share2,
  SunMedium,
  SunMoon,
  UserMinus,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Signature } from '../../components/Signature';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Field, TextInput } from '../../components/ui/Field';
import { Badge, Card, SectionTitle, Skeleton } from '../../components/ui/misc';
import { SegmentedControl, type Segment } from '../../components/ui/SegmentedControl';
import { Switch } from '../../components/ui/Switch';
import { useToast } from '../../components/ui/Toast';
import { useHousehold, useMe } from '../../hooks/queries';
import { useApiMutation } from '../../hooks/useApiMutation';
import { es } from '../../i18n/es';
import { api } from '../../lib/api';
import { keys } from '../../lib/query';
import {
  applyAutoNight,
  applyTheme,
  NIGHT_END,
  NIGHT_START,
  storedAutoNight,
  storedTheme,
  type Theme,
} from '../../lib/theme';
import { useLogout } from '../auth/useLogout';

const THEME_OPTIONS: readonly Segment<Theme>[] = [
  { value: 'system', label: 'Sistema', icon: <SunMoon /> },
  { value: 'light', label: 'Claro', icon: <SunMedium /> },
  { value: 'dark', label: 'Oscuro', icon: <Moon /> },
  { value: 'night', label: 'Noche', icon: <MoonStar /> },
];

export function HouseholdPage() {
  const me = useMe();
  const household = useHousehold();
  const toast = useToast();
  const client = useQueryClient();
  const logout = useLogout();
  const [confirm, setConfirm] = useState<'leave' | 'code' | Member | null>(null);
  const [theme, setTheme] = useState<Theme>(storedTheme);
  const [autoNight, setAutoNight] = useState(storedAutoNight);

  const regenerate = useApiMutation({
    mutationFn: () => api.post('/api/v1/household/code', householdSchema),
    success: 'Código nuevo creado: el anterior ya no sirve',
    onSuccess: () => setConfirm(null),
  });
  const removeMember = useApiMutation({
    mutationFn: (member: Member) =>
      api.delete(`/api/v1/household/members/${member.userId}`, householdSchema),
    success: (_data, member) => `${member.name} ya no está en el piso`,
    onSuccess: () => setConfirm(null),
  });
  const leave = useApiMutation({
    mutationFn: () => api.post('/api/v1/household/leave', null),
    invalidate: [keys.me],
    onSuccess: async () => {
      setConfirm(null);
      client.removeQueries({ predicate: (query) => query.queryKey[0] !== 'me' });
      await client.invalidateQueries({ queryKey: keys.me });
    },
  });

  if (!household.data || !me.data) {
    return (
      <div aria-busy="true" className="space-y-3">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  const data = household.data;
  const myId = me.data.user.id;
  const isOwner = data.members.some((m) => m.userId === myId && m.role === 'owner' && !m.leftAt);
  const active = data.members.filter((m) => !m.leftAt);
  const former = data.members.filter((m) => m.leftAt);
  const code = formatJoinCode(data.joinCode);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      toast('Código copiado');
    } catch {
      toast(`Código: ${code}`);
    }
  };
  const shareCode = async () => {
    const text = `Únete a «${data.name}» en ${es.appName}: entra en ${window.location.origin}, crea tu cuenta y usa el código ${code}`;
    try {
      await navigator.share({ title: es.appName, text });
    } catch {
      /* cancelado */
    }
  };

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <h1 className="text-3xl font-semibold">Piso</h1>

      <Card>
        <HouseholdName name={data.name} />
      </Card>

      <Card className="flex flex-col gap-3">
        <SectionTitle>Quién vive aquí</SectionTitle>
        <ul className="flex flex-col divide-y divide-border">
          {active.map((member) => (
            <li key={member.userId} className="flex min-h-12 items-center gap-3 py-1.5">
              <span
                aria-hidden
                className="flex size-9 items-center justify-center rounded-full bg-primary/15 font-semibold text-primary"
              >
                {member.name.charAt(0).toUpperCase()}
              </span>
              <span className="flex-1 font-medium">
                {member.name}
                {member.userId === myId ? (
                  <span className="font-normal text-fg-muted"> ({es.common.you})</span>
                ) : null}
              </span>
              {member.role === 'owner' ? <Badge tone="primary">Creó el piso</Badge> : null}
              {isOwner && member.userId !== myId ? (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Quitar a ${member.name} del piso`}
                  onClick={() => setConfirm(member)}
                >
                  <UserMinus aria-hidden className="size-4" />
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
        {former.length > 0 ? (
          <p className="text-xs text-fg-muted">
            Vivieron aquí: {former.map((m) => m.name).join(', ')} (sus gastos se conservan).
          </p>
        ) : null}

        <div className="rounded-xl bg-surface-muted p-3">
          <p className="text-sm font-medium">Código para unirse</p>
          <p className="my-1 font-mono text-2xl font-semibold tracking-[0.2em]">{code}</p>
          <p className="text-xs text-fg-muted">
            Quien lo tenga puede entrar al piso y verlo y editarlo todo. Compártelo solo con quien
            vive contigo.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => void copyCode()}>
              <Copy aria-hidden className="size-4" /> {es.common.copy}
            </Button>
            {'share' in navigator ? (
              <Button variant="secondary" size="sm" onClick={() => void shareCode()}>
                <Share2 aria-hidden className="size-4" /> Compartir
              </Button>
            ) : null}
            {isOwner ? (
              <Button variant="ghost" size="sm" onClick={() => setConfirm('code')}>
                <RefreshCw aria-hidden className="size-4" /> Cambiar código
              </Button>
            ) : null}
          </div>
        </div>
      </Card>

      <Card className="p-0">
        <nav aria-label="Ajustes del piso" className="flex flex-col divide-y divide-border">
          <LinkRow to="/piso/secciones" icon={<LayoutList aria-hidden className="size-5" />}>
            Secciones
          </LinkRow>
          <LinkRow to="/gastos/facturas" icon={<Receipt aria-hidden className="size-5" />}>
            Facturas fijas
          </LinkRow>
        </nav>
      </Card>

      <Card className="flex flex-col gap-3">
        <SectionTitle>Tu cuenta</SectionTitle>
        <ProfileName name={me.data.user.name} />
        <p className="text-sm text-fg-muted">{me.data.user.email}</p>
        <div className="flex flex-col gap-3 border-t border-border pt-3">
          <SegmentedControl
            legend="Apariencia"
            value={theme}
            onChange={(value) => {
              setTheme(value);
              applyTheme(value);
            }}
            options={THEME_OPTIONS}
          />
          <Switch
            label="Modo noche automático"
            hint={`De ${NIGHT_START}:00 a ${NIGHT_END}:00 se pasa solo al modo noche.`}
            checked={autoNight}
            onChange={(value) => {
              setAutoNight(value);
              applyAutoNight(value);
            }}
          />
        </div>
        <div className="flex flex-wrap gap-2 border-t border-border pt-3">
          <Button variant="secondary" onClick={() => void logout()}>
            <LogOut aria-hidden className="size-4" /> {es.auth.logout}
          </Button>
          <Button variant="ghost" className="text-danger" onClick={() => setConfirm('leave')}>
            Salir del piso
          </Button>
        </div>
      </Card>

      <Signature className="mt-6 mb-2" />

      <ConfirmDialog
        open={confirm === 'leave'}
        title="¿Salir del piso?"
        confirmLabel="Salir del piso"
        loading={leave.isPending}
        onConfirm={() => leave.mutate()}
        onClose={() => setConfirm(null)}
      >
        Dejarás de ver la lista, el inventario y los gastos. Tus gastos y tu saldo se quedan en el
        piso y podrás volver con el código.
      </ConfirmDialog>
      <ConfirmDialog
        open={confirm === 'code'}
        title="¿Cambiar el código?"
        confirmLabel="Cambiar código"
        tone="primary"
        loading={regenerate.isPending}
        onConfirm={() => regenerate.mutate()}
        onClose={() => setConfirm(null)}
      >
        El código actual dejará de funcionar. Quien ya vive en el piso no se ve afectado.
      </ConfirmDialog>
      <ConfirmDialog
        open={typeof confirm === 'object' && confirm !== null}
        title={`¿Quitar a ${typeof confirm === 'object' && confirm ? confirm.name : ''}?`}
        confirmLabel="Quitar del piso"
        loading={removeMember.isPending}
        onConfirm={() => typeof confirm === 'object' && confirm && removeMember.mutate(confirm)}
        onClose={() => setConfirm(null)}
      >
        Dejará de ver el piso. Sus gastos y su saldo se conservan. Cambia el código si no quieres
        que pueda volver a entrar.
      </ConfirmDialog>
    </div>
  );
}

function LinkRow({ to, icon, children }: { to: string; icon: React.ReactNode; children: string }) {
  return (
    <Link to={to} className="flex min-h-13 items-center gap-3 px-4 py-3 hover:bg-surface-muted">
      <span className="text-fg-muted">{icon}</span>
      <span className="flex-1 font-medium">{children}</span>
      <ChevronRight aria-hidden className="size-4 text-fg-muted" />
    </Link>
  );
}

/** Renombrar con un campo y un boton (sin modo edicion aparte). */
function InlineRename({
  label,
  initial,
  onSave,
  pending,
}: {
  label: string;
  initial: string;
  onSave: (name: string) => void;
  pending: boolean;
}) {
  const [value, setValue] = useState(initial);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (value.trim() && value.trim() !== initial) onSave(value.trim());
  };
  return (
    <form onSubmit={submit} className="flex items-end gap-2">
      <Field label={label} className="flex-1">
        {({ id }) => (
          <TextInput
            id={id}
            value={value}
            maxLength={60}
            onChange={(e) => setValue(e.target.value)}
          />
        )}
      </Field>
      <Button
        type="submit"
        variant="secondary"
        loading={pending}
        disabled={!value.trim() || value.trim() === initial}
      >
        {es.common.save}
      </Button>
    </form>
  );
}

function HouseholdName({ name }: { name: string }) {
  const rename = useApiMutation({
    mutationFn: (value: string) => api.patch('/api/v1/household', householdSchema, { name: value }),
    success: 'Nombre del piso guardado',
  });
  return (
    <InlineRename
      key={name}
      label="Nombre del piso"
      initial={name}
      onSave={(value) => rename.mutate(value)}
      pending={rename.isPending}
    />
  );
}

function ProfileName({ name }: { name: string }) {
  const rename = useApiMutation({
    mutationFn: (value: string) => api.patch('/api/v1/me', meSchema, { name: value }),
    invalidate: [keys.me, keys.household],
    success: 'Nombre guardado',
  });
  return (
    <InlineRename
      key={name}
      label="Tu nombre"
      initial={name}
      onSave={(value) => rename.mutate(value)}
      pending={rename.isPending}
    />
  );
}
