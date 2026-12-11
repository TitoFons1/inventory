import { cn } from '../../lib/cn';
import { ICON_KEYS, ICONS, type IconKey } from '../../lib/icons';

/** Rejilla de iconos (Lucide) como grupo de radio accesible. */
export function IconPicker({
  value,
  onChange,
  legend = 'Icono',
  keys = ICON_KEYS,
}: {
  value: IconKey;
  onChange: (key: IconKey) => void;
  legend?: string;
  keys?: readonly IconKey[];
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">{legend}</legend>
      <div className="grid max-h-56 grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1.5 overflow-y-auto rounded-2xl border border-border bg-surface-muted/50 p-2">
        {keys.map((key) => {
          const { icon: Icon, label } = ICONS[key];
          const checked = value === key;
          return (
            <label
              key={key}
              title={label}
              className={cn(
                'flex aspect-square cursor-pointer items-center justify-center rounded-xl border transition-[background-color,border-color,color,transform] duration-200 ease-out-quart',
                'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary',
                checked
                  ? 'scale-105 border-primary bg-primary text-primary-contrast shadow-raised'
                  : 'border-transparent text-fg-muted hover:border-border-strong hover:bg-surface hover:text-fg',
              )}
            >
              <input
                type="radio"
                name="icon"
                value={key}
                checked={checked}
                onChange={() => onChange(key)}
                className="sr-only"
                aria-label={label}
              />
              <Icon aria-hidden className="size-5" strokeWidth={checked ? 2.1 : 1.75} />
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
