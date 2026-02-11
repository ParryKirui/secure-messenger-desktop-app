import WebSocket from 'ws'
import { logger } from '../logger'
import type { ConnectionState, WsNewMessageEvent, ChatDelta, NewMessageDelta } from '../../shared/types'
import type { Db } from '../db/db'

export type WsClientCallbacks = {
  onState: (s: ConnectionState) => void
  onChatDelta: (d: ChatDelta) => void
  onNewMessageDelta: (d: NewMessageDelta) => void
}

export function createWsClient(url: string, db: Db, cb: WsClientCallbacks) {
  let ws: WebSocket | null = null
  let state: ConnectionState = 'offline'
  let attempts = 0
  let heartbeatTimer: NodeJS.Timeout | null = null
  let pongTimeout: NodeJS.Timeout | null = null
  let reconnectTimer: NodeJS.Timeout | null = null

  function setState(next: ConnectionState) {
    if (state !== next) {
      state = next
      cb.onState(state)
    }
  }

  function clearTimers() {
    if (heartbeatTimer) clearInterval(heartbeatTimer)
    if (pongTimeout) clearTimeout(pongTimeout)
    if (reconnectTimer) clearTimeout(reconnectTimer)
    heartbeatTimer = pongTimeout = reconnectTimer = null
  }

  function startHeartbeat() {
    if (!ws) return
    heartbeatTimer = setInterval(() => {
      if (!ws || ws.readyState !== WebSocket.OPEN) return
      try {
        ws.ping()
        if (pongTimeout) clearTimeout(pongTimeout)
        pongTimeout = setTimeout(() => {
          logger.warn('Heartbeat missed pong; terminating socket')
          try {
            ws?.terminate()
          } catch {}
        }, 5000)
      } catch (e) {
        logger.warn('Heartbeat ping failed', { err: String(e) })
      }
    }, 10_000)

    ws.on('pong', () => {
      if (pongTimeout) clearTimeout(pongTimeout)
      pongTimeout = null
    })
  }

  function backoffMs() {
    // exponential backoff with jitter, capped
    const base = Math.min(10_000, 500 * 2 ** attempts)
    const jitter = Math.floor(Math.random() * 250)
    return base + jitter
  }

  function scheduleReconnect() {
    attempts = Math.min(attempts + 1, 10)
    setState(attempts >= 5 ? 'offline' : 'reconnecting')
    const ms = backoffMs()
    reconnectTimer = setTimeout(() => connect(), ms)
  }

  function connect() {
    clearTimers()
    try {
      ws = new WebSocket(url)
    } catch (e) {
      logger.error('WS connect ctor failed', { err: String(e) })
      scheduleReconnect()
      return
    }

    ws.on('open', () => {
      attempts = 0
      setState('connected')
      startHeartbeat()
    })

    ws.on('message', (data) => {
      try {
        const text = typeof data === 'string' ? data : data.toString('utf-8')
        const evt = JSON.parse(text) as WsNewMessageEvent
        // IMPORTANT: never log evt.body
        db.insertIncomingMessage({
          id: evt.messageId,
          chatId: evt.chatId,
          ts: evt.ts,
          sender: evt.sender,
          body: evt.body
        })

        const meta = db.getChatMeta(evt.chatId)
        if (meta) {
          cb.onChatDelta({ chatId: evt.chatId, lastMessageAt: meta.lastMessageAt, unreadCount: meta.unreadCount })
        }
        cb.onNewMessageDelta({ chatId: evt.chatId, messageId: evt.messageId, ts: evt.ts })
      } catch (e) {
        logger.warn('WS message parse failed', { err: String(e) })
      }
    })

    ws.on('close', (code) => {
      logger.warn('WS closed', { code })
      scheduleReconnect()
    })

    ws.on('error', (err) => {
      logger.warn('WS error', { err: String(err) })
      // close will handle reconnect
    })
  }

  function stop() {
    clearTimers()
    try {
      ws?.close()
    } catch {}
    ws = null
    setState('offline')
  }

  return {
    connect,
    stop,
    getState: () => state
  }
}
