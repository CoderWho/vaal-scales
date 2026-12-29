import { L } from './i18n'
import type { ItemGroup, ModGroup, ParsedItem, ParsedMod, Rarity } from './types'

export class ItemParseError extends Error {}

const TAG = /\s+\((rune|enchant|implicit|crafted|fractured|desecrated|augmented)\)\s*$/
const RANGE = /([+-]?\d+(?:\.\d+)?)\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)/g
const num = (s: string) => Number(s.replace(/,/g, ''))

/** Oyundaki temel türlerin sözlüğü: magic isimlerden ("Crackling Temple Maul of the Brute") türü bulur. */
export class BaseIndex {
  private bases: string[]
  private exact: Set<string>
  constructor(groups: ItemGroup[]) {
    this.exact = new Set(groups.flatMap(g => g.entries.map(e => e.type)))
    this.bases = [...this.exact].sort((a, b) => b.length - a.length)
  }
  resolve(line: string): string {
    const clean = line.replace(/^Superior /, '')
    if (this.exact.has(clean)) return clean
    const padded = ` ${clean} `
    return this.bases.find(b => padded.includes(` ${b} `)) ?? clean
  }
}

export function parseItem(raw: string, bases: BaseIndex): ParsedItem {
  const sections = raw.replace(/\r/g, '').trim().split(/\n?-{8}\n?/)
    .map(s => s.split('\n').map(l => l.trim()).filter(Boolean))
    .filter(s => s.length > 0)

  const head = sections.shift() ?? []
  const itemClass = field(head, 'Item Class') ?? ''
  const rarityText = field(head, 'Rarity')
  if (!rarityText) throw new ItemParseError(L.notItem)
  const known: Rarity[] = ['Normal', 'Magic', 'Rare', 'Unique', 'Currency', 'Gem']
  const rarity = known.find(r => r === rarityText) ?? 'Other'
  const title = head.filter(l => !/^(Item Class|Rarity): /.test(l) && !/^You cannot use/.test(l))
  if (!title.length) throw new ItemParseError(L.noName)

  const named = title.length > 1
  const item: ParsedItem = {
    itemClass, rarity,
    name: named ? title[0] : undefined,
    title: title[title.length - 1]!.replace(/^Superior /, ''),
    base: bases.resolve(title[title.length - 1]!),
    props: {}, mods: [],
    corrupted: false, mirrored: false, sanctified: false, unidentified: false,
  }

  const advanced = sections.some(s => s.some(l => l.startsWith('{ ')))
  let seenItemLevel = false
  for (const lines of sections) {
    const first = lines[0]!
    if (/^(Twice )?Corrupted$/.test(first)) { item.corrupted = true; continue }
    if (first === 'Mirrored') { item.mirrored = true; continue }
    if (first === 'Sanctified') { item.sanctified = true; continue }
    if (/^Unidentified/.test(first)) { item.unidentified = true; continue }
    if (/^(Fractured Item|Note: |Requires|Requirements)/.test(first)) continue
    if (/^Item Level: /.test(first)) { item.itemLevel = num(first.slice(12)); seenItemLevel = true; continue }
    if (/^Sockets: /.test(first)) { item.sockets = first.slice(9).split(/\s+/).filter(Boolean).length; continue }
    if (rarity === 'Currency' || rarity === 'Gem' || lines.some(isProperty)) {
      if (!lines.some(l => l.startsWith('{ '))) { readProps(lines, item); continue }
    }
    const tagged = lines.some(l => l.startsWith('{ ') || TAG.test(l) || l.startsWith('Grants Skill: '))
    if (tagged || (!advanced && seenItemLevel)) readMods(lines, item, tagged || advanced)
  }
  return item
}

function field(lines: string[], name: string): string | undefined {
  return lines.find(l => l.startsWith(name + ': '))?.slice(name.length + 2)
}

