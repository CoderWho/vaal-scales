import { L } from '../core/i18n'
import type { Article, Block, Hit, Rich, Section } from '../core/wiki'
import type { Reply } from '../core/types'
import { h, svg, type Child } from './dom'

type Call = <T>(name: string, arg?: unknown) => Promise<Reply<T>>
type State =
  | { at: 'list'; hits: Hit[]; pages?: string[]; busy?: boolean; error?: string }
  | { at: 'page'; page: string; article?: Article; error?: string }

const LENS = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M8.500 2.500l6 6-6 6-6-6z M12 12l6 6" fill="none" stroke="currentColor" stroke-width="1.600"/></svg>'

/** Eşya rehberi: arama kutusu, sonuç listesi ve wiki sayfası. Kutu yeniden çizilmez ki yazarken odak kaybolmasın. */
export class Codex {
  private state: State = { at: 'list', hits: [] }
  private trail: State[] = []
  private picked = 0
  private ticket = 0
  private exit?: () => void
  private timer = 0
  private input = h('input', {
    type: 'text', spellcheck: 'false', autocomplete: 'off', maxlength: '120', oninput: () => this.typed(), onkeydown: (e: KeyboardEvent) => this.key(e),
  }) as HTMLInputElement
  constructor(private call: Call, private render: () => void) {}

  /** Bir eşya adı verilirse doğrudan o sayfa açılır; geri tuşu exit'e döner. */
  start(name?: string, exit?: () => void): void {
    this.exit = exit
    clearTimeout(this.timer)
    this.trail = []
    if (name) { this.input.value = name; void this.load({ at: 'page', page: name }) }
    else { this.state = this.state.at === 'list' ? this.state : { at: 'list', hits: [] }; if (this.input.value) void this.search() }
  }
  /** Eşya listesinde olmayan bir adı doğrudan wiki'nin tamamında arar. */
  startWide(query: string): void {
    this.start()
    this.input.value = query
    this.state = { at: 'list', hits: [], busy: true }
    void this.wide()
  }
  focus(): void { if (this.state.at === 'list') { this.input.focus(); this.input.select() } }
  get focused(): boolean { return document.activeElement === this.input }
  restore(): void { this.input.focus() }

  view(bar: Child[], tools: Child): Child[] {
    this.input.placeholder = L.codexPlaceholder
    this.input.setAttribute('aria-label', L.codexPlaceholder)
    const s = this.state
    if (s.at === 'page') return [
      h(`header.plate.r-${s.article?.rarity || 'normal'}`, {}, tools,
        h('button.icon.back', { onclick: () => this.back(), title: L.back, 'aria-label': L.back }, svg('<svg viewBox="0 0 20 20"><path d="M12 3l-7 7 7 7M5 10h13" fill="none" stroke="currentColor" stroke-width="1.700"/></svg>')),
        h('h1', { lang: 'en' }, s.article?.title ?? s.page),
        s.article ? h('p', { lang: 'en' }, [s.article.subtitle, s.article.itemClass, s.article.dropLevel && `Drop level ${s.article.dropLevel}`].filter(Boolean).join('  ·  ')) : ''),
      h('div.body.article', {}, ...(s.error ? [h('p.empty', {}, s.error)] : s.article ? this.article(s.article) : [h('p.empty', {}, L.pageLoading)])),
      h('footer', {}, h('small.credit', { lang: 'en' }, L.credit), h('button.quiet', { onclick: () => this.external(s.article?.page ?? s.page) }, L.openWiki)),
    ]
    return [
      h('header.plate', {}, ...bar, h('h1', {}, L.codex)),
      h('div.seek', {}, svg(LENS), this.input),
      h('div.body.results', { role: 'listbox', 'aria-label': L.codex }, ...this.list(s)),
      h('footer', {}, h('small.credit', { lang: 'en' }, L.credit)),
    ]
  }

  private list(s: Extract<State, { at: 'list' }>): Child[] {
    const q = this.input.value.trim()
    if (s.error) return [h('p.empty', {}, s.error), h('button.quiet.mid', { onclick: () => void this.search() }, L.retry)]
    if (!q) return [h('p.empty', {}, L.codexHint)]
    if (s.busy) return [h('p.empty', {}, L.pageLoading)]
    const rows = this.options(s)
    return [
      !s.hits.length && !s.pages && h('p.empty', {}, L.noItems),
      s.pages && !s.pages.length && h('p.empty', {}, L.wikiNone),
      ...rows.map((r, i) => h(`button.hit${r.cls}`, {
        role: 'option', 'aria-selected': String(i === this.picked), tabindex: '-1', onclick: r.go,
        onmousemove: (e: Event) => { if (this.picked !== i) { this.picked = i; this.mark(e.currentTarget as HTMLElement) } },
      }, ...r.kids)),
    ]
  }

  private options(s: Extract<State, { at: 'list' }>): Array<{ cls: string; kids: Child[]; go: () => void }> {
    if (s.pages) return s.pages.map(p => ({ cls: '', kids: [h('b', { lang: 'en' }, p), h('small', {}, L.wikiPage)], go: () => this.open(p) }))
    const q = this.input.value.trim()
    return [
      ...s.hits.map(({ entry: e, line }) => ({
        cls: `.r-${e.rarity.toLowerCase()}`, go: () => this.open(e.page),
        kids: [h('b', { lang: 'en' }, e.name), h('small', { lang: 'en' }, e.base ?? e.cls), line ? h('i', { lang: 'en' }, line) : ''] as Child[],
      })),
      ...(q.length > 1 ? [{ cls: '.wide', kids: [L.searchWiki(q)] as Child[], go: () => void this.wide() }] : []),
    ]
  }

