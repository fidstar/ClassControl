import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Announcement } from './types';

const uid = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
const now = () => new Date().toISOString();

interface AnnouncementState {
  items: Announcement[];
  addAnnouncement: (data: Omit<Announcement, 'id' | 'createdAt' | 'updatedAt' | 'readBy'>) => Announcement;
  updateAnnouncement: (id: string, patch: Partial<Omit<Announcement, 'id' | 'createdAt'>>) => void;
  removeAnnouncement: (id: string) => void;
  markRead: (id: string, studentId: string) => void;
}

export const useAnnouncementStore = create<AnnouncementState>()(
  persist(
    (set) => ({
      items: [],
      addAnnouncement: (data) => {
        const item: Announcement = {
          ...data,
          id: uid('ann'),
          createdAt: now(),
          updatedAt: now(),
          readBy: [],
        };
        set((state) => ({ items: [item, ...state.items] }));
        return item;
      },
      updateAnnouncement: (id, patch) =>
        set((state) => ({
          items: state.items.map((item) =>
            item.id === id ? { ...item, ...patch, updatedAt: now() } : item,
          ),
        })),
      removeAnnouncement: (id) =>
        set((state) => ({ items: state.items.filter((item) => item.id !== id) })),
      markRead: (id, studentId) =>
        set((state) => ({
          items: state.items.map((item) =>
            item.id === id && !item.readBy.includes(studentId)
              ? { ...item, readBy: [...item.readBy, studentId] }
              : item,
          ),
        })),
    }),
    {
      name: 'classcontrol.announcements.v2',
      version: 1,
      migrate: (state) => state as never,
    },
  ),
);
