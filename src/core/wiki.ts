/** Metin ya da başka bir wiki sayfasına giden bağlantı. Arayüz bunları textContent ile yazar, HTML taşınmaz. */
export type Inline = string | { t: string; to: string }
export type Rich = Inline[]
export interface Block { kind: 'p' | 'li' | 'h' | 'row' | 'head'; cells: Rich[] }
export interface Section { id: string; title: string; blocks: Block[]; cut: boolean }
export interface StatGroup { tone: string; text: Rich }
export interface Article {
  page: string
  title: string
  subtitle?: string
  rarity: string // unique, currency, gem, normal… ya da boş
  isItem: boolean
  itemClass?: string
  dropLevel?: number
  stats: StatGroup[]
  facts: Array<{ name: string; value: Rich }>
  lead: Block[]
  sections: Section[]
}
export interface IndexEntry { page: string; name: string; cls: string; rarity: string; base?: string; text: string }

// --- küçük HTML okuyucu: MediaWiki çıktısı düzgün kapandığı için ağaç kurmaya yeter ---
interface El { tag: string; cls: string; attrs: string; kids: Array<El | string> }
const VOID = new Set(['br', 'img', 'hr', 'wbr', 'input', 'meta', 'link', 'col', 'source'])
const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', times: '×', minus: '−', hellip: '…' }

export function decode(s: string): string {
  return s.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (all, dec, hex, name) => {
    if (name) return NAMED[name] ?? all
    const code = dec ? Number(dec) : parseInt(hex, 16)
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ''
  })
}
const attr = (attrs: string, name: string) => decode(new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(attrs)?.[1] ?? '')

