// Gerçek overlay modunu sahte oyuna karşı dener. Tuşlar yalnızca sahte oyun odaktayken gönderilir.
const { app, BrowserWindow, clipboard } = require('electron')
const { spawn } = require('node:child_process')
const { join } = require('node:path')
const wait = ms => new Promise(r => setTimeout(r, ms))
app.setPath('userData', join(app.getPath('temp'), 'vaal-tartisi-demo'))
const { OverlayController } = require('electron-overlay-window')
const { uIOhook, UiohookKey } = require('uiohook-napi')
require('../out/main.cjs')
app.whenReady().then(async () => {
  await wait(1500)
  const before = await clipboard.readText()
  if (!before && (await clipboard.availableFormats?.())?.length) { console.log('ATLANDI: panoda metin dışı içerik var'); return app.exit(2) }
  const game = spawn(process.execPath, [join(__dirname, 'fakegame.cjs')], { stdio: 'inherit' })
  try {
    for (let i = 0; i < 40 && !OverlayController.targetHasFocus; i++) await wait(200)
    const win = BrowserWindow.getAllWindows()[0], js = c => win.webContents.executeJavaScript(c)
    console.log('bağlandı/odak:', OverlayController.targetHasFocus, 'görünür:', win.isVisible(), 'sınırlar:', JSON.stringify(win.getBounds()))
    if (!OverlayController.targetHasFocus) return
    await wait(800)
    console.log('bildirim:', await js(`document.querySelector('#toast').textContent`))
    if (!OverlayController.targetHasFocus) return console.log('odak kaybedildi')
    uIOhook.keyTap(UiohookKey.D, [UiohookKey.Ctrl])
    await wait(2500)
    console.log('panel:', JSON.stringify(await js(`document.querySelector('#panel').hidden ? null : document.querySelector('#panel').innerText`)), 'overlay odakta:', win.isFocused(), '| bildirim:', await js(`document.querySelector('#toast').textContent`))
    console.log('pano geri yüklendi:', (await clipboard.readText()) === before)
    await js(`dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))`); await wait(600)
    console.log('Esc: panel gizli', await js(`document.querySelector('#panel').hidden`), 'oyun odakta', OverlayController.targetHasFocus)
    if (!OverlayController.targetHasFocus) return
    uIOhook.keyTap(UiohookKey.F, [UiohookKey.Ctrl, UiohookKey.Shift])
    for (let i = 0; i < 20 && !win.isFocused(); i++) await wait(100)
    await wait(300)
    if (!win.isFocused()) return console.log('rehber: overlay odaklanmadı')
    for (const k of 'MAGEBLOOD') { uIOhook.keyTap(UiohookKey[k]); await wait(40) }
    for (let i = 0; i < 100 && !(await js(`document.querySelector('.hit:not(.wide)')?.innerText`)); i++) await wait(150)
    await wait(300)
    console.log('rehber:', JSON.stringify(await js(`[document.querySelector('.seek input')?.value, document.querySelector('.hit')?.innerText]`)))
    uIOhook.keyTap(UiohookKey.Enter); await wait(2500)
    console.log('sayfa:', JSON.stringify((await js(`document.querySelector('.get')?.innerText`))))
    uIOhook.keyTap(UiohookKey.Escape); await wait(600)
    console.log('Esc: panel gizli', await js(`document.querySelector('#panel').hidden`), 'oyun odakta', OverlayController.targetHasFocus)
    if (!OverlayController.targetHasFocus) return
    uIOhook.keyTap(UiohookKey.E, [UiohookKey.Ctrl, UiohookKey.Shift]); await wait(1500)
    console.log("kurlar:", JSON.stringify(await js("document.querySelector('.convert')?.innerText")), "overlay odakta:", win.isFocused())
    await js("dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))"); await wait(400)
  } finally { app.quit(); setTimeout(() => game.kill(), 100) }
})
