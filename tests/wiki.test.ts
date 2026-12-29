import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, test } from 'vitest'
import { L, rowLabel, setLang } from '../src/core/i18n'
import { fold, ItemIndex, parseArticle, plain, wikiText, type IndexEntry } from '../src/core/wiki'
import { clean, DEFAULTS } from '../src/main/settings'

// Örnek sayfalar: Path of Exile 2 Wiki (poe2wiki.net), CC BY-NC-SA 3.0
const page = (f: string, name: string) => parseArticle(name, readFileSync(new URL(`./fixtures/wiki/${f}.html`, import.meta.url), 'utf8'))
const sectionText = (a: ReturnType<typeof page>, id: string) => a.sections.find(s => s.id === id)?.blocks.map(b => b.cells.map(plain).join(' | ')).join('\n') ?? ''

describe('wiki sayfası', () => {
  test('unique: özellikler ve düştüğü yer, bağlantılarıyla', () => {
    const a = page('temporalis', 'Temporalis')
    expect(a).toMatchObject({ title: 'Temporalis', subtitle: 'Silk Robe', rarity: 'unique', itemClass: 'Body Armour', isItem: true })
    expect(a.sections[0]!.id).toBe('get')
    expect(sectionText(a, 'get')).toContain('Drops from Zarokh, the Temporal when completing a Level 80+ Trial of the Sekhemas run using The Last Flame.')
    expect(a.sections[0]!.blocks.flatMap(b => b.cells.flat())).toContainEqual({ t: 'Zarokh, the Temporal', to: 'Zarokh, the Temporal' })
  })
  test('tarif tablosu, editör sütunu olmadan', () => {
    const a = page('rune', 'Greater Iron Rune')
    expect(a.dropLevel).toBe(52)
    expect(sectionText(a, 'get')).toContain('3 | Iron Rune | Reforging Bench recipe')
    expect(sectionText(a, 'get')).not.toContain('Meta')
  })
  test('boss: drop tablosunda birleşik hücreler sütunları kaydırmaz', () => {
    const a = page('arbiter', 'The Arbiter of Ash')
    expect(a.isItem).toBe(false)
    expect(a.facts.map(f => f.name)).toEqual(['Level', 'Location'])
    const rows = a.sections.find(s => s.id === 'drops')!.blocks.filter(b => b.kind === 'row' || b.kind === 'head')
    expect(new Set(rows.map(r => r.cells.length)).size).toBe(1)
    expect(rows.some(r => plain(r.cells[1]!) === 'Solus Ipse')).toBe(true)
  })
  test('betik ve açılmamış sayfa bağlantısı taşınmaz', () => {
    const a = parseArticle('X', '<div class="mw-parser-output"><p>a<script>alert(1)</script> <a href="/wiki/Y/edit?redlink=1" class="new">Y</a> <a href="https://evil.example/">z</a> &lt;b&gt;</p></div>')
    expect(a.lead).toEqual([{ kind: 'p', cells: [['a Y z <b>']] }])
  })
})

test('Cargo metni düzleşir', () => {
  expect(wikiText('Has (1-2) [[Charm]] Slots&lt;br&gt;gain its [[Monster modifier|Modifiers]]')).toBe('Has (1-2) Charm Slots\ngain its Modifiers')
})

describe('arama', () => {
  const e = (name: string, rarity = 'Normal', text = '', base?: string): IndexEntry => ({ page: name, name, cls: 'Belt', rarity, base, text })
  const ix = new ItemIndex([e('Heavy Belt'), e('Headhunter', 'Unique', 'gain its Modifiers for 60 seconds\n+(40-60) to maximum Life', 'Heavy Belt'), e("Xoph's Blood", 'Unique'), e('Divine Orb'), e('Maelström Staff')])
  const names = (q: string) => ix.search(q).map(h => h.entry.name)
  test('isim, tür, kesme işareti ve aksan', () => {
    expect(names('head')).toEqual(['Headhunter'])
    expect(names('heavy belt')).toEqual(['Heavy Belt', 'Headhunter'])
    expect(names('xophs')).toEqual(["Xoph's Blood"])
    expect(names('maelstrom')).toEqual(['Maelström Staff'])
    expect(names('DİVİNE')).toEqual(['Divine Orb']) // Türkçe klavyede büyük İ
    expect(names('zzz')).toEqual([])
    expect(fold('  ')).toBe('')
  })
  test('oyundan okunan eşya: unique adıyla, rare türüyle, magic çözülen türüyle', () => {
    const page = (rarity: string, name: string | undefined, title: string, base = title) => ix.forItem({ rarity, name, title, base })?.page
    expect(page('Unique', 'Headhunter', 'Heavy Belt')).toBe('Headhunter')
    expect(page('Rare', 'Headhunter', 'Heavy Belt')).toBe('Heavy Belt')
    expect(page('Magic', undefined, 'Sturdy Heavy Belt of the Bear', 'Heavy Belt')).toBe('Heavy Belt')
    expect(page('Currency', undefined, 'Unknown Thing')).toBeUndefined()
  })
  test('mod metninde bulunan satırı gösterir', () => expect(ix.search('modifiers 60 seconds')[0]).toMatchObject({ entry: { name: 'Headhunter' }, line: 'gain its Modifiers for 60 seconds' }))
})

describe('dil ve ayarlar', () => {
  afterEach(() => setLang('en'))
  test('varsayılan İngilizce, seçilince Türkçe', () => {
    expect(clean({}, DEFAULTS).lang).toBe('en')
    expect(clean({ lang: 'xx' as 'en' }, DEFAULTS).lang).toBe('en')
    expect(L.search).toBe('Search')
    setLang(clean({ lang: 'tr' }, DEFAULTS).lang)
    expect(L.search).toBe('Ara')
    expect(rowLabel({ key: 'dps', kind: 'prop', label: 'dps' })).toBe('Toplam DPS')
    expect(rowLabel({ key: 'x', kind: 'stat', label: '+5 to Strength' })).toBe('+5 to Strength')
  })
  test('iki kısayol aynı olamaz', () => {
    expect(clean({ ratesKey: 'Ctrl+Shift+F' }, DEFAULTS).ratesKey).toBe('Ctrl+Shift+E')
    expect(clean({ codexKey: 'Ctrl+D' }, DEFAULTS)).toMatchObject({ hotkey: 'Ctrl+D', codexKey: 'Ctrl+Shift+F' })
    expect(clean({ codexKey: 'Alt+W' }, DEFAULTS).codexKey).toBe('Alt+W')
  })
})
