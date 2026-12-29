import { L } from '../core/i18n'
import { round } from '../core/parser'

/** Fiyat yazımı: büyük sayıda ondalık yok, küçükte anlamlı üç hane. */
export function fmt(n: number): string {
  if (n > 0 && n < 0.1) return Number(n.toPrecision(3)).toLocaleString(L.locale, { maximumSignificantDigits: 3 })
  return (n >= 20 ? Math.round(n) : round(n, n >= 10 ? 1 : 2)).toLocaleString(L.locale)
}
