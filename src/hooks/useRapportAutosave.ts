import { useEffect, useRef } from 'react'
import { persistRapport } from '../lib/storageV3'
import type { Rapport } from '../types'

/** Debounced autosave: writes to V3 whenever rapport is in 'saving' state. */
export function useRapportAutosave(
  rapport: Rapport | null,
  loadingRapport: boolean,
  saveStatus: 'saved' | 'saving' | 'error',
  setSaveStatus: React.Dispatch<React.SetStateAction<'saved' | 'saving' | 'error'>>,
) {
  const saveTimer = useRef<number | undefined>(undefined)
  const saveSeq = useRef(0)
  const pending = useRef<Rapport | null>(null)

  useEffect(() => {
    if (!rapport || loadingRapport || saveStatus !== 'saving') return
    pending.current = rapport
    window.clearTimeout(saveTimer.current)
    const seq = ++saveSeq.current
    saveTimer.current = window.setTimeout(() => {
      const draft = pending.current
      pending.current = null
      if (!draft) return
      void persistRapport(draft)
        .then(() => {
          if (saveSeq.current === seq) setSaveStatus('saved')
        })
        .catch(() => {
          if (saveSeq.current === seq) setSaveStatus('error')
        })
    }, 400)
    return () => window.clearTimeout(saveTimer.current)
  }, [rapport, loadingRapport, saveStatus, setSaveStatus])

  // Leaving the workspace (or the page) cancels the effect above, which would
  // otherwise drop edits made inside the 400 ms window. Write them immediately.
  useEffect(() => {
    const flush = () => {
      const draft = pending.current
      if (!draft) return
      pending.current = null
      window.clearTimeout(saveTimer.current)
      void persistRapport(draft).catch(() => {})
    }
    window.addEventListener('pagehide', flush)
    return () => {
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [])
}
