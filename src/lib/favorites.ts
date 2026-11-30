
import { useSyncExternalStore } from 'react'

const STORAGE_KEY = 'gongmo-guide:favorites:v1'

const EMPTY_FAVORITES: number[] = []

let cachedRaw: string | null | undefined = undefined
let cachedFavorites: number[] = EMPTY_FAVORITES

const listeners = new Set<() => void>()

function getFavoritesSnapshot(): number[] {
  if (typeof window === 'undefined') {
    return EMPTY_FAVORITES
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)

    if (raw === cachedRaw) {
      return cachedFavorites
    }

    cachedRaw = raw

    if (!raw) {
      cachedFavorites = EMPTY_FAVORITES
      return cachedFavorites
    }

    const parsed: unknown = JSON.parse(raw)

    if (!Array.isArray(parsed)) {
      cachedFavorites = EMPTY_FAVORITES
      return cachedFavorites
    }

    cachedFavorites = Array.from(
      new Set(
        parsed.filter(
          (id): id is number =>
            typeof id === 'number' &&
            Number.isSafeInteger(id) &&
            id > 0
        )
      )
    )

    return cachedFavorites
  } catch {
    cachedFavorites = EMPTY_FAVORITES
    return cachedFavorites
  }
}

function notifyListeners() {
  listeners.forEach((listener) => listener())
}

function handleStorageChange(event: StorageEvent) {
  if (
    event.key === STORAGE_KEY ||
    event.key === null
  ) {
    cachedRaw = undefined
    notifyListeners()
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)

  if (listeners.size === 1) {
    window.addEventListener(
      'storage',
      handleStorageChange
    )
  }

  return () => {
    listeners.delete(listener)

    if (listeners.size === 0) {
      window.removeEventListener(
        'storage',
        handleStorageChange
      )
    }
  }
}

function getServerSnapshot() {
  return EMPTY_FAVORITES
}

export function useFavorites(): number[] {
  return useSyncExternalStore(
    subscribe,
    getFavoritesSnapshot,
    getServerSnapshot
  )
}

function saveFavorites(ids: number[]): boolean {
  if (typeof window === 'undefined') {
    return false
  }

  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(ids)
    )

    cachedRaw = undefined
    notifyListeners()

    return true
  } catch {
    return false
  }
}

export function toggleFavorite(id: number): boolean {
  if (!Number.isSafeInteger(id) || id <= 0) {
    return false
  }

  const current = getFavoritesSnapshot()

  const next = current.includes(id)
    ? current.filter((item) => item !== id)
    : [...current, id]

  return saveFavorites(next)
}

export function removeFavorite(id: number): boolean {
  const current = getFavoritesSnapshot()

  return saveFavorites(
    current.filter((item) => item !== id)
  )
}

export function clearFavorites(): boolean {
  return saveFavorites([])
}
