import type { Lang } from './i18n'

export type Rarity = 'Normal' | 'Magic' | 'Rare' | 'Unique' | 'Currency' | 'Gem' | 'Other'
export type ModGroup = 'explicit' | 'implicit' | 'fractured' | 'crafted' | 'enchant' | 'rune' | 'desecrated' | 'skill'

export interface ParsedMod {
  text: string // aralıklar ve etiketler temizlenmiş metin
  group: ModGroup
  affix?: 'prefix' | 'suffix' | 'unique'
  tier?: number
  roll?: { value: number; min: number; max: number }
}

export interface ParsedItem {
  itemClass: string
  rarity: Rarity
  name?: string // yalnızca rare/unique ismi
  title: string // oyunda yazan son başlık satırı, tür çözülmeden önce
  base: string
  itemLevel?: number
  quality?: number
  props: Record<string, number>
  gemLevel?: number
  stack?: number
  sockets?: number
  corrupted: boolean
  mirrored: boolean
  sanctified: boolean
  unidentified: boolean
  mods: ParsedMod[]
}

export interface StatEntry { id: string; text: string; type: string }
export interface StatGroup { id: string; label: string; entries: StatEntry[] }
export interface ItemEntry { type: string; name?: string; text?: string; flags?: { unique?: boolean } }
export interface ItemGroup { id: string; label: string; entries: ItemEntry[] }

export interface FilterRow {
  key: string
  kind: 'prop' | 'stat'
  label: string // oyun metni; uygulamanın kendi satırları için bkz. rowLabel
  value?: number
  min?: number
  max?: number
  on: boolean
  ids: string[] // birden fazla ise "herhangi biri" olarak aranır
  tag?: ModGroup | 'pseudo'
  affix?: ParsedMod['affix']
  tier?: number
  quality?: number // rulonun aralıktaki yeri, 0..1
}

export interface CheckModel {
  item: ParsedItem
  category?: string
  useBase: boolean
  rows: FilterRow[]
  unmatched: string[]
}

export interface Listing {
  id: string
  amount: number
  currency: string
  exalted?: number
  seller: string
  online: boolean
  indexed: string
  itemLevel?: number
  corrupted: boolean
}

export interface SearchResult { queryId: string; total: number; listings: Listing[]; url: string }

export interface MarketPrice {
  name: string
  exalted: number
  divine: number
  change?: number
  history: number[]
  volumeDivine?: number
  group: string // poe.ninja kategorisi
}

export interface Rates { league: string; divineRate: number; prices: MarketPrice[] }

export interface Settings {
  lang: Lang
  league: string
  hotkey: string
  infoKey: string
  codexKey: string
  ratesKey: string
  status: 'securable' | 'available' | 'any'
  tolerance: number // % olarak, mod alt sınırı ne kadar gevşetilsin
  updates: boolean // açılışta yeni sürüme bakılsın mı
}

export type CheckPayload =
  | { ok: true; model: CheckModel; market?: MarketPrice; side: 'left' | 'right'; divineRate: number }
  | { ok: false; error: string; side: 'left' | 'right' }

export type UpdateState = 'off' | 'idle' | 'checking' | 'latest' | 'available' | 'checkFailed' | 'downloading' | 'installing' | 'failed'
export interface UpdateInfo { state: UpdateState; version?: string; percent?: number }

export type Reply<T> = { ok: true; data: T } | { ok: false; error: string; retryIn?: number }
