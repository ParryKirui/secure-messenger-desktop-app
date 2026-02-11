import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit'
import type { Chat, ChatDelta } from '../../shared/types'
import type { RootState } from './index'

const PAGE_SIZE = 50

export const fetchChatsPage = createAsyncThunk('chats/fetchPage', async (offset: number) => {
  const chats = await window.messenger.getChats({ offset, limit: PAGE_SIZE })
  return { offset, chats }
})

export const markChatRead = createAsyncThunk('chats/markRead', async (chatId: string) => {
  await window.messenger.markChatRead(chatId)
  return chatId
})

type ChatsState = {
  ids: string[]
  entities: Record<string, Chat>
  offset: number
  loading: boolean
  hasMore: boolean
  selectedChatId: string | null
}

const initialState: ChatsState = {
  ids: [],
  entities: {},
  offset: 0,
  loading: false,
  hasMore: true,
  selectedChatId: null
}

function insertSorted(ids: string[], entities: Record<string, Chat>, id: string) {
  // Keep ids sorted by lastMessageAt DESC
  const target = entities[id]
  if (!target) return
  // remove if exists
  const idx = ids.indexOf(id)
  if (idx >= 0) ids.splice(idx, 1)
  // find insert position
  let pos = 0
  while (pos < ids.length) {
    const other = entities[ids[pos]]
    if (!other) break
    if (target.lastMessageAt >= other.lastMessageAt) break
    pos++
  }
  ids.splice(pos, 0, id)
}

const slice = createSlice({
  name: 'chats',
  initialState,
  reducers: {
    applyChatDelta: (s, a: PayloadAction<ChatDelta>) => {
      const { chatId, lastMessageAt, unreadCount } = a.payload
      const existing = s.entities[chatId]
      if (existing) {
        s.entities[chatId] = { ...existing, lastMessageAt, unreadCount }
        insertSorted(s.ids, s.entities, chatId)
      }
    },
    selectChat: (s, a: PayloadAction<string>) => {
      s.selectedChatId = a.payload
    },
    reset: (s) => {
      s.ids = []
      s.entities = {}
      s.offset = 0
      s.loading = false
      s.hasMore = true
      s.selectedChatId = null
    }
  },
  extraReducers: (b) => {
    b.addCase(fetchChatsPage.pending, (s) => {
      s.loading = true
    })
    b.addCase(fetchChatsPage.fulfilled, (s, a) => {
      s.loading = false
      const { offset, chats } = a.payload
      for (const c of chats) {
        s.entities[c.id] = c
        if (!s.ids.includes(c.id)) s.ids.push(c.id)
      }
      // sort loaded portion
      s.ids.sort((aId, bId) => (s.entities[bId]?.lastMessageAt ?? 0) - (s.entities[aId]?.lastMessageAt ?? 0))
      s.offset = offset + chats.length
      s.hasMore = chats.length === PAGE_SIZE
    })
    b.addCase(fetchChatsPage.rejected, (s) => {
      s.loading = false
    })
    b.addCase(markChatRead.fulfilled, (s, a) => {
      const chatId = a.payload
      const existing = s.entities[chatId]
      if (existing) s.entities[chatId] = { ...existing, unreadCount: 0 }
    })
  }
})

export const { applyChatDelta, selectChat, reset } = slice.actions
export default slice.reducer

export const selectSelectedChatId = (state: RootState) => state.chats.selectedChatId
export const selectChatById = (state: RootState, chatId: string) => state.chats.entities[chatId]
export const selectChatIds = (state: RootState) => state.chats.ids
export const selectChatCountLoaded = (state: RootState) => state.chats.ids.length
export const selectChatsHasMore = (state: RootState) => state.chats.hasMore
export const selectChatsLoading = (state: RootState) => state.chats.loading
