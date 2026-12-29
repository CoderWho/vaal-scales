import { clipboard } from 'electron'
import { uIOhook, UiohookKey } from 'uiohook-napi'

const looksLikeItem = (s: string) => /^(Item Class|Rarity): /.test(s)
let busy = false

/**
 * Oyuna Ctrl+Alt+C yollar ve kopyalanan metni döndürür. Bu yalnızca oyunun kendi
 * kopyalama tuşudur: istemcide kalır, sunucuya işlem göndermez.
 */
export async function copyItem(hotkey: string): Promise<string | undefined> {
  if (busy) return undefined
  busy = true
  let before = ''
  try {
    before = await clipboard.readText()
    await clipboard.writeText('')
    // Kullanıcı kısayolu çoktan bırakmış olabilir; iki tuşu da her durumda kendimiz basarız.
    const mods = [UiohookKey.Ctrl, UiohookKey.Alt]
    if (hotkey.includes('Shift+')) uIOhook.keyToggle(UiohookKey.Shift, 'up')
    mods.forEach(k => uIOhook.keyToggle(k, 'down'))
    uIOhook.keyTap(UiohookKey.C)
    mods.reverse().forEach(k => uIOhook.keyToggle(k, 'up'))
    for (let i = 0; i < 25; i++) {
      await new Promise(r => setTimeout(r, 20))
      const text = await clipboard.readText()
      if (looksLikeItem(text)) return text
    }
    return undefined
  } finally {
    await clipboard.writeText(before).catch(() => {})
    busy = false
  }
}
