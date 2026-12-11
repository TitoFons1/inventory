import { useId, type ReactNode } from 'react';
import { cn } from '../../lib/cn';

export interface Segment<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
}

/**
 * Control segmentado al estilo iOS: grupo de radio nativo (teclado y lectores gratis) con una
 * «pastilla» que se desliza con muelle hasta la opcion elegida.
 */
export function SegmentedControl<T extends string>({
  legend,
  value,
  onChange,
  options,
  className,
  hideLegend = false,
}: {
  legend: string;
  /** La leyenda sigue existiendo para lectores de pantalla. */
  hideLegend?: boolean;
  value: T;
  onChange: (value: T) => void;
  options: readonly Segment<T>[];
  className?: string;
}) {
  const name = useId();
  const index = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  return (
    <fieldset className={className}>
      <legend className={hideLegend ? 'sr-only' : 'mb-2 text-sm font-semibold'}>{legend}</legend>
      <div className="relative grid auto-cols-fr grid-flow-col rounded-xl bg-surface-muted p-1">
        <span
          aria-hidden
          className="absolute top-1 bottom-1 left-1 rounded-[0.6rem] bg-surface shadow-raised ring-1 ring-border/60 transition-transform duration-500 ease-spring"
          style={{
            width: `calc((100% - 0.5rem) / ${options.length})`,
            transform: `translateX(${index * 100}%)`,
          }}
        />
        {options.map((option) => {
          const checked = option.value === value;
          return (
            <label
              key={option.value}
              className={cn(
                'relative flex min-h-11 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-[0.6rem] px-1 text-xs font-semibold transition-colors duration-200 select-none',
                'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary',
                checked ? 'text-fg' : 'text-fg-muted hover:text-fg',
              )}
            >
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={checked}
                onChange={() => onChange(option.value)}
                className="sr-only"
              />
              {option.icon ? (
                <span
                  aria-hidden
                  className={cn(
                    'transition-transform duration-500 ease-spring [&>svg]:size-4.5',
                    checked && 'scale-110 text-primary',
                  )}
                >
                  {option.icon}
                </span>
              ) : null}
              {option.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
