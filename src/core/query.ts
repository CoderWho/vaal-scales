import type { CheckModel, Settings } from './types'

const EQUIPMENT = new Set(['dps', 'pdps', 'edps', 'aps', 'crit', 'reload_time', 'ar', 'ev', 'es', 'block', 'spirit', 'rune_sockets'])

/** Model → trade2/search gövdesi. */
export function buildQuery(model: CheckModel, status: Settings['status']) {
  const { item } = model
  const range = (r: { min?: number; max?: number }) => ({
    ...(r.min !== undefined ? { min: r.min } : {}), ...(r.max !== undefined ? { max: r.max } : {}),
  })
  const type: Record<string, unknown> = {}, equipment: Record<string, unknown> = {}, map: Record<string, unknown> = {}, misc: Record<string, unknown> = {}
  if (!model.useBase && model.category) type.category = { option: model.category }
  if (item.rarity === 'Unique') type.rarity = { option: 'unique' }
  else if (['Normal', 'Magic', 'Rare'].includes(item.rarity)) type.rarity = { option: item.rarity === 'Normal' ? 'normal' : 'nonunique' }

  const and: object[] = []
  const groups: object[] = []
  for (const row of model.rows) {
    if (!row.on) continue
    const value = range(row)
    if (row.kind === 'prop') {
      const id = row.ids[0]!
      const target = id === 'ilvl' || id === 'quality' ? type : id.startsWith('map_') ? map : EQUIPMENT.has(id) ? equipment : misc
      target[id] = value
    } else if (row.ids.length === 1) and.push({ id: row.ids[0], value })
    else groups.push({ type: 'count', value: { min: 1 }, filters: row.ids.map(id => ({ id, value })) })
  }
  // Corrupted eşya farklı fiyatlanır; ikisini karıştırma.
  if (['Normal', 'Magic', 'Rare', 'Unique', 'Gem'].includes(item.rarity)) misc.corrupted = { option: String(item.corrupted) }
  if (item.mirrored) misc.mirrored = { option: 'true' }
  if (item.unidentified) misc.identified = { option: 'false' }

  const filters: Record<string, unknown> = { trade_filters: { filters: { collapse: { option: 'true' } } } }
  const add = (name: string, f: Record<string, unknown>) => { if (Object.keys(f).length) filters[name] = { filters: f } }
  add('type_filters', type)
  add('equipment_filters', equipment)
  add('map_filters', map)
  add('misc_filters', misc)
  return {
    query: {
      status: { option: status },
      ...(item.rarity === 'Unique' && item.name ? { name: item.name } : {}),
      ...(model.useBase ? { type: item.base } : {}),
      stats: [{ type: 'and', filters: and }, ...groups],
      filters,
    },
    sort: { price: 'asc' },
  }
}
