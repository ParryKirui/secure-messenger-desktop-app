import React, { useEffect, useMemo, useRef, useState } from 'react'
import { FixedSizeList as List, ListChildComponentProps } from 'react-window'
import { useAppDispatch, useAppSelector } from '../store/hooks'
import {
  fetchChatsPage,
  selectChat,
  markChatRead,
  selectChatIds,
  selectChatById,
  selectSelectedChatId,
  selectChatsHasMore,
  selectChatsLoading,
  selectChatCountLoaded
} from '../store/chatsSlice'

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

type RowData = {
  ids: string[]
  selectedId: string | null
  getChat: (id: string) => any
  onSelect: (id: string) => void
}

export function ChatList() {
  const dispatch = useAppDispatch()
  const ids = useAppSelector(selectChatIds)
  const selectedId = useAppSelector(selectSelectedChatId)
  const hasMore = useAppSelector(selectChatsHasMore)
  const loading = useAppSelector(selectChatsLoading)
  const loaded = useAppSelector(selectChatCountLoaded)

  const { ref, height } = useElementHeight()

  useEffect(() => {
    if (ids.length === 0) dispatch(fetchChatsPage(0))
  }, [dispatch]) // eslint-disable-line react-hooks/exhaustive-deps

  const data: RowData = useMemo(
    () => ({
      ids,
      selectedId,
      getChat: (id) => (stateSelector: any) => stateSelector, // placeholder (not used)
      onSelect: (id) => {
        dispatch(selectChat(id))
        dispatch(markChatRead(id))
      }
    }),
    [ids, selectedId, dispatch]
  )

  // We'll fetch chat object via selector inside row to avoid re-rendering the whole list on updates.
  const Row = ({ index, style }: ListChildComponentProps<RowData>) => {
    const id = ids[index]
    const chat = useAppSelector((s) => selectChatById(s as any, id))
    const isSel = selectedId === id
    if (!chat) return null
    const time = new Date(chat.lastMessageAt).toLocaleString()
    return (
      <div style={style} className={`chatRow ${isSel ? 'selected' : ''}`} onClick={() => data.onSelect(id)}>
        <div className="chatMeta">
          <div className="chatTitle">{chat.title}</div>
          <div className="chatSub">{time}</div>
        </div>
        {chat.unreadCount > 0 ? <div className="unread">{chat.unreadCount}</div> : <div style={{ width: 28 }} />}
      </div>
    )
  }

  const loadMore = () => {
    if (loading || !hasMore) return
    dispatch(fetchChatsPage(loaded))
  }

  return (
    <div className="sidebar">
      <div className="sidebarHeader">
        <div>
          <div style={{ fontWeight: 700 }}>Chats</div>
          <div className="small">Loaded: {loaded} / 200</div>
        </div>
        <button className="btn" onClick={loadMore} disabled={!hasMore || loading}>
          {loading ? 'Loading…' : hasMore ? 'Load more' : 'All loaded'}
        </button>
      </div>

      <div ref={ref} style={{ flex: 1, minHeight: 0 }}>
        <List height={height} width={'100%'} itemCount={ids.length} itemSize={64} itemData={data}>
          {Row as any}
        </List>
      </div>
    </div>
  )
}
