import { L, LANGS, rowLabel, setLang } from '../core/i18n'
import { round } from '../core/parser'
import { verdict } from '../core/price'
import type { CheckPayload, FilterRow, Listing, MarketPrice, Reply, SearchResult, Settings, UpdateInfo } from '../core/types'
import { samples } from '../../tests/samples'
import { Codex } from './codex'
import { h, svg, type Child } from './dom'
import { fmt } from './format'
import { RatesPage } from './rates'

interface Bridge { on(name: string, fn: (p: any) => void): void; call<T>(name: string, arg?: unknown): Promise<Reply<T>> }
const vaal = (window as unknown as { vaal: Bridge }).vaal
type Ready = Extract<CheckPayload, { ok: true }>
type Trade = { state: 'idle' } | { state: 'loading' } | { state: 'error'; error: string; until?: number } | { state: 'done'; result: SearchResult }

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!
const panel = $('#panel'), toastBox = $('#toast'), tip = $('#tip')
const mode = new URLSearchParams(location.search)
const demo = mode.has('demo'), desk = mode.has('desk') // desk: tepsiden açılan, oyundan bağımsız pencere

type View = 'item' | 'settings' | 'codex' | 'rates' | 'about'
let view: View = 'item'
let before: Exclude<View, 'settings' | 'about'> | undefined // ayarlar kapanınca dönülecek yer
let current: CheckPayload | undefined
let trade: Trade = { state: 'idle' }
let dirty = false // filtre değişti ama yeniden aranmadı
let showAll = false
let ticket = 0
let config: { settings: Settings; leagues: string[]; panelKey: string } | undefined

const CORNER = '<svg viewBox="0 0 34 34" aria-hidden="true"><path d="M1 33V9L9 1h24M6 33V12l6-6h21M6 20h7v-7M10 10l5 5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M17 14l3 3-3 3-3-3z" fill="currentColor"/></svg>'
const SCALE = '<svg viewBox="0 0 64 40" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.6"><path d="M32 5v27M22 36h20M26 32h12"/><path class="beam" d="M10 11h44M10 11l-6 13h12zM54 11l-6 13h12z"/></g><path d="M32 1l4 4-4 4-4-4z" fill="currentColor"/></svg>'

const SHORT: Record<string, string> = { exalted: 'ex', divine: 'div', chaos: 'c' }
const rate = () => (current?.ok ? current.divineRate : 0)

function coin(ex: number): { n: string; unit: string } {
  const r = rate()
  return r && ex >= r * 0.8 ? { n: fmt(ex / r), unit: 'div' } : { n: fmt(ex), unit: 'ex' }
}
function span(lo: number, hi: number): { n: string; unit: string } {
  const r = rate(), div = !!r && hi >= r * 0.8, k = div ? r : 1
  const a = fmt(lo / k), b = fmt(hi / k)
  return { n: a === b ? a : `${a} – ${b}`, unit: div ? 'div' : 'ex' }
}
const COIN: Record<string, string> = { ex: 'Exalted Orb', div: 'Divine Orb', c: 'Chaos Orb' }
const unit = (u: string) => h(`span.unit.u-${u}`, { lang: 'en', title: COIN[u] }, u)
const why = (v: { median: number }) => { const m = coin(v.median); return L.droppedWhy(`${m.n} ${m.unit}`) }

function ago(iso: string): string {
  const m = Math.max(0, (Date.now() - Date.parse(iso)) / 60000)
  return m < 60 ? `${Math.floor(m)}${L.minutes}` : m < 1440 ? `${Math.floor(m / 60)}${L.hours}` : `${Math.floor(m / 1440)}${L.days}`
}

// --- çizim ---
function render(): void {
  tip.hidden = true
  const scroll = panel.querySelector('.body')?.scrollTop ?? 0
  const typing = view === 'codex' && codex.focused, box = view === 'rates' ? rates.focused : undefined
  panel.dataset.view = view
  const kids = (view === 'settings' ? settingsView() : view === 'about' ? aboutView() : view === 'codex' ? codex.view([nav(), toolbar()], toolbar()) : view === 'rates' ? rates.view([nav(), toolbar()]) : itemView()).filter((c): c is Node | string => !!c)
  panel.replaceChildren(...['tl', 'tr', 'bl', 'br'].map(c => svg(CORNER, `corner ${c}`)), ...kids)
  const body = panel.querySelector('.body')
  if (body && view !== 'codex') body.scrollTop = scroll
  if (typing) codex.restore()
  box?.focus()
}

