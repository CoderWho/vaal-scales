import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { LANGS } from '../core/i18n'
import type { Settings } from '../core/types'

export const DEFAULTS: Settings = { lang: 'en', league: '', hotkey: 'Ctrl+D', codexKey: 'Ctrl+Shift+F', ratesKey: 'Ctrl+Shift+E', status: 'securable', tolerance: 10 }
/** En az bir Ctrl/Alt ister: tek harfli kısayol oyunun kendi tuşlarını yutardı. */
export const HOTKEY = /^(?=.*(?:Ctrl|Alt)\+)(?:Ctrl\+)?(?:Alt\+)?(?:Shift\+)?(?:[A-Z0-9]|F(?:[1-9]|1[0-2]))$/

export function clean(input: Partial<Settings>, base: Settings): Settings {
  const key = (k: unknown, old: string) => typeof k === 'string' && HOTKEY.test(k) ? k : old
  const hotkey = key(input.hotkey, base.hotkey), codexKey = key(input.codexKey, base.codexKey), ratesKey = key(input.ratesKey, base.ratesKey)
  const clash = new Set([hotkey, codexKey, ratesKey]).size < 3
  return {
    lang: LANGS.find(([l]) => l === input.lang)?.[0] ?? base.lang,
    league: typeof input.league === 'string' && input.league.length < 80 ? input.league : base.league,
    hotkey: clash ? base.hotkey : hotkey,
    codexKey: clash ? base.codexKey : codexKey,
    ratesKey: clash ? base.ratesKey : ratesKey,
    status: (['securable', 'available', 'any'] as const).find(s => s === input.status) ?? base.status,
    tolerance: Number.isFinite(input.tolerance) ? Math.min(50, Math.max(0, Math.round(input.tolerance!))) : base.tolerance,
  }
}

export function readSettings(file: string): Settings {
  try { return clean(JSON.parse(readFileSync(file, 'utf8')), DEFAULTS) } catch { return { ...DEFAULTS } }
}

export function writeSettings(file: string, s: Settings): void {
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, JSON.stringify(s, null, 2))
}
