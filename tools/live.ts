// Canlı kontrol: örnek eşyaları gerçek API'ye karşı arar. Az istek atar, hız sınırına uyar.
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { BaseIndex, parseItem } from '../src/core/parser'
import { StatIndex } from '../src/core/stats'
import { buildModel } from '../src/core/filters'
import { buildQuery } from '../src/core/query'
import { verdict } from '../src/core/price'
import { loadTradeData, search } from '../src/main/trade'
import { Market } from '../src/main/market'
import { samples } from '../tests/samples'

const dir = join(tmpdir(), 'vaal-tartisi-live')
const d = await loadTradeData(dir)
const settings = { league: d.leagues[0]!, lang: 'en' as const, hotkey: '', infoKey: '', ratesKey: '', codexKey: '', status: 'securable' as const, tolerance: 10 }
const market = new Market(dir)
await market.ready(settings.league)
console.log(settings.league, '1 div =', market.divineRate.toFixed(1), 'ex')
const bases = new BaseIndex(d.items), stats = new StatIndex(d.stats)
for (const [name, text] of Object.entries(samples)) {
  const m = buildModel(parseItem(text, bases), stats, settings)
  const price = market.find(m.item.base)
  if (price) { console.log(name, price); continue }
  await new Promise(r => setTimeout(r, 3000))
  try {
    const r = await search(buildQuery(m, settings.status), settings, (a, c) => market.toExalted(a, c))
    console.log(name, '| açık:', m.rows.filter(x => x.on).map(x => `${x.label} ≥${x.min}`).join('; '), '| toplam', r.total, verdict(r.listings), r.listings.map(l => `${l.amount} ${l.currency}`).join(', '))
  } catch (e) { console.log(name, 'HATA', e) }
}