/** Sol üst: sayfalar arası geçiş. Fiyat panelinde kitap simgesi o eşyayı açar. */
function nav(): HTMLElement {
  const item = view === 'item' && current?.ok ? current.model.item : undefined
  const name = item && (item.rarity === 'Unique' && item.name ? item.name : item.base)
  const tip = name ? L.itemInfo : L.codex
  return h('div.tools.nav', {},
    h('button.icon', { onclick: () => openCodex(name), title: tip, 'aria-label': tip, 'aria-current': view === 'codex' && 'page' }, svg('<svg viewBox="0 0 20 20"><path d="M10 5C8 3.500 5 3 2 3.500V16c3-.500 6 0 8 1.500 2-1.500 5-2 8-1.500V3.500C15 3 12 3.500 10 5zM10 5v12.500" fill="none" stroke="currentColor" stroke-width="1.400"/></svg>')),
    h('button.icon', { onclick: openRates, title: L.rates, 'aria-label': L.rates, 'aria-current': view === 'rates' && 'page' }, svg('<svg viewBox="0 0 20 20"><path d="M2 7h14l-4-4M18 13H4l4 4" fill="none" stroke="currentColor" stroke-width="1.600"/></svg>')))
}

function toolbar(): HTMLElement {
  return h('div.tools', {},
    h('button.icon', { onclick: () => void openSettings(), title: L.settings, 'aria-label': L.settings }, svg('<svg viewBox="0 0 20 20"><path d="M10 2l2 3 3.500-.5.5 3.500 3 2-3 2-.5 3.500L12 15l-2 3-2-3-3.500.5L4 12l-3-2 3-2 .5-3.500L8 5z" fill="none" stroke="currentColor" stroke-width="1.300"/><circle cx="10" cy="10" r="2.200" fill="currentColor"/></svg>')),
    h('button.icon', { onclick: close, title: L.close, 'aria-label': L.close }, svg('<svg viewBox="0 0 20 20"><path d="M4 4l12 12M16 4L4 16" stroke="currentColor" stroke-width="1.800"/></svg>')))
}

function itemView(): Child[] {
  if (!current) return [nav(), toolbar(), h('div.body.center', {}, svg(SCALE, 'scale swing'), h('p', {}, L.reading))]
  if (!current.ok) return [nav(), toolbar(), h('div.body.center', {}, svg(SCALE, 'scale'), h('p', {}, current.error))]
  const { model, market } = current
  const { item } = model
  const sub = [item.name && item.base, item.itemLevel && `iLvl ${item.itemLevel}`, item.quality && L.quality(item.quality), item.unidentified && L.unidentified].filter(Boolean).join('  ·  ')
  return [
    h(`header.plate.r-${item.rarity.toLowerCase()}`, {}, nav(), toolbar(),
      h('h1', { lang: 'en' }, item.name ?? item.base), sub ? h('p', { lang: 'en' }, sub) : '',
      item.corrupted && h('span.corrupt', { lang: 'en' }, 'Corrupted'), item.mirrored && h('span.corrupt.mirror', { lang: 'en' }, 'Mirrored')),
    h('div.body', {}, ...(market ? marketView(market, item.stack) : [verdictView(), filtersView(), listingsView()])),
    market ? '' : footer(),
  ]
}

function marketView(m: MarketPrice, stack = 1): Child[] {
  const one = coin(m.exalted), all = coin(m.exalted * stack)
  const up = (m.change ?? 0) >= 0
  return [
    h('section.verdict', {}, h('div.price', {}, h('b', {}, one.n), unit(one.unit)),
      h('p.note', {}, one.unit === 'div' ? `${fmt(m.exalted)} ex` : m.divine >= 0.001 ? `${round(m.divine, 4).toLocaleString(L.locale)} div` : L.each)),
    stack > 1 && h('section.total', {}, h('span', {}, L.stack(stack)), h('strong', {}, all.n, ' ', unit(all.unit))),
    m.history.length > 1 && h('section.trend', {}, h('div.row', {}, h('span', {}, L.week), h(`strong.${up ? 'up' : 'down'}`, {}, `${up ? '+' : ''}${round(m.change ?? 0).toLocaleString(L.locale)}%`)), spark(m.history)),
    h('p.source', {}, L.ninja),
  ]
}