const PROPS: Array<[RegExp, string]> = [
  [/^Quality(?: \(.+\))?: \+?(\d+)%/, 'quality'],
  [/^Armour: ([\d,]+)/, 'ar'],
  [/^Evasion Rating: ([\d,]+)/, 'ev'],
  [/^Energy Shield: ([\d,]+)/, 'es'],
  [/^Block [Cc]hance: ([\d.]+)%/, 'block'],
  [/^Spirit: ([\d,]+)/, 'spirit'],
  [/^Critical Hit Chance: ([\d.]+)%/, 'crit'],
  [/^Attacks per Second: ([\d.]+)/, 'aps'],
  [/^Reload Time: ([\d.]+)/, 'reload_time'],
  [/^Item Rarity: \+?(\d+)%/, 'map_iir'],
  [/^Pack Size: \+?(\d+)%/, 'map_packsize'],
  [/^Monster Rarity: \+?(\d+)%/, 'map_rare_monsters'],
  [/^Magic Monsters: \+?(\d+)%/, 'map_magic_monsters'],
  [/^Waystone Drop Chance: \+?(\d+)%/, 'map_bonus'],
  [/^Revives Available: (\d+)/, 'map_revives'],
  [/^Level: (\d+)/, 'level'],
  [/^Stack Size: ([\d,]+)/, 'stack'],
]
const DAMAGE = /^(Physical|Elemental|Fire|Cold|Lightning|Chaos) Damage: \d/

function isProperty(line: string): boolean {
  return DAMAGE.test(line) || PROPS.some(([re]) => re.test(line))
}

function readProps(lines: string[], item: ParsedItem): void {
  const p = item.props
  const hits = { phys: 0, ele: 0, chaos: 0 }
  for (const line of lines) {
    for (const [re, key] of PROPS) {
      const m = re.exec(line)
      if (m) p[key] = num(m[1]!)
    }
    const dmg = DAMAGE.exec(line)
    if (dmg) {
      let sum = 0
      for (const r of line.matchAll(/([\d,]+)-([\d,]+)/g)) sum += (num(r[1]!) + num(r[2]!)) / 2
      hits[dmg[1] === 'Physical' ? 'phys' : dmg[1] === 'Chaos' ? 'chaos' : 'ele'] += sum
    }
  }
  if (p.aps && hits.phys + hits.ele + hits.chaos > 0) {
    if (hits.phys) p.pdps = round(hits.phys * p.aps)
    if (hits.ele) p.edps = round(hits.ele * p.aps)
    p.dps = round((hits.phys + hits.ele + hits.chaos) * p.aps)
  }
  if (p.quality !== undefined) { item.quality = p.quality; delete p.quality }
  if (p.stack !== undefined) { item.stack = p.stack; delete p.stack }
  if (p.level !== undefined) { if (item.rarity === 'Gem') item.gemLevel = p.level; delete p.level }
}

export const round = (n: number, digits = 1) => Math.round(n * 10 ** digits) / 10 ** digits

function readMods(lines: string[], item: ParsedItem, trusted: boolean): void {
  let ctx: Pick<ParsedMod, 'group' | 'affix' | 'tier'> = { group: 'explicit' }
  let block: ParsedMod[] = []
  const flush = () => { item.mods.push(...block); block = [] }
  for (let line of lines) {
    if (line.startsWith('{ ')) {
      flush()
      const affix = /\bPrefix\b/.test(line) ? 'prefix' : /\bSuffix\b/.test(line) ? 'suffix' : /\bUnique\b/.test(line) ? 'unique' : undefined
      const group = (/\b(Fractured|Desecrated|Crafted|Implicit|Enchant|Rune)\b/.exec(line.replace(/"[^"]*"/, ''))?.[1]?.toLowerCase() ?? 'explicit') as ModGroup
      const tier = /\(Tier: (\d+)\)/.exec(line)?.[1]
      ctx = { group, affix, tier: tier ? Number(tier) : undefined }
      continue
    }
    if (/^\(.*\)?$/.test(line) || /^Desecrated (Prefix|Suffix)$/.test(line)) continue
    const uses = /^(\d+) uses? remaining$/.exec(line)
    if (uses) { item.props.uses = Number(uses[1]); continue }
    let group = ctx.group
    const tag = TAG.exec(line)
    if (tag) {
      if (tag[1] !== 'augmented') group = tag[1] as ModGroup
      line = line.replace(TAG, '')
    }
    if (line.startsWith('Grants Skill: ')) group = 'skill'
    line = line.replace(/\s+—\s+Unscalable Value$/, '').replace(/\(\.\.\.\)/g, '')
    let roll: ParsedMod['roll']
    const text = line.replace(RANGE, (_, v, lo, hi) => {
      if (lo !== hi) roll ??= { value: Number(v), min: Number(lo), max: Number(hi) }
      return v
    })
    block.push({ ...ctx, text, group, roll })
  }
  // Ctrl+C (gelişmiş olmayan) metinde lore satırlarını ayırt edemeyiz; eşleşmeyenleri sonradan sessizce eliyoruz.
  if (!trusted) for (const m of block) (m as ParsedMod & { guess?: boolean }).guess = true
  flush()
}
