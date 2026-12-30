import type { UpdateInfo, UpdateState } from '../core/types'

/** electron-updater'ın kullandığımız kısmı; testte sahtesi verilir. */
export interface Feed {
  autoDownload: boolean
  autoInstallOnAppQuit: boolean
  checkForUpdates(): Promise<{ isUpdateAvailable: boolean; updateInfo: { version: string } } | null>
  downloadUpdate(): Promise<unknown>
  quitAndInstall(silent: boolean, runAfter: boolean): void
  on(event: 'download-progress', fn: (p: { percent: number }) => void): unknown
  on(event: 'error', fn: (e: Error) => void): unknown
}

/** Yeni sürümü yalnızca haber verir. İndirme ve kurulum, kullanıcı isteyince başlar. */
export class Updater {
  info: UpdateInfo = { state: 'idle' }
  private busy: Promise<void> | undefined

  constructor(private feed: Feed | undefined, private changed: (info: UpdateInfo) => void) {
    if (!feed) { this.info = { state: 'off' }; return }
    feed.autoDownload = false
    feed.autoInstallOnAppQuit = false
    feed.on('download-progress', p => { if (this.info.state === 'downloading') this.set('downloading', Math.floor(p.percent)) })
    // Hatalar zaten söz (promise) olarak da gelir. Kurulum başlatılamazsa ise yalnızca buradan duyulur.
    feed.on('error', () => { if (this.info.state === 'installing') this.set('failed') })
  }

  private set(state: UpdateState, percent?: number): void {
    this.info = { state, version: this.info.version, percent }
    this.changed(this.info)
  }

  /** quiet: açılıştaki kontrol; internet yoksa kullanıcıyı rahatsız etmez. */
  check(quiet = false): Promise<void> { return this.once(async feed => {
    if (this.info.state === 'installing') return
    if (!quiet) this.set('checking')
    try {
      const res = await feed.checkForUpdates()
      if (res?.isUpdateAvailable) { this.info.version = res.updateInfo.version; this.set('available') }
      else this.set('latest')
    } catch (e) {
      console.error('Güncelleme kontrolü başarısız:', e)
      this.set(quiet ? 'idle' : 'checkFailed')
    }
  }) }

  install(): Promise<void> { return this.once(async feed => {
    if (this.info.state !== 'available' && this.info.state !== 'failed') return
    this.set('downloading', 0)
    try {
      await feed.downloadUpdate()
      this.set('installing')
      feed.quitAndInstall(true, true)
    } catch (e) {
      console.error('Güncelleme indirilemedi:', e)
      this.set('failed')
    }
  }) }

  private once(run: (feed: Feed) => Promise<void>): Promise<void> {
    if (!this.feed) return Promise.resolve()
    return this.busy ??= run(this.feed).finally(() => { this.busy = undefined })
  }
}