function spark(data: number[]): Element {
  const lo = Math.min(...data), hi = Math.max(...data), k = hi - lo || 1
  const pts = data.map((v, i) => `${round((i / (data.length - 1)) * 396 + 2)},${round(50 - ((v - lo) / k) * 44)}`)
  return svg(`<svg viewBox="0 0 400 56" preserveAspectRatio="none" role="img" aria-label="${L.trend}"><polygon points="2,56 ${pts.join(' ')} 398,56"/><polyline points="${pts.join(' ')}"/></svg>`, 'spark')
}

function verdictView(): HTMLElement {
  if (trade.state === 'loading' || trade.state === 'idle') return h('section.verdict', {}, svg(SCALE, 'scale swing'), h('p.note', {}, L.weighing))
  if (trade.state === 'error') {
    const left = trade.until ? Math.ceil((trade.until - Date.now()) / 1000) : 0
    return h('section.verdict.bad', {}, h('p', {}, trade.error), h('p.note', { id: 'countdown' }, left > 0 ? L.retryIn(left) : ''),
      !trade.until && h('button.quiet', { onclick: () => void search() }, L.retry))
  }
  const { result } = trade
  const v = verdict(result.listings)
  if (!result.total) return h('section.verdict', {}, h('div.price.none', {}, L.noMatch), h('p.note', {}, L.noMatchHint),
    h('button.quiet', { onclick: relax }, L.relax))
  if (!v) return h('section.verdict', {}, h('div.price.none', {}, L.noPrice), h('p.note', {}, L.noPriceHint))
  const s = span(v.low, v.high)
  const few = v.used < 4
  return h('section.verdict', {}, h('div.price', {}, h('b', {}, s.n), unit(s.unit)),
    h('p.note', {}, few ? L.few(v.used) : L.cheapest(v.used), v.dropped.length > 0 && ' · ', v.dropped.length > 0 && h('span.why', { title: why(v) }, L.dropped(v.dropped.length))),
    beam(result.listings, v))
}

/** İmza öğe: ilanlar terazi kolunda çentik olarak durur (log ölçek), önerilen aralık parlar. */
function beam(listings: Listing[], v: NonNullable<ReturnType<typeof verdict>>): HTMLElement {
  const priced = listings.filter(l => l.exalted)
  const logs = priced.map(l => Math.log(l.exalted!))
  const lo = Math.min(...logs), hi = Math.max(...logs), k = hi - lo
  if (k < 0.02) return h('span')
  const x = (ex: number) => 3 + ((Math.log(ex) - lo) / k) * 94
  const a = coin(Math.exp(lo)), b = coin(Math.exp(hi))
  return h('div.beam', { role: 'img', 'aria-label': L.spread },
    h('i.glow', { style: `left:${x(v.low)}%;width:${Math.max(1, x(v.high) - x(v.low))}%` }),
    ...priced.map(l => h(`i.notch${v.dropped.includes(l.id) ? '.off' : ''}`, { style: `left:${x(l.exalted!)}%`, title: `${l.amount} ${l.currency}${v.dropped.includes(l.id) ? `\n${why(v)}` : ''}` })),
    h('span', {}, `${a.n} ${a.unit}`), h('span', {}, `${b.n} ${b.unit}`))
}

const TAG: Record<string, string> = { implicit: 'implicit', fractured: 'fractured', crafted: 'crafted', enchant: 'enchant', rune: 'rune', desecrated: 'desecrated', skill: 'skill' }
const tagText = (t: string) => t === 'pseudo' ? L.total : TAG[t]

