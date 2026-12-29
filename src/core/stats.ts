import type { ModGroup, ParsedMod, StatGroup } from './types'

interface Entry { id: string; local: boolean; literals: Array<number | null> }
export interface Match { ids: string[]; value?: number; consumed: number; text: string }

const NUM = /[+-]?(?:\d+(?:\.\d+)?|#)/g
const OPPOSITE: Record<string, string> = { reduced: 'increased', less: 'more', increased: 'reduced', more: 'less', slower: 'faster', faster: 'slower' }

function shape(text: string): { key: string; nums: Array<number | null> } {
  const nums: Array<number | null> = []
  const key = text.replace(/\s+/g, ' ').trim().toLowerCase().replace(NUM, m => {
    nums.push(m.endsWith('#') ? null : Number(m))
    return '#'
  })
  return { key, nums }
}

/** Tekil/çoğul ve "an additional" farklarını yok sayan gevşek biçim. */
function loosen(text: string): string {
  return text.replace(/^Always /, '100% chance to ').replace(/\ban additional\b/gi, '+1 additional').replace(/\b([a-z]{3,}[^s\W])s\b/gi, '$1')
}

/** Ticaret sitesinin stat listesinden, oyun metnini stat ID'sine çeviren dizin. */
export class StatIndex {
  private strict = new Map<string, Entry[]>()
  private loose = new Map<string, Entry[]>()
  /** Sitenin "(Gold Piles)", "(Jewel)" gibi eklediği, oyunda yazmayan açıklamalar atılmış hâl. Yalnızca son çare. */
  private bare = new Map<string, Entry[]>()
  constructor(groups: StatGroup[]) {
    for (const g of groups) {
      if (g.id === 'pseudo') continue
      for (const e of g.entries) {
        const local = / \(Local\)$/.test(e.text)
        // Tablet'in kalan kullanım sayısı ayrı filtredir, implicit metninin parçası değil.
        const text = e.text.replace(/ \(Local\)$/, '').replace(/\s*\n# uses? remaining$/, '')
        const a = shape(text)
        push(this.strict, `${g.id}|${a.key}`, { id: e.id, local, literals: a.nums })
        const noted = text.replace(/ \([A-Z][A-Za-z ]*\)$/, '')
        if (noted !== text) { const n = shape(noted); push(this.bare, `${g.id}|${n.key}`, { id: e.id, local, literals: n.nums }) }
        const b = shape(loosen(text))
        const literals = /\ban additional\b/i.test(text) ? b.nums.map(() => null) : b.nums
        push(this.loose, `${g.id}|${b.key}`, { id: e.id, local, literals })
      }
    }
  }

  /** lines[at]'tan başlayarak en uzun eşleşen satır öbeğini bulur (bazı modlar birden çok satırdır). */
  match(mods: ParsedMod[], at: number, preferLocal: (text: string) => boolean): Match | undefined {
    const first = mods[at]!
    let limit = at + 1
    while (limit < mods.length && limit < at + 5 && mods[limit]!.group === first.group) limit++
    for (let end = limit; end > at; end--) {
      const text = mods.slice(at, end).map(m => m.text).join(' ')
      const hit = this.lookup(text, first.group, preferLocal(text))
      if (hit) return { ...hit, consumed: end - at, text: mods.slice(at, end).map(m => m.text).join('\n') }
    }
    return undefined
  }

  lookup(text: string, group: ModGroup, local: boolean): { ids: string[]; value?: number } | undefined {
    const direct = this.find(text, group, local)
    if (direct) return direct
    // "20% reduced X" sitede "#% increased X" altında negatif değerle durur.
    const word = /\b(reduced|less|increased|more|slower|faster)\b/.exec(text)?.[1]
    if (word) {
      const flipped = this.find(text.replace(word, OPPOSITE[word]!), group, local)
      if (flipped) return { ids: flipped.ids, value: flipped.value === undefined ? undefined : -flipped.value }
    }
    return undefined
  }

  private find(text: string, group: ModGroup, local: boolean) {
    return pick(this.strict.get(`${group}|${shape(text).key}`), shape(text).nums, local)
      ?? pick(this.loose.get(`${group}|${shape(loosen(text)).key}`), shape(loosen(text)).nums, local)
      ?? pick(this.bare.get(`${group}|${shape(text).key}`), shape(text).nums, local)
  }
}

function pick(entries: Entry[] | undefined, nums: Array<number | null>, local: boolean) {
  if (!entries) return undefined
  const fits = entries.filter(e => e.literals.every((l, i) => l === null || l === nums[i]))
  if (!fits.length) return undefined
  // Sabit sayı içeren tanım ("fire 2 additional…") daha özeldir, varsa onu seç.
  const best = Math.max(...fits.map(e => e.literals.filter(l => l !== null).length))
  let chosen = fits.filter(e => e.literals.filter(l => l !== null).length === best)
  if (chosen.some(e => e.local) && chosen.some(e => !e.local)) chosen = chosen.filter(e => e.local === local)
  const free = nums.filter((_, i) => chosen[0]!.literals[i] === null) as number[]
  const value = free.length === 0 ? undefined : isRange(chosen[0]!, free) ? (free[0]! + free[1]!) / 2 : free[0]
  return { ids: [...new Set(chosen.map(e => e.id))], value }
}

const isRange = (e: Entry, free: number[]) => e.literals.length === 2 && free.length === 2

function push<K, V>(map: Map<K, V[]>, key: K, value: V): void {
  const list = map.get(key)
  if (list) list.push(value)
  else map.set(key, [value])
}
