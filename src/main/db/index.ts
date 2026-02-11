import type { Db } from './db'
import { createDb } from './db'

let _db: Db | null = null

export function initDb(): Db {
  if (_db) return _db
  _db = createDb()
  return _db
}

export function getDb(): Db {
  if (!_db) throw new Error('DB not initialized yet. Call initDb() after app.whenReady().')
  return _db
}
