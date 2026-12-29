import type { Listing } from './types'

export interface Verdict { low: number; high: number; mid: number; used: number; dropped: string[]; median: number }

/**
 * En ucuz ilanlardan makul bir aralık çıkarır. Medyanın yarısından ucuz tekil ilanlar
 * (sahte/yanlış fiyat olma ihtimali yüksek) hesaba katılmaz ama arayüzde işaretlenir.
 */
export function verdict(listings: Listing[]): Verdict | undefined {
  const priced = listings.filter(l => l.exalted !== undefined && l.exalted > 0).sort((a, b) => a.exalted! - b.exalted!)
  if (!priced.length) return undefined
  const median = at(priced, 0.5)
  const kept = priced.length >= 4 ? priced.filter(l => l.exalted! >= median * 0.5) : priced
  const dropped = priced.filter(l => !kept.includes(l)).map(l => l.id)
  return { low: at(kept, 0.1), mid: at(kept, 0.35), high: at(kept, 0.6), used: kept.length, dropped, median }
}

function at(list: Listing[], q: number): number {
  const i = (list.length - 1) * q
  const a = list[Math.floor(i)]!.exalted!, b = list[Math.ceil(i)]!.exalted!
  return a + (b - a) * (i - Math.floor(i))
}
