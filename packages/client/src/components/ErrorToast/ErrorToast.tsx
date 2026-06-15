import { useEffect, useState } from 'react';
import { useConnectionStore } from '../../stores/connectionStore';
import './error-toast.css';

interface Toast {
  id: number;
  message: string;
  type: 'error' | 'info';
}

let toastId = 0;

export function ErrorToast() {
  const { lastError } = useConnectionStore();
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    if (!lastError) return;

    const id = ++toastId;
    setToasts((prev) => [...prev, { id, message: lastError, type: 'error' }]);

    // 5秒后自动消失
    const timer = setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);

    return () => clearTimeout(timer);
  }, [lastError]);

  const dismiss = (id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  if (toasts.length === 0) return null;

  return (
    <div className="toast-container">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast toast-${toast.type}`}>
          <span className="toast-icon">{toast.type === 'error' ? '⚠' : 'ℹ'}</span>
          <span className="toast-message">{toast.message}</span>
          <button className="toast-close" onClick={() => dismiss(toast.id)}>
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
