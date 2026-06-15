import { useEffect } from 'react';
import './HelpModal.css';

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function HelpModal({ isOpen, onClose }: HelpModalProps) {
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.addEventListener('keydown', handleEsc);
    }
    return () => document.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="help-modal-overlay" onClick={onClose}>
      <div className="help-modal" onClick={(e) => e.stopPropagation()}>
        <div className="help-modal-header">
          <h2>Tmux 常用命令</h2>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>
        <div className="help-modal-content">
          <section>
            <h3>会话管理</h3>
            <ul>
              <li><code>tmux new -s name</code> 创建新会话</li>
              <li><code>tmux ls</code> 列出所有会话</li>
              <li><code>tmux attach -t name</code> 连接到会话</li>
              <li><code>tmux kill-session -t name</code> 关闭会话</li>
              <li><code>tmux rename-session -t old new</code> 重命名会话</li>
            </ul>
          </section>

          <section>
            <h3>窗口操作</h3>
            <ul>
              <li><code>Ctrl+b c</code> 新建窗口</li>
              <li><code>Ctrl+b n</code> 下一个窗口</li>
              <li><code>Ctrl+b p</code> 上一个窗口</li>
              <li><code>Ctrl+b ,</code> 重命名窗口</li>
              <li><code>Ctrl+b &</code> 关闭当前窗口</li>
              <li><code>Ctrl+b 0-9</code> 切换到指定窗口</li>
            </ul>
          </section>

          <section>
            <h3>窗格操作</h3>
            <ul>
              <li><code>Ctrl+b %</code> 左右分割</li>
              <li><code>Ctrl+b "</code> 上下分割</li>
              <li><code>Ctrl+b 方向键</code> 切换窗格</li>
              <li><code>Ctrl+b x</code> 关闭当前窗格</li>
              <li><code>Ctrl+b o</code> 切换到下一个窗格</li>
              <li><code>Ctrl+b Ctrl+方向键</code> 调整窗格大小</li>
            </ul>
          </section>

          <section>
            <h3>其他技巧</h3>
            <ul>
              <li><code>Ctrl+b d</code> 分离会话（后台运行）</li>
              <li><code>Ctrl+b [</code> 进入复制模式（可滚动查看历史）</li>
              <li><code>Ctrl+b z</code> 最大化当前窗格</li>
              <li><code>Ctrl+b t</code> 显示时钟</li>
              <li><code>Ctrl+b ?</code> 查看所有快捷键</li>
            </ul>
          </section>

          <section>
            <h3>使用提示</h3>
            <ul>
              <li>所有快捷键需要先按 <code>Ctrl+b</code>（前缀键），松开后再按功能键</li>
              <li>Web 客户端支持多浏览器标签同时连接同一会话</li>
              <li>断线后 tmux 会话会继续在后台运行</li>
              <li>可以使用侧边栏切换不同的 tmux 会话</li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
