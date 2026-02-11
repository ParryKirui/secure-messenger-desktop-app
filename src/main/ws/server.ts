import { WebSocketServer, WebSocket } from 'ws'
import { nanoid } from 'nanoid'
import { logger } from '../logger'
import type { WsNewMessageEvent } from '../../shared/types'

export type WsServer = ReturnType<typeof createWsServer>

function randomInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

function generateBody(): string {
  const words = [
    'hello', 'sync', 'secure', 'update', 'sqlite', 'message', 'desktop', 'electron',
    'react', 'typescript', 'performance', 'virtualized', 'reconnect', 'heartbeat',
    'offline', 'retry', 'edge', 'case', 'status', 'indicator', 'demo'
  ]
  const len = randomInt(4, 14)
  return Array.from({ length: len }, () => pick(words)).join(' ')
}

export function createWsServer(port = 17361) {
  const wss = new WebSocketServer({ port })
  const chatIds = Array.from({ length: 200 }, (_, i) => `chat_${String(i + 1).padStart(4, '0')}`)
  const senders = ['Remote', 'Bot', 'System']

  let timer: NodeJS.Timeout | null = null

  function broadcast(obj: WsNewMessageEvent) {
    const payload = JSON.stringify(obj)
    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) client.send(payload)
    })
  }

  function scheduleNext() {
    const ms = randomInt(1000, 3000)
    timer = setTimeout(() => {
      const now = Date.now()
      const evt: WsNewMessageEvent = {
        chatId: pick(chatIds),
        messageId: `msg_${nanoid(12)}`,
        ts: now,
        sender: pick(senders),
        body: generateBody()
      }
      broadcast(evt)
      scheduleNext()
    }, ms)
  }

  wss.on('listening', () => logger.info('WebSocket server listening', { port }))
  wss.on('connection', () => logger.info('WebSocket server: client connected', { clients: wss.clients.size }))
  wss.on('close', () => logger.warn('WebSocket server closed'))

  scheduleNext()

  function dropConnections() {
    // server closes all sockets (simulated drop)
    for (const client of wss.clients) {
      try {
        client.close(4000, 'Simulated drop')
      } catch {}
    }
    logger.warn('Simulated connection drop triggered')
  }

  function stop() {
    if (timer) clearTimeout(timer)
    timer = null
    wss.close()
  }

  return {
    port,
    dropConnections,
    stop
  }
}
