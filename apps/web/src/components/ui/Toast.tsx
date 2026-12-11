import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { CircleAlert, CircleCheck, X } from 'lucide-react';
import { es } from '../../i18n/es';
import { Button } from './Button';

interface ToastOptions {
  /** Boton de accion (p. ej. Deshacer). */
  action?: { label: string; onClick: () => void };
  tone?: 'default' | 'error';
  /** Milisegundos antes de ocultarse. Deshacer necesita tiempo: 8 s. */
  duration?: number;
}

interface ToastItem extends ToastOptions {
  id: number;
  message: string;
}

type ToastFn = (message: string, options?: ToastOptions) => void;

const ToastContext = createContext<ToastFn>(() => {});

export function useToast(): ToastFn {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const counter = useRef(0);

  const dismiss = useCallback((id: number) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback<ToastFn>(
    (message, options = {}) => {
      const id = ++counter.current;
      setItems((current) => [...current.slice(-2), { id, message, ...options }]);
      const duration = options.duration ?? (options.action ? 8000 : 4500);
      window.setTimeout(() => dismiss(id), duration);
    },
    [dismiss],
  );

  const value = useMemo(() => toast, [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4 md:bottom-6"
      >
        {items.map((item) => (
          <div
            key={item.id}
            role={item.tone === 'error' ? 'alert' : 'status'}
            className={
              'toast-enter pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl border py-1.5 pr-1.5 pl-3.5 text-sm font-medium shadow-overlay backdrop-blur-md ' +
              (item.tone === 'error'
                ? 'border-danger/40 bg-surface/95 text-danger'
                : 'border-border bg-surface/95 text-fg')
            }
          >
            {item.tone === 'error' ? (
              <CircleAlert aria-hidden className="size-4.5 shrink-0" />
            ) : (
              <CircleCheck aria-hidden className="size-4.5 shrink-0 text-success" />
            )}
            <span className="flex-1">{item.message}</span>
            {item.action ? (
              <Button
                variant="ghost"
                size="sm"
                className="font-semibold text-primary"
                onClick={() => {
                  item.action?.onClick();
                  dismiss(item.id);
                }}
              >
                {item.action.label}
              </Button>
            ) : null}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => dismiss(item.id)}
              aria-label={es.common.close}
              className="size-11 shrink-0 px-0 text-fg-muted"
            >
              <X aria-hidden className="size-4" />
            </Button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
