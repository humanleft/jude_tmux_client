import { create } from 'zustand';
import { ClientMessage, ServerMessage } from '@jude-tmux/shared';
import { useSessionStore } from './sessionStore';
import { useTerminalStore } from './terminalStore';

type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';

// localStorage 持久化：保存最近连接的 session
const STORAGE_KEY = 'tmux-client-last-session';

interface LastSession {
  id: string;
  name: string;
  savedAt: number;
}

function saveLastSession(session: LastSession): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch {
    // localStorage 不可用时静默忽略
  }
}

function loadLastSession(): LastSession | null {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    if (!data) return null;
    return JSON.parse(data);
  } catch {
    return null;
  }
}

function clearLastSession(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

interface ConnectionState {
  status: ConnectionStatus;
  currentSessionId: string | null;
  ws: WebSocket | null;
  reconnectAttempts: number;
  lastError: string | null;
  latency: number | null;

  connect: () => void;
  disconnect: () => void;
  sendMessage: (message: ClientMessage) => void;
  handleMessage: (message: ServerMessage) => void;
  reconnect: () => void;
}

// 动态获取 WebSocket URL，支持从局域网其他设备访问
const WS_HOST = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
const WS_URL = `ws://${WS_HOST}:3000/ws`;

export const useConnectionStore = create<ConnectionState>((set, get) => ({
  status: 'disconnected',
  currentSessionId: null,
  ws: null,
  reconnectAttempts: 0,
  lastError: null,
  latency: null,

  connect: () => {
    const { status } = get();
    if (status === 'connecting' || status === 'connected') return;

    set({ status: 'connecting', lastError: null });
    console.log('[WS] Connecting to:', WS_URL);

    const ws = new WebSocket(WS_URL);

    ws.onopen = () => {
      console.log('[WS] Connection opened');
      set({ status: 'connected', ws, reconnectAttempts: 0 });
      // 启动延迟测试
      const pingInterval = setInterval(() => {
        const state = get();
        if (state.status === 'connected' && state.ws) {
          state.sendMessage({ type: 'ping', timestamp: Date.now() });
        }
      }, 2000);
      (ws as any)._pingInterval = pingInterval;
      // 自动扫描本地已有的 tmux sessions
      get().sendMessage({ type: 'refresh_tmux_sessions' });
      // 等一秒后再次刷新，确保 session 列表正确
      setTimeout(() => {
        const s = get().status;
        if (s === 'connected') {
          get().sendMessage({ type: 'refresh_tmux_sessions' });
        }
      }, 1000);
    };

    ws.onmessage = (event) => {
      try {
        const message: ServerMessage = JSON.parse(event.data);
        console.log('[WS] Message received:', message.type, message.type === 'output' ? `(${event.data.length} bytes)` : '');
        get().handleMessage(message);
      } catch (error) {
        console.error('[WS] Failed to parse message:', error);
      }
    };

    ws.onclose = (event) => {
      console.log('[WS] Connection closed:', event.code, event.reason);
      clearInterval((ws as any)._pingInterval);
      set({ status: 'disconnected', ws: null, currentSessionId: null, latency: null });

      if (!event.wasClean) {
        const { reconnectAttempts } = get();
        const delay = Math.min(1000 * Math.pow(2, reconnectAttempts), 30000);
        console.log('[WS] Reconnecting in', delay, 'ms');
        setTimeout(() => get().reconnect(), delay);
      }
    };

    ws.onerror = (event) => {
      console.error('[WS] Connection error:', event);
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

    // Debug logging
    console.log('[WS] Received:', message.type, message.type === 'output' ? `(${message.data.length} chars)` : '');

    switch (message.type) {
      case 'output':
        terminalStore.writeData(message.data);
        break;

      case 'pong':
        set({ latency: Date.now() - message.timestamp });
        break;

      case 'session_list':
        sessionStore.setSessions(message.sessions);
        // 自动连接上次使用的 session
        if (!get().currentSessionId) {
          const last = loadLastSession();
          if (last) {
            const match = message.sessions.find(
              (s) => s.id === last.id || s.name === last.name
            );
            if (match) {
              if (match.id.startsWith('tmux-')) {
                get().sendMessage({
                  type: 'attach_existing',
                  sessionName: match.name,
                  cols: 80,
                  rows: 24,
                });
              } else {
                get().sendMessage({
                  type: 'attach',
                  sessionId: match.id,
                  cols: 80,
                  rows: 24,
                });
              }
              clearLastSession(); // 只自动连接一次
            }
          }
        }
        break;

      case 'attached':
        set({ currentSessionId: message.sessionId });
        // 保存当前连接的 session 信息
        const attachedSession = sessionStore.getSession(message.sessionId);
        if (attachedSession) {
          saveLastSession({
            id: attachedSession.id,
            name: attachedSession.name,
            savedAt: Date.now(),
          });
          // 记录连接历史
          sessionStore.addToHistory(attachedSession.id, attachedSession.name);
        }
        if (message.snapshot) {
          terminalStore.clear();
          terminalStore.writeData(message.snapshot);
        }
        break;

      case 'detached':
        set({ currentSessionId: null });
        terminalStore.clear();
        clearLastSession();
        // 断开后刷新 session 列表，获取最新状态
        get().sendMessage({ type: 'refresh_tmux_sessions' });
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

      case 'client_joined':
      case 'client_left':
        // 更新 session 的 clientCount
        sessionStore.updateSessionClientCount(message.sessionId, message.clientCount);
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

// 暴露 store 到全局，方便浏览器调试
if (typeof window !== 'undefined') {
  (window as any).__store = useConnectionStore;
}
