import { useSessionStore } from '../../stores/sessionStore';
import { useConnectionStore } from '../../stores/connectionStore';
import './sidebar.css';

export function Sidebar() {
  const { sessions } = useSessionStore();
  const { currentSessionId, sendMessage } = useConnectionStore();

  const handleSessionClick = (sessionId: string) => {
    if (sessionId === currentSessionId) return;

    // 断开当前 session
    if (currentSessionId) {
      sendMessage({ type: 'detach', sessionId: currentSessionId });
    }

    // 连接到新 session
    sendMessage({
      type: 'attach',
      sessionId,
      cols: 80,
      rows: 24,
    });
  };

  const handleCreateSession = () => {
    sendMessage({
      type: 'create_session',
      cols: 80,
      rows: 24,
    });
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <h2>Sessions</h2>
        <button
          className="create-btn"
          onClick={handleCreateSession}
          title="创建新会话"
        >
          +
        </button>
      </div>
      <ul className="session-list">
        {sessions.length === 0 ? (
          <li className="empty-state">
            <p>暂无会话</p>
            <p className="hint">点击 + 创建新会话</p>
          </li>
        ) : (
          sessions.map((session) => (
            <li
              key={session.id}
              className={`session-item ${session.id === currentSessionId ? 'active' : ''}`}
              onClick={() => handleSessionClick(session.id)}
            >
              <span className="session-indicator">
                {session.attached && <span className="pulse-dot" />}
              </span>
              <span className="session-name">{session.name}</span>
              <span className="session-size">
                {session.cols}x{session.rows}
              </span>
            </li>
          ))
        )}
      </ul>
    </aside>
  );
}
