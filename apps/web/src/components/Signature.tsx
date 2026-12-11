import { cn } from '../lib/cn';

export const AUTHOR = 'Roberto Latino';

/** Monograma «RL» de la firma. Hereda el color del texto. */
export function Monogram({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={className} fill="none">
      <rect
        x="1.5"
        y="1.5"
        width="45"
        height="45"
        rx="13"
        stroke="currentColor"
        strokeWidth="2.5"
        opacity="0.9"
      />
      {/* R */}
      <path
        d="M12 34V14h7.5a5.5 5.5 0 0 1 0 11H12m7 0 6 9"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* L */}
      <path
        d="M29 14v20h8"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Firma discreta del autor. Solo se muestra al final de «Piso» (ajustes): ni en la navegacion ni
 * en el acceso, para no competir con el contenido.
 */
export function Signature({ className }: { className?: string }) {
  return (
    <p
      className={cn(
        'flex items-center justify-center gap-1.5 text-[0.68rem] font-medium text-fg-muted/70',
        className,
      )}
    >
      <Monogram className="size-3.5 shrink-0 opacity-80" />
      <span>
        Diseño y desarrollo · <span className="text-fg-muted">{AUTHOR}</span>
      </span>
    </p>
  );
}
