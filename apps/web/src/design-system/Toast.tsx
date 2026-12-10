import { create } from 'zustand';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone: 'success' | 'error' | 'info';
}

interface ToastState {
  toasts: ToastMessage[];
  push: (toast: Omit<ToastMessage, 'id'>) => void;
  dismiss: (id: string) => void;
}

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  push: (toast) => {
    const id = `toast-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`;
    set((s) => ({ toasts: [...s.toasts, { ...toast, id }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 4500);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export function toastSuccess(title: string, description?: string) {
  useToastStore.getState().push({ title, description, tone: 'success' });
}

export function toastError(title: string, description?: string) {
  useToastStore.getState().push({ title, description, tone: 'error' });
}

export function toastInfo(title: string, description?: string) {
  useToastStore.getState().push({ title, description, tone: 'info' });
}

export function ToastViewport() {
  const { toasts, dismiss } = useToastStore();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-20 right-4 z-[60] flex max-w-sm flex-col gap-2 md:bottom-5"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`flex items-start gap-3 rounded-card border bg-surface p-3.5 shadow-lg transition-all duration-200 ${
            t.tone === 'success'
              ? 'border-success/40'
              : t.tone === 'error'
                ? 'border-danger/40'
                : 'border-primary/35'
          }`}
        >
          <div className="mt-0.5 shrink-0">
            {t.tone === 'success' ? (
              <CheckCircle2 className="h-5 w-5 text-success" />
            ) : t.tone === 'error' ? (
              <AlertCircle className="h-5 w-5 text-danger" />
            ) : (
              <Info className="h-5 w-5 text-primary" />
            )}
          </div>
          <div className="flex-1 text-sm">
            <p className="font-semibold text-ink">{t.title}</p>
            {t.description && <p className="mt-0.5 text-xs text-ink-muted">{t.description}</p>}
          </div>
          <button
            type="button"
            onClick={() => dismiss(t.id)}
            aria-label="Dismiss notification"
            className="rounded p-1 text-ink-muted hover:bg-surface-alt hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
