import React, { useEffect, useMemo } from 'react'
import { useAppDispatch, useAppSelector } from './store/hooks'
import { initConnectionState, setState as setConnState } from './store/connectionSlice'
import { applyChatDelta, fetchChatsPage, reset as resetChats, selectSelectedChatId, markChatRead } from './store/chatsSlice'
import { fetchAndAppendMessage, resetAll as resetMessages } from './store/messagesSlice'
import { ChatList } from './components/ChatList'
import { MessageView } from './components/MessageView'

export function App() {
  const dispatch = useAppDispatch()
  const conn = useAppSelector((s) => s.connection.state)
  const selectedChatId = useAppSelector(selectSelectedChatId)

  const connBadge = useMemo(() => {
    if (conn === 'connected') return { cls: 'badge ok', text: 'Connected' }
    if (conn === 'reconnecting') return { cls: 'badge warn', text: 'Reconnecting' }
    return { cls: 'badge bad', text: 'Offline' }
  }, [conn])

  useEffect(() => {
    dispatch(initConnectionState())
    dispatch(fetchChatsPage(0))

    const unsubConn = window.messenger.onConnectionState((s) => dispatch(setConnState(s)))
    const unsubChat = window.messenger.onChatUpdated((d) => dispatch(applyChatDelta(d)))
    const unsubMsg = window.messenger.onNewMessage((d) => {
      if (selectedChatId && d.chatId === selectedChatId) {
        dispatch(fetchAndAppendMessage({ chatId: d.chatId, messageId: d.messageId }))
        // keep unread at 0 while chat is open
        dispatch(markChatRead(d.chatId))
      }
    })

    return () => {
      unsubConn()
      unsubChat()
      unsubMsg()
    }
  }, [dispatch, selectedChatId])

  const reseed = async () => {
    await window.messenger.seed(true)
    dispatch(resetChats())
    dispatch(resetMessages())
    dispatch(fetchChatsPage(0))
  }

  const drop = async () => {
    await window.messenger.simulateDrop()
  }

  return (
    <div className="app">
      <div className="topbar">
        <div className="title">
          <span>Secure Messenger Desktop</span>
          <span className={connBadge.cls}>{connBadge.text}</span>
        </div>
        <div className="actions">
          <button className="btn" onClick={drop}>Simulate connection drop</button>
          <button className="btn primary" onClick={reseed}>Reseed data</button>
        </div>
      </div>

      <div className="main">
        <ChatList />
        <MessageView />
      </div>
    </div>
  )
}
