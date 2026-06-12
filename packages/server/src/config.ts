export interface Config {
  port: number;
  host: string;
  tmux: {
    defaultCols: number;
    defaultRows: number;
    sessionTimeout: number;
  };
  security: {
    maxSessionsPerUser: number;
    maxInputRate: number;
    maxMessageSize: number;
  };
}

function loadConfig(): Config {
  return {
    port: parseInt(process.env.PORT || '3000', 10),
    host: process.env.HOST || '0.0.0.0',
    tmux: {
      defaultCols: parseInt(process.env.TMUX_DEFAULT_COLS || '80', 10),
      defaultRows: parseInt(process.env.TMUX_DEFAULT_ROWS || '24', 10),
      sessionTimeout: parseInt(process.env.TMUX_SESSION_TIMEOUT || '3600000', 10),
    },
    security: {
      maxSessionsPerUser: parseInt(process.env.MAX_SESSIONS_PER_USER || '5', 10),
      maxInputRate: parseInt(process.env.MAX_INPUT_RATE || '500', 10),
      maxMessageSize: parseInt(process.env.MAX_MESSAGE_SIZE || '65536', 10),
    },
  };
}

export const config = loadConfig();