function filtersView(): HTMLElement {
  const { model } = current as Ready
  const main = model.rows.filter(r => r.on || (r.kind === 'stat' && r.tag !== 'rune' && r.tag !== 'enchant' && r.tag !== 'skill'))
  const rest = model.rows.filter(r => !main.includes(r))
  const canSwap = !!model.category && (model.item.rarity === 'Rare' || model.item.rarity === 'Magic')
  return h('section.filters', {},
    canSwap && h('div.scope', { role: 'group', 'aria-label': L.scope },
      h('button', { 'aria-pressed': String(!model.useBase), onclick: () => { model.useBase = false; touch() } }, L.anyBase),
      h('button', { 'aria-pressed': String(model.useBase), lang: 'en', onclick: () => { model.useBase = true; touch() } }, model.item.base)),
    ...main.map(filterRow),
    rest.length > 0 && h('button.more', { 'aria-expanded': String(showAll), onclick: () => { showAll = !showAll; render() } }, showAll ? L.hideRest : L.moreFilters(rest.length)),
    ...(showAll ? rest.map(filterRow) : []),
    model.unmatched.length > 0 && h('p.warn', {}, L.unmatched, h('span', { lang: 'en' }, model.unmatched.join(' / '))))
}

function filterRow(r: FilterRow): HTMLElement {
  const set = (k: 'min' | 'max') => (e: Event) => {
    const raw = (e.target as HTMLInputElement).value.replace(',', '.').trim()
    const n = Number(raw)
    if (raw && !Number.isFinite(n)) return
    r[k] = raw ? n : undefined
    r.on = true
    dirty = true
    row.classList.add('on')
    ;(row.querySelector('.rune') as HTMLElement).setAttribute('aria-checked', 'true')
    markDirty()
  }
  const field = (k: 'min' | 'max', ph: string) => h('input', {
    value: r[k] ?? '', placeholder: ph, inputmode: 'decimal', 'aria-label': `${rowLabel(r)} ${ph}`, oninput: set(k),
    onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter') void search() },
  })
  const toggle = () => { r.on = !r.on; touch() }
  const name = rowLabel(r), own = name !== r.label
  const row = h(`div.filter${r.on ? '.on' : ''}`, {},
    h('button.rune', { role: 'checkbox', 'aria-checked': String(r.on), 'aria-label': name, onclick: toggle }),
    h('div.text', { onclick: toggle },
      h('span', { lang: own ? undefined : 'en' }, r.kind === 'prop' ? `${name}: ${fmt(r.value ?? 0)}` : name),
      h('small', {}, r.tier ? h(`em.t${Math.min(r.tier, 4)}`, {}, `T${r.tier}`) : '', r.tag && tagText(r.tag) ? h(`em.g-${r.tag}`, {}, tagText(r.tag)!) : '',
        r.quality !== undefined ? h('span.roll', { title: L.roll(Math.round(r.quality * 100)) }, h('i', { style: `width:${r.quality * 100}%` })) : '')),
    ...(r.value === undefined ? [] : [field('min', L.min), field('max', L.max)]))
  return row
}

function listingsView(): HTMLElement | string {
  if (trade.state !== 'done' || !trade.result.listings.length) return ''
  const { result } = trade
  const v = verdict(result.listings), off = v?.dropped ?? []
  return h('section.listings', {},
    h('div.row', {}, h('h2', {}, L.listings), h('span', {}, result.total >= 10000 ? `${(10000).toLocaleString(L.locale)}+` : result.total.toLocaleString(L.locale))),
    h('table', {}, h('tbody', {}, ...result.listings.map(l => h(`tr${off.includes(l.id) ? '.off' : ''}`, { title: v && off.includes(l.id) ? why(v) : undefined },
      h('td.amt', {}, fmt(l.amount), ' ', unit(SHORT[l.currency] ?? l.currency)),
      h('td.ex', {}, l.exalted && l.currency !== 'exalted' ? `≈ ${fmt(l.exalted)} ex` : ''),
      h('td.who', {}, h(`i.dot${l.online ? '.online' : ''}`, { title: l.online ? L.online : L.offline }), l.seller.split('#')[0]!),
      h('td.age', {}, ago(l.indexed)))))))
}

function footer(): HTMLElement {
  return h('footer', {}, h('button.primary', { id: 'go', onclick: () => void search(), 'data-dirty': dirty }, dirty ? L.searchAgain : L.search),
    h('button.quiet', { disabled: trade.state !== 'done', onclick: () => { if (trade.state === 'done') void vaal.call('open', trade.result.url) } }, L.openSite))
}

function touch(): void { dirty = true; render() }
function markDirty(): void { const b = $('#go'); if (b) { b.textContent = L.searchAgain; b.setAttribute('data-dirty', '') } }

