// Demo penceresini sürüp ekran görüntüsü alır: electron tools/shots.cjs <çıktı klasörü> (PART=codex ya da örnek adı, ör. PART=tablet: yalnızca o bölüm)
const { app, BrowserWindow } = require('electron')
const { writeFileSync } = require('node:fs')
const { join } = require('node:path')
const out = process.argv.at(-1)
process.argv.push('--demo')
require('../out/main.cjs')
const wait = ms => new Promise(r => setTimeout(r, ms))
app.whenReady().then(async () => {
  await wait(1500)
  const win = BrowserWindow.getAllWindows()[0], js = c => win.webContents.executeJavaScript(c)
  win.webContents.on('console-message', e => console.log('konsol:', e.message))
  const shot = async n => writeFileSync(join(out, n + '.png'), (await win.webContents.capturePage()).toPNG())
  if (process.env.PART !== 'codex') for (const [i, n] of ['ring', 'crossbow', 'unique', 'divine', 'waystone', 'tablet'].entries()) {
    if (process.env.PART && process.env.PART !== n) continue
    await js(`document.querySelectorAll('#demo button')[${i}].click()`)
    for (let t = 0; t < 40; t++) { await wait(300); if (await js(`!document.querySelector('.swing') && !document.querySelector('#panel').hidden`)) break }
    await wait(300); await shot(n)
    console.log(n, JSON.stringify(await js(`document.querySelector('.verdict')?.innerText`)))
    if (n === 'tablet' || n === 'waystone') { console.log(n, 'ipucu:', await js(`(() => { const e = document.querySelector('tr.off') || document.querySelector('.unit'); e.scrollIntoView({ block: 'center' }); e.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); return document.querySelector('#tip').textContent })()`)); await shot(n + '-tip') }
    if (n === 'crossbow') { await js(`document.querySelector('.verdict .quiet')?.click()`); await wait(4000); await shot('crossbow-relaxed') }
    await wait(1500)
  }
  await js(`document.querySelectorAll('#demo button')[6].click()`); await wait(500); await shot('settings')
  if (process.env.PART && process.env.PART !== 'codex') return app.quit()
  const until = async c => { for (let t = 0; t < 100; t++) { if (await js(c)) return true; await wait(200) } console.log('ZAMAN AŞIMI:', c); return false }
  const pick = async (i, v) => { await js(`(() => { const s = document.querySelectorAll('select')[${i}]; s.value = '${v}'; s.dispatchEvent(new Event('change')) })()`); await wait(400) }
  const type = async (q, hit = '.hit:not(.wide)') => { await js(`(() => { const i = document.querySelector('.seek input'); i.focus(); i.value = ${JSON.stringify(q)}; i.dispatchEvent(new Event('input')) })()`); await wait(150); await until(`document.querySelector(${JSON.stringify(hit)})`); await wait(400) }
  const key = async k => { win.webContents.sendInputEvent({ type: 'keyDown', keyCode: k }); win.webContents.sendInputEvent({ type: 'keyUp', keyCode: k }); await wait(300) }
  const page = () => until(`document.querySelector('.article') && (document.querySelector('.sheet, .entry, dl') || document.querySelector('.empty') && !/Opening|açılıyor/.test(document.querySelector('.empty').innerText))`)
  const text = async n => console.log(n, '|', JSON.stringify((await js(`document.querySelector('#panel').innerText`)).slice(0, 420)))
  await js(`document.querySelectorAll('#demo button')[7].click()`); await wait(300); await shot('codex-empty')
  console.log('imleç kutuda:', await js(`document.activeElement === document.querySelector('.seek input')`))
  await type('headh'); await shot('codex-list'); await text('headh')
  console.log('yazarken odak korundu:', await js(`document.activeElement === document.querySelector('.seek input')`))
  await key('Return'); await page(); await shot('codex-item'); await text('Headhunter')
  await js(`document.querySelector('.back').click()`); await wait(300)
  await type('recouped as mana'); await shot('codex-mod'); await text('mod metni')
  await type('temporalis'); await key('Return'); await page(); await shot('codex-temporalis')
  await js(`[...document.querySelectorAll('.get .link')].find(b => /Zarokh/.test(b.innerText)).click()`); await wait(200); await page(); await shot('codex-boss'); await text('Zarokh')
  await js(`document.querySelector('.back').click()`); await wait(300); console.log('geri:', await js(`document.querySelector('h1').innerText`))
  await js(`document.querySelector('.back').click()`); await wait(300)
  await type('arbiter of ash', '.hit.wide'); await js(`document.querySelector('.hit.wide').click()`); await until(`/Wiki page/.test(document.querySelector('.results').innerText)`); await shot('codex-wide')
  await key('Return'); await page(); await shot('codex-arbiter')
  await js(`document.querySelector('.back').click()`); await wait(300); await type('greater iron rune'); await key('Return'); await page(); await shot('codex-rune')
  // fiyat panelinden rehbere ve geri
  await js(`document.querySelectorAll('#demo button')[3].click()`); await until(`document.querySelector('.price')`)
  await js(`document.querySelector('.tools button').click()`); await page(); await text('fiyattan rehbere')
  await js(`document.querySelector('.back').click()`); await wait(200); console.log('fiyata dönüş:', await js(`!!document.querySelector('.price')`))
  // Türkçe
  await js(`document.querySelectorAll('#demo button')[6].click()`); await wait(500); await pick(0, 'tr'); await shot('settings-tr'); await text('ayarlar tr')
  await js(`document.querySelectorAll('#demo button')[0].click()`); await until(`document.querySelector('.price')`); await wait(300); await shot('ring-tr')
  await js(`document.querySelectorAll('#demo button')[7].click()`); await wait(500); await type('temporalis'); await key('Return'); await page(); await shot('codex-tr')
  await js(`document.querySelectorAll('#demo button')[6].click()`); await wait(500); await pick(0, 'en')
  await js(`dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))`); await wait(200)
  console.log('Esc sonrası gizli:', await js(`document.querySelector('#panel').hidden`))
  app.quit()
})
