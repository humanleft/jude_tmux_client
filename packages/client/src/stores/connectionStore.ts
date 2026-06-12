import { create } from 'zustand';
import { ClientMessage, ServerMessage, SessionInfo } from '@jude-tmux/shared';
import { useSessionStore } from './sessionStore';
import { useTerminalStore } from './terminalStore';

type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';

interface ConnectionState {
  status: ConnectionStatus;
  currentSessionId: string | null;
  ws: WebSocket | null;
  reconnectAttempts: number;
  lastError: string | null;

  connect: () => void;
  disconnect: () => void;
  sendMessage: (message: ClientMessage) => void;
  handleMessage: (message: ServerMessage) => void;
  reconnect: () => void;
}

const WS_URL = `ws://${window.location.host}/ws`;

export const useConnectionStore = create<ConnectionState>((set, get) => ({
  status: 'disconnected',
  currentSessionId: null,
  ws: null,
  reconnectAttempts: 0,
  lastError: null,

  connect: () => {
    const { status } = get();
    if (status === 'connecting' || status === 'connected') return;

    set({ status: 'connecting', lastError: null });

    const ws = new WebSocket(WS_URL);

    ws.onopen = () => {
      set({ status: 'connected', ws, reconnectAttempts: 0 });
      get().sendMessage({ type: 'list_sessions' });
    };

    ws.onmessage = (event) => {
      try {
        const message: ServerMessage = JSON.parse(event.data);
        get().handleMessage(message);
      } catch (error) {
        console.error('Failed to parse message:', error);
      }
    };

    ws.onclose = (event) => {
      set({ status: 'disconnected', ws: null, currentSessionId: null });

      if (!event.wasClean) {
        const { reconnectAttempts } = get();
        const delay = Math.min(1000 * Math.pow(2, reconnectAttempts), 30000);
        setTimeout(() => get().reconnect(), delay);
      }
    };

    ws.onerror = () => {
      set({ lastError: 'WebSocket error', status: 'disconnected' });
    };

    set({ ws });
  },

  disconnect: () => {
    const { ws, currentSessionId } = get();

    if (currentSessionId) {
      get().sendMessage({ type: 'detach', sessionId: currentSessionId });
    }

    if (ws) {
      ws.close(1000, 'User disconnect');
    }

    set({ status: 'disconnected', ws: null, currentSessionId: null });
  },

  sendMessage: (message) => {
    const { ws, status } = get();
    if (status === 'connected' && ws) {
      ws.send(JSON.stringify(message));
    }
  },

  handleMessage: (message) => {
    const terminalStore = useTerminalStore.getState();
    const sessionStore = useSessionStore.getState();

    switch (message.type) {
      case 'output':
        terminalStore.writeData(message.data);
        break;

      case 'session_list':
        sessionStore.setSessions(message.sessions);
        break;

      case 'attached':
        set({ currentSessionId: message.sessionId });
        if (message.snapshot) {
          terminalStore.clear();
          terminalStore.writeData(message.snapshot);
        }
        break;

      case 'detached':
        set({ currentSessionId: null });
        terminalStore.clear();
        break;

      case 'session_created':
        sessionStore.addSession(message.session);
        break;

      case 'session_killed':
        sessionStore.removeSession(message.sessionId);
        if (get().currentSessionId === message.sessionId) {
          set({ currentSessionId: null });
          terminalStore.clear();
        }
        break;

      case 'error':
        console.error('Server error:', message);
        set({ lastError: message.message });
        break;
    }
  },

  reconnect: () => {
    set((state) => ({
      reconnectAttempts: state.reconnectAttempts + 1,
      status: 'reconnecting',
    }));
    get().connect();
  },
}));
