import { create } from 'zustand';

export type ToastTone = 'ok' | 'warn' | 'danger' | 'info';

export interface ToastItem {
  id: string;
  title: string;
  desc?: string;
  tone: ToastTone;
}

interface ToastState {
  items: ToastItem[];
  push: (title: string, opts?: { desc?: string; tone?: ToastTone }) => void;
  dismiss: (id: string) => void;
}

export const useToastStore = create<ToastState>((set) => ({
  items: [],
  push: (title, opts) => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    set((state) => ({ items: [...state.items, { id, title, tone: opts?.tone ?? 'info', desc: opts?.desc }] }));
    window.setTimeout(() => {
      set((state) => ({ items: state.items.filter((item) => item.id !== id) }));
    }, 3000);
  },
  dismiss: (id) => set((state) => ({ items: state.items.filter((item) => item.id !== id) })),
}));
