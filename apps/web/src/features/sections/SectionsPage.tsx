import {
  SECTION_COLORS,
  sectionSchema,
  type Section,
  type SectionColor,
  type SectionKind,
} from '@piso/shared';
import { ArrowDown, ArrowLeft, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Dialog } from '../../components/ui/Dialog';
import { Field, TextInput } from '../../components/ui/Field';
import { IconPicker } from '../../components/ui/IconPicker';
import { SectionIcon, sectionColorVar, Skeleton } from '../../components/ui/misc';
import { useInventory } from '../../hooks/queries';
import { useApiMutation } from '../../hooks/useApiMutation';
import { api } from '../../lib/api';
import { cn } from '../../lib/cn';
import { normalizeIconKey, type IconKey } from '../../lib/icons';

const COLOR_LABEL: Record<SectionColor, string> = {
  verde: 'Lima',
  azul: 'Azul',
  naranja: 'Naranja',
  violeta: 'Violeta',
  rosa: 'Rosa',
  turquesa: 'Turquesa',
  amarillo: 'Amarillo',
  rojo: 'Rojo',
  gris: 'Gris',
};

export function SectionsPage() {
  const inventory = useInventory();
  const [editing, setEditing] = useState<Section | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<Section | null>(null);

  const reorder = useApiMutation({
    mutationFn: (ids: string[]) => api.put('/api/v1/sections/order', null, { ids }),
  });
  const restore = useApiMutation({
    mutationFn: (id: string) => api.post(`/api/v1/sections/${id}/restore`, sectionSchema),
    success: (section) => `«${section.name}» recuperada`,
  });
  const remove = useApiMutation({
    mutationFn: (section: Section) => api.delete(`/api/v1/sections/${section.id}`, null),
    success: (_data, section) => ({
      message: `Sección «${section.name}» borrada`,
      undo: () => restore.mutate(section.id),
    }),
    onSuccess: () => setDeleting(null),
  });

  if (!inventory.data) {
    return (
      <div aria-busy="true" className="space-y-3">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  const sections = inventory.data.sections;
  const itemCount = (id: string) => inventory.data!.items.filter((i) => i.sectionId === id).length;

  const move = (index: number, delta: number) => {
    const ids = sections.map((s) => s.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(index + delta, 0, moved!);
    reorder.mutate(ids);
  };

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <Link
        to="/piso"
        className="flex min-h-11 items-center gap-1 text-sm text-fg-muted hover:text-fg"
      >
        <ArrowLeft aria-hidden className="size-4" /> Piso
      </Link>
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold">Secciones</h1>
          <p className="text-sm text-fg-muted">
            Las de inventario tienen artículos; las de gastos sirven para clasificar facturas y
            otros pagos.
          </p>
        </div>
        <Button onClick={() => setCreating(true)} className="shrink-0">
          <Plus aria-hidden className="size-4" /> Nueva
        </Button>
      </header>

      <ul className="stagger divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
        {sections.map((section, index) => (
          <li
            key={section.id}
            className="flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-surface-muted/60"
          >
            <SectionIcon icon={section.icon} color={section.color} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{section.name}</p>
              <p className="text-xs text-fg-muted">
                {section.kind === 'inventory'
                  ? `Inventario · ${itemCount(section.id)} artículos`
                  : 'Solo gastos'}
              </p>
            </div>
            <div className="flex items-center">
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Subir ${section.name}`}
                disabled={index === 0 || reorder.isPending}
                onClick={() => move(index, -1)}
              >
                <ArrowUp aria-hidden className="size-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Bajar ${section.name}`}
                disabled={index === sections.length - 1 || reorder.isPending}
                onClick={() => move(index, 1)}
              >
                <ArrowDown aria-hidden className="size-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Editar ${section.name}`}
                onClick={() => setEditing(section)}
              >
                <Pencil aria-hidden className="size-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Borrar ${section.name}`}
                className="text-danger"
                onClick={() => setDeleting(section)}
              >
                <Trash2 aria-hidden className="size-4" />
              </Button>
            </div>
          </li>
        ))}
      </ul>

      <SectionDialog
        open={creating || editing !== null}
        section={editing}
        onClose={() => {
          setCreating(false);
          setEditing(null);
        }}
      />

      <ConfirmDialog
        open={deleting !== null}
        title={`¿Borrar «${deleting?.name ?? ''}»?`}
        confirmLabel="Borrar sección"
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting)}
        onClose={() => setDeleting(null)}
      >
        {deleting && itemCount(deleting.id) > 0
          ? `También se borrarán sus ${itemCount(deleting.id)} artículos. `
          : ''}
        Los gastos apuntados en esta sección se conservan. Podrás deshacerlo durante unos segundos.
      </ConfirmDialog>
    </div>
  );
}

