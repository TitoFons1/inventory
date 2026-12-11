import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { es } from '../../i18n/es';
import { cn } from '../../lib/cn';
import { Button } from './Button';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string | undefined;
  children: ReactNode;
  footer?: ReactNode;
  /** `lg` para formularios largos. */
  size?: 'md' | 'lg';
}

/**
 * Dialogo modal nativo (`<dialog>`): foco atrapado, Escape y fondo inerte gratis.
 * En movil se muestra como hoja inferior; en escritorio, como tarjeta centrada.
 * El contenido solo se monta mientras esta abierto, asi los formularios siempre empiezan limpios.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onClose={onClose}
      onClick={(event) => {
        // Pulsar fuera de la tarjeta (en el fondo) cierra.
        if (event.target === ref.current) onClose();
      }}
      className={cn(
        'fixed inset-x-0 bottom-0 top-auto m-0 max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-3xl border border-border bg-surface p-0 shadow-overlay',
        'md:inset-0 md:m-auto md:max-h-[88dvh] md:rounded-3xl',
        size === 'lg' ? 'md:max-w-2xl' : 'md:max-w-lg',
      )}
    >
      {open ? (
        <div className="flex flex-col gap-4 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:p-6">
          <span
            aria-hidden
            className="mx-auto -mt-2 -mb-1 h-1 w-10 rounded-full bg-border-strong md:hidden"
          />
          <header className="flex items-start justify-between gap-3">
            <div>
              <h2 id={titleId} className="text-xl font-semibold">
                {title}
              </h2>
              {description ? (
                <p id={descriptionId} className="mt-1 text-sm text-fg-muted">
                  {description}
                </p>
              ) : null}
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={onClose}
              aria-label={es.common.close}
              className="-mr-2 -mt-2 shrink-0"
            >
              <X aria-hidden className="size-5" />
            </Button>
          </header>
          {children}
          {footer ? <footer className="flex flex-wrap justify-end gap-2">{footer}</footer> : null}
        </div>
      ) : null}
    </dialog>
  );
}
