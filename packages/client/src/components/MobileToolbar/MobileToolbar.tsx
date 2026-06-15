import { useConnectionStore } from '../../stores/connectionStore';
import { useTerminalStore } from '../../stores/terminalStore';
import './mobile-toolbar.css';

interface MobileToolbarProps {
  onToggleSidebar?: () => void;
}

export function MobileToolbar({ onToggleSidebar }: MobileToolbarProps) {
  const { currentSessionId, sendMessage } = useConnectionStore();
  const xterm = useTerminalStore((s) => s.xterm);

  // 直接发送数据到终端
  const sendData = (data: string) => {
    if (!currentSessionId) return;
    sendMessage({ type: 'input', sessionId: currentSessionId, data });
  };

  // 复制选中的文本
  const handleCopy = async () => {
    if (!xterm) return;
    const selection = xterm.getSelection();
    if (!selection) {
      alert('请先在终端中选中要复制的文本');
      return;
    }
    try {
      await navigator.clipboard.writeText(selection);
      alert('已复制到剪贴板');
    } catch (err) {
      console.error('复制失败:', err);
      alert('复制失败，请手动复制');
    }
  };

  // 粘贴剪贴板内容
  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        sendData(text);
      }
    } catch (err) {
      console.error('粘贴失败:', err);
      alert('粘贴失败，请检查浏览器权限');
    }
  };

  return (
    <div className="mobile-toolbar">
      {onToggleSidebar && (
        <div className="toolbar-section">
          <button className="toolbar-btn" onClick={onToggleSidebar} title="会话列表">
            ☰
          </button>
        </div>
      )}

      {/* 特殊键 */}
      <div className="toolbar-section">
        <button className="toolbar-btn" onClick={() => sendData('\x1b')} title="Escape">
          Esc
        </button>
        <button className="toolbar-btn" onClick={() => sendData('\t')} title="Tab">
          ⇥
        </button>
      </div>

      {/* 剪贴板操作 */}
      <div className="toolbar-section">
        <button className="toolbar-btn" onClick={handleCopy} title="复制选中文本">
          复制
        </button>
        <button className="toolbar-btn" onClick={handlePaste} title="粘贴">
          粘贴
        </button>
      </div>

      {/* 方向键 */}
      <div className="toolbar-section">
        <button className="toolbar-btn arrow" onClick={() => sendData('\x1b[D')} title="Left">
          ←
        </button>
        <button className="toolbar-btn arrow" onClick={() => sendData('\x1b[B')} title="Down">
          ↓
        </button>
        <button className="toolbar-btn arrow" onClick={() => sendData('\x1b[A')} title="Up">
          ↑
        </button>
        <button className="toolbar-btn arrow" onClick={() => sendData('\x1b[C')} title="Right">
          →
        </button>
      </div>

      {/* 常用快捷组合（直接发送 Ctrl+键） */}
      <div className="toolbar-section">
        <button className="toolbar-btn shortcut" onClick={() => sendData('\x03')} title="Ctrl+C (中断)">
          ^C
        </button>
        <button className="toolbar-btn shortcut" onClick={() => sendData('\x15')} title="Ctrl+U (删除整行)">
          ^U
        </button>
        <button className="toolbar-btn shortcut" onClick={() => sendData('\x1a')} title="Ctrl+Z (挂起)">
          ^Z
        </button>
        <button className="toolbar-btn shortcut" onClick={() => sendData('\x0c')} title="Ctrl+L (清屏)">
          ^L
        </button>
        <button className="toolbar-btn shortcut" onClick={() => sendData('\x12')} title="Ctrl+R (反向搜索)">
          ^R
        </button>
      </div>

      {/* 导航键 */}
      <div className="toolbar-section">
        <button className="toolbar-btn" onClick={() => sendData('\x1b[H')} title="Home">
          Home
        </button>
        <button className="toolbar-btn" onClick={() => sendData('\x1b[F')} title="End">
          End
        </button>
        <button className="toolbar-btn" onClick={() => sendData('\x1b[5~')} title="Page Up">
          PgUp
        </button>
        <button className="toolbar-btn" onClick={() => sendData('\x1b[6~')} title="Page Down">
          PgDn
        </button>
      </div>
    </div>
  );
}
