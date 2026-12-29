// Overlay denemesi için sahte oyun penceresi: Ctrl+Alt+C'de örnek bir eşya kopyalar.
const { app, BrowserWindow, clipboard } = require('electron')
const { join } = require('node:path')
app.setPath('userData', join(app.getPath('temp'), 'vaal-fakegame'))
app.whenReady().then(() => {
  const w = new BrowserWindow({ width: 1280, height: 860, title: 'Vaal Scales Fake Game', backgroundColor: '#26201a', autoHideMenuBar: true })
  w.on('page-title-updated', e => e.preventDefault())
  w.webContents.on('before-input-event', (_e, i) => {
    if (process.env.KEYLOG) console.log('oyun:', i.type, i.code, i.key, 'ctrl', i.control, 'alt', i.alt, i.modifiers.join())
    if (i.type === 'keyDown' && i.control && i.alt && i.key.toLowerCase() === 'c') clipboard.writeText(i.shift ? '' : 'Item Class: Stackable Currency\nRarity: Currency\n' + (process.env.ITEM || 'Divine Orb') + '\n--------\nStack Size: 7/10\n--------\nRandomises the numeric values of modifiers on an item')
  })
  w.loadURL('data:text/html,<title>Vaal Scales Fake Game</title>'); w.focus()
  setTimeout(() => app.quit(), 45000)
})
