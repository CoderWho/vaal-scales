import { contextBridge, ipcRenderer } from 'electron'

const events = ['check', 'loading', 'toast', 'settings', 'codex', 'rates', 'lang', 'info', 'about', 'update'] as const
const calls = ['search', 'paste', 'settings:get', 'settings:set', 'close', 'open', 'lang', 'rates', 'version', 'update:get', 'update:check', 'update:install', 'wiki:search', 'wiki:find', 'wiki:page'] as const

contextBridge.exposeInMainWorld('vaal', {
  on: (name: (typeof events)[number], fn: (payload: unknown) => void) => {
    if (events.includes(name)) ipcRenderer.on(name, (_e, payload) => fn(payload))
  },
  call: (name: (typeof calls)[number], arg?: unknown) =>
    calls.includes(name) ? ipcRenderer.invoke(name, arg) : Promise.reject(new Error('Unknown call')),
})