function relax(): void {
  const { model } = current as Ready
  const on = model.rows.filter(r => r.on)
  // Önce sınırları düşür, bir sonraki basışta en alttaki modu da bırak.
  if (on.length > 1 && on.every(r => (r.min ?? 0) < (r.value ?? 0) * 0.8)) on[on.length - 1]!.on = false
  else for (const r of on) if (r.min !== undefined && r.value !== undefined) r.min = Math.floor(r.value * 0.75)
  void search()
}

// --- davranış ---
async function search(): Promise<void> {
  if (!current?.ok) return
  const mine = ++ticket
  dirty = false
  trade = { state: 'loading' }
  render()
  const res = await vaal.call<SearchResult>('search', current.model)
  if (mine !== ticket) return
  trade = res.ok ? { state: 'done', result: res.data } : { state: 'error', error: res.error, until: res.retryIn ? Date.now() + res.retryIn * 1000 : undefined }
  render()
}

setInterval(() => {
  if (trade.state !== 'error' || !trade.until || panel.hidden || view !== 'item') return
  const left = Math.ceil((trade.until - Date.now()) / 1000)
  if (left <= 0) return void search()
  const el = document.getElementById('countdown')
  if (el) el.textContent = L.retryIn(left)
}, 500)

function open(side: 'left' | 'right'): void { panel.dataset.side = side; panel.hidden = false; document.body.classList.add('open') }
function close(): void {
  ticket++
  trade = { state: 'idle' }
  panel.hidden = true
  tip.hidden = true
  document.body.classList.remove('open')
  void vaal.call('close')
}

function show(p: CheckPayload): void {
  ticket++
  view = 'item'; current = p; trade = { state: 'idle' }; dirty = false; showAll = false
  open(p.side)
  render()
  panel.querySelector('.body')?.scrollTo(0, 0)
  if (p.ok && !p.market) void search()
}

let toastTimer = 0
function toast(text: string): void {
  toastBox.textContent = text
  toastBox.classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => toastBox.classList.remove('show'), 4000)
}

// --- eşya rehberi ---
const codex: Codex = new Codex((name, arg) => vaal.call(name, arg), () => { if (view === 'codex' && !panel.hidden) render() })
function openCodex(name?: string): void {
  view = 'codex'
  open((panel.dataset.side as 'left') || 'right')
  codex.start(name, name ? () => { view = 'item'; render() } : undefined)
  render()
  codex.focus()
}

// --- kurlar ---
const rates: RatesPage = new RatesPage((name, arg) => vaal.call(name, arg), () => { if (view === 'rates' && !panel.hidden) render() })
function openRates(): void {
  view = 'rates'
  open((panel.dataset.side as 'left') || 'right')
  void rates.start()
  render()
}

// --- ayarlar ---
function applyLang(lang: Settings['lang']): void {
  setLang(lang)
  document.documentElement.lang = lang
  document.title = L.app
  panel.setAttribute('aria-label', L.panelLabel)
  if (demo) demoNav()
}

async function openSettings(): Promise<void> {
  const res = await vaal.call<NonNullable<typeof config>>('settings:get')
  if (!res.ok) return toast(res.error)
  config = res.data
  if (view !== 'settings' && view !== 'about') before = panel.hidden ? undefined : view
  view = 'settings'
  open((panel.dataset.side as 'left') || 'right')
  render()
}

async function save(patch: Partial<Settings>): Promise<void> {
  const res = await vaal.call<Settings>('settings:set', { ...config!.settings, ...patch })
  if (!res.ok) return toast(res.error)
  config!.settings = res.data
  applyLang(res.data.lang)
  render()
}

