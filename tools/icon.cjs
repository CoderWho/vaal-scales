// assets/*.svg -> assets/icon.ico ve icon.png: electron tools/icon.cjs. Küçük boylar sadeleştirilmiş çizimden üretilir.
const { app, BrowserWindow } = require('electron')
const { readFileSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')
const dir = join(__dirname, '..', 'assets')
app.whenReady().then(async () => {
  const w = new BrowserWindow({ show: false })
  await w.loadURL('data:text/html,')
  const draw = (file, n) => w.webContents.executeJavaScript(`(async () => {
    const i = new Image(); i.src = 'data:image/svg+xml;base64,${readFileSync(join(dir, file)).toString('base64')}'; await i.decode()
    const c = new OffscreenCanvas(${n}, ${n}), x = c.getContext('2d'); x.drawImage(i, 0, 0, ${n}, ${n})
    const png = new Uint8Array(await (await c.convertToBlob()).arrayBuffer())
    return { png: [...png], rgba: [...x.getImageData(0, 0, ${n}, ${n}).data] } })()`)
  const images = []
  for (const n of [16, 20, 24, 32, 40, 48, 64, 128, 256]) {
    const { png, rgba } = await draw(n <= 40 ? 'icon-small.svg' : 'icon.svg', n)
    if (n === 256) { images.push([n, Buffer.from(png)]); writeFileSync(join(dir, 'icon.png'), Buffer.from(png)); continue }
    // Eski ICO okuyucular için küçük boylar BMP: başlık, alttan üste BGRA, boş maske.
    const mask = Math.ceil(n / 32) * 4 * n, b = Buffer.alloc(40 + n * n * 4 + mask)
    b.writeUInt32LE(40, 0); b.writeInt32LE(n, 4); b.writeInt32LE(n * 2, 8); b.writeUInt16LE(1, 12); b.writeUInt16LE(32, 14)
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const s = (y * n + x) * 4, d = 40 + ((n - 1 - y) * n + x) * 4
      b[d] = rgba[s + 2]; b[d + 1] = rgba[s + 1]; b[d + 2] = rgba[s]; b[d + 3] = rgba[s + 3]
    }
    images.push([n, b])
  }
  const head = Buffer.alloc(6 + images.length * 16)
  head.writeUInt16LE(1, 2); head.writeUInt16LE(images.length, 4)
  let at = head.length
  images.forEach(([n, b], i) => {
    const o = 6 + i * 16
    head[o] = head[o + 1] = n % 256; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(b.length, o + 8); head.writeUInt32LE(at, o + 12)
    at += b.length
  })
  writeFileSync(join(dir, 'icon.ico'), Buffer.concat([head, ...images.map(i => i[1])]))
  // İnceleme için küçük boyları büyüterek yan yana döker.
  if (process.argv[2] && process.argv.at(-1).endsWith('.png')) {
    const sheet = await w.webContents.executeJavaScript(`(async () => { const c = new OffscreenCanvas(700, 280), x = c.getContext('2d'); x.fillStyle = '#202020'; x.fillRect(0, 0, 700, 280); x.imageSmoothingEnabled = false
      const put = async (b, a, y, s) => x.drawImage(await createImageBitmap(new Blob([new Uint8Array(b)])), a, y, s, s)
      await put(${JSON.stringify((await draw('icon.svg', 256)).png)}, 10, 12, 256); await put(${JSON.stringify((await draw('icon-small.svg', 16)).png)}, 290, 12, 128); await put(${JSON.stringify((await draw('icon-small.svg', 32)).png)}, 430, 12, 256); await put(${JSON.stringify((await draw('icon-small.svg', 16)).png)}, 340, 180, 16); await put(${JSON.stringify((await draw('icon-small.svg', 24)).png)}, 370, 180, 24)
      return [...new Uint8Array(await (await c.convertToBlob()).arrayBuffer())] })()`)
    writeFileSync(process.argv.at(-1), Buffer.from(sheet))
  }
  app.quit()
})