  private article(a: Article): Child[] {
    const nothing = !a.stats.length && !a.lead.length && !a.sections.length && !a.facts.length
    return [
      nothing && h('p.empty', {}, L.emptyPage),
      a.stats.length > 0 && h('section.sheet', { lang: 'en' }, ...a.stats.map(g => h(`p.s-${g.tone || 'plain'}`, {}, ...this.rich(g.text)))),
      a.facts.length > 0 && h('dl', { lang: 'en' }, ...a.facts.flatMap(f => [h('dt', {}, f.name), h('dd', {}, ...this.rich(f.value))])),
      ...this.blocks(a.lead),
      ...a.sections.map(s => this.section(s)),
    ]
  }

  private section(s: Section): HTMLElement {
    return h(`section.entry${s.id === 'get' ? '.get' : ''}`, {}, h('h2', { lang: s.id === 'get' ? undefined : 'en' }, s.id === 'get' ? L.whereToGet : s.title),
      ...this.blocks(s.blocks), s.cut && h('p.source', {}, L.moreOnWiki))
  }

  /** Art arda gelen satırlar tek tabloda, maddeler tek listede toplanır. */
  private blocks(list: Block[]): HTMLElement[] {
    const out: HTMLElement[] = []
    for (let i = 0; i < list.length;) {
      const b = list[i]!
      const kind = (x?: Block) => x?.kind === 'head' ? 'row' : x?.kind
      if (b.kind === 'p') { out.push(h('p', { lang: 'en' }, ...this.rich(b.cells[0]!))); i++; continue }
      if (b.kind === 'h') { const t = b.cells[0]!; out.push(h('h3', { lang: 'en' }, t[0] === 'Recipes' ? L.recipes : h('span', {}, ...this.rich(t)))); i++; continue }
      const run: Block[] = []
      while (i < list.length && kind(list[i]) === kind(b)) run.push(list[i++]!)
      out.push(b.kind === 'li' ? h('ul', { lang: 'en' }, ...run.map(r => h('li', {}, ...this.rich(r.cells[0]!))))
        : h('div.wide-table', { lang: 'en' }, h('table', {}, h('tbody', {}, ...run.map(r => h('tr', {}, ...r.cells.map(c => h(r.kind === 'head' ? 'th' : 'td', {}, ...this.rich(c)))))))))
    }
    return out
  }

  private rich(r: Rich): Child[] {
    return r.map(x => typeof x === 'string' ? x : h('button.link', { onclick: () => this.open(x.to) }, x.t))
  }

  private typed(): void {
    clearTimeout(this.timer)
    this.timer = window.setTimeout(() => void this.search(), 90)
  }

  private async search(): Promise<void> {
    const mine = ++this.ticket, q = this.input.value.trim()
    if (!q) { this.state = { at: 'list', hits: [] }; return this.render() }
    // İlk açılışta liste iniyor olabilir; hızlı yanıtlarda "indiriliyor" yazısı yanıp sönmesin.
    const slow = window.setTimeout(() => { if (mine === this.ticket) { this.state = { at: 'list', hits: [], busy: true }; this.render() } }, 250)
    const res = await this.call<Hit[]>('wiki:search', q)
    clearTimeout(slow)
    if (mine !== this.ticket) return
    this.picked = 0
    this.state = res.ok ? { at: 'list', hits: res.data } : { at: 'list', hits: [], error: res.error }
    this.render()
  }

  private async wide(): Promise<void> {
    const mine = ++this.ticket
    clearTimeout(this.timer)
    const res = await this.call<string[]>('wiki:find', this.input.value.trim())
    if (mine !== this.ticket) return
    this.picked = 0
    this.state = res.ok ? { at: 'list', hits: [], pages: res.data } : { at: 'list', hits: [], error: res.error }
    this.render()
  }

  private open(page: string): void {
    clearTimeout(this.timer)
    this.trail.push(this.state)
    void this.load({ at: 'page', page })
  }

  private async load(s: Extract<State, { at: 'page' }>): Promise<void> {
    const mine = ++this.ticket
    this.state = s
    this.render()
    const res = await this.call<Article>('wiki:page', s.page)
    if (mine !== this.ticket) return
    if (res.ok) s.article = res.data
    else s.error = res.error
    this.render()
  }

  private back(): void {
    this.ticket++
    if (!this.trail.length && this.exit) return this.exit()
    const last = this.trail.pop() ?? { at: 'list' as const, hits: [] }
    if (last.at === 'page' && !last.article) return void this.load({ at: 'page', page: last.page })
    this.state = last
    this.render()
    if (last.at === 'list') { this.input.focus(); if (!last.hits.length && !last.pages && this.input.value) void this.search() }
  }

  private key(e: KeyboardEvent): void {
    if (this.state.at !== 'list') return
    const rows = this.options(this.state)
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!rows.length) return
      this.picked = (this.picked + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length
      const el = document.querySelectorAll<HTMLElement>('.results .hit')[this.picked]
      if (el) { this.mark(el); el.scrollIntoView({ block: 'nearest' }) }
    } else if (e.key === 'Enter' && this.input.value.trim()) rows[this.picked]?.go()
  }

  private mark(el: HTMLElement): void {
    el.parentElement?.querySelectorAll('.hit').forEach(x => x.setAttribute('aria-selected', String(x === el)))
  }

  private external(page: string): void { void this.call('open', `https://www.poe2wiki.net/wiki/${encodeURIComponent(page.replace(/ /g, '_'))}`) }
}
