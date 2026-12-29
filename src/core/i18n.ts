export type Lang = 'en' | 'tr'

const en = {
  locale: 'en-US',
  app: 'Vaal Scales',
  pct: (n: number) => `${n}%`,
  // panel
  reading: 'Reading item…', settings: 'Settings', close: 'Close (Esc)', codex: 'Item Codex', panelLabel: 'Price check',
  itemInfo: 'Look this item up in the Codex',
  quality: (n: number) => `${n}% quality`, unidentified: 'Unidentified',
  each: 'price each', stack: (n: number) => `Stack of ${n}`, week: 'Last 7 days', trend: 'Price trend',
  ninja: 'Bulk exchange data from poe.ninja, at most 30 minutes old.',
  weighing: 'Weighing listings…', retryIn: (s: number) => `Searching again in ${s}s`, retry: 'Try again',
  noMatch: 'No matching listings', noMatchHint: 'Turn off a few mods or lower the minimums.', relax: 'Loosen filters',
  noPrice: 'Price unknown', noPriceHint: 'Listings are priced in a currency with no known rate.',
  few: (n: number) => n === 1 ? 'Only 1 listing, so this is a rough guess.' : `Only ${n} listings, so this is a rough guess.`,
  cheapest: (n: number) => `From the ${n} cheapest listings`, dropped: (n: number) => `${n} suspicious excluded`,
  droppedWhy: (m: string) => `Left out of the estimate: costs less than half the median (${m}). It may be mispriced or bait.`,
  spread: 'Spread of listing prices', scope: 'Search scope', anyBase: 'Any base',
  hideRest: 'Hide the rest', moreFilters: (n: number) => n === 1 ? '1 more filter' : `${n} more filters`,
  unmatched: 'Mod left out of the search: ', roll: (n: number) => `Roll: ${n}%`, min: 'min', max: 'max', total: 'total',
  listings: 'Listings', online: 'Online', offline: 'Offline',
  search: 'Search', searchAgain: 'Search again', openSite: 'Open on site',
  minutes: 'm', hours: 'h', days: 'd',
  // özellik ve toplam satırları
  props: {
    dps: 'Total DPS', pdps: 'Physical DPS', edps: 'Elemental DPS', aps: 'Attacks per second', crit: 'Critical chance', reload_time: 'Reload time',
    ar: 'Armour', ev: 'Evasion', es: 'Energy Shield', block: 'Block chance', spirit: 'Spirit',
    map_iir: 'Item Rarity', map_packsize: 'Pack Size', map_rare_monsters: 'Monster Rarity', map_magic_monsters: 'Magic Monsters',
    map_bonus: 'Waystone Drop Chance', map_revives: 'Revives',
    ilvl: 'Item Level', gem_level: 'Gem level', quality: 'Quality', rune_sockets: 'Rune sockets',
  } as Record<string, string>,
  uses: (n: number) => `${n} uses remaining`,
  totalRes: (n: number) => `+${n}% total Elemental Resistance`, totalLife: (n: number) => `+${n} total maximum Life`,
  // ayarlar
  language: 'Language', league: 'League', checkKey: 'Price check hotkey', infoKey: 'Look up hovered item hotkey', codexKey: 'Item Codex hotkey',
  panelHint: (k: string) => `${k} opens these settings in game.`,
  pressKeys: 'Press the keys…', needsModifier: 'The hotkey needs Ctrl or Alt.', keyTaken: 'That hotkey is already used by this app.',
  status: 'Listing type', instant: 'Instant buyout', available: 'Instant + online sellers', any: 'All',
  tolerance: 'Mod tolerance', exact: 'Exact', below: (n: number) => `Down to ${n}% lower`, toleranceHint: 'Minimums start this much looser on the next check.',
  done: 'Done',
  demo: 'Pick a sample, or paste an item copied in game with Ctrl+Alt+C (Ctrl+V).',
  // codex
  codexPlaceholder: 'Item, mod text or base type', codexHint: 'Search any item to see its stats, where it drops and how to get it.',
  codexLoading: 'Fetching the item list…', noItems: 'No item matches that.', searchWiki: (q: string) => `Search bosses and other pages for “${q}”`,
  wikiNone: 'The wiki has no page for that.', back: 'Back', openWiki: 'Open on wiki', pageLoading: 'Opening page…',
  whereToGet: 'Where to get it', recipes: 'Recipes', moreOnWiki: 'The rest is on the wiki page.', emptyPage: 'This page has nothing to show here. Open it on the wiki.',
  credit: 'Path of Exile 2 Wiki, CC BY-NC-SA 3.0', wikiPage: 'Wiki page',
  // kurlar
  rates: 'Exchange Rates', ratesLoading: 'Fetching rates…', noRates: 'No exchange data for this league yet.', ratesFilter: 'Filter all currencies',
  amount: 'Amount', convertTo: 'Convert to', category: 'Category', name: 'Name', value: 'Value', week7: '7 days', ratesKey: 'Exchange Rates hotkey',
  // hakkında
  about: 'About', version: (v: string) => `Version ${v}`, tagline: 'Price check, item codex and exchange rates for Path of Exile 2.',
  madeBy: 'Made by', source: 'Source code', sourceHint: 'Open source under the MIT License', thanks: 'Data from',
  // bildirimler ve hatalar
  unexpected: 'Something went wrong. Try checking the item again.',
  noItem: 'No item found under the cursor.', keyInUse: (k: string, p: string) => `${k} is used by another program. Change it in settings with ${p}.`,
  badLink: 'This link cannot be opened.', needsAdmin: 'The game runs as administrator. Start Vaal Scales as administrator too.',
  ready: (k: string, i: string) => `Vaal Scales is ready. Over an item, ${k} checks its price and ${i} shows what it does.`,
  quit: 'Quit',
  running: (k: string) => `Waiting for Path of Exile 2 in the system tray. In game, press ${k} over an item.`,
  notItem: 'This text does not look like a PoE 2 item. The game must be set to English.', noName: 'Could not read the item name.',
  offlineError: 'Could not reach the server. Check your connection and try again.',
  siteRefused: (m: string) => `The trade site refused the search: ${m}`, siteDown: (s: number) => `The trade site did not respond (${s}).`,
  tooFast: 'The trade site search limit was reached.', dataFailed: (s: number) => `Could not download trade data (${s}).`,
  wikiDown: (s: number) => `The wiki did not respond (${s}).`,
}
export type Dict = typeof en

