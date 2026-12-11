import type { HTMLAttributes, ReactNode } from 'react';
import type { SectionColor } from '@piso/shared';
import { cn } from '../../lib/cn';
import { AppIcon, type IconKey } from '../../lib/icons';

export const sectionColorVar = (color: SectionColor | string) => `var(--section-${color})`;

/** Icono de la seccion sobre un fondo de su color (el color nunca es el unico indicador). */
export function SectionIcon({
  icon,
  color,
  className,
  fallback,
}: {
  icon: string;
  color: SectionColor | string;
  className?: string;
  fallback?: IconKey;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex size-8 shrink-0 items-center justify-center rounded-[0.6rem] ring-1 ring-inset',
        className,
      )}
      style={{
        backgroundColor: `color-mix(in srgb, ${sectionColorVar(color)} 13%, transparent)`,
        color: sectionColorVar(color),
        ['--tw-ring-color' as string]: `color-mix(in srgb, ${sectionColorVar(color)} 22%, transparent)`,
      }}
    >
      <AppIcon name={icon} fallback={fallback} className="size-[58%]" />
    </span>
  );
}

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode;
  tone?: 'neutral' | 'primary' | 'danger' | 'warning' | 'success';
  className?: string;
}) {
  const tones = {
    neutral: 'bg-surface-muted text-fg-muted',
    primary: 'bg-primary/15 text-primary',
    danger: 'bg-danger/15 text-danger',
    warning: 'bg-warning/15 text-warning',
    success: 'bg-success/15 text-success',
  } as const;
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function EmptyState({
  title,
  children,
  action,
  icon,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  /** Icono Lucide opcional para acompañar el mensaje. */
  icon?: ReactNode;
}) {
  return (
    <div className="page-enter flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border-strong bg-surface/60 px-6 py-12 text-center">
      {icon ? (
        <span
          aria-hidden
          className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/15 [&>svg]:size-7"
        >
          {icon}
        </span>
      ) : null}
      <p className="font-display text-lg font-semibold">{title}</p>
      {children ? <p className="max-w-sm text-sm text-fg-muted">{children}</p> : null}
      {action}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('skeleton', className)} />;
}

export function Card({ className, children, ...props }: HTMLAttributes<HTMLElement>) {
  return (
    <section
      className={cn(
        'rounded-2xl border border-border bg-surface p-4 shadow-card transition-shadow duration-300',
        className,
      )}
      {...props}
    >
      {children}
    </section>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2 flex items-center justify-between gap-2">
      <h2 className="font-sans text-xs font-semibold uppercase tracking-[0.08em] text-fg-muted">
        {children}
      </h2>
      {action}
    </div>
  );
}
