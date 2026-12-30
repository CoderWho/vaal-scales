import { app, BrowserWindow, globalShortcut, ipcMain, Menu, screen, shell, Tray } from 'electron'
import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { OVERLAY_WINDOW_OPTS, OverlayController } from 'electron-overlay-window'
import { BaseIndex, ItemParseError, parseItem } from '../core/parser'
import { StatIndex } from '../core/stats'
import { buildModel } from '../core/filters'
import { L, setLang } from '../core/i18n'
import { buildQuery } from '../core/query'
import type { CheckModel, CheckPayload, Rates, Reply, Settings } from '../core/types'
import { copyItem } from './copy'
import { UserError } from './http'
import { Market } from './market'
import { clean, readSettings, writeSettings } from './settings'
import { loadTradeData, search } from './trade'
import { Updater, type Feed } from './update'
import { Wiki, WIKI } from './wiki'

// Overlay testi başka bir ada bağlanır; böylece açık olan gerçek oyuna asla dokunmaz.
const GAME_TITLE = (!app.isPackaged && process.env.VAAL_TEST_TITLE) || 'Path of Exile 2'
/** Hakkında sayfasındaki sabit bağlantılar. */
const LINKS = ['https://github.com/CoderWho', 'https://github.com/CoderWho/vaal-scales', 'https://www.poe2wiki.net/', 'https://poe.ninja/']
const PANEL_KEY = 'Ctrl+Alt+Shift+D'
const demo = process.argv.includes('--demo')
if (demo) app.setPath('userData', join(app.getPath('temp'), 'vaal-tartisi-demo'))
const first = app.requestSingleInstanceLock()
if (!first) app.quit()
if (process.platform === 'win32') app.setAppUserModelId('io.github.coderwho.vaalscales')

type Page = 'settings' | 'codex' | 'rates' | 'about'
let win: BrowserWindow
let desk: BrowserWindow | undefined // tepsiden açılan pencere
let tray: Tray | undefined
let settings: Settings
let engine: Promise<{ bases: BaseIndex; stats: StatIndex; leagues: string[] }> | undefined
let market: Market
let wiki: Wiki
let updater: Updater
let told: string | undefined // haberi verilen yeni sürüm

const settingsFile = () => join(app.getPath('userData'), 'settings.json')
const send = (channel: string, payload: unknown) => { if (!win.isDestroyed()) win.webContents.send(channel, payload) }

function loadEngine() {
  engine ??= loadTradeData(join(app.getPath('userData'), 'cache')).then(d => {
    if (!d.leagues.includes(settings.league)) {
      settings.league = d.leagues.find(l => !/^(HC |Hardcore|Standard)/.test(l)) ?? d.leagues[0] ?? 'Standard'
      writeSettings(settingsFile(), settings)
    }
    void market.ready(settings.league)
    return { bases: new BaseIndex(d.items), stats: new StatIndex(d.stats), leagues: d.leagues }
  }).catch(e => { engine = undefined; throw e })
  return engine
}

async function check(text: string, side: 'left' | 'right'): Promise<CheckPayload> {
  try {
    const { bases, stats } = await loadEngine()
    const item = parseItem(text.slice(0, 20_000), bases)
    const model = buildModel(item, stats, settings)
    // Fiyat kaynağı ilk açılışta yükleniyor olabilir; bu yüzden aramayı sonsuza kadar bekletme.
    await Promise.race([market.ready(settings.league), new Promise(r => setTimeout(r, 6000))])
    const stackable = item.rarity === 'Currency' || item.rarity === 'Gem' || !model.category
    return { ok: true, model, side, market: stackable ? market.find(item.base) : undefined, divineRate: market.divineRate }
  } catch (e) {
    return { ok: false, side, error: describe(e) }
  }
}

function describe(e: unknown): string {
  if (e instanceof UserError || e instanceof ItemParseError) return e.message
  console.error(e)
  return L.unexpected
}

async function onHotkey(hotkey: string, then: (text: string, side: 'left' | 'right') => Promise<void>): Promise<void> {
  const cursor = screen.getCursorScreenPoint()
  const bounds = win.getBounds()
  const side = cursor.x > bounds.x + bounds.width / 2 ? 'left' : 'right'
  const text = await copyItem(hotkey)
  if (!text) return send('toast', L.noItem)
  send('loading', side)
  OverlayController.activateOverlay()
  await then(text, side)
}
const showPrice = async (text: string, side: 'left' | 'right') => send('check', await check(text, side))