const tr: Dict = {
  locale: 'tr-TR',
  app: 'Vaal Tartısı',
  pct: n => `%${n}`,
  reading: 'Eşya okunuyor…', settings: 'Ayarlar', close: 'Kapat (Esc)', codex: 'Eşya Rehberi', panelLabel: 'Fiyat kontrolü',
  itemInfo: 'Bu eşyayı rehberde aç',
  quality: n => `%${n} kalite`, unidentified: 'Tanımlanmamış',
  each: 'adet fiyatı', stack: n => `Yığın (${n} adet)`, week: 'Son 7 gün', trend: 'Fiyat eğilimi',
  ninja: 'poe.ninja toplu takas verisi, en fazla 30 dakikalık.',
  weighing: 'İlanlar tartılıyor…', retryIn: s => `${s} sn sonra yeniden aranacak`, retry: 'Tekrar dene',
  noMatch: 'Eşleşen ilan yok', noMatchHint: 'Birkaç modu kapat veya alt sınırları düşür.', relax: 'Filtreleri gevşet',
  noPrice: 'Fiyat hesaplanamadı', noPriceHint: 'İlanlar kuru bilinmeyen bir currency ile fiyatlanmış.',
  few: n => `Yalnızca ${n} ilan var, fiyat kaba bir tahmin.`,
  cheapest: n => `En ucuz ${n} ilandan`, dropped: n => `${n} şüpheli ilan hariç`,
  droppedWhy: m => `Hesaba katılmadı: ortanca fiyatın (${m}) yarısından ucuz. Yanlış fiyatlanmış veya yem olabilir.`,
  spread: 'İlan fiyatlarının dağılımı', scope: 'Arama kapsamı', anyBase: 'Tüm türler',
  hideRest: 'Diğerlerini gizle', moreFilters: n => `${n} filtre daha`,
  unmatched: 'Aramaya katılamayan mod: ', roll: n => `Rulo: %${n}`, min: 'min', max: 'maks', total: 'toplam',
  listings: 'İlanlar', online: 'Çevrimiçi', offline: 'Çevrimdışı',
  search: 'Ara', searchAgain: 'Yeniden ara', openSite: 'Sitede aç',
  minutes: ' dk', hours: ' sa', days: ' gün',
  props: {
    ...en.props, dps: 'Toplam DPS', pdps: 'Fiziksel DPS', aps: 'Saldırı hızı', crit: 'Kritik şansı', reload_time: 'Doldurma süresi',
    block: 'Block şansı', gem_level: 'Gem seviyesi', quality: 'Kalite', rune_sockets: 'Rune soketi',
  },
  uses: n => `${n} kullanım kaldı`,
  totalRes: n => `+${n}% toplam Elemental Resistance`, totalLife: n => `+${n} toplam maximum Life`,
  language: 'Dil', league: 'Lig', checkKey: 'Fiyat kontrolü kısayolu', infoKey: 'İmleçteki eşyayı rehberde açma kısayolu', codexKey: 'Eşya Rehberi kısayolu',
  panelHint: k => `Bu ayarlar oyunda ${k} ile açılır.`,
  pressKeys: 'Tuşlara bas…', needsModifier: 'Kısayolda Ctrl veya Alt olmalı.', keyTaken: 'Bu kısayolu uygulama zaten kullanıyor.',
  status: 'İlan türü', instant: 'Anında satın alma', available: 'Anında + çevrimiçi satıcı', any: 'Hepsi',
  tolerance: 'Mod toleransı', exact: 'Birebir', below: n => `%${n} altına kadar`, toleranceHint: 'Sonraki kontrolde alt sınırlar bu kadar gevşek başlar.',
  done: 'Tamam',
  demo: 'Bir örnek seç ya da oyunda Ctrl+Alt+C ile kopyaladığın eşyayı buraya yapıştır (Ctrl+V).',
  codexPlaceholder: 'Eşya, mod metni veya tür (İngilizce)', codexHint: 'Bir eşya ara; özelliklerini, nereden düştüğünü ve nasıl elde edildiğini gör.',
  codexLoading: 'Eşya listesi indiriliyor…', noItems: 'Buna uyan eşya yok.', searchWiki: q => `Boss ve diğer sayfalarda “${q}” ara`,
  wikiNone: 'Wiki\'de böyle bir sayfa yok.', back: 'Geri', openWiki: 'Wiki\'de aç', pageLoading: 'Sayfa açılıyor…',
  whereToGet: 'Nereden elde edilir', recipes: 'Tarifler', moreOnWiki: 'Devamı wiki sayfasında.', emptyPage: 'Bu sayfada burada gösterilecek bilgi yok. Wiki\'de aç.',
  credit: 'Path of Exile 2 Wiki, CC BY-NC-SA 3.0', wikiPage: 'Wiki sayfası',
  rates: 'Kurlar', ratesLoading: 'Kurlar indiriliyor…', noRates: 'Bu lig için henüz takas verisi yok.', ratesFilter: 'Tüm currency\'lerde ara',
  amount: 'Miktar', convertTo: 'Çevrilecek birim', category: 'Kategori', name: 'Ad', value: 'Değer', week7: '7 gün', ratesKey: 'Kurlar kısayolu',
  about: 'Hakkında', version: v => `Sürüm ${v}`, tagline: 'Path of Exile 2 için fiyat kontrolü, eşya rehberi ve kurlar.',
  madeBy: 'Geliştiren', source: 'Kaynak kod', sourceHint: 'MIT lisansıyla açık kaynak', thanks: 'Veri kaynakları',
  unexpected: 'Beklenmeyen bir hata oluştu. Eşyayı tekrar kontrol etmeyi dene.',
  noItem: 'İmlecin altında eşya bulunamadı.', keyInUse: (k, p) => `${k} başka bir program tarafından kullanılıyor. ${p} ile ayarlardan değiştir.`,
  badLink: 'Bu bağlantı açılamaz.', needsAdmin: 'Oyun yönetici olarak çalışıyor. Vaal Tartısı\'nı da yönetici olarak başlat.',
  ready: (k, i) => `Vaal Tartısı hazır. Eşyanın üstünde fiyat için ${k}, ne işe yaradığı için ${i}.`,
  quit: 'Çıkış',
  running: k => `Sistem tepsisinde Path of Exile 2'yi bekliyor. Oyunda eşyanın üstünde ${k} bas.`,
  notItem: 'Panodaki metin bir PoE 2 eşyasına benzemiyor. Oyun dili İngilizce olmalı.', noName: 'Eşyanın adı okunamadı.',
  offlineError: 'Sunucuya ulaşılamadı. İnternet bağlantını kontrol edip tekrar dene.',
  siteRefused: m => `Ticaret sitesi aramayı reddetti: ${m}`, siteDown: s => `Ticaret sitesi yanıt vermedi (${s}).`,
  tooFast: 'Ticaret sitesinin arama sınırına ulaşıldı.', dataFailed: s => `Ticaret verisi indirilemedi (${s}).`,
  wikiDown: s => `Wiki yanıt vermedi (${s}).`,
}

export const LANGS: Array<[Lang, string]> = [['en', 'English'], ['tr', 'Türkçe']]
const DICTS: Record<Lang, Dict> = { en, tr }
/** Etkin sözlük. setLang değiştirir, içe aktaranlar canlı bağla güncelini görür. */
export let L: Dict = en
export function setLang(lang: Lang): void { L = DICTS[lang] ?? en }

/** Uygulamanın kendi ürettiği satırlar dile göre yazılır; oyun modları her zaman İngilizce kalır. */
export function rowLabel(r: { key: string; kind: string; label: string; value?: number }): string {
  const v = r.value ?? 0
  if (r.kind === 'prop') return L.props[r.key] ?? r.key
  if (r.key === 'uses') return L.uses(v)
  if (r.key === 'pseudo.pseudo_total_elemental_resistance') return L.totalRes(v)
  if (r.key === 'pseudo.pseudo_total_life') return L.totalLife(v)
  return r.label
}
