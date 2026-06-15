import { useEffect, useState, useCallback } from 'react';
import { Terminal } from './components/Terminal/Terminal';
import { Sidebar } from './components/Sidebar/Sidebar';
import { Header } from './components/Header/Header';
import { MobileToolbar } from './components/MobileToolbar/MobileToolbar';
import { ErrorToast } from './components/ErrorToast/ErrorToast';
import { useConnectionStore } from './stores/connectionStore';

export function App() {
  const { connect, status } = useConnectionStore();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    connect();
  }, [connect]);

  const toggleSidebar = useCallback(() => {
    setSidebarOpen((prev) => !prev);
  }, []);

  const closeSidebar = useCallback(() => {
    setSidebarOpen(false);
  }, []);

  return (
    <div className="app" data-theme="dark">
      <Header onToggleSidebar={toggleSidebar} />
      <div className="app-body">
        <Sidebar open={sidebarOpen} onClose={closeSidebar} />
        <div
          className={`sidebar-backdrop ${sidebarOpen ? 'visible' : ''}`}
          onClick={closeSidebar}
        />
        <main className="terminal-container">
          <Terminal />
        </main>
      </div>
      <MobileToolbar onToggleSidebar={toggleSidebar} />
      <ErrorToast />
      {status === 'disconnected' && (
        <div className="connection-overlay">
          <p>连接已断开，正在重连...</p>
        </div>
      )}
    </div>
  );
}
