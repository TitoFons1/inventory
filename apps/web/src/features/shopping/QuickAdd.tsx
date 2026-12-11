import { itemSchema, normalizeName, type Inventory, type Item } from '@piso/shared';
import { Plus } from 'lucide-react';
import { useId, useMemo, useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { Select, TextInput } from '../../components/ui/Field';
import { useToast } from '../../components/ui/Toast';
import { useApiMutation } from '../../hooks/useApiMutation';
import { api } from '../../lib/api';
import { useItemActions } from '../inventory/itemActions';

const LAST_SECTION_KEY = 'piso-last-section';

function rememberedSection(inventory: Inventory): string {
  const sections = inventory.sections.filter((s) => s.kind === 'inventory');
  try {
    const stored = localStorage.getItem(LAST_SECTION_KEY);
    if (stored && sections.some((s) => s.id === stored)) return stored;
  } catch {
    /* sin almacenamiento */
  }
  return sections[0]?.id ?? '';
}

/**
 * Añadir escribiendo: sugiere lo que ya esta en el inventario (un toque lo pone en la lista) y,
 * si es nuevo, lo crea en la seccion elegida (se recuerda la ultima).
 */
export function QuickAdd({ inventory }: { inventory: Inventory }) {
  const toast = useToast();
  const actions = useItemActions();
  const inputId = useId();
  const [text, setText] = useState('');
  const [sectionId, setSectionId] = useState(() => rememberedSection(inventory));
  const inventorySections = inventory.sections.filter((s) => s.kind === 'inventory');
  const currentSection = inventorySections.some((s) => s.id === sectionId)
    ? sectionId
    : (inventorySections[0]?.id ?? '');

  const query = normalizeName(text);
  const { matches, exact } = useMemo(() => {
    if (!query) return { matches: [] as Item[], exact: undefined };
    const all = inventory.items.filter((item) => normalizeName(item.name).includes(query));
    all.sort(
      (a, b) =>
        Number(normalizeName(b.name).startsWith(query)) -
          Number(normalizeName(a.name).startsWith(query)) || a.name.localeCompare(b.name, 'es'),
    );
    return {
      matches: all.slice(0, 6),
      exact: inventory.items.find((item) => normalizeName(item.name) === query),
    };
  }, [inventory.items, query]);

  const create = useApiMutation({
    mutationFn: (input: { name: string; sectionId: string }) =>
      api.post('/api/v1/items', itemSchema, { ...input, status: 'out' }),
    success: (item) => `«${item.name}» añadido a la lista`,
    onSuccess: () => setText(''),
  });

  const addExisting = (item: Item) => {
    if (!item.onList) actions.setOnList(item, true);
    toast(
      item.onList ? `«${item.name}» ya estaba en la lista` : `«${item.name}» añadido a la lista`,
    );
    setText('');
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const name = text.trim();
    if (!name) return;
    if (exact) return addExisting(exact);
    if (!currentSection) {
      toast('Crea antes una sección de inventario', { tone: 'error' });
      return;
    }
    try {
      localStorage.setItem(LAST_SECTION_KEY, currentSection);
    } catch {
      /* sin almacenamiento */
    }
    create.mutate({ name, sectionId: currentSection });
  };

  const sectionName = (id: string) => inventory.sections.find((s) => s.id === id)?.name ?? '';

  return (
    <form
      onSubmit={submit}
      className="flex flex-col gap-2"
      role="search"
      aria-label="Añadir a la lista"
    >
      <label htmlFor={inputId} className="sr-only">
        Añadir a la lista
      </label>
      <div className="flex gap-2">
        <TextInput
          id={inputId}
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Añadir… (leche, lejía, papel…)"
          autoComplete="off"
          enterKeyHint="done"
          maxLength={60}
          className="flex-1"
        />
        <Button type="submit" size="icon" aria-label="Añadir" loading={create.isPending}>
          <Plus aria-hidden className="size-5" />
        </Button>
      </div>

      {query ? (
        <div className="rounded-2xl border border-border bg-surface p-2 shadow-card transition-shadow focus-within:shadow-raised">
          {matches.length > 0 ? (
            <ul aria-label="Sugerencias del inventario" className="flex flex-col">
              {matches.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => addExisting(item)}
                    className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-sm hover:bg-surface-muted"
                  >
                    <Plus aria-hidden className="size-4 text-primary" />
                    <span className="flex-1 font-medium">{item.name}</span>
                    <span className="text-xs text-fg-muted">
                      {item.onList ? 'ya en la lista' : sectionName(item.sectionId)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {!exact ? (
            <div className="flex flex-wrap items-center gap-2 px-2 py-1.5 text-sm">
              <span>
                Nuevo: <strong>«{text.trim()}»</strong> en
              </span>
              <Select
                aria-label="Sección del artículo nuevo"
                value={currentSection}
                onChange={(event) => setSectionId(event.target.value)}
                className="min-h-9 w-auto flex-1 md:flex-none pointer-coarse:min-h-11"
              >
                {inventorySections.map((section) => (
                  <option key={section.id} value={section.id}>
                    {section.name}
                  </option>
                ))}
              </Select>
              <Button type="submit" size="sm" loading={create.isPending}>
                Crear y añadir
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </form>
  );
}
