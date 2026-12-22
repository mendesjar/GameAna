import { useEffect, type ReactNode } from 'react';

interface ModalProps {
  open: boolean;
  onClose?: () => void;
  children: ReactNode;
  className?: string;
  panelClassName?: string;
  label?: string;
}

/** Sempre montado, para animar a entrada e a saída. */
export const Modal = ({ open, onClose, children, className = '', panelClassName = '', label }: ModalProps) => {
  useEffect(() => {
    if (!open || !onClose) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <div
      className={`modal ${open ? 'show' : ''} ${className}`}
      role="dialog"
      aria-modal="true"
      aria-label={label}
      aria-hidden={!open}
      onClick={(e) => e.target === e.currentTarget && onClose?.()}
    >
      <div className={`modal-panel ${panelClassName}`}>{children}</div>
    </div>
  );
};
