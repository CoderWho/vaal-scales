import type { MarketPrice } from '../core/types'
import { cached, request } from './http'

const TYPES = ['Currency', 'Fragments', 'Runes', 'Essences', 'Ritual', 'Delirium', 'Breach', 'Abyss', 'Expedition', 'UncutGems', 'LineageSupportGems', 'Verisium', 'Idols', 'SoulCores', 'Vaal']
const FRESH = 30 * 60_000

interface Overview {
  core?: { rates?: Record<string, number>; primary?: string }
  lines?: Array<{ id: string; primaryValue?: number; volumePrimaryValue?: number; sparkline?: { totalChange?: number; data?: Array<number | null> } }>
  items?: Array<{ id: string; name: string }>
}

/** poe.ninja toplu takas fiyatları. Bütün değerler divine tabanlıdır. */
export class Market {
  private byName = new Map<string, MarketPrice>()
  private inDivine = new Map<string, number>([['divine', 1]])
  private loading?: Promise<void>
  private loadedAt = 0
  private league = ''
  constructor(private dir: string) {}

  get divineRate(): number { return 1 / (this.inDivine.get('exalted') ?? Infinity) || 0 }

  async ready(league: string): Promise<void> {
    if (league !== this.league) {
      this.league = league
      this.loadedAt = 0
      this.loading = undefined
      this.byName.clear()
      this.inDivine = new Map([['divine', 1]])
    }
    if (Date.now() - this.loadedAt < FRESH) return
    this.loading ??= this.load(league).finally(() => { this.loading = undefined })
    return this.loading
  }

  private async load(league: string): Promise<void> {
    let any = false
    for (const type of TYPES) {
      const view = await cached<Overview>(this.dir, `ninja-${league}-${type}`, FRESH, async () => {
        const res = await request(`https://poe.ninja/poe2/api/economy/exchange/current/overview?league=${encodeURIComponent(league)}&type=${type}`)
        if (!res.ok) throw new Error(`poe.ninja ${res.status}`)
        return (await res.json()) as Overview
      }).catch(() => undefined)
      if (league !== this.league) return
      if (view?.core?.primary && view.core.primary !== 'divine') continue
      any ||= !!view?.lines?.length
      this.absorb(view, type)
    }
    if (any) this.loadedAt = Date.now()
  }

  private absorb(view: Overview | undefined, group: string): void {
    for (const [id, perDivine] of Object.entries(view?.core?.rates ?? {})) if (perDivine > 0) this.inDivine.set(id, 1 / perDivine)
    const names = new Map(view?.items?.map(i => [i.id, i.name]))
    const exalted = this.inDivine.get('exalted')
    for (const line of view?.lines ?? []) {
      if (!line.primaryValue) continue
      this.inDivine.set(line.id, line.primaryValue)
      const name = names.get(line.id)
      if (!name || !exalted) continue
      this.byName.set(name.toLowerCase(), {
        name, group, divine: line.primaryValue, exalted: line.primaryValue / exalted, volumeDivine: line.volumePrimaryValue,
        change: line.sparkline?.totalChange, history: (line.sparkline?.data ?? []).filter((n): n is number => typeof n === 'number'),
      })
    }
  }

  all(): MarketPrice[] { return [...this.byName.values()] }
  find(name: string): MarketPrice | undefined { return this.byName.get(name.toLowerCase()) }

  toExalted(amount: number, currency: string): number | undefined {
    const value = this.inDivine.get(currency), exalted = this.inDivine.get('exalted')
    if (currency === 'exalted') return amount
    return value && exalted ? (amount * value) / exalted : undefined
  }
}