/** İmleçteki eşyanın rehber sayfası. Listede yoksa adı wiki'nin tamamında aranır. */
async function showInfo(text: string, side: 'left' | 'right'): Promise<void> {
  try {
    const item = parseItem(text.slice(0, 20_000), (await loadEngine()).bases)
    const page = (await wiki.index()).forItem(item)?.page
    send('info', { page, query: item.rarity === 'Unique' && item.name ? item.name : item.title })
  } catch (e) { send('check', { ok: false, side, error: describe(e) } satisfies CheckPayload) }
}

function openPanel(view: Page): void {
  OverlayController.activateOverlay()
  send(view, undefined)
}

function registerKeys(): void {
  globalShortcut.unregisterAll()
  const ok = globalShortcut.register(settings.hotkey, () => void onHotkey(settings.hotkey, showPrice))
  const info = globalShortcut.register(settings.infoKey, () => void onHotkey(settings.infoKey, showInfo))
  const codex = globalShortcut.register(settings.codexKey, () => openPanel('codex'))
  const rates = globalShortcut.register(settings.ratesKey, () => openPanel('rates'))
  globalShortcut.register(PANEL_KEY, () => openPanel('settings'))
  const taken = !ok ? settings.hotkey : !info ? settings.infoKey : !codex ? settings.codexKey : !rates ? settings.ratesKey : undefined
  if (taken) send('toast', L.keyInUse(taken, PANEL_KEY))
}

function handle<A extends unknown[], T>(channel: string, fn: (...args: A) => Promise<T> | T): void {
  ipcMain.handle(channel, async (_e, ...args): Promise<Reply<T>> => {
    try { return { ok: true, data: await fn(...(args as A)) } }
    catch (e) { return { ok: false, error: describe(e), retryIn: e instanceof UserError ? e.retryIn : undefined } }
  })
}

function registerIpc(): void {
  handle('search', (model: CheckModel) => search(buildQuery(model, settings.status), settings, (a, c) => market.toExalted(a, c)))
  handle('paste', (text: string) => check(String(text), 'right'))
  handle('settings:get', async () => ({ settings, leagues: (await loadEngine()).leagues, panelKey: PANEL_KEY, demo }))
  handle('settings:set', (next: Partial<Settings>) => {
    const old = settings
    settings = clean(next, settings)
    setLang(settings.lang)
    writeSettings(settingsFile(), settings)
    if (old.league !== settings.league) void market.ready(settings.league)
    updateTray()
    if (old.lang !== settings.lang) for (const w of BrowserWindow.getAllWindows()) w.webContents.send('lang', settings.lang)
    if ((old.hotkey !== settings.hotkey || old.infoKey !== settings.infoKey || old.codexKey !== settings.codexKey || old.ratesKey !== settings.ratesKey) && OverlayController.targetHasFocus) registerKeys()
    return settings
  })
  handle('version', () => app.getVersion())
  handle('update:get', () => updater.info)
  handle('update:check', () => updater.check())
  handle('update:install', () => updater.install())
  handle('lang', () => settings.lang)
  ipcMain.handle('close', e => {
    if (desk && e.sender === desk.webContents) desk.close()
    else if (!demo) OverlayController.focusTarget()
    return { ok: true }
  })
  handle('rates', async (): Promise<Rates> => {
    await loadEngine() // geçerli ligi belirler
    await market.ready(settings.league)
    const prices = market.all()
    if (!prices.length || !market.divineRate) throw new UserError(L.noRates)
    return { league: settings.league, divineRate: market.divineRate, prices }
  })
  handle('open', (url: string) => {
    if (!LINKS.includes(String(url)) && !['https://www.pathofexile.com/trade2/', WIKI].some(p => String(url).startsWith(p))) throw new UserError(L.badLink)
    return shell.openExternal(url)
  })
  handle('wiki:search', async (q: string) => (await wiki.index()).search(String(q).slice(0, 120)))
  handle('wiki:find', (q: string) => wiki.find(String(q).slice(0, 120)))
  handle('wiki:page', async (page: string) => {
    // Fiyat panelinden gelen isim, sayfa başlığından farklı olabilir (ör. ayraçlı sayfalar).
    const known = await wiki.index().then(i => i.byName(String(page))?.page, () => undefined)
    return wiki.article(known ?? String(page).slice(0, 200))
  })
}

function updateTray(): void {
  tray?.setToolTip(L.app)
  const { state, version } = updater.info
  tray?.setContextMenu(Menu.buildFromTemplate([
    ...(version && (state === 'available' || state === 'failed') ? [{ label: L.updateTo(version), click: () => { openDesk('about'); void updater.install() } }, { type: 'separator' as const }] : []),
    { label: L.codex, accelerator: settings.codexKey, registerAccelerator: false, click: () => openDesk('codex') },
    { label: L.rates, accelerator: settings.ratesKey, registerAccelerator: false, click: () => openDesk('rates') },
    { label: L.settings, accelerator: PANEL_KEY, registerAccelerator: false, click: () => openDesk('settings') },
    { label: L.about, click: () => openDesk('about') },
    { type: 'separator' },
    { label: L.quit, click: () => app.quit() },
  ]))
}