function parse(html: string): El {
  const root: El = { tag: 'root', cls: '', attrs: '', kids: [] }
  const stack = [root]
  const re = /<!--[\s\S]*?-->|<(\/?)([a-z][a-z0-9]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>|([^<]+|<)/gi
  for (let m; (m = re.exec(html));) {
    const top = stack[stack.length - 1]!
    if (m[4] !== undefined) { top.kids.push(decode(m[4])); continue }
    if (!m[2]) continue
    const tag = m[2].toLowerCase()
    if (m[1]) {
      const i = stack.findLastIndex(e => e.tag === tag)
      if (i > 0) stack.length = i
      continue
    }
    const el: El = { tag, cls: ` ${attr(m[3]!, 'class')} `, attrs: m[3]!, kids: [] }
    top.kids.push(el)
    if (!VOID.has(tag) && !m[3]!.endsWith('/')) stack.push(el)
  }
  return root
}

const has = (e: El, cls: string) => e.cls.includes(` ${cls} `)
const isEl = (n: El | string): n is El => typeof n !== 'string'
function find(e: El, test: (e: El) => boolean): El | undefined {
  for (const k of e.kids) if (isEl(k)) { const hit = test(k) ? k : find(k, test); if (hit) return hit }
  return undefined
}
function all(e: El, test: (e: El) => boolean, out: El[] = []): El[] {
  for (const k of e.kids) if (isEl(k)) { if (test(k)) out.push(k); else all(k, test, out) }
  return out
}

const skipped = (e: El) =>
  /^(img|style|script|sup|figure|audio|video)$/.test(e.tag) ||
  /hoverbox__display|mw-editsection|acquisition-help|navbox|c-mbox|mw-references|reflist|gallery|item-icon|(^| )images |toc /.test(e.cls) ||
  /display:\s*none/.test(e.attrs)

/** /wiki/ altındaki gerçek sayfalar; dosya, kategori ve henüz açılmamış sayfalar düz metin kalır. */
function target(e: El): string | undefined {
  const m = /^\/wiki\/([^?#]+)/.exec(attr(e.attrs, 'href'))
  if (!m || has(e, 'new') || /\/edit$/.test(m[1]!)) return undefined
  try {
    const page = decodeURIComponent(m[1]!).replace(/_/g, ' ')
    return /^(File|Category|Special|Template|Module|User|Help|Path of Exile( 2)? Wiki|poe2?wiki):/i.test(page) ? undefined : page
  } catch { return undefined }
}

function inline(node: El | string, out: Rich = []): Rich {
  if (!isEl(node)) out.push(node.replace(/\s+/g, ' '))
  else if (node.tag === 'br' || node.tag === 'hr') out.push('\n')
  else if (!skipped(node)) {
    const to = node.tag === 'a' ? target(node) : undefined
    if (to) {
      const t = plain(tidy(node.kids.flatMap(k => inline(k))))
      if (t) out.push({ t, to })
    } else {
      for (const k of node.kids) inline(k, out)
      if (/^(tr|li|p|div|table)$/.test(node.tag)) out.push('\n')
    }
  }
  return out
}

/** Bitişik metinleri birleştirir, satır başı/sonu boşluklarını ve üst üste boş satırları atar. */
export function tidy(r: Rich): Rich {
  const out: Rich = []
  for (const x of r) {
    const last = out[out.length - 1]
    if (typeof x === 'string' && typeof last === 'string') out[out.length - 1] = last + x
    else out.push(x)
  }
  const clean = out.map(x => typeof x === 'string' ? x.replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{2,}/g, '\n') : x)
  if (typeof clean[0] === 'string') clean[0] = clean[0].trimStart()
  const end = clean.length - 1
  if (typeof clean[end] === 'string') clean[end] = (clean[end] as string).trimEnd()
  return clean.filter(x => x !== '')
}
export const plain = (r: Rich) => r.map(x => typeof x === 'string' ? x : x.t).join('')

const BLOCKS = /^(p|div|ul|ol|li|table|h[2-6]|section|dl|dd|dt|blockquote|center)$/
function blocks(node: El, out: Block[] = []): Block[] {
  let run: Rich = []
  const flush = (kind: Block['kind'] = 'p') => { const r = tidy(run); run = []; if (plain(r).trim()) out.push({ kind, cells: [r] }) }
  for (const k of node.kids) {
    if (!isEl(k) || !BLOCKS.test(k.tag)) { inline(k, run); continue }
    flush(node.tag === 'li' ? 'li' : 'p')
    if (skipped(k)) continue
    if (/^h\d$/.test(k.tag)) { inline(k, run); flush('h') }
    else if (k.tag === 'table') table(k, out)
    else blocks(k, out)
  }
  flush(node.tag === 'li' ? 'li' : 'p')
  return out
}

function table(t: El, out: Block[]): void {
  const drop = new Set<number>(), start = out.length
  const carry: number[] = [] // sütun -> üstteki rowspan'den kalan satır
  all(t, e => e.tag === 'tr').forEach((tr, i) => {
    const tds = all(tr, e => e.tag === 'td' || e.tag === 'th')
    const cells: Rich[] = []
    const blank = () => { while (carry[cells.length]) { carry[cells.length]!--; cells.push([]) } }
    for (const td of tds) {
      blank()
      const span = (name: string) => Math.min(50, Math.max(1, Number(attr(td.attrs, name)) || 1))
      const text = tidy(blocks(td).flatMap((b, j) => [...(j ? ['\n'] : []), ...b.cells.flat()]))
      for (let c = span('colspan'), first = true; c > 0; c--, first = false) {
        carry[cells.length] = span('rowspan') - 1
        cells.push(first ? text : [])
      }
    }
    blank()
    const head = tds.length > 0 && tds.every(c => c.tag === 'th')
    // "Meta" yalnızca wiki editörlerini ilgilendirir.
    if (head && i === 0) cells.forEach((c, j) => { if (plain(c) === 'Meta') drop.add(j) })
    const kept = cells.filter((_, j) => !drop.has(j))
    if (kept.some(c => plain(c).trim())) out.push({ kind: head ? 'head' : 'row', cells: kept })
  })
  // Eksik yazılmış satırlar da tablo genişliğine tamamlanır.
  const rows = out.slice(start), width = Math.max(0, ...rows.map(r => r.cells.length))
  for (const r of rows) while (r.cells.length < width) r.cells.push([])
}

/** Oyuncunun aradığı bölümler. Sürüm geçmişi, galeri, tasarım notu gibi kısımlar dışarıda kalır. */
const WANTED = /acquisition|obtain|drops?\b|loot|recipes?$|mechanics|reward|access|unique items|location|encounter|bosses|related omens/i
const MAX_BLOCKS = 40

export function parseArticle(page: string, html: string): Article {
  const root = find(parse(html), e => has(e, 'mw-parser-output')) ?? parse(html)
  const art: Article = { page, title: page, rarity: '', isItem: false, stats: [], facts: [], lead: [], sections: [] }

  const info = root.kids.filter(isEl).find(e => has(e, 'infobox-page-container'))
  const boxes = info ? all(info, e => has(e, 'item-box')) : []
  if (boxes[0]) {
    const box = boxes[0]
    art.isItem = true
    art.rarity = / -(\w+)/.exec(box.cls)?.[1] ?? ''
    const head = find(box, e => has(e, 'header'))
    const [title, sub] = head ? plain(tidy(inline(head))).split('\n') : []
    if (title) art.title = title
    if (sub) art.subtitle = sub
    for (const g of all(box, e => has(e, 'group'))) {
      const text = tidy(inline(g))
      if (plain(text).trim()) art.stats.push({ tone: / -(\w+)/.exec(g.cls)?.[1] ?? '', text })
    }
    const meta = boxes.slice(1).map(b => plain(inline(b))).join('\n')
    art.itemClass = /Item class: ([^\n]+?)\s*(?:\n|Metadata|$)/.exec(meta)?.[1]
    const level = /Drop level: (\d+)/.exec(meta)?.[1]
    if (level) art.dropLevel = Number(level)
  }
  const monster = find(root, e => e.tag === 'table' && has(e, 'monster-box'))
  if (monster) for (const tr of all(monster, e => e.tag === 'tr')) {
    const th = tr.kids.filter(isEl).find(e => e.tag === 'th'), td = tr.kids.filter(isEl).find(e => e.tag === 'td')
    const name = th && plain(tidy(inline(th)))
    if (td && name && /^(Level|Location)/.test(name)) art.facts.push({ name: name.replace('(s)', ''), value: tidy(inline(td)) })
  }

  let into: Section | undefined, seen = false
  const body: Block[] = []
  const flush = (el: El) => {
    const list = blocks({ ...el, tag: 'div', kids: [el] })
    if (into) into.blocks.push(...list)
    else if (!seen) body.push(...list)
  }
  for (const k of root.kids) {
    if (!isEl(k)) continue
    if (k.tag === 'h2') {
      seen = true
      const title = plain(tidy(inline(k)))
      into = WANTED.test(title) ? { id: /acquisition/i.test(title) ? 'get' : title.toLowerCase(), title, blocks: [], cut: false } : undefined
      if (into) art.sections.push(into)
    } else if (k !== info && !has(k, 'monster-box-frame') && !has(k, 'info-card') && !skipped(k)) flush(k)
  }
  // Eşyanın giriş cümlesi çoğunlukla başlığı tekrarlar; kutuda açıklama yoksa ne işe yaradığını o anlatır.
  if (!art.isItem || !art.stats.some(s => /^(mod|gemdesc|currency)$/.test(s.tone))) art.lead = body.filter(b => b.kind === 'p' || b.kind === 'li').slice(0, 4)
  for (const s of art.sections) if (s.blocks.length > MAX_BLOCKS) { s.blocks.length = MAX_BLOCKS; s.cut = true }
  art.sections = art.sections.filter(s => s.blocks.length)
  const rank = (s: Section) => s.id === 'get' ? 0 : /drop|loot/.test(s.id) ? 1 : 2
  art.sections.sort((a, b) => rank(a) - rank(b))
  return art
}

/** Cargo tablolarındaki wiki metnini ([[Sayfa|yazı]], <br>, hoverbox) düz metne çevirir. */
export function wikiText(raw: string): string {
  return decode(decode(raw)).replace(/\[\[File:[^\]]*\]\]/g, '').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/<br\s*\/?>|<hr[^>]*>|<\/(?:tr|li|p|div|table)>|<span class="item-stat-separator[^>]*><\/span>/g, '\n').replace(/<[^>]*>/g, '')
    .split('\n').map(l => l.trim()).filter(Boolean).join('\n')
}

// --- arama ---
export const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase().replace(/ı/g, 'i').trim()

export interface Hit { entry: IndexEntry; line?: string }

export class ItemIndex {
  private rows: Array<{ entry: IndexEntry; name: string; meta: string; text: string }>
  constructor(entries: IndexEntry[]) {
    this.rows = entries.map(entry => ({ entry, name: fold(entry.name), meta: fold(`${entry.rarity} ${entry.cls} ${entry.base ?? ''}`), text: fold(entry.text) }))
  }

  /** Her kelime bir yerde geçmeli. İsim eşleşmesi önce, sonra tür, en son mod metni. */
  search(query: string, limit = 40): Hit[] {
    const q = fold(query), words = q.split(/\s+/).filter(Boolean)
    if (!words.length) return []
    const found: Array<{ hit: Hit; score: number }> = []
    for (const r of this.rows) {
      let score = 0, inText = false
      for (const w of words) {
        const i = r.name.indexOf(w)
        if (i >= 0) score += i === 0 || r.name[i - 1] === ' ' ? 10 : 6
        else if (r.meta.includes(w)) score += 3
        else if (r.text.includes(w)) { score += 1; inText = true }
        else { score = 0; break }
      }
      if (!score) continue
      score /= words.length
      if (r.name === q) score += 100
      else if (r.name.startsWith(q)) score += 30
      else if (r.name.includes(q)) score += 15
      else if (words.length > 1 && r.text.includes(q)) score += 5
      if (r.entry.rarity === 'Unique') score += 0.5
      const line = inText ? bestLine(r.entry.text, words) : undefined
      found.push({ hit: { entry: r.entry, line }, score })
    }
    return found.sort((a, b) => b.score - a.score || a.hit.entry.name.length - b.hit.entry.name.length || a.hit.entry.name.localeCompare(b.hit.entry.name))
      .slice(0, limit).map(f => f.hit)
  }

  /** Oyundan okunan eşyanın sayfası. Rare isimleri rastgeledir, o yüzden yalnızca unique ismi aranır. */
  forItem(item: { rarity: string; name?: string; title: string; base: string }): IndexEntry | undefined {
    const names = [item.rarity === 'Unique' ? item.name : undefined, item.title, item.base]
    for (const n of names) { const hit = n && this.byName(n); if (hit) return hit }
    return undefined
  }

  byName(name: string): IndexEntry | undefined {
    const n = fold(name)
    return this.rows.find(r => r.name === n)?.entry
  }
}

function bestLine(text: string, words: string[]): string | undefined {
  const score = (l: string) => { const f = fold(l); return words.filter(w => f.includes(w)).length }
  return text.split('\n').reduce<string | undefined>((a, b) => (score(b) > (a ? score(a) : 0) ? b : a), undefined)
}
