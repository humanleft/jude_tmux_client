import { useEffect } from 'react';
import { Terminal } from './components/Terminal/Terminal';
import { Sidebar } from './components/Sidebar/Sidebar';
import { Header } from './components/Header/Header';
import { useConnectionStore } from './stores/connectionStore';

export function App() {
  const { connect, status } = useConnectionStore();

  useEffect(() => {
    connect();
  }, [connect]);

  return (
    <div className="app" data-theme="dark">
      <Header />
      <div className="app-body">
        <Sidebar />
        <main className="terminal-container">
          <Terminal />
        </main>
      </div>
      {status === 'disconnected' && (
        <div className="connection-overlay">
          <p>连接已断开，正在重连...</p>
        </div>
      )}
    </div>
  );
}
