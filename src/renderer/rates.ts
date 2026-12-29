import { fold } from '../core/wiki'
import { L } from '../core/i18n'
import { round } from '../core/parser'
import type { MarketPrice, Rates, Reply } from '../core/types'
import { h, svg, type Child } from './dom'
import { fmt } from './format'

type Call = <T>(name: string, arg?: unknown) => Promise<Reply<T>>
type Sort = 'value' | 'change'
const UNITS: Array<[string, string]> = [['Exalted Orb', 'ex'], ['Divine Orb', 'div'], ['Chaos Orb', 'c']]
const LABEL: Record<string, string> = { UncutGems: 'Uncut Gems', LineageSupportGems: 'Lineage Gems', SoulCores: 'Soul Cores' }
const PANS = '<svg viewBox="0 0 400 60" aria-hidden="true" preserveAspectRatio="xMidYMin meet"><g fill="none" stroke="currentColor" stroke-width="2"><path d="M100 16h200M200 8v36M184 45h32M100 16l-24 32M100 16l24 32M300 16l-24 32M300 16l24 32"/></g><path d="M200 1l8 8-8 8-8-8z" fill="currentColor"/></svg>'

/** Kur sayfası: üstte terazi biçiminde çevirici, altta poe.ninja toplu takas listesi. */
export class RatesPage {
  private data?: Rates
  private error?: string
  private group = 'Currency'
  private from = 'Divine Orb'
  private to = 'Exalted Orb'
  private sort: Sort = 'value'
  private down = true
  private ticket = 0
  // Bu iki kutu yeniden çizilmez ki yazarken odak kaybolmasın.
  private amount = h('input', { type: 'text', inputmode: 'decimal', maxlength: '9', value: '1', oninput: () => this.weigh() }) as HTMLInputElement
  private filter = h('input', { type: 'text', spellcheck: 'false', maxlength: '60', oninput: () => this.render() }) as HTMLInputElement
  private result = h('output')
  private each = h('p.note')
  constructor(private call: Call, private render: () => void) {}

  get focused(): HTMLElement | undefined { return [this.amount, this.filter].find(e => e === document.activeElement) }

  async start(): Promise<void> {
    const mine = ++this.ticket
    this.error = undefined
    const res = await this.call<Rates>('rates')
    if (mine !== this.ticket) return
    if (res.ok) this.data = res.data
    else { this.data = undefined; this.error = res.error }
    this.render()
  }

  view(bar: Child[]): Child[] {
    return [
      h('header.plate', {}, ...bar, h('h1', {}, L.rates), this.data ? h('p', { lang: 'en' }, this.data.league) : ''),
      ...(this.data ? this.page(this.data) : [h('div.body', {}, h('p.empty', {}, this.error ?? L.ratesLoading),
        this.error && h('button.quiet.mid', { onclick: () => { void this.start(); this.render() } }, L.retry))]),
      h('footer', {}, h('small.credit', {}, L.ninja)),
    ]
  }

  private page(d: Rates): Child[] {
    const all = d.prices, q = fold(this.filter.value)
    const groups = [...new Set(all.map(p => p.group))]
    if (!groups.includes(this.group)) this.group = groups[0]!
    if (!this.find(this.from)) this.from = all[0]!.name
    const key = (p: MarketPrice) => this.sort === 'value' ? p.divine : p.change ?? 0
    // Arama bütün kategorilere bakar; hangi grupta olduğunu bilmek gerekmez.
    const rows = all.filter(p => q ? fold(p.name).includes(q) : p.group === this.group).sort((a, b) => (key(b) - key(a)) * (this.down ? 1 : -1))
    this.amount.setAttribute('aria-label', L.amount)
    this.filter.placeholder = L.ratesFilter
    this.filter.setAttribute('aria-label', L.ratesFilter)
    const head = (s: Sort, text: string) => h('th', { 'aria-sort': this.sort === s ? (this.down ? 'descending' : 'ascending') : 'none' },
      h('button', { onclick: () => { this.down = this.sort === s ? !this.down : true; this.sort = s; this.render() } }, text, this.sort === s ? (this.down ? ' ↓' : ' ↑') : ''))
    this.weigh()
    return [
      h('section.convert', {}, svg(PANS, 'pans'),
        h('div.pan', {}, this.amount, h('span', { lang: 'en' }, this.from)),
        h('div.pan', {}, this.result,
          h('div.units', { role: 'group', 'aria-label': L.convertTo }, ...UNITS.map(([name, short]) =>
            h('button', { 'aria-pressed': String(this.to === name), title: name, lang: 'en', onclick: () => { this.to = name; this.render() } }, short)))),
        this.each),
      h('div.pick', {}, this.filter, h('select', { 'aria-label': L.category, lang: 'en', disabled: !!q, onchange: (e: Event) => { this.group = (e.target as HTMLSelectElement).value; this.render() } },
        ...groups.map(g => h('option', { value: g, selected: g === this.group }, LABEL[g] ?? g)))),
      h('div.body.rates', {}, rows.length ? h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, L.name), head('value', L.value), head('change', L.week7))),
        h('tbody', {}, ...rows.map(p => this.row(p, d.divineRate)))) : h('p.empty', {}, L.noItems)),
    ]
  }

  private row(p: MarketPrice, rate: number): HTMLElement {
    const div = p.divine >= 0.8, c = p.change
    const pick = () => { this.from = p.name; if (this.to === p.name) this.to = p.name === 'Exalted Orb' ? 'Divine Orb' : 'Exalted Orb'; this.render() }
    return h(`tr${p.name === this.from ? '.on' : ''}`, { onclick: pick },
      h('td', {}, h('button', { lang: 'en' }, p.name)),
      h('td', {}, fmt(div ? p.divine : p.divine * rate), ' ', h(`span.unit.u-${div ? 'div' : 'ex'}`, {}, div ? 'div' : 'ex')),
      h(`td.${(c ?? 0) >= 0 ? 'up' : 'down'}`, {}, c === undefined ? '' : `${c > 0 ? '+' : ''}${round(c).toLocaleString(L.locale)}%`))
  }

  private find(name: string): MarketPrice | undefined { return this.data?.prices.find(p => p.name === name) }

  private weigh(): void {
    const a = this.find(this.from), b = this.find(this.to)
    const n = Number(this.amount.value.replace(',', '.').trim() || 0)
    const ok = a && b && Number.isFinite(n) && n >= 0
    this.result.textContent = ok ? fmt((n * a.divine) / b.divine) : '–'
    // Kur her zaman büyük sayı verecek yönde yazılır: "1 Divine = 371 Exalted".
    const [big, small] = a && b && a.divine < b.divine ? [b, a] : [a, b]
    this.each.textContent = big && small ? `1 ${big.name} = ${fmt(big.divine / small.divine)} ${small.name}` : ''
  }
}
