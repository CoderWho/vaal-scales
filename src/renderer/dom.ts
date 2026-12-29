// Metinler hep textContent ile yazılır; ilan ve wiki verisi HTML olarak yorumlanmaz.
export type Child = Node | string | false | undefined | null
export function h(tag: string, props: Record<string, unknown> = {}, ...kids: Child[]): HTMLElement {
  const [name, ...cls] = tag.split('.')
  const el = document.createElement(name || 'div')
  if (cls.length) el.className = cls.join(' ')
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === false) continue
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v as EventListener)
    // Yerel ipucu penceresi overlay'in arkasında kalabilir; kendi ipucumuzu çizeriz (bkz. app.ts).
    else if (k === 'title') el.setAttribute('data-tip', String(v))
    else if (k === 'style') el.style.cssText = String(v)
    else if (k === 'value') (el as HTMLInputElement).value = String(v)
    else el.setAttribute(k, v === true ? '' : String(v))
  }
  for (const c of kids) if (c || c === '') el.append(c)
  return el
}
export function svg(markup: string, cls = ''): Element {
  const t = document.createElement('template')
  t.innerHTML = markup // yalnızca kaynak koddaki sabit çizimler
  const el = t.content.firstElementChild!
  if (cls) el.setAttribute('class', cls)
  return el
}
