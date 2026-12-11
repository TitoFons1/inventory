import { useId } from 'react';
import { cn } from '../../lib/cn';

/** Interruptor al estilo iOS (`role="switch"`), con etiqueta y ayuda opcional. */
export function Switch({
  checked,
  onChange,
  label,
  hint,
  className,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  hint?: string;
  className?: string;
}) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  return (
    <div className={cn('flex min-h-11 items-center justify-between gap-4', className)}>
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
        {hint ? (
          <span id={hintId} className="mt-0.5 block text-xs font-normal text-fg-muted">
            {hint}
          </span>
        ) : null}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-describedby={hintId}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative inline-flex h-[1.9rem] w-[3.1rem] shrink-0 items-center rounded-full p-0.5 transition-colors duration-300',
          // Zona tactil de 44 px aunque el dibujo sea mas pequeño.
          'before:absolute before:-inset-x-1 before:-inset-y-2 before:content-[""]',
          checked ? 'bg-primary' : 'bg-border-strong',
        )}
      >
        <span
          aria-hidden
          className={cn(
            'size-[1.65rem] rounded-full bg-white shadow-[0_2px_6px_rgb(0_0_0/0.25)] transition-transform duration-500 ease-spring',
            checked ? 'translate-x-[1.2rem]' : 'translate-x-0',
          )}
        />
      </button>
    </div>
  );
}
