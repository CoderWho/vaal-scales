import type { StatIndex } from './stats'
import type { CheckModel, FilterRow, ModGroup, ParsedItem, Settings } from './types'
import { round } from './parser'

const CATEGORY: Record<string, string> = {
  'Claws': 'weapon.claw', 'Daggers': 'weapon.dagger', 'One Hand Swords': 'weapon.onesword', 'One Hand Axes': 'weapon.oneaxe',
  'One Hand Maces': 'weapon.onemace', 'Spears': 'weapon.spear', 'Flails': 'weapon.flail', 'Two Hand Swords': 'weapon.twosword',
  'Two Hand Axes': 'weapon.twoaxe', 'Two Hand Maces': 'weapon.twomace', 'Quarterstaves': 'weapon.warstaff', 'Talismans': 'weapon.talisman',
  'Bows': 'weapon.bow', 'Crossbows': 'weapon.crossbow', 'Wands': 'weapon.wand', 'Sceptres': 'weapon.sceptre', 'Staves': 'weapon.staff',
  'Fishing Rods': 'weapon.rod', 'Traps': 'weapon.trap',
  'Helmets': 'armour.helmet', 'Body Armours': 'armour.chest', 'Gloves': 'armour.gloves', 'Boots': 'armour.boots', 'Quivers': 'armour.quiver',
  'Shields': 'armour.shield', 'Tower Shields': 'armour.towershield', 'Targes': 'armour.targe', 'Crest Shields': 'armour.crestshield',
  'Foci': 'armour.focus', 'Bucklers': 'armour.buckler',
  'Amulets': 'accessory.amulet', 'Belts': 'accessory.belt', 'Rings': 'accessory.ring',
  'Jewels': 'jewel', 'Life Flasks': 'flask.life', 'Mana Flasks': 'flask.mana', 'Charms': 'flask.charm',
  'Waystones': 'map.waystone', 'Tablet': 'map.tablet', 'Tablets': 'map.tablet', 'Relics': 'sanctum.relic',
}

/** Eşyanın taban değerlerini değiştiren modlar yalnızca silah/zırhta "Local" sayılır. */
export function prefersLocal(category: string | undefined) {
  const weapon = !!category?.startsWith('weapon.')
  const armour = !!category?.startsWith('armour.') && category !== 'armour.quiver'
  return (text: string) =>
    (weapon && /Attack Speed|Accuracy Rating|Critical/i.test(text)) ||
    (armour && /Armour|Evasion|Energy Shield|Block chance/i.test(text))
}

/** Bir modun arandığı bölüm: örn. fractured mod, aynı stat'ın explicit hâlini de kabul eder. */
const ALSO_EXPLICIT: ModGroup[] = ['fractured', 'desecrated', 'crafted']

export function buildModel(item: ParsedItem, stats: StatIndex, opts: Pick<Settings, 'tolerance'>): CheckModel {
  const category = CATEGORY[item.itemClass]
  const rows: FilterRow[] = []
  const unmatched: string[] = []
  const local = prefersLocal(category)
  const isMap = !!category?.startsWith('map.')
  const loosen = (v: number) => {
    const m = v - Math.abs(v) * (opts.tolerance / 100)
    return Number.isInteger(v) ? Math.floor(m) : round(m, 2)
  }

  // --- modlar ---
  const byKey = new Map<string, FilterRow>()
  for (let i = 0; i < item.mods.length;) {
    const mod = item.mods[i]!
    const hit = stats.match(item.mods, i, local)
    if (!hit) {
      if (!(mod as { guess?: boolean }).guess) unmatched.push(mod.text)
      i++
      continue
    }
    i += hit.consumed
    const ids = [...hit.ids]
    if (ALSO_EXPLICIT.includes(mod.group)) for (const id of hit.ids) ids.push('explicit.' + id.slice(id.indexOf('.') + 1))
    const key = `${mod.group}|${hit.ids.join()}`
    const prior = byKey.get(key)
    if (prior && prior.value !== undefined && hit.value !== undefined) {
      // Aynı stat iki moddan geliyorsa site toplamını tutar.
      prior.value = round(prior.value + hit.value, 2)
      prior.min = loosen(prior.value)
      prior.label = relabel(prior.label, prior.value)
      prior.quality = undefined
      if (mod.tier && (!prior.tier || mod.tier < prior.tier)) prior.tier = mod.tier
      continue
    }
    const r = mod.roll
    const row: FilterRow = {
      key, kind: 'stat', label: hit.text, value: hit.value, ids, on: false, tag: mod.group, affix: mod.affix, tier: mod.tier,
      quality: r ? Math.min(1, Math.max(0, (r.value - r.min) / (r.max - r.min))) : undefined,
    }
    if (hit.value !== undefined) {
      if (hit.value < 0) row.max = round(hit.value + Math.abs(hit.value) * (opts.tolerance / 100), 2)
      else row.min = loosen(hit.value)
    }
    byKey.set(key, row)
    rows.push(row)
  }

  // --- özellikler ---
  const props: FilterRow[] = []
  const prop = (id: string, value: number | undefined, on: boolean, min = value === undefined ? 0 : loosen(value)) => {
    if (value === undefined) return
    props.push({ key: id, kind: 'prop', label: id, value, min, on, ids: [id] })
  }
  const p = item.props
  const plain = item.rarity === 'Rare' || item.rarity === 'Magic'
  const martial = p.dps !== undefined && !/wand|staff$|sceptre/.test(category ?? '') || category === 'weapon.warstaff'
  if (martial) {
    const main = (p.pdps ?? 0) >= (p.edps ?? 0) * 3 ? 'pdps' : (p.edps ?? 0) >= (p.pdps ?? 0) * 3 ? 'edps' : 'dps'
    for (const id of ['dps', 'pdps', 'edps']) prop(id, p[id], plain && id === main)
    prop('crit', p.crit, false)
    prop('aps', p.aps, false)
  }
  const top = Math.max(p.ar ?? 0, p.ev ?? 0, p.es ?? 0)
  for (const id of ['ar', 'ev', 'es']) prop(id, p[id], plain && p[id] === top)
  prop('block', p.block, false)
  prop('spirit', p.spirit, plain)
  for (const id of Object.keys(p).filter(k => k.startsWith('map_'))) prop(id, p[id], false, p[id])
  if (p.uses) props.push({
    key: 'uses', kind: 'stat', label: 'uses', value: p.uses, min: p.uses, on: true, ids: ['pseudo.pseudo_number_of_uses_remaining'],
  })
  if (item.gemLevel) prop('gem_level', item.gemLevel, true, item.gemLevel)
  if (item.rarity === 'Gem') prop('quality', item.quality, !!item.quality, item.quality)
  if (item.sockets && !isMap && item.rarity !== 'Gem') prop('rune_sockets', item.sockets, item.rarity === 'Normal', item.sockets)
  if (item.itemLevel && item.rarity !== 'Unique') prop('ilvl', item.itemLevel, item.rarity === 'Normal' && item.itemLevel >= 75, item.itemLevel)

  const pseudo = plain && !isMap ? pseudoRows(rows, loosen) : []
  if (plain && !isMap) selectDefaults(rows, pseudo, martial, top > 0)
  // Tablet'in fiyatını modları belirler; seçilmezse arama yalnızca en ucuz tablet'i bulur.
  if (plain && category === 'map.tablet') for (const r of rows) if (r.affix) r.on = true
  const order = [...props, ...pseudo, ...rows]
  return { item, category, useBase: !plain || !category || isMap, rows: order, unmatched }
}

