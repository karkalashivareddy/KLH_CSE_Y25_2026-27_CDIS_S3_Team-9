import { useSyncExternalStore } from 'react'

export type CompareSelection = { id: string; name: string; categoryId: string }
const key = 'cr-product-comparison'
const changed = 'cloudresilience:comparison'
let memory = '[]'
let memoryOnly = false

function subscribe(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === key || event.key === null) {
      memoryOnly = false
      listener()
    }
  }
  window.addEventListener(changed, listener)
  window.addEventListener('storage', onStorage)
  return () => {
    window.removeEventListener(changed, listener)
    window.removeEventListener('storage', onStorage)
  }
}

function snapshot() {
  if (memoryOnly) return memory
  try {
    const stored = localStorage.getItem(key)
    return stored ?? '[]'
  } catch {
    memoryOnly = true
    return memory
  }
}

function selections(raw: string): CompareSelection[] {
  try {
    const stored: unknown = JSON.parse(raw)
    if (!Array.isArray(stored)) return []
    return stored.filter((entry): entry is CompareSelection => Boolean(entry && typeof entry.id === 'string' && /^[a-z0-9-]{1,64}$/i.test(entry.id)
      && typeof entry.name === 'string' && typeof entry.categoryId === 'string')).slice(0, 3)
  } catch { return [] }
}

function save(items: CompareSelection[]) {
  memory = JSON.stringify(items)
  try {
    localStorage.setItem(key, memory)
    memoryOnly = false
  } catch {
    memoryOnly = true
  }
  window.dispatchEvent(new Event(changed))
}

export function useComparison() {
  return selections(useSyncExternalStore(subscribe, snapshot))
}

export function addComparison(item: CompareSelection): string | undefined {
  const current = selections(snapshot())
  if (current.some((entry) => entry.id === item.id)) return
  if (current.length >= 3) return 'Compare up to three products. Remove one before adding another.'
  if (current.some((entry) => entry.categoryId !== item.categoryId)) return 'Choose products from the same department to compare them.'
  save([...current, item])
}

export function removeComparison(id: string) {
  save(selections(snapshot()).filter((item) => item.id !== id))
}

export function clearComparison() { save([]) }
