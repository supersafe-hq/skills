export type Window = { percentUsed: number; resetsAt?: string }

export type Usage = {
  sevenDay: Window | null
  fiveHour: Window | null
  contextPercent: number | null
  contextTokens: number | null
  contextWindow: number
}

export type Cache = { at: number; ttlMs: number }

// Which item's details are open below the band.
export type Details = 'usage' | 'cache'

declare module 'claude-code' {
  interface PluginState {
    'usage-band': {
      usage: Usage | null
      cache: Cache | null
      now: number
      isCompactQueued: boolean
      openDetails: Details | null
      model: string | null
    }
  }
}
