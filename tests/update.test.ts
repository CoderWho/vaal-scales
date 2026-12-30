import { describe, expect, it, vi } from 'vitest'
import { DEFAULTS, clean } from '../src/main/settings'
import { DICTS, LANGS } from '../src/core/i18n'
import { Updater, type Feed } from '../src/main/update'

function fake(over: Partial<Feed> = {}) {
  const on: Record<string, (x: any) => void> = {}
  const feed = {
    autoDownload: true, autoInstallOnAppQuit: true,
    checkForUpdates: vi.fn(async () => ({ isUpdateAvailable: true, updateInfo: { version: '9.0.0' } })),
    downloadUpdate: vi.fn(async () => { on['download-progress']!({ percent: 41.7 }) }),
    quitAndInstall: vi.fn(), on: (e: string, f: (x: any) => void) => { on[e] = f }, ...over,
  } as unknown as Feed
  const seen: string[] = []
  return { feed, on, seen, up: new Updater(feed, i => seen.push(i.percent === undefined ? i.state : `${i.state} ${i.percent}`)) }
}

describe('güncelleme', () => {
  it('yalnızca haber verir, kullanıcı istemeden indirmez', async () => {
    const { feed, up, seen } = fake()
    await up.check(true)
    expect(feed.autoDownload || feed.autoInstallOnAppQuit).toBe(false)
    expect(up.info).toMatchObject({ state: 'available', version: '9.0.0' })
    expect(feed.downloadUpdate).not.toHaveBeenCalled()
    await up.install()
    expect(seen).toEqual(['available', 'downloading 0', 'downloading 41', 'installing'])
    expect(feed.quitAndInstall).toHaveBeenCalledExactlyOnceWith(true, true)
  })
  it('açılışta internet yoksa sessiz kalır, elle kontrolde hatayı söyler', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { up, seen } = fake({ checkForUpdates: async () => { throw new Error('ağ yok') } })
    await up.check(true)
    await up.check()
    expect(seen).toEqual(['idle', 'checking', 'checkFailed'])
  })
  it('indirme veya kurulum bozulursa yeniden denenebilir', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const download = vi.fn().mockRejectedValueOnce(new Error('sha512')).mockResolvedValue([])
    const { feed, up, on } = fake({ downloadUpdate: download })
    await up.check(); await up.install()
    expect(up.info.state).toBe('failed')
    expect(feed.quitAndInstall).not.toHaveBeenCalled()
    await up.install()
    expect(up.info.state).toBe('installing')
    on.error!(new Error('başlatılamadı'))
    expect(up.info).toMatchObject({ state: 'failed', version: '9.0.0' })
  })
  it('güncel sürümde kurulum başlatmaz, geliştirme kopyasında kapalıdır', async () => {
    const { feed, up } = fake({ checkForUpdates: async () => ({ isUpdateAvailable: false, updateInfo: { version: '1.0.0' } }) })
    await up.check(); await up.install()
    expect(up.info.state).toBe('latest')
    expect(feed.downloadUpdate).not.toHaveBeenCalled()
    const off = new Updater(undefined, () => {})
    await off.check(); await off.install()
    expect(off.info.state).toBe('off')
  })
  it('eski ayar dosyasında kontrol açık gelir ve kapatılabilir', () => {
    expect(clean({ lang: 'tr' }, DEFAULTS).updates).toBe(true)
    expect(clean({ updates: false }, DEFAULTS).updates).toBe(false)
    expect(clean({ lang: 'de' }, DEFAULTS).lang).toBe('de')
  })
})

describe('diller', () => {
  it.each(LANGS)('%s: her metin dolu ve yer tutucular kullanılıyor', lang => {
    for (const [k, v] of Object.entries(DICTS[lang])) {
      if (typeof v === 'function') {
        const args = Array.from({ length: v.length }, (_, i) => `<${i}>`)
        const out = (v as (...a: string[]) => string)(...args)
        for (const a of args) expect(out, k).toContain(a)
      } else if (typeof v === 'string') expect(v.trim(), k).not.toBe('')
    }
    expect(Object.keys(DICTS[lang].props).sort()).toEqual(Object.keys(DICTS.en.props).sort())
  })
})
