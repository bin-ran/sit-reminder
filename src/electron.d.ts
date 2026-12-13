import type { BinranApi } from '../shared/api'

declare global {
  interface Window {
    binran: BinranApi
  }
}

export {}
