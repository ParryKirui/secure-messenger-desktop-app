export type ConnectionState = 'connected' | 'reconnecting' | 'offline'

export type Chat = {
  id: string
  title: string
  lastMessageAt: number
  unreadCount: number
}

export type Message = {
  id: string
  chatId: string
  ts: number
  sender: string
  body: string
}

export type WsNewMessageEvent = {
  chatId: string
  messageId: string
  ts: number
  sender: string
  body: string
}

export type ChatDelta = {
  chatId: string
  lastMessageAt: number
  unreadCount: number
}

export type NewMessageDelta = {
  chatId: string
  messageId: string
  ts: number
}

export type ChatPageRequest = { offset: number; limit: number }
export type MessagesRequest = { chatId: string; beforeTs?: number; limit: number }
export type SearchRequest = { chatId: string; q: string; limit: number }
