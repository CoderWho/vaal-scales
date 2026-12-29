import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { L } from '../core/i18n'

export const USER_AGENT = 'poe2-price-overlay/0.1'

export class UserError extends Error {
  constructor(message: string, public retryIn?: number) { super(message) }
}

export async function request(url: string, init: RequestInit = {}): Promise<Response> {
  try {
    return await fetch(url, {
      ...init,
      headers: { 'user-agent': USER_AGENT, accept: 'application/json', ...init.headers },
      signal: AbortSignal.timeout(15_000),
    })
  } catch {
    throw new UserError(L.offlineError)
  }
}

/** Diskte saklanan JSON. Süresi dolunca yenilenir; ağ yoksa eski kopya kullanılır. */
export async function cached<T>(dir: string, name: string, maxAgeMs: number, load: () => Promise<T>): Promise<T> {
  const file = join(dir, name.replace(/[^\w.-]+/g, '_') + '.json')
  let old: { at: number; data: T } | undefined
  try { old = JSON.parse(await readFile(file, 'utf8')) } catch { /* önbellek yok */ }
  if (old && Date.now() - old.at < maxAgeMs) return old.data
  try {
    const data = await load()
    await mkdir(dir, { recursive: true })
    await writeFile(file, JSON.stringify({ at: Date.now(), data }))
    return data
  } catch (e) {
    if (old) return old.data
    throw e
  }
}
