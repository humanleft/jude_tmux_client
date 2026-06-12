import { useConnectionStore } from '../../stores/connectionStore';
import './header.css';

export function Header() {
  const { status } = useConnectionStore();

  const getStatusText = () => {
    switch (status) {
      case 'connected':
        return '已连接';
      case 'connecting':
        return '连接中...';
      case 'reconnecting':
        return '重连中...';
      case 'disconnected':
        return '已断开';
      default:
        return '未知';
    }
  };

  const getStatusClass = () => {
    switch (status) {
      case 'connected':
        return 'status-connected';
      case 'connecting':
      case 'reconnecting':
        return 'status-connecting';
      case 'disconnected':
        return 'status-disconnected';
      default:
        return '';
    }
  };

  return (
    <header className="header">
      <div className="header-left">
        <h1 className="logo">Jude Tmux Client</h1>
      </div>
      <div className="header-right">
        <div className={`connection-status ${getStatusClass()}`}>
          <span className="status-dot" />
          <span className="status-text">{getStatusText()}</span>
        </div>
      </div>
    </header>
  );
}
