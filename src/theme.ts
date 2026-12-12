import { useSyncExternalStore } from 'react'

// Appearance: 'system' follows the device; 'light' and 'dark' pin it. The choice lives in
// localStorage (same key as the inline script in index.html and on public card pages, which apply it
// before first paint). <html data-theme> always holds the resolved theme, so CSS needs one selector.
export type ThemePref = 'system' | 'light' | 'dark'

const KEY = 'knowme:theme'
const THEME_COLOR = { light: '#FFFFFF', dark: '#141414' }
const darkQuery = () => matchMedia('(prefers-color-scheme: dark)')
const listeners = new Set<() => void>()

export function getThemePref(): ThemePref {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'light' || v === 'dark' ? v : 'system'
  } catch { return 'system' }
}

export function applyTheme(pref: ThemePref = getThemePref()) {
  const theme = pref === 'dark' || (pref === 'system' && darkQuery().matches) ? 'dark' : 'light'
  document.documentElement.dataset.theme = theme
  document.querySelectorAll('meta[name="theme-color"]').forEach(m => m.setAttribute('content', THEME_COLOR[theme]))
}

export function setThemePref(pref: ThemePref) {
  try { pref === 'system' ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, pref) } catch { /* private mode: applies for this visit only */ }
  applyTheme(pref)
  listeners.forEach(f => f())
}

const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f) } }
export const useThemePref = () => useSyncExternalStore(subscribe, getThemePref, () => 'system' as ThemePref)

// Keep following the device while on 'system', and keep other tabs in step.
darkQuery().addEventListener('change', () => { if (getThemePref() === 'system') applyTheme('system') })
addEventListener('storage', e => { if (e.key === KEY || e.key === null) { applyTheme(); listeners.forEach(f => f()) } })
applyTheme()
