'use client'

import { useEffect, useRef } from 'react'

/**
 * Periodically invokes `onRefresh` in the background while the tab is visible,
 * skipping overlapping calls and triggering an immediate refresh on tab focus.
 */
export function useAutoRefresh(
  onRefresh: () => Promise<void> | void,
  intervalMs = 5000,
  enabled = true,
) {
  const callbackRef = useRef(onRefresh)
  const inFlightRef = useRef(false)

  useEffect(() => {
    callbackRef.current = onRefresh
  }, [onRefresh])

  useEffect(() => {
    if (!enabled) return

    const run = async () => {
      if (inFlightRef.current) return
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      inFlightRef.current = true
      try {
        await callbackRef.current()
      } finally {
        inFlightRef.current = false
      }
    }

    const timer = window.setInterval(() => {
      void run()
    }, intervalMs)

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void run()
      }
    }

    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [intervalMs, enabled])
}
