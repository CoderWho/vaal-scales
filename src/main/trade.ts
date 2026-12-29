import { L } from '../core/i18n'
import { RateLimiter } from '../core/ratelimit'
import type { ItemGroup, Listing, SearchResult, Settings, StatGroup } from '../core/types'
import { cached, request, UserError } from './http'

const SITE = 'https://www.pathofexile.com'
const API = `${SITE}/api/trade2`
const DAY = 24 * 3600_000
/** Bundan uzun beklemelerde arayüzü kilitlemek yerine kullanıcıya süreyi söyleriz. */
const MAX_SILENT_WAIT = 4000

const searchLimit = new RateLimiter([{ hits: 5, period: 10 }, { hits: 15, period: 60 }, { hits: 30, period: 300 }])
const fetchLimit = new RateLimiter([{ hits: 12, period: 4 }, { hits: 16, period: 12 }, { hits: 50, period: 300 }])

async function limited(limiter: RateLimiter, url: string, init?: RequestInit): Promise<any> {
  const wait = limiter.waitTime()
  if (wait > MAX_SILENT_WAIT) throw tooFast(wait)
  if (wait > 0) await new Promise(r => setTimeout(r, wait))
  limiter.take()
  const res = await request(url, init)
  limiter.update(res.headers)
  if (res.status === 429) throw tooFast(limiter.waitTime() || 60_000)
  const body: any = await res.json().catch(() => undefined)
  if (!res.ok || !body) {
    const message = body?.error?.message
    throw new UserError(message ? L.siteRefused(message) : L.siteDown(res.status))
  }
  return body
}

const tooFast = (ms: number) => new UserError(L.tooFast, Math.ceil(ms / 1000))

async function data<T>(dir: string, kind: string, age = DAY): Promise<T> {
  return cached(dir, `trade-${kind}`, age, async () => {
    const res = await request(`${API}/data/${kind}`)
    if (!res.ok) throw new UserError(L.dataFailed(res.status))
    return ((await res.json()) as { result: T }).result
  })
}

export async function loadTradeData(dir: string) {
  const [stats, items, leagues] = await Promise.all([
    data<StatGroup[]>(dir, 'stats'), data<ItemGroup[]>(dir, 'items'), data<Array<{ id: string; realm: string }>>(dir, 'leagues', DAY / 4),
  ])
  return { stats, items, leagues: leagues.filter(l => l.realm === 'poe2').map(l => l.id) }
}

export async function search(body: object, settings: Settings, toExalted: (amount: number, currency: string) => number | undefined): Promise<SearchResult> {
  const league = encodeURIComponent(settings.league)
  const found = await limited(searchLimit, `${API}/search/poe2/${league}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  })
  const hashes: string[] = (found.result ?? []).slice(0, 10)
  const url = `${SITE}/trade2/search/poe2/${league}/${found.id}`
  if (!hashes.length) return { queryId: found.id, total: 0, listings: [], url }
  const page = await limited(fetchLimit, `${API}/fetch/${hashes.join(',')}?query=${encodeURIComponent(found.id)}&realm=poe2`)
  const listings: Listing[] = (page.result ?? []).filter((r: any) => r?.listing?.price).map((r: any) => ({
    id: String(r.id),
    amount: Number(r.listing.price.amount),
    currency: String(r.listing.price.currency),
    exalted: toExalted(Number(r.listing.price.amount), String(r.listing.price.currency)),
    seller: String(r.listing.account?.name ?? '?'),
    online: !!r.listing.account?.online,
    indexed: String(r.listing.indexed),
    itemLevel: r.item?.ilvl || undefined,
    corrupted: !!r.item?.corrupted,
  }))
  return { queryId: found.id, total: found.total, listings, url }
}
