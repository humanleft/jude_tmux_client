import { useEffect, useRef } from 'react';
import { Terminal as XTerm } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { WebLinksAddon } from '@xterm/addon-web-links';
import { useConnectionStore } from '../../stores/connectionStore';
import { useTerminalStore } from '../../stores/terminalStore';
import '@xterm/xterm/css/xterm.css';
import './terminal.css';

export function Terminal() {
  const terminalRef = useRef<HTMLDivElement>(null);
  const xtermRef = useRef<XTerm | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);

  const currentSessionId = useConnectionStore((s) => s.currentSessionId);
  const sendMessage = useConnectionStore((s) => s.sendMessage);
  const { initTerminal, dispose } = useTerminalStore();

  // 使用 ref 跟踪最新的 sessionId
  const sessionIdRef = useRef(currentSessionId);
  useEffect(() => {
    sessionIdRef.current = currentSessionId;
  }, [currentSessionId]);

  useEffect(() => {
    if (!terminalRef.current) return;

    const xterm = new XTerm({
      cursorBlink: true,
      cursorStyle: 'block',
      fontFamily: '"JetBrains Mono", "Fira Code", "Cascadia Code", Menlo, monospace',
      fontSize: 14,
      lineHeight: 1.2,
      theme: {
        background: '#1a1b26',
        foreground: '#a9b1d6',
        cursor: '#c0caf5',
        selectionBackground: '#33467c',
        black: '#32344a',
        red: '#f7768e',
        green: '#9ece6a',
        yellow: '#e0af68',
        blue: '#7aa2f7',
        magenta: '#bb9af7',
        cyan: '#89ddff',
        white: '#a9b1d6',
        brightBlack: '#444b6a',
        brightRed: '#ff7a93',
        brightGreen: '#b9f27c',
        brightYellow: '#ff9e64',
        brightBlue: '#7da6ff',
        brightMagenta: '#c0a8e8',
        brightCyan: '#0db9d7',
        brightWhite: '#acb0d0',
      },
      allowTransparency: true,
      scrollback: 10000,
    });

    const fitAddon = new FitAddon();
    const webLinksAddon = new WebLinksAddon();

    xterm.loadAddon(fitAddon);
    xterm.loadAddon(webLinksAddon);
    xterm.open(terminalRef.current);

    // 延迟 fit
    requestAnimationFrame(() => {
      fitAddon.fit();
    });

    xtermRef.current = xterm;
    fitAddonRef.current = fitAddon;

    initTerminal(xterm);

    // 监听输入 - 使用 ref 获取最新的 sessionId
    const inputDisposable = xterm.onData((data) => {
      const sid = sessionIdRef.current;
      console.log('[Terminal] onData:', data.length, 'chars, sessionId:', sid);
      if (sid) {
        sendMessage({
          type: 'input',
          sessionId: sid,
          data,
        });
      }
    });

    // 监听窗口大小变化
    const resizeObserver = new ResizeObserver(() => {
      if (fitAddonRef.current && sessionIdRef.current) {
        try {
          fitAddonRef.current.fit();
          const { cols, rows } = xtermRef.current!;
          sendMessage({
            type: 'resize',
            sessionId: sessionIdRef.current,
            cols,
            rows,
          });
        } catch (e) {
          // ignore fit errors
        }
      }
    });

    resizeObserver.observe(terminalRef.current);

    return () => {
      inputDisposable.dispose();
      resizeObserver.disconnect();
      xterm.dispose();
      dispose();
    };
  }, []);

  // 初始尺寸同步
  useEffect(() => {
    if (fitAddonRef.current && xtermRef.current && currentSessionId) {
      const timer = setTimeout(() => {
        try {
          fitAddonRef.current?.fit();
          if (xtermRef.current) {
            const { cols, rows } = xtermRef.current;
            sendMessage({
              type: 'resize',
              sessionId: currentSessionId,
              cols,
              rows,
            });
          }
        } catch (e) {
          // ignore
        }
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [currentSessionId, sendMessage]);

  return (
    <div className="terminal-wrapper">
      <div ref={terminalRef} className="terminal-canvas" />
    </div>
  );
}
