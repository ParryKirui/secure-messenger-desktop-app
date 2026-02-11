import { ipcMain, BrowserWindow } from 'electron'
import type { Db } from './db/db'
import type { ChatPageRequest, MessagesRequest, SearchRequest } from '../shared/types'
import { logger } from './logger'

export function registerIpc(db: Db, opts: { getWindows: () => BrowserWindow[]; simulateDrop: () => void; getConnState: () => string }) {
  ipcMain.handle('db:getChats', (_evt, req: ChatPageRequest) => {
    return db.getChats(req.offset, req.limit)
  })

  ipcMain.handle('db:getMessages', (_evt, req: MessagesRequest) => {
    return db.getMessages(req.chatId, req.limit, req.beforeTs)
  })

  ipcMain.handle('db:getMessageById', (_evt, messageId: string) => {
    return db.getMessageById(messageId)
  })

  ipcMain.handle('db:searchMessages', (_evt, req: SearchRequest) => {
    return db.searchMessages(req.chatId, req.q, req.limit)
  })

  ipcMain.handle('db:markChatRead', (_evt, chatId: string) => {
    db.markChatRead(chatId)
    const meta = db.getChatMeta(chatId)
    if (meta) {
      // emit delta so chat list updates immediately
      for (const win of opts.getWindows()) {
        win.webContents.send('sync:chatUpdated', { chatId, ...meta })
      }
    }
    return true
  })

  ipcMain.handle('db:seed', (_evt, force: boolean) => {
    const r = db.seed(force)
    logger.info('Seed requested from UI', { force, ...r })
    return r
  })

  ipcMain.handle('ws:getState', () => {
    return opts.getConnState()
  })

  ipcMain.handle('ws:simulateDrop', () => {
    opts.simulateDrop()
    return true
  })
}
