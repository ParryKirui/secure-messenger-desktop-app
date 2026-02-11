import Database from 'better-sqlite3'
import { nanoid } from 'nanoid'
import { app } from 'electron'
import { logger } from '../logger'
import { SecurityService } from '../securityService'
import type { Chat, Message } from '../../shared/types'

export type Db = ReturnType<typeof createDb>

function randomInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

function generateBody(): string {
  const words = [
    'secure', 'sync', 'message', 'client', 'local', 'db', 'sqlite', 'realtime', 'update',
    'performance', 'virtualized', 'chat', 'thread', 'hello', 'testing', 'edge', 'case',
    'latency', 'retry', 'offline', 'connected', 'ping', 'pong', 'design', 'boundary',
    'privacy', 'governance', 'audit', 'integrity', 'pipeline'
  ]
  const len = randomInt(6, 18)
  const parts = Array.from({ length: len }, () => pick(words))
  // add a little variety
  if (Math.random() < 0.2) parts.push(String(randomInt(10, 9999)))
  return parts.join(' ')
}

export function createDb() {
  const dbPath = app.getPath('userData') + '/messenger.sqlite'
  const db = new Database(dbPath)

  // Pragmas for desktop app performance
  db.pragma('journal_mode = WAL')
  db.pragma('synchronous = NORMAL')
  db.pragma('temp_store = MEMORY')
  db.pragma('foreign_keys = ON')

  db.exec(`
    CREATE TABLE IF NOT EXISTS chats (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      lastMessageAt INTEGER NOT NULL,
      unreadCount INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      chatId TEXT NOT NULL,
      ts INTEGER NOT NULL,
      sender TEXT NOT NULL,
      body TEXT NOT NULL,
      FOREIGN KEY(chatId) REFERENCES chats(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_chats_lastMessageAt ON chats(lastMessageAt DESC);
    CREATE INDEX IF NOT EXISTS idx_messages_chat_ts ON messages(chatId, ts DESC);
  `)

  const stmtGetChatCount = db.prepare(`SELECT COUNT(1) as c FROM chats`)
  const stmtInsertChat = db.prepare(`INSERT INTO chats(id, title, lastMessageAt, unreadCount) VALUES(?,?,?,?)`)
  const stmtInsertMessage = db.prepare(`INSERT INTO messages(id, chatId, ts, sender, body) VALUES(?,?,?,?,?)`)
  const stmtUpdateChatMeta = db.prepare(`UPDATE chats SET lastMessageAt=?, unreadCount=? WHERE id=?`)
  const stmtIncrementUnread = db.prepare(`UPDATE chats SET lastMessageAt=?, unreadCount=unreadCount+1 WHERE id=?`)
  const stmtMarkRead = db.prepare(`UPDATE chats SET unreadCount=0 WHERE id=?`)

    const stmtGetChatMeta = db.prepare(`SELECT lastMessageAt, unreadCount FROM chats WHERE id=? LIMIT 1`)

const stmtGetChats = db.prepare(`
    SELECT id, title, lastMessageAt, unreadCount
    FROM chats
    ORDER BY lastMessageAt DESC
    LIMIT ? OFFSET ?
  `)

  const stmtGetMessagesLatest = db.prepare(`
    SELECT id, chatId, ts, sender, body
    FROM messages
    WHERE chatId=?
    ORDER BY ts DESC
    LIMIT ?
  `)

  const stmtGetMessagesBefore = db.prepare(`
    SELECT id, chatId, ts, sender, body
    FROM messages
    WHERE chatId=? AND ts < ?
    ORDER BY ts DESC
    LIMIT ?
  `)

  const stmtGetMessageById = db.prepare(`
    SELECT id, chatId, ts, sender, body
    FROM messages
    WHERE id=?
    LIMIT 1
  `)

  const stmtSearch = db.prepare(`
    SELECT id, chatId, ts, sender, body
    FROM messages
    WHERE chatId=? AND body LIKE ?
    ORDER BY ts DESC
    LIMIT ?
  `)

  function mapMessage(row: any): Message {
    return {
      id: row.id,
      chatId: row.chatId,
      ts: row.ts,
      sender: row.sender,
      body: SecurityService.decrypt(row.body)
    }
  }

  function seed(force = false) {
    const doSeed = db.transaction(() => {
      if (force) {
        db.exec('DELETE FROM messages; DELETE FROM chats;')
      }
      const count = stmtGetChatCount.get() as { c: number }
      if (!force && count.c > 0) return { seeded: false, chats: count.c }

      const now = Date.now()
      const chatIds: string[] = []

      // Create chats
      for (let i = 1; i <= 200; i++) {
        const id = `chat_${String(i).padStart(4, '0')}`
        chatIds.push(id)
        const title = `Chat ${i}`
        const lastMessageAt = now - randomInt(0, 7 * 24 * 60 * 60 * 1000)
        const unreadCount = randomInt(0, 15)
        stmtInsertChat.run(id, title, lastMessageAt, unreadCount)
      }

      // Insert messages (20,000) distributed across chats
      const totalMessages = 20000
      const senders = ['Alex', 'Sam', 'Bot', 'Support', 'You']
      const maxTsByChat = new Map<string, number>()
      for (const id of chatIds) maxTsByChat.set(id, 0)

      for (let i = 0; i < totalMessages; i++) {
        const chatId = pick(chatIds)
        const ts = now - randomInt(0, 14 * 24 * 60 * 60 * 1000)
        const sender = pick(senders)
        const bodyPlain = generateBody()
        const bodyStored = SecurityService.encrypt(bodyPlain)
        const id = `msg_${nanoid(12)}`
        stmtInsertMessage.run(id, chatId, ts, sender, bodyStored)
        const prev = maxTsByChat.get(chatId) ?? 0
        if (ts > prev) maxTsByChat.set(chatId, ts)
      }

      // Update chats with max ts from inserted messages (more realistic lastMessageAt)
      for (const chatId of chatIds) {
        const last = maxTsByChat.get(chatId) ?? now
        const unreadCount = randomInt(0, 25)
        stmtUpdateChatMeta.run(last, unreadCount, chatId)
      }

      logger.info('Seed complete', { chats: 200, messages: totalMessages })
      return { seeded: true, chats: 200 }
    })

    return doSeed()
  }

  function seedIfEmpty() {
    try {
      const count = stmtGetChatCount.get() as { c: number }
      if (count.c === 0) seed(false)
    } catch (e) {
      logger.error('seedIfEmpty failed', { err: String(e) })
    }
  }

  function getChats(offset: number, limit: number): Chat[] {
    return stmtGetChats.all(limit, offset) as Chat[]
  }

  function getChatMeta(chatId: string): { lastMessageAt: number; unreadCount: number } | null {
    const row = stmtGetChatMeta.get(chatId) as any
    return row ? { lastMessageAt: row.lastMessageAt, unreadCount: row.unreadCount } : null
  }

  function getMessages(chatId: string, limit: number, beforeTs?: number): Message[] {
    const rows = beforeTs
      ? stmtGetMessagesBefore.all(chatId, beforeTs, limit)
      : stmtGetMessagesLatest.all(chatId, limit)

    const mapped = (rows as any[]).map(mapMessage)
    // Query returns DESC; UI expects ASC
    return mapped.reverse()
  }

  function getMessageById(messageId: string): Message | null {
    const row = stmtGetMessageById.get(messageId) as any
    return row ? mapMessage(row) : null
  }

  function searchMessages(chatId: string, q: string, limit: number): Message[] {
    const like = `%${q.replace(/%/g, '\\%').replace(/_/g, '\\_')}%`
    const rows = stmtSearch.all(chatId, like, limit)
    return (rows as any[]).map(mapMessage).reverse()
  }

  function insertIncomingMessage(m: { id: string; chatId: string; ts: number; sender: string; body: string }) {
    // Never log m.body
    const bodyStored = SecurityService.encrypt(m.body)
    const tx = db.transaction(() => {
      stmtInsertMessage.run(m.id, m.chatId, m.ts, m.sender, bodyStored)
      stmtIncrementUnread.run(m.ts, m.chatId)
    })
    tx()
  }

  function markChatRead(chatId: string) {
    stmtMarkRead.run(chatId)
  }

  return {
    path: dbPath,
    seed,
    seedIfEmpty,
    getChats,
    getChatMeta,
    getMessages,
    getMessageById,
    searchMessages,
    insertIncomingMessage,
    markChatRead
  }
}
