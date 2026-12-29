import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { BaseIndex, parseItem } from '../src/core/parser'
import { StatIndex } from '../src/core/stats'
import { buildModel } from '../src/core/filters'
import { buildQuery } from '../src/core/query'
import { RateLimiter } from '../src/core/ratelimit'
import { verdict } from '../src/core/price'
import type { Listing } from '../src/core/types'
import { samples } from './samples'

const load = (f: string) => JSON.parse(readFileSync(new URL(`./fixtures/${f}.json`, import.meta.url), 'utf8')).result
const bases = new BaseIndex(load('items'))
const stats = new StatIndex(load('stats'))
const model = (n: string) => buildModel(parseItem(samples[n]!, bases), stats, { tolerance: 10 })

describe('ayrıştırma', () => {
  test('her örnekte tüm modlar eşleşir', () => {
    for (const n of Object.keys(samples)) expect(model(n).unmatched, n).toEqual([])
  })
  test('magic isimden temel türü bulur', () => {
    const i = parseItem('Item Class: Two Hand Maces\nRarity: Magic\nCrackling Temple Maul of the Brute\n--------\nItem Level: 32', bases)
    expect(i.base).toBe('Temple Maul')
    expect(parseItem('Item Class: Helmets\r\nRarity: Normal\r\nSuperior Divine Crown\r\n--------\r\nItem Level: 81', bases).base).toBe('Divine Crown')
  })
  test('silah DPS ve hızını hesaplar', () => {
    const { item, rows } = model('Rare crossbow')
    expect(item.props.pdps).toBeCloseTo(728.5 * 2.07, 0)
    expect(item.quality).toBe(29)
    // İki moddan gelen fiziksel hasar toplanır, rune ayrı kalır.
    expect(rows.find(r => r.tag === 'explicit' && /increased Physical Damage/.test(r.label))?.value).toBe(251)
    expect(rows.find(r => r.label === 'Loads 2 additional bolts')?.value).toBe(2)
    expect(rows.find(r => /Attack Speed/.test(r.label))?.ids).toEqual(['fractured.stat_210067635', 'explicit.stat_210067635'])
  })
  test('toplam direnç doğru: 3×8 + 37 + 44', () => {
    const r = model('Rare ring').rows.find(r => r.tag === 'pseudo')
    expect(r).toMatchObject({ value: 105, min: 94, on: true })
  })
  test('"less" negatif değere çevrilir', () => {
    const r = model('Waystone').rows.find(r => /Cooldown/.test(r.label))!
    expect(r.value).toBe(-27)
    expect(r.max).toBeGreaterThan(-27)
    expect(r.min).toBeUndefined()
  })
  test('tablet: ekli stat adı eşleşir, modlar baştan seçilidir', () => {
    const { rows, category } = model('Tablet')
    expect(category).toBe('map.tablet')
    expect(rows.find(r => /Gold found/.test(r.label))).toMatchObject({ on: true, value: 33, ids: ['explicit.stat_1276056105'] })
    expect(rows.find(r => /Empowers/.test(r.label))).toMatchObject({ on: false, ids: ['implicit.stat_3376302538'] })
    expect(rows.filter(r => r.on).map(r => r.key === 'uses' ? 'uses' : r.value)).toEqual(['uses', 33, 14])
  })
  test('eşya olmayan metni reddeder', () => expect(() => parseItem('merhaba', bases)).toThrow(/does not look like/))
})

test('sorgu: unique isimle, rare kategoriyle aranır', () => {
  const u = buildQuery(model('Unique belt'), 'securable')
  expect(u.query).toMatchObject({ name: 'Headhunter', type: 'Heavy Belt' })
  const r = buildQuery(model('Rare ring'), 'securable') as any
  expect(r.query.type).toBeUndefined()
  expect(r.query.filters.type_filters.filters.category.option).toBe('accessory.ring')
})

test('hız limiti sunucu başlıklarına uyar', () => {
  let t = 0
  const l = new RateLimiter([{ hits: 5, period: 10 }], () => t)
  for (let i = 0; i < 4; i++) { expect(l.waitTime()).toBe(0); l.take() }
  expect(l.waitTime()).toBe(10000)
  t = 10001
  expect(l.waitTime()).toBe(0)
  l.update(new Headers({ 'x-rate-limit-rules': 'Ip', 'x-rate-limit-ip': '5:10:60', 'x-rate-limit-ip-state': '6:10:60' }))
  expect(l.waitTime()).toBe(60000)
})

test('uzun pencerenin sayacı kısa pencereyi kilitlemez', () => {
  const l = new RateLimiter([{ hits: 5, period: 10 }], () => 1e9)
  l.take()
  l.update(new Headers({ 'x-rate-limit-rules': 'Ip', 'x-rate-limit-ip': '5:10:60,600:21600:3600', 'x-rate-limit-ip-state': '1:10:0,40:21600:0' }))
  expect(l.waitTime()).toBe(0)
})

test('aşırı ucuz ilan fiyatı bozmaz', () => {
  const ls = [1, 90, 100, 110, 120, 130].map((exalted, i) => ({ id: String(i), exalted }) as Listing)
  const v = verdict(ls)!
  expect(v.dropped).toEqual(['0'])
  expect(v.low).toBeGreaterThan(89)
})
