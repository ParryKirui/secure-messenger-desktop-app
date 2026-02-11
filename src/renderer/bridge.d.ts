import type { MessengerApi } from '../preload/index'

declare global {
  interface Window {
    messenger: MessengerApi
  }
}

export {}
