import { app, BrowserWindow } from 'electron'
import { join } from 'path'
import { initDb } from './db'
import { createWsServer } from './ws/server'
import { createWsClient } from './ws/client'
import { registerIpc } from './ipc'
import { logger } from './logger'
import type { ConnectionState } from '../shared/types'

let windows: BrowserWindow[] = []

function createMainWindow() {
  const win = new BrowserWindow({
    width: 1100,
    height: 720,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: join(__dirname, '../preload/index.js')
    }
  })

  const devUrl = process.env.VITE_DEV_SERVER_URL
  if (devUrl) {
    win.loadURL(devUrl)
    win.webContents.openDevTools({ mode: 'detach' })
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }

  win.on('closed', () => {
    windows = windows.filter((w) => w !== win)
  })

  windows.push(win)
  return win
}

app.on('window-all-closed', () => {
  // typical behavior: quit on non-macOS
  if (process.platform !== 'darwin') app.quit()
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createMainWindow()
})

app.whenReady().then(() => {
  logger.info('App starting...')
  const db = initDb()
  db.seedIfEmpty()

  const wsServer = createWsServer(17361)

  let currentConnState: ConnectionState = 'offline'
  const wsClient = createWsClient(`ws://127.0.0.1:${wsServer.port}`, db, {
    onState: (s) => {
      currentConnState = s
      for (const win of windows) win.webContents.send('ws:state', { state: s })
    },
    onChatDelta: (d) => {
      for (const win of windows) win.webContents.send('sync:chatUpdated', d)
    },
    onNewMessageDelta: (d) => {
      for (const win of windows) win.webContents.send('sync:newMessage', d)
    }
  })

  wsClient.connect()

  registerIpc(db, {
    getWindows: () => windows,
    simulateDrop: () => wsServer.dropConnections(),
    getConnState: () => currentConnState
  })

  createMainWindow()

  // Clean shutdown
  app.on('before-quit', () => {
    try { wsClient.stop() } catch {}
    try { wsServer.stop() } catch {}
  })
})
