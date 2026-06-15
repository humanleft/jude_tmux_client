/**
 * 客户端 → 服务端 消息类型
 */

/** 用户输入 */
export interface InputMessage {
  type: 'input';
  sessionId: string;
  data: string;
}

/** 窗口大小变化 */
export interface ResizeMessage {
  type: 'resize';
  sessionId: string;
  cols: number;
  rows: number;
}

/** 请求连接到 session */
export interface AttachMessage {
  type: 'attach';
  sessionId: string;
  cols: number;
  rows: number;
}

/** 请求断开连接 */
export interface DetachMessage {
  type: 'detach';
  sessionId: string;
}

/** 请求 session 列表 */
export interface ListSessionsMessage {
  type: 'list_sessions';
}

/** 创建新 session */
export interface CreateSessionMessage {
  type: 'create_session';
  name?: string;
  cols: number;
  rows: number;
  command?: string;
}

/** 关闭 session */
export interface KillSessionMessage {
  type: 'kill_session';
  sessionId: string;
}

/** 连接到已有的 tmux session（本地已存在的） */
export interface AttachExistingMessage {
  type: 'attach_existing';
  sessionName: string;  // tmux session 名称
  cols: number;
  rows: number;
}

/** 刷新 tmux session 列表（扫描本地已有的 sessions） */
export interface RefreshTmuxSessionsMessage {
  type: 'refresh_tmux_sessions';
}

/** 延迟测试 ping */
export interface PingMessage {
  type: 'ping';
  timestamp: number;
}

export type ClientMessage =
  | InputMessage
  | ResizeMessage
  | AttachMessage
  | DetachMessage
  | ListSessionsMessage
  | CreateSessionMessage
  | KillSessionMessage
  | AttachExistingMessage
  | RefreshTmuxSessionsMessage
  | PingMessage;

/**
 * 服务端 → 客户端 消息类型
 */

/** 终端输出数据 */
export interface OutputMessage {
  type: 'output';
  sessionId: string;
  data: string;
}

/** Session 列表响应 */
export interface SessionListMessage {
  type: 'session_list';
  sessions: SessionInfo[];
}

/** 连接成功确认 */
export interface AttachedMessage {
  type: 'attached';
  sessionId: string;
  snapshot: string;
  cols: number;
  rows: number;
}

/** 连接断开 */
export interface DetachedMessage {
  type: 'detached';
  sessionId: string;
  reason: 'killed' | 'closed' | 'error';
}

/** 错误消息 */
export interface ErrorMessage {
  type: 'error';
  code: ErrorCode;
  message: string;
  sessionId?: string;
}

/** Session 创建成功 */
export interface SessionCreatedMessage {
  type: 'session_created';
  session: SessionInfo;
}

/** Session 被销毁通知 */
export interface SessionKilledMessage {
  type: 'session_killed';
  sessionId: string;
}

/** 客户端加入 session 通知 */
export interface ClientJoinedMessage {
  type: 'client_joined';
  sessionId: string;
  clientId: string;
  clientCount: number;
}

/** 客户端离开 session 通知 */
export interface ClientLeftMessage {
  type: 'client_left';
  sessionId: string;
  clientId: string;
  clientCount: number;
}

/** 延迟测试 pong */
export interface PongMessage {
  type: 'pong';
  timestamp: number;
}

export type ServerMessage =
  | OutputMessage
  | SessionListMessage
  | AttachedMessage
  | DetachedMessage
  | ErrorMessage
  | SessionCreatedMessage
  | SessionKilledMessage
  | ClientJoinedMessage
  | ClientLeftMessage
  | PongMessage;

/**
 * 共享类型
 */

export interface SessionInfo {
  id: string;
  name: string;
  created: number;
  cols: number;
  rows: number;
  attached: boolean;
  clientCount: number;
}

export enum ErrorCode {
  SESSION_NOT_FOUND = 'SESSION_NOT_FOUND',
  SESSION_ALREADY_EXISTS = 'SESSION_ALREADY_EXISTS',
  INVALID_SESSION_NAME = 'INVALID_SESSION_NAME',
  ATTACH_FAILED = 'ATTACH_FAILED',
  INTERNAL_ERROR = 'INTERNAL_ERROR',
  UNAUTHORIZED = 'UNAUTHORIZED',
  RATE_LIMITED = 'RATE_LIMITED',
}
