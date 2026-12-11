import type { ReactNode } from 'react';
import { es } from '../../i18n/es';
import { Button } from './Button';
import { Dialog } from './Dialog';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  children?: ReactNode;
  confirmLabel: string;
  tone?: 'danger' | 'primary';
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  tone = 'danger',
  loading,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {es.common.cancel}
          </Button>
          <Button variant={tone} onClick={onConfirm} loading={loading ?? false}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children ? <div className="text-sm text-fg-muted">{children}</div> : null}
    </Dialog>
  );
}
