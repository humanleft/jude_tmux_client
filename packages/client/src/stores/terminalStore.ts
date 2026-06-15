import { create } from 'zustand';
import { Terminal as XTerm } from '@xterm/xterm';

interface TerminalState {
  xterm: XTerm | null;
  pendingOutput: string | null;

  initTerminal: (xterm: XTerm) => void;
  writeData: (data: string) => void;
  clear: () => void;
  dispose: () => void;
}

export const useTerminalStore = create<TerminalState>((set, get) => ({
  xterm: null,
  pendingOutput: null,

  initTerminal: (xterm) => {
    set({ xterm });

    // 写入缓存的数据
    const { pendingOutput } = get();
    if (pendingOutput) {
      xterm.write(pendingOutput);
      set({ pendingOutput: null });
    }
  },

  writeData: (data) => {
    const { xterm } = get();
    console.log('[Terminal] writeData called, xterm:', !!xterm, 'data length:', data.length);
    if (xterm) {
      xterm.write(data);
    } else {
      set((state) => ({
        pendingOutput: (state.pendingOutput || '') + data,
      }));
    }
  },

  clear: () => {
    const { xterm } = get();
    if (xterm) {
      xterm.clear();
    }
    set({ pendingOutput: null });
  },

  dispose: () => {
    set({ xterm: null, pendingOutput: null });
  },
}));