const ICON = join(__dirname, 'icon.ico')

/** Oyun kapalıyken de rehber, kurlar ve ayarlar tepsiden bu pencerede açılır. */
function openDesk(page: Page): void {
  if (desk) { desk.webContents.send(page, undefined); desk.show(); desk.focus(); return }
  desk = new BrowserWindow({ width: 474, height: 820, title: L.app, icon: ICON, frame: false, transparent: true, resizable: false, maximizable: false, webPreferences: web() })
  desk.on('closed', () => { desk = undefined })
  load(desk, { desk: page })
}

function load(w: BrowserWindow, query: Record<string, string>): void {
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  w.webContents.on('will-navigate', e => e.preventDefault())
  void w.loadFile(join(__dirname, 'renderer', 'index.html'), { query })
}
const web = () => ({ preload: join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false })

/** Güncelleme yalnızca kurulu uygulamada çalışır; kaynaktan açılan kopya kendini değiştirmez. */
function createUpdater(): Updater {
  let feed: Feed | undefined
  if (app.isPackaged && !demo) {
    const { autoUpdater } = require('electron-updater') as typeof import('electron-updater')
    autoUpdater.logger = null
    feed = autoUpdater as unknown as Feed
  }
  return new Updater(feed, info => {
    for (const w of BrowserWindow.getAllWindows()) w.webContents.send('update', info)
    if (info.state !== 'downloading') updateTray()
    if (info.state !== 'available' || !info.version || told === info.version) return
    told = info.version
    tray?.displayBalloon({ title: L.app, content: L.updateNews(info.version), icon: ICON })
    if (OverlayController.targetHasFocus) send('toast', L.updateToast(info.version))
  })
}

const announce = () => tray?.displayBalloon({ title: L.app, content: L.running(settings.hotkey), icon: ICON })

/** 0.1 sürümü ayarları başka adla saklıyordu; ilk açılışta bir kez taşınır. */
function migrate(): void {
  const old = join(app.getPath('appData'), 'Vaal Tartisi', 'settings.json')
  if (demo || existsSync(settingsFile()) || !existsSync(old)) return
  mkdirSync(app.getPath('userData'), { recursive: true })
  copyFileSync(old, settingsFile())
}

function createWindow(): void {
  win = new BrowserWindow({
    ...(demo ? { width: 1280, height: 860, title: L.app, autoHideMenuBar: true } : { ...OVERLAY_WINDOW_OPTS, width: 800, height: 600 }),
    icon: ICON,
    webPreferences: web(),
  })
  load(win, demo ? { demo: '1' } : {})
}

void app.whenReady().then(() => {
  if (!first) return
  migrate()
  settings = readSettings(settingsFile())
  setLang(settings.lang)
  market = new Market(join(app.getPath('userData'), 'cache'))
  wiki = new Wiki(join(app.getPath('userData'), 'cache'))
  updater = createUpdater()
  registerIpc()
  createWindow()
  wiki.index().catch(e => console.error('Eşya listesi yüklenemedi:', e))
  loadEngine().catch(e => console.error('Ticaret verisi yüklenemedi:', e))
  if (demo) { win.on('closed', () => app.quit()); return }

  tray = new Tray(ICON)
  updateTray()
  tray.on('click', () => openDesk('codex'))
  tray.on('balloon-click', () => openDesk(told ? 'about' : 'settings'))
  app.on('second-instance', announce)
  announce()
  // Açılış bildirimi okunsun diye biraz beklenir.
  if (settings.updates) setTimeout(() => void updater.check(true), 10_000)
  win.webContents.once('did-finish-load', () => {
    OverlayController.events.on('attach', (e: { hasAccess?: boolean }) => {
      registerKeys()
      send('toast', e.hasAccess === false
        ? L.needsAdmin
        : L.ready(settings.hotkey, settings.infoKey))
    })
    // Kısayollar yalnızca oyun öndeyken etkin: başka programların Ctrl+D'sini çalmayız.
    OverlayController.events.on('focus', registerKeys)
    OverlayController.events.on('blur', () => globalShortcut.unregisterAll())
    OverlayController.events.on('detach', () => globalShortcut.unregisterAll())
    OverlayController.attachByTitle(win, GAME_TITLE)
  })
})
app.on('before-quit', () => {
  // Pencere yok edildikten sonra gelen overlay olayı süreci çökertir.
  OverlayController.events.removeAllListeners()
})
app.on('will-quit', () => globalShortcut.unregisterAll())
app.on('window-all-closed', () => app.quit())
