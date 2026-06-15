import { create } from 'zustand';
import { SessionInfo } from '@jude-tmux/shared';

interface SessionState {
  sessions: SessionInfo[];
  connectionHistory: { sessionId: string; sessionName: string; connectedAt: number }[];

  setSessions: (sessions: SessionInfo[]) => void;
  addSession: (session: SessionInfo) => void;
  removeSession: (sessionId: string) => void;
  getSession: (sessionId: string) => SessionInfo | undefined;
  updateSessionClientCount: (sessionId: string, clientCount: number) => void;
  addToHistory: (sessionId: string, sessionName: string) => void;
  getHistory: () => { sessionId: string; sessionName: string; connectedAt: number }[];
}

const HISTORY_STORAGE_KEY = 'tmux-client-connection-history';
const MAX_HISTORY = 50;

function loadHistory(): { sessionId: string; sessionName: string; connectedAt: number }[] {
  try {
    const data = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!data) return [];
    return JSON.parse(data);
  } catch {
    return [];
  }
}

function saveHistory(history: { sessionId: string; sessionName: string; connectedAt: number }[]): void {
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
  } catch {
    // ignore
  }
}

export const useSessionStore = create<SessionState>((set, get) => ({
  sessions: [],
  connectionHistory: loadHistory(),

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

  updateSessionClientCount: (sessionId, clientCount) => {
    set({
      sessions: get().sessions.map((s) =>
        s.id === sessionId ? { ...s, clientCount, attached: clientCount > 0 } : s
      ),
    });
  },

  addToHistory: (sessionId, sessionName) => {
    const history = get().connectionHistory;
    const newEntry = { sessionId, sessionName, connectedAt: Date.now() };
    // 去重：如果最后一条相同则不重复添加
    if (history.length > 0 && history[0].sessionId === sessionId) {
      return;
    }
    const updated = [newEntry, ...history].slice(0, MAX_HISTORY);
    set({ connectionHistory: updated });
    saveHistory(updated);
  },

  getHistory: () => {
    return get().connectionHistory;
  },
}));
