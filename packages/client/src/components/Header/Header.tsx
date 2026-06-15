import { useState, useEffect } from 'react';
import { useConnectionStore } from '../../stores/connectionStore';
import { HelpModal } from '../HelpModal/HelpModal';
import './header.css';

interface HeaderProps {
  onToggleSidebar?: () => void;
}

export function Header({ onToggleSidebar }: HeaderProps) {
  const { status, latency } = useConnectionStore();
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  useEffect(() => {
    const handleChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleChange);
    return () => document.removeEventListener('fullscreenchange', handleChange);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else {
      document.documentElement.requestFullscreen();
    }
  };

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
    <>
      <header className="header">
        <div className="header-left">
          <button className="sidebar-toggle" onClick={onToggleSidebar} title="会话列表">
            ☰
          </button>
          <h1 className="logo">Jude Tmux Client</h1>
        </div>
        <div className="header-right">
          <button
            className="icon-btn"
            onClick={() => setIsHelpOpen(true)}
            title="帮助"
          >
            ?
          </button>
          <button
            className="icon-btn"
            onClick={toggleFullscreen}
            title={isFullscreen ? '退出全屏' : '全屏'}
          >
            {isFullscreen ? '⛶' : '⛶'}
          </button>
          <div className={`connection-status ${getStatusClass()}`}>
            <span className="status-dot" />
            <span className="status-text">{getStatusText()}</span>
            {status === 'connected' && latency !== null && (
              <span className="latency">{latency}ms</span>
            )}
          </div>
        </div>
      </header>
      <HelpModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />
    </>
  );
}
