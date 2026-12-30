import { build } from 'esbuild'
import { cp, mkdir, rm } from 'node:fs/promises'

await rm('out', { recursive: true, force: true })
await mkdir('out/renderer', { recursive: true })
const common = { bundle: true, logLevel: 'warning', sourcemap: true }
await Promise.all([
  build({ ...common, entryPoints: { main: 'src/main/index.ts', preload: 'src/preload/index.ts' }, outdir: 'out', outExtension: { '.js': '.cjs' }, platform: 'node', format: 'cjs', target: 'node22', external: ['electron', 'electron-updater', 'electron-overlay-window', 'uiohook-napi'] }),
  build({ ...common, entryPoints: ['src/renderer/app.ts', 'src/renderer/style.css'], outdir: 'out/renderer', format: 'iife', target: 'chrome130', loader: { '.woff2': 'file', '.woff': 'empty' } }),
  cp('src/renderer/index.html', 'out/renderer/index.html'),
  cp('assets/icon.ico', 'out/icon.ico'),
  cp('assets/icon.png', 'out/renderer/icon.png'),
])