function relabel(label: string, value: number): string {
  return label.replace(/([+-]?)\d+(?:\.\d+)?/, (_, sign) => (sign === '+' ? '+' : '') + value)
}

interface Pseudo { id: string; parts: Array<[RegExp, number]>; least: number }
const PSEUDO: Pseudo[] = [
  { id: 'pseudo.pseudo_total_elemental_resistance', least: 30, parts: [
    [/^\+[\d.]+% to all Elemental Resistances$/, 3], [/^\+[\d.]+% to (Fire|Cold|Lightning) Resistance$/, 1],
    [/^\+[\d.]+% to (Fire and Cold|Fire and Lightning|Cold and Lightning) Resistances$/, 2],
    [/^\+[\d.]+% to (Fire|Cold|Lightning) and Chaos Resistances$/, 1] ] },
  { id: 'pseudo.pseudo_total_life', least: 40, parts: [[/^\+[\d.]+ to maximum Life$/, 1]] },
]

function pseudoRows(rows: FilterRow[], loosen: (v: number) => number): FilterRow[] {
  const out: FilterRow[] = []
  for (const def of PSEUDO) {
    let sum = 0, count = 0
    for (const r of rows) {
      if (r.tag === 'rune' || r.value === undefined) continue
      const part = def.parts.find(([re]) => re.test(r.label))
      if (part) { sum += r.value * part[1]; count++ }
    }
    // Tek modla aynı şeyi söyleyen toplam satırı gereksiz.
    if (count > 1 && sum >= def.least) out.push({ key: def.id, kind: 'stat', label: def.id, value: sum, min: loosen(sum), on: true, ids: [def.id], tag: 'pseudo' })
  }
  return out
}

const covered = (r: FilterRow, pseudo: FilterRow[]) =>
  pseudo.some(p => PSEUDO.find(d => d.id === p.ids[0])!.parts.some(([re]) => re.test(r.label)))

/** Rare/magic için başlangıç seçimi: en iyi tier'daki en çok üç mod. Özelliklere zaten yansıyan yerel modlar dışarıda. */
function selectDefaults(rows: FilterRow[], pseudo: FilterRow[], martial: boolean, defensive: boolean): void {
  const reflected = (label: string) =>
    (martial && /increased Physical Damage$|^Adds .* (Physical|Fire|Cold|Lightning|Chaos) damage$|increased Attack Speed$/i.test(label)) ||
    (defensive && /(Armour|Evasion|Evasion Rating|Energy Shield)$/.test(label))
  rows
    .filter(r => r.affix && r.tag !== 'implicit' && !covered(r, pseudo) && !reflected(r.label) && !/Light Radius|Attribute Requirements|Accuracy/.test(r.label))
    .filter(r => (r.tier ?? 1) <= 2)
    .sort((a, b) => (a.tier ?? 1) - (b.tier ?? 1))
    .slice(0, Math.max(1, 3 - pseudo.length))
    .forEach(r => { r.on = true })
}
