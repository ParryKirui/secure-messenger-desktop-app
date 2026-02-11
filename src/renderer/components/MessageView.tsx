import React, { useEffect, useMemo, useRef, useState } from 'react'
import { VariableSizeList as List, ListChildComponentProps } from 'react-window'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import { selectSelectedChatId, selectChatById } from '../store/chatsSlice'
import {
  loadLatestMessages,
  loadOlderMessages,
  searchInChat,
  clearSearch,
  selectChatMessages,
  selectChatMessagesHasMore,
  selectChatMessagesLoading,
  selectChatMode,
  selectChatSearchQuery,
  selectChatSearchResults
} from '../store/messagesSlice'

function useElementHeight() {
  const ref = useRef<HTMLDivElement | null>(null)
  const [height, setHeight] = useState(300)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const resize = () => setHeight(Math.max(200, el.getBoundingClientRect().height))
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(el)
    window.addEventListener('resize', resize)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', resize)
    }
  }, [])

  return { ref, height }
}

function estimateRowHeight(body: string) {
  const base = 54
  const perLine = 18
  const approxCharsPerLine = 70
  const lines = Math.max(1, Math.ceil(body.length / approxCharsPerLine))
  return Math.min(220, base + lines * perLine)
}

type RowData = { items: { id: string; sender: string; ts: number; body: string }[] }

export function MessageView() {
  const dispatch = useAppDispatch()
  const selectedChatId = useAppSelector(selectSelectedChatId)
  const chat = useAppSelector((s) => (selectedChatId ? selectChatById(s as any, selectedChatId) : null))

  const msgs = useAppSelector((s) => (selectedChatId ? selectChatMessages(s as any, selectedChatId) : []))
  const hasMore = useAppSelector((s) => (selectedChatId ? selectChatMessagesHasMore(s as any, selectedChatId) : false))
  const loading = useAppSelector((s) => (selectedChatId ? selectChatMessagesLoading(s as any, selectedChatId) : false))

  const mode = useAppSelector((s) => (selectedChatId ? selectChatMode(s as any, selectedChatId) : 'normal'))
  const q = useAppSelector((s) => (selectedChatId ? selectChatSearchQuery(s as any, selectedChatId) : ''))
  const searchResults = useAppSelector((s) => (selectedChatId ? selectChatSearchResults(s as any, selectedChatId) : []))

  const [searchText, setSearchText] = useState('')
  const { ref, height } = useElementHeight()
  const listRef = useRef<List>(null)
  const sizeMap = useRef<Record<string, number>>({})

  useEffect(() => {
    if (!selectedChatId) return
    dispatch(loadLatestMessages(selectedChatId))
    setSearchText('')
  }, [selectedChatId, dispatch])

  const items = mode === 'search' ? searchResults : msgs

  useEffect(() => {
    // reset size cache when items change significantly
    sizeMap.current = {}
    listRef.current?.resetAfterIndex(0, true)
  }, [selectedChatId, mode, items.length])

  const data: RowData = useMemo(() => ({ items }), [items])

  const getSize = (index: number) => {
    const item = items[index]
    if (!item) return 72
    const cached = sizeMap.current[item.id]
    if (cached) return cached
    const h = estimateRowHeight(item.body)
    sizeMap.current[item.id] = h
    return h
  }

  const Row = ({ index, style }: ListChildComponentProps<RowData>) => {
    const m = items[index]
    if (!m) return null
    const time = new Date(m.ts).toLocaleString()
    return (
      <div style={style} className="msgRow">
        <div className="msgTop">
          <div className="msgSender">{m.sender}</div>
          <div className="msgTime">{time}</div>
        </div>
        <div className="msgBody">{m.body}</div>
      </div>
    )
  }

  const onLoadOlder = () => {
    if (!selectedChatId) return
    dispatch(loadOlderMessages(selectedChatId))
  }

  const onSearch = () => {
    if (!selectedChatId) return
    const trimmed = searchText.trim()
    if (!trimmed) {
      dispatch(clearSearch(selectedChatId))
      return
    }
    dispatch(searchInChat({ chatId: selectedChatId, q: trimmed }))
  }

  const onClear = () => {
    if (!selectedChatId) return
    setSearchText('')
    dispatch(clearSearch(selectedChatId))
  }

  if (!selectedChatId) {
    return (
      <div className="content">
        <div className="contentHeader">
          <div style={{ fontWeight: 700 }}>Messages</div>
        </div>
        <div className="empty">Select a chat to view messages.</div>
      </div>
    )
  }

  return (
    <div className="content">
      <div className="contentHeader">
        <div style={{ fontWeight: 800, minWidth: 120 }}>{chat?.title ?? 'Chat'}</div>
        <input
          className="searchInput"
          value={searchText}
          placeholder="Search messages in this chat (substring, limit 50)…"
          onChange={(e) => setSearchText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') onSearch()
            if (e.key === 'Escape') onClear()
          }}
        />
        <button className="btn" onClick={onSearch} disabled={loading}>
          Search
        </button>
        <button className="btn" onClick={onClear} disabled={loading && mode === 'normal'}>
          Clear
        </button>
      </div>

      <div style={{ padding: '8px 14px', display: 'flex', gap: 8, alignItems: 'center' }}>
        <button className="btn primary" onClick={onLoadOlder} disabled={!hasMore || loading || mode === 'search'}>
          {loading ? 'Loading…' : hasMore ? 'Load older messages' : 'No more'}
        </button>
        <div className="small">
          Mode: <span style={{ color: 'rgba(229,231,235,0.9)' }}>{mode === 'search' ? `Search (“${q}”)` : 'Normal'}</span>
          {' · '}
          Showing: {items.length}
        </div>
      </div>

      <div className="messages" ref={ref}>
        <div className="msgList">
          <List
            ref={listRef}
            height={height}
            width={'100%'}
            itemCount={items.length}
            itemSize={getSize}
            itemData={data}
          >
            {Row as any}
          </List>
        </div>
      </div>
    </div>
  )
}