function SectionDialog({
  open,
  section,
  onClose,
}: {
  open: boolean;
  section: Section | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onClose={onClose} title={section ? 'Editar sección' : 'Nueva sección'}>
      <SectionForm key={section?.id ?? 'nueva'} section={section} onDone={onClose} />
    </Dialog>
  );
}

function SectionForm({ section, onDone }: { section: Section | null; onDone: () => void }) {
  const [name, setName] = useState(section?.name ?? '');
  const [icon, setIcon] = useState<IconKey>(normalizeIconKey(section?.icon));
  const [color, setColor] = useState<SectionColor>(section?.color ?? 'azul');
  const [kind, setKind] = useState<SectionKind>(section?.kind ?? 'inventory');
  const [error, setError] = useState<string | null>(null);

  const save = useApiMutation({
    mutationFn: (body: { name: string; icon: string; color: SectionColor; kind: SectionKind }) =>
      section
        ? api.patch(`/api/v1/sections/${section.id}`, sectionSchema, body)
        : api.post('/api/v1/sections', sectionSchema, body),
    success: (saved) => (section ? 'Sección guardada' : `Sección «${saved.name}» creada`),
    onSuccess: onDone,
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return setError('Escribe un nombre');
    setError(null);
    save.mutate({ name: name.trim(), icon, color, kind });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface-muted p-3">
        <SectionIcon key={icon} icon={icon} color={color} className="animate-pop size-11" />
        <span className="font-display text-lg font-semibold">{name || 'Nombre de la sección'}</span>
      </div>

      <Field label="Nombre" error={error}>
        {({ id, describedBy, invalid }) => (
          <TextInput
            id={id}
            value={name}
            maxLength={40}
            onChange={(event) => setName(event.target.value)}
            invalid={invalid}
            aria-describedby={describedBy}
          />
        )}
      </Field>

      <IconPicker value={icon} onChange={setIcon} />

      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Color</legend>
        <div className="flex flex-wrap gap-2">
          {SECTION_COLORS.map((value) => (
            <label
              key={value}
              title={COLOR_LABEL[value]}
              className={cn(
                'flex size-10 cursor-pointer items-center justify-center rounded-full border-2 transition-[border-color,transform] duration-200 hover:scale-110',
                color === value ? 'scale-110 border-fg' : 'border-transparent',
              )}
            >
              <input
                type="radio"
                name="color"
                value={value}
                checked={color === value}
                onChange={() => setColor(value)}
                className="sr-only"
                aria-label={COLOR_LABEL[value]}
              />
              <span
                aria-hidden
                className="size-7 rounded-full"
                style={{ backgroundColor: sectionColorVar(value) }}
              />
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Tipo</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {(
            [
              ['inventory', 'Inventario', 'Tiene artículos y sale en la lista de la compra'],
              ['expenses', 'Solo gastos', 'Para clasificar facturas y otros pagos'],
            ] as const
          ).map(([value, label, hint]) => (
            <label
              key={value}
              className={cn(
                'flex cursor-pointer flex-col rounded-lg border p-3 text-sm',
                kind === value ? 'border-primary bg-primary/10' : 'border-border-strong',
              )}
            >
              <span className="flex items-center gap-2 font-medium">
                <input
                  type="radio"
                  name="kind"
                  value={value}
                  checked={kind === value}
                  onChange={() => setKind(value)}
                  className="accent-[var(--primary)]"
                />
                {label}
              </span>
              <span className="mt-1 text-xs text-fg-muted">{hint}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex justify-end">
        <Button type="submit" loading={save.isPending}>
          {section ? 'Guardar' : 'Crear sección'}
        </Button>
      </div>
    </form>
  );
}
