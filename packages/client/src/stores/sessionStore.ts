import { create } from 'zustand';
import { SessionInfo } from '@jude-tmux/shared';

interface SessionState {
  sessions: SessionInfo[];

  setSessions: (sessions: SessionInfo[]) => void;
  addSession: (session: SessionInfo) => void;
  removeSession: (sessionId: string) => void;
  getSession: (sessionId: string) => SessionInfo | undefined;
}

export const useSessionStore = create<SessionState>((set, get) => ({
  sessions: [],

  setSessions: (sessions) => set({ sessions }),

  addSession: (session) => {
    const { sessions } = get();
    if (!sessions.find((s) => s.id === session.id)) {
      set({ sessions: [...sessions, session] });
    }
  },

  removeSession: (sessionId) => {
    set({ sessions: get().sessions.filter((s) => s.id !== sessionId) });
  },

  getSession: (sessionId) => {
    return get().sessions.find((s) => s.id === sessionId);
  },
}));