function settingsView(): Child[] {
  const { settings: s, leagues, panelKey } = config!
  const pick = (label: string, value: string, options: Array<[string, string]>, on: (v: string) => void, hint?: string) => {
    const sel = h('select', { onchange: (e: Event) => on((e.target as HTMLSelectElement).value) }, ...options.map(([v, t]) => h('option', { value: v }, t))) as HTMLSelectElement
    sel.value = value
    return h('label.setting', {}, h('span', {}, label), sel, hint ? h('small', {}, hint) : '')
  }
  const key = (id: 'hotkey' | 'infoKey' | 'codexKey' | 'ratesKey') => h('button.key', {
    onclick: (e: Event) => { const b = e.target as HTMLElement; b.textContent = L.pressKeys; b.classList.add('rec') },
    onkeydown: (e: KeyboardEvent) => {
      if (!(e.target as HTMLElement).classList.contains('rec')) return
      e.preventDefault(); e.stopPropagation()
      if (e.key === 'Escape') return render()
      const k = /^Key([A-Z])$/.exec(e.code)?.[1] ?? /^Digit(\d)$/.exec(e.code)?.[1] ?? /^F\d+$/.exec(e.code)?.[0]
      if (!k) return
      if (!e.ctrlKey && !e.altKey) return toast(L.needsModifier)
      const combo = `${e.ctrlKey ? 'Ctrl+' : ''}${e.altKey ? 'Alt+' : ''}${e.shiftKey ? 'Shift+' : ''}${k}`
      if (combo === panelKey || (['hotkey', 'infoKey', 'codexKey', 'ratesKey'] as const).some(o => o !== id && s[o] === combo)) return toast(L.keyTaken)
      void save({ [id]: combo })
    },
  }, s[id])
  return [
    h('header.plate', {}, nav(), toolbar(), h('h1', {}, L.settings)),
    h('div.body', {},
      pick(L.language, s.lang, LANGS, v => void save({ lang: v as Settings['lang'] })),
      pick(L.league, s.league, leagues.map(l => [l, l]), v => void save({ league: v })),
      h('div.setting', {}, h('span', {}, L.checkKey), key('hotkey')),
      h('div.setting', {}, h('span', {}, L.infoKey), key('infoKey')),
      h('div.setting', {}, h('span', {}, L.codexKey), key('codexKey')),
      h('div.setting', {}, h('span', {}, L.ratesKey), key('ratesKey'), h('small', {}, L.panelHint(panelKey))),
      pick(L.status, s.status, [['securable', L.instant], ['available', L.available], ['any', L.any]], v => void save({ status: v as Settings['status'] })),
      pick(L.tolerance, String(s.tolerance), [0, 5, 10, 15, 20, 30].map(n => [String(n), n ? L.below(n) : L.exact]), v => void save({ tolerance: Number(v) }), L.toleranceHint),
      pick(L.updates, s.updates ? '1' : '', [['1', L.updatesOn], ['', L.updatesOff]], v => void save({ updates: !!v }), L.updatesHint),
    ),
    h('footer', {}, h('button.primary', { onclick: () => { if (before) { view = before; render() } else close() } }, L.done), h('button.quiet', { onclick: () => void openAbout() }, L.about)),
  ]
}

// --- hakkında ---
let version = ''
let update: UpdateInfo = { state: 'off' }
async function openAbout(): Promise<void> {
  const res = await vaal.call<string>('version')
  version = res.ok ? res.data : ''
  const u = await vaal.call<UpdateInfo>('update:get')
  if (u.ok) update = u.data
  view = 'about'
  open((panel.dataset.side as 'left') || 'right')
  render()
}

