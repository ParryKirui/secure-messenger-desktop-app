import { createSlice, PayloadAction, createAsyncThunk } from '@reduxjs/toolkit'
import type { ConnectionState } from '../../shared/types'

export const initConnectionState = createAsyncThunk('connection/init', async () => {
  return await window.messenger.getConnectionState()
})

type ConnectionSliceState = {
  state: ConnectionState
}

const initialState: ConnectionSliceState = {
  state: 'offline'
}

const slice = createSlice({
  name: 'connection',
  initialState,
  reducers: {
    setState: (s, a: PayloadAction<ConnectionState>) => {
      s.state = a.payload
    }
  },
  extraReducers: (b) => {
    b.addCase(initConnectionState.fulfilled, (s, a) => {
      s.state = a.payload
    })
  }
})

export const { setState } = slice.actions
export default slice.reducer
