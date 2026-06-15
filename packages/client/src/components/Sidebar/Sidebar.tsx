import { useSessionStore } from '../../stores/sessionStore';
import { useConnectionStore } from '../../stores/connectionStore';
import './sidebar.css';

interface SidebarProps {
  open?: boolean;
  onClose?: () => void;
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const { sessions } = useSessionStore();
  const { currentSessionId, sendMessage } = useConnectionStore();

  const handleSessionClick = (session: { id: string; name: string }) => {
    if (session.id === currentSessionId) return;

    // 移动端点击后关闭侧边栏
    onClose?.();

    // 断开当前 session
    if (currentSessionId) {
      sendMessage({ type: 'detach', sessionId: currentSessionId });
    }

    if (session.id.startsWith('tmux-')) {
      sendMessage({
        type: 'attach_existing',
        sessionName: session.name,
        cols: 80,
        rows: 24,
      });
    } else {
      sendMessage({
        type: 'attach',
        sessionId: session.id,
        cols: 80,
        rows: 24,
      });
    }
  };

  const handleCreateSession = () => {
    sendMessage({
      type: 'create_session',
      cols: 80,
      rows: 24,
    });
  };

  const handleRefreshSessions = () => {
    // 扫描本地已有的 tmux sessions
    sendMessage({ type: 'refresh_tmux_sessions' });
  };

  const handleDeleteSession = (e: React.MouseEvent, session: { id: string; name: string }) => {
    e.stopPropagation(); // 阻止冒泡，不触发 session click
    const confirmed = window.confirm(
      `确定要关闭会话 "${session.name}" 吗？\n\n这将终止该会话中的所有进程。`
    );
    if (confirmed) {
      sendMessage({
        type: 'kill_session',
        sessionId: session.id,
      });
    }
  };

  return (
    <aside className={`sidebar ${open ? 'open' : ''}`}>
      <div className="sidebar-header">
        <h2>Sessions</h2>
        <div className="sidebar-actions">
          <button
            className="icon-btn refresh-btn"
            onClick={handleRefreshSessions}
            title="刷新 - 扫描本地已有的 tmux sessions"
          >
            ↻
          </button>
          <button
            className="icon-btn create-btn"
            onClick={handleCreateSession}
            title="创建新会话"
          >
            +
          </button>
        </div>
      </div>
      <ul className="session-list">
        {sessions.length === 0 ? (
          <li className="empty-state">
            <p>暂无会话</p>
            <p className="hint">点击 ↻ 扫描本地 sessions</p>
            <p className="hint">或点击 + 创建新会话</p>
          </li>
        ) : (
          sessions.map((session) => (
            <li
              key={session.id}
              className={`session-item ${session.id === currentSessionId ? 'active' : ''}`}
              onClick={() => handleSessionClick(session)}
            >
              <span className="session-indicator">
                {session.attached && <span className="pulse-dot" />}
              </span>
              <span className="session-name">{session.name}</span>
              <span className="session-size">
                {session.cols}x{session.rows}
              </span>
              <button
                className="delete-btn"
                onClick={(e) => handleDeleteSession(e, session)}
                title="关闭会话"
              >
                ✕
              </button>
            </li>
          ))
        )}
      </ul>
    </aside>
  );
}