function updateView(): HTMLElement | string {
  const { state, version: next = '', percent = 0 } = update
  const button = (cls: string, call: string, text: string) => h(`button.${cls}`, { onclick: () => void vaal.call(call) }, text)
  if (state === 'off') return ''
  if (state === 'available') return h('section.update.new', {}, h('b', {}, L.newVersion(next)), h('p.note', {}, L.updateHint), button('primary', 'update:install', L.update))
  if (state === 'failed') return h('section.update', {}, h('p', {}, L.updateFailed), button('quiet', 'update:install', L.retry))
  if (state === 'downloading') return h('section.update', {}, h('p', {}, L.downloading(percent)), h('div.progress', { role: 'progressbar', 'aria-valuenow': percent, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': L.updateTo(next) }, h('i', { style: `width:${percent}%` })))
  if (state === 'installing' || state === 'checking') return h('section.update', {}, h('p', {}, L[state]))
  return h('section.update', {}, state === 'latest' || state === 'checkFailed' ? h('p.note', {}, L[state]) : '', button('quiet', 'update:check', state === 'checkFailed' ? L.retry : L.checkNow))
}

function aboutView(): Child[] {
  const link = (cls: string, url: string, ...kids: Child[]) => h(`button.${cls}`, { onclick: () => void vaal.call('open', url), title: url, lang: 'en' }, ...kids)
  return [
    h('header.plate', {}, nav(), toolbar(), h('h1', {}, L.about)),
    h('div.body.about', {},
      h('img', { src: 'icon.png', alt: '', width: 112, height: 112 }),
      h('h2', {}, L.app), version ? h('p.note', {}, L.version(version)) : '', h('p', {}, L.tagline), updateView(),
      link('card', 'https://github.com/CoderWho', h('small', { lang: document.documentElement.lang }, L.madeBy), h('b', {}, 'CoderWho'), h('span', {}, 'github.com/CoderWho')),
      link('card', 'https://github.com/CoderWho/vaal-scales', h('small', { lang: document.documentElement.lang }, L.source), h('b', {}, 'vaal-scales'), h('span', { lang: document.documentElement.lang }, L.sourceHint)),
      h('p.source', {}, `${L.thanks} `, link('link', 'https://www.poe2wiki.net/', 'Path of Exile 2 Wiki'), ' (CC BY-NC-SA 3.0), ', link('link', 'https://poe.ninja/', 'poe.ninja')),
      h('p.source', { lang: 'en' }, 'This product isn\'t affiliated with or endorsed by Grinding Gear Games in any way.')),
  ]
}

// --- ipucu ---
addEventListener('mouseover', e => {
  const el = (e.target as Element).closest?.('[data-tip]')
  tip.hidden = !el
  if (!el) return
  tip.textContent = el.getAttribute('data-tip')
  const a = el.getBoundingClientRect(), b = tip.getBoundingClientRect()
  tip.style.left = `${Math.max(8, Math.min(innerWidth - b.width - 8, a.left + a.width / 2 - b.width / 2))}px`
  tip.style.top = `${a.top - b.height - 8 < 8 ? a.bottom + 8 : a.top - b.height - 8}px`
})

// --- olaylar ---
vaal.on('check', (p: CheckPayload) => show(p))
vaal.on('loading', (side: 'left' | 'right') => { ticket++; view = 'item'; current = undefined; trade = { state: 'idle' }; open(side); render() })
vaal.on('toast', toast)
vaal.on('settings', () => void openSettings())
vaal.on('codex', () => openCodex())
vaal.on('info', (p: { page?: string; query: string }) => {
  view = 'codex'
  if (p.page) codex.start(p.page); else codex.startWide(p.query)
  render()
  codex.focus()
})
vaal.on('rates', openRates)
vaal.on('about', () => void openAbout())
vaal.on('update', (u: UpdateInfo) => { update = u; if (view === 'about' && !panel.hidden) render() })
vaal.on('lang', (lang: Settings['lang']) => { applyLang(lang); if (!panel.hidden && (view !== 'item' || current)) render() })
$('#veil').addEventListener('click', close)
addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) close() })
addEventListener('paste', e => {
  const text = e.clipboardData?.getData('text') ?? ''
  if (!/^(Item Class|Rarity): /.test(text)) return
  e.preventDefault()
  void paste(text)
})
async function paste(text: string): Promise<void> {
  const res = await vaal.call<CheckPayload>('paste', text)
  if (res.ok) show(res.data)
}

function demoNav(): void {
  document.body.classList.add('demo')
  const nav = $('#demo')
  nav.hidden = false
  nav.replaceChildren(h('h2', {}, L.app), h('p', {}, L.demo),
    ...Object.entries(samples).map(([n, t]) => h('button.quiet', { lang: 'en', onclick: () => void paste(t) }, n)),
    h('button.quiet', { onclick: () => void openSettings() }, L.settings), h('button.quiet', { onclick: () => openCodex() }, L.codex), h('button.quiet', { onclick: openRates }, L.rates))
}

// Dil ayarı ana süreçte durur; ilk çizimden önce alınır.
void vaal.call<Settings['lang']>('lang').then(r => {
  applyLang(r.ok ? r.data : 'en')
  if (!desk) return
  document.body.classList.add('desk')
  const first = mode.get('desk')
  if (first === 'settings') void openSettings(); else if (first === 'rates') openRates(); else if (first === 'about') void openAbout(); else openCodex()
})
