import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { StatIndex } from '../src/core/stats'
import { prefersLocal } from '../src/core/filters'
import type { ModGroup } from '../src/core/types'

const load = (f: string) => JSON.parse(readFileSync(new URL(`./fixtures/${f}.json`, import.meta.url), 'utf8'))
const strip = (s: string) => s.replace(/\[([^\]|]+)\|([^\]]+)\]/g, '$2').replace(/\[([^\]]+)\]/g, '$1')

// Gerçek ilanlardaki mod metinleri, sitenin kendi verdiği stat ID'leriyle karşılaştırılır.
test('gerçek ilanlardaki modlar doğru stat ID\'sine gider', () => {
  const index = new StatIndex(load('stats').result)
  const bad: string[] = []
  let total = 0
  for (const it of load('corpus')) {
    for (const k of Object.keys(it).filter(k => k.endsWith('Mods'))) for (const m of it[k]) {
      if (typeof m !== 'object' || !m.hash) continue
      const want = m.hash.replace(/^stat\./, '')
      const group = m.domain as ModGroup
      const text = strip(m.description).replace(/\s*\n\d+ uses? remaining$/, '')
      total++
      const got = index.lookup(text.replace(/\n/g, ' '), group, prefersLocal(it.cat)(text))
      if (!got?.ids.includes(want)) bad.push(`${it.cat} ${group} "${text}" beklenen ${want}, bulunan ${got?.ids}`)
    }
  }
  expect(total).toBeGreaterThan(300)
  expect(bad.length / total).toBeLessThan(0.02)
})
