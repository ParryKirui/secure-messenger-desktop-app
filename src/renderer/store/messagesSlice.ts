import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit'
import type { Message } from '../../shared/types'
import type { RootState } from './index'

const PAGE_SIZE = 50

type ChatMessagesState = {
  items: Message[]
  loading: boolean
  hasMore: boolean
  oldestTs: number | null
  mode: 'normal' | 'search'
  searchQuery: string
  searchResults: Message[]
}

type MessagesState = {
  byChat: Record<string, ChatMessagesState>
}

const initialState: MessagesState = {
  byChat: {}
}

function ensureChatState(state: MessagesState, chatId: string): ChatMessagesState {
  if (!state.byChat[chatId]) {
    state.byChat[chatId] = {
      items: [],
      loading: false,
      hasMore: true,
      oldestTs: null,
      mode: 'normal',
      searchQuery: '',
      searchResults: []
    }
  }
  return state.byChat[chatId]
}

export const loadLatestMessages = createAsyncThunk('messages/loadLatest', async (chatId: string) => {
  const msgs = await window.messenger.getMessages({ chatId, limit: PAGE_SIZE })
  return { chatId, msgs }
})

export const loadOlderMessages = createAsyncThunk('messages/loadOlder', async (chatId: string, { getState }) => {
  const state = getState() as RootState
  const chatState = state.messages.byChat[chatId]
  const beforeTs = chatState?.oldestTs ?? undefined
  const msgs = await window.messenger.getMessages({ chatId, limit: PAGE_SIZE, beforeTs })
  return { chatId, msgs }
})

export const searchInChat = createAsyncThunk('messages/search', async (args: { chatId: string; q: string }) => {
  const msgs = await window.messenger.searchMessages({ chatId: args.chatId, q: args.q, limit: 50 })
  return { chatId: args.chatId, q: args.q, msgs }
})

export const clearSearch = createAsyncThunk('messages/clearSearch', async (chatId: string) => chatId)

export const fetchAndAppendMessage = createAsyncThunk('messages/fetchById', async (args: { chatId: string; messageId: string }) => {
  const msg = await window.messenger.getMessageById(args.messageId)
  return { chatId: args.chatId, msg }
})

const slice = createSlice({
  name: 'messages',
  initialState,
  reducers: {
    resetAll: (s) => {
      s.byChat = {}
    },
    resetChat: (s, a: PayloadAction<string>) => {
      delete s.byChat[a.payload]
    }
  },
  extraReducers: (b) => {
    b.addCase(loadLatestMessages.pending, (s, a) => {
      ensureChatState(s, a.meta.arg).loading = true
    })
    b.addCase(loadLatestMessages.fulfilled, (s, a) => {
      const st = ensureChatState(s, a.payload.chatId)
      st.loading = false
      st.mode = 'normal'
      st.searchQuery = ''
      st.searchResults = []
      st.items = a.payload.msgs
      st.oldestTs = st.items.length ? st.items[0].ts : null
      st.hasMore = a.payload.msgs.length === PAGE_SIZE
    })
    b.addCase(loadLatestMessages.rejected, (s, a) => {
      ensureChatState(s, a.meta.arg).loading = false
    })

    b.addCase(loadOlderMessages.pending, (s, a) => {
      ensureChatState(s, a.meta.arg).loading = true
    })
    b.addCase(loadOlderMessages.fulfilled, (s, a) => {
      const st = ensureChatState(s, a.payload.chatId)
      st.loading = false
      if (a.payload.msgs.length) {
        st.items = [...a.payload.msgs, ...st.items]
        st.oldestTs = st.items[0].ts
      }
      st.hasMore = a.payload.msgs.length === PAGE_SIZE
    })
    b.addCase(loadOlderMessages.rejected, (s, a) => {
      ensureChatState(s, a.meta.arg).loading = false
    })

    b.addCase(searchInChat.pending, (s, a) => {
      ensureChatState(s, a.meta.arg.chatId).loading = true
    })
    b.addCase(searchInChat.fulfilled, (s, a) => {
      const st = ensureChatState(s, a.payload.chatId)
      st.loading = false
      st.mode = 'search'
      st.searchQuery = a.payload.q
      st.searchResults = a.payload.msgs
    })
    b.addCase(searchInChat.rejected, (s, a) => {
      ensureChatState(s, a.meta.arg.chatId).loading = false
    })

    b.addCase(clearSearch.fulfilled, (s, a) => {
      const st = ensureChatState(s, a.payload)
      st.mode = 'normal'
      st.searchQuery = ''
      st.searchResults = []
    })

    b.addCase(fetchAndAppendMessage.fulfilled, (s, a) => {
      if (!a.payload.msg) return
      const st = ensureChatState(s, a.payload.chatId)
      // Append only in normal mode to avoid disrupting search view
      if (st.mode === 'normal') {
        st.items = [...st.items, a.payload.msg]
      }
    })
  }
})

export const { resetAll, resetChat } = slice.actions
export default slice.reducer

export const selectChatMessages = (state: RootState, chatId: string) => state.messages.byChat[chatId]?.items ?? []
export const selectChatMessagesLoading = (state: RootState, chatId: string) => state.messages.byChat[chatId]?.loading ?? false
export const selectChatMessagesHasMore = (state: RootState, chatId: string) => state.messages.byChat[chatId]?.hasMore ?? true
export const selectChatMode = (state: RootState, chatId: string) => state.messages.byChat[chatId]?.mode ?? 'normal'
export const selectChatSearchQuery = (state: RootState, chatId: string) => state.messages.byChat[chatId]?.searchQuery ?? ''
export const selectChatSearchResults = (state: RootState, chatId: string) => state.messages.byChat[chatId]?.searchResults ?? []
