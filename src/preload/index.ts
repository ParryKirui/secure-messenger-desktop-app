import { contextBridge, ipcRenderer } from 'electron'
import type { Chat, Message, ConnectionState, ChatDelta, NewMessageDelta, ChatPageRequest, MessagesRequest, SearchRequest } from '../shared/types'

type Unsubscribe = () => void

const api = {
  getChats: (req: ChatPageRequest): Promise<Chat[]> => ipcRenderer.invoke('db:getChats', req),
  getMessages: (req: MessagesRequest): Promise<Message[]> => ipcRenderer.invoke('db:getMessages', req),
  getMessageById: (messageId: string): Promise<Message | null> => ipcRenderer.invoke('db:getMessageById', messageId),
  searchMessages: (req: SearchRequest): Promise<Message[]> => ipcRenderer.invoke('db:searchMessages', req),
  markChatRead: (chatId: string): Promise<boolean> => ipcRenderer.invoke('db:markChatRead', chatId),
  seed: (force = false): Promise<{ seeded: boolean; chats: number }> => ipcRenderer.invoke('db:seed', force),
  getConnectionState: (): Promise<ConnectionState> => ipcRenderer.invoke('ws:getState'),
  simulateDrop: (): Promise<boolean> => ipcRenderer.invoke('ws:simulateDrop'),

  onConnectionState: (cb: (s: ConnectionState) => void): Unsubscribe => {
    const handler = (_: unknown, payload: { state: ConnectionState }) => cb(payload.state)
    ipcRenderer.on('ws:state', handler)
    return () => ipcRenderer.removeListener('ws:state', handler)
  },

  onChatUpdated: (cb: (d: ChatDelta) => void): Unsubscribe => {
    const handler = (_: unknown, payload: ChatDelta) => cb(payload)
    ipcRenderer.on('sync:chatUpdated', handler)
    return () => ipcRenderer.removeListener('sync:chatUpdated', handler)
  },

  onNewMessage: (cb: (d: NewMessageDelta) => void): Unsubscribe => {
    const handler = (_: unknown, payload: NewMessageDelta) => cb(payload)
    ipcRenderer.on('sync:newMessage', handler)
    return () => ipcRenderer.removeListener('sync:newMessage', handler)
  }
}

contextBridge.exposeInMainWorld('messenger', api)

export type MessengerApi = typeof api
