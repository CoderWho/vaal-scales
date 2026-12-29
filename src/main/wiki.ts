import { L } from '../core/i18n'
import { ItemIndex, parseArticle, wikiText, type Article, type IndexEntry } from '../core/wiki'
import { cached, request, UserError } from './http'

export const WIKI = 'https://www.poe2wiki.net/wiki/'
const API = 'https://www.poe2wiki.net/w/api.php'
const DAY = 24 * 3600_000
const PAGE = 500 // Cargo'nun izin verdiği en büyük sayfa

async function api(params: Record<string, string>): Promise<any> {
  const res = await request(`${API}?${new URLSearchParams({ format: 'json', ...params })}`)
  const body: any = await res.json().catch(() => undefined)
  if (!res.ok || !body) throw new UserError(L.wikiDown(res.status))
  if (body.error) throw new UserError(body.error.code === 'missingtitle' ? L.wikiNone : L.wikiDown(res.status))
  return body
}

/** Topluluk wiki'si (poe2wiki.net): eşya listesi üç günde bir iner, sayfalar açıldıkça saklanır. */
export class Wiki {
  private loading?: Promise<ItemIndex>
  constructor(private dir: string) {}

  index(): Promise<ItemIndex> {
    this.loading ??= cached(this.dir, 'wiki-index-2', 3 * DAY, () => this.download())
      .then(e => new ItemIndex(e)).catch(e => { this.loading = undefined; throw e })
    return this.loading
  }

  private async download(): Promise<IndexEntry[]> {
    const out = new Map<string, IndexEntry>()
    // Sırayla iner: gönüllü bir siteye aynı anda dokuz istek yüklemeyelim.
    for (let offset = 0; offset < 20_000; offset += PAGE) {
      const body = await api({
        action: 'cargoquery', tables: 'items,augments', join_on: 'items._pageID=augments._pageID', limit: String(PAGE), offset: String(offset), order_by: 'items._pageName',
        fields: 'items._pageName=page,items.name=name,items.class=cls,items.rarity=rarity,items.base_item=base,items.stat_text=stats,items.description=about,augments.stat_text=augment',
        where: "items.is_in_game=1 AND items.class NOT IN ('Cosmetic Item','Hideout Decoration','Instance Local Item')",
      })
      const rows: Array<{ title: Record<string, string | null> }> = body.cargoquery ?? []
      for (const { title: r } of rows) if (r.page && r.name) out.set(r.page, {
        page: wikiText(r.page), name: wikiText(r.name), cls: r.cls ?? '', rarity: r.rarity ?? '', base: r.base ? wikiText(r.base) : undefined,
        text: wikiText([r.stats, r.about, r.augment].filter(Boolean).join('<br>')),
      })
      if (rows.length < PAGE) break
    }
    if (!out.size) throw new UserError(L.wikiDown(200))
    return [...out.values()]
  }

  article(page: string): Promise<Article> {
    return cached(this.dir, `wiki-page-2-${encodeURIComponent(page).replace(/%/g, '~')}`, 3 * DAY, async () => {
      const body = await api({ action: 'parse', page, prop: 'text', redirects: '1', disablelimitreport: '1', disabletoc: '1', disableeditsection: '1' })
      return parseArticle(String(body.parse.title), String(body.parse.text['*']))
    })
  }

  async find(query: string): Promise<string[]> {
    const body = await api({ action: 'query', list: 'search', srlimit: '12', srsearch: query })
    return (body.query?.search ?? []).map((r: { title: string }) => String(r.title))
  }
}
