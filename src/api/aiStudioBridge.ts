export interface BridgeConfig {
  enabled: boolean;
  bridgeUrl: string;
  room: string;
  token: string;
}

export interface BridgeWordAction {
  action: 'append' | 'replace';
  html: string;
  text: string;
}

export interface BridgeAskCallbacks {
  onChunk: (text: string, html: string) => void;
  onDone: (text: string, html: string) => void;
  onError: (err: string) => void;
}

interface IncomingMessage {
  type?: string;
  browser?: number;
  action?: string;
  html?: string;
  text?: string;
  requestId?: string;
  error?: string;
}

const STORAGE_KEY = 'geology_ai_studio_bridge_v1';

const DEFAULT_CONFIG: BridgeConfig = {
  enabled: false,
  bridgeUrl: 'wss://bridge.20202024.cc/ws',
  room: 'home60-win',
  token: '',
};

let ws: WebSocket | null = null;
let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let activeCfg: BridgeConfig | null = null;
let browserOnlineCount = 0;

const pending = new Map<string, BridgeAskCallbacks>();
let onWordActionHandler: ((payload: BridgeWordAction) => void) | null = null;
let onPresenceHandler: ((browserOnline: number) => void) | null = null;
let onWsStateHandler: ((connected: boolean) => void) | null = null;

export function loadBridgeConfig(): BridgeConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CONFIG };
    const parsed = JSON.parse(raw) as Partial<BridgeConfig>;
    return {
      enabled: Boolean(parsed.enabled),
      bridgeUrl: (parsed.bridgeUrl || DEFAULT_CONFIG.bridgeUrl).trim(),
      room: (parsed.room || DEFAULT_CONFIG.room).trim(),
      token: (parsed.token || '').trim(),
    };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

export function saveBridgeConfig(cfg: BridgeConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage errors
  }
}

export function setBridgeListeners(opts: {
  onWordAction?: (payload: BridgeWordAction) => void;
  onPresence?: (browserOnline: number) => void;
  onWsState?: (connected: boolean) => void;
}): void {
  if (opts.onWordAction) onWordActionHandler = opts.onWordAction;
  if (opts.onPresence) onPresenceHandler = opts.onPresence;
  if (opts.onWsState) onWsStateHandler = opts.onWsState;
}

export function getBridgeStatus(): { connected: boolean; browserOnline: number } {
  return {
    connected: ws?.readyState === WebSocket.OPEN,
    browserOnline: browserOnlineCount,
  };
}

export function isBridgeReady(): boolean {
  return ws?.readyState === WebSocket.OPEN && browserOnlineCount > 0;
}

function clearTimers(): void {
  if (heartbeatTimer !== null) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
  if (reconnectTimer !== null) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
}

export function disconnectBridge(): void {
  activeCfg = null;
  clearTimers();
  browserOnlineCount = 0;
  if (ws) {
    ws.onopen = null;
    ws.onmessage = null;
    ws.onclose = null;
    ws.onerror = null;
    ws.close();
    ws = null;
  }
  onWsStateHandler?.(false);
  onPresenceHandler?.(0);
}

export function connectBridge(cfg?: BridgeConfig): void {
  const nextCfg = cfg ?? loadBridgeConfig();
  disconnectBridge();
  if (!nextCfg.enabled || !nextCfg.bridgeUrl || !nextCfg.room || !nextCfg.token) {
    return;
  }

  activeCfg = nextCfg;

  let socketUrl = '';
  try {
    const u = new URL(nextCfg.bridgeUrl);
    u.searchParams.set('room', nextCfg.room);
    u.searchParams.set('role', 'word');
    u.searchParams.set('token', nextCfg.token);
    socketUrl = u.toString();
  } catch {
    onWsStateHandler?.(false);
    return;
  }

  try {
    ws = new WebSocket(socketUrl);
  } catch {
    onWsStateHandler?.(false);
    return;
  }

  ws.onopen = () => {
    onWsStateHandler?.(true);
    heartbeatTimer = setInterval(() => {
      if (ws?.readyState === WebSocket.OPEN) {
        ws.send('{"type":"ping"}');
      }
    }, 25000);
  };

  ws.onmessage = (ev: MessageEvent) => {
    let msg: IncomingMessage;
    try {
      msg = JSON.parse(String(ev.data)) as IncomingMessage;
    } catch {
      return;
    }
    if (msg.type === 'pong') return;

    if (msg.type === 'presence') {
      browserOnlineCount = Number(msg.browser || 0);
      onPresenceHandler?.(browserOnlineCount);
      return;
    }

    if (msg.type === 'word_action' && (msg.action === 'append' || msg.action === 'replace')) {
      onWordActionHandler?.({
        action: msg.action,
        html: msg.html || '',
        text: msg.text || '',
      });
      return;
    }

    if (!msg.requestId) return;
    const cb = pending.get(msg.requestId);
    if (!cb) return;

    if (msg.type === 'chunk') {
      cb.onChunk(msg.text || '', msg.html || '');
    } else if (msg.type === 'done') {
      cb.onDone(msg.text || '', msg.html || '');
      pending.delete(msg.requestId);
    } else if (msg.type === 'error') {
      cb.onError(msg.error || 'AI Studio 桥接失败');
      pending.delete(msg.requestId);
    }
  };

  ws.onclose = () => {
    clearTimers();
    browserOnlineCount = 0;
    onWsStateHandler?.(false);
    onPresenceHandler?.(0);
    if (activeCfg?.enabled) {
      const retryCfg = activeCfg;
      reconnectTimer = setTimeout(() => connectBridge(retryCfg), 4000);
    }
  };

  ws.onerror = () => {
    onWsStateHandler?.(false);
  };
}

export function sendAskToAIStudio(prompt: string, cb: BridgeAskCallbacks): boolean {
  if (!ws || ws.readyState !== WebSocket.OPEN) {
    cb.onError('未连接 bridge 服务，请在设置中检查 Bridge 地址/Room/Token');
    return false;
  }
  const requestId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  pending.set(requestId, cb);
  ws.send(JSON.stringify({ type: 'ask', requestId, prompt }));
  return true;
}
