interface Rule { hits: number; period: number }

/** GGG'nin X-Rate-Limit başlıklarına uyan kayan pencere sınırlayıcı. Bir isteği hep payda bırakır. */
export class RateLimiter {
  private stamps: number[] = []
  private blockedUntil = 0
  constructor(private rules: Rule[], private now: () => number = Date.now) {}

  /** Bir sonraki isteğe kadar beklenmesi gereken süre (ms). */
  waitTime(): number {
    const now = this.now()
    let wait = Math.max(0, this.blockedUntil - now)
    for (const { hits, period } of this.rules) {
      const allowed = Math.max(1, hits - 1)
      const recent = this.stamps.filter(t => t > now - period * 1000)
      if (recent.length >= allowed) wait = Math.max(wait, recent[recent.length - allowed]! + period * 1000 - now)
    }
    return wait
  }

  take(): void {
    const longest = Math.max(...this.rules.map(r => r.period)) * 1000
    this.stamps = this.stamps.filter(t => t > this.now() - longest)
    this.stamps.push(this.now())
  }

  update(headers: { get(name: string): string | null }): void {
    const names = headers.get('x-rate-limit-rules')?.split(',').map(s => s.trim().toLowerCase()) ?? []
    const rules: Rule[] = []
    const now = this.now()
    for (const name of names) {
      const limit = headers.get(`x-rate-limit-${name}`)
      if (limit) rules.push(...limit.split(',').map(p => { const [h, s] = p.split(':').map(Number); return { hits: h!, period: s! } }))
      let shorter = 0
      const state = (headers.get(`x-rate-limit-${name}-state`)?.split(',') ?? [])
        .map(p => p.split(':').map(Number)).sort((a, b) => a[1]! - b[1]!)
      for (const [used, period, penalty] of state) {
        if (penalty) this.blockedUntil = Math.max(this.blockedUntil, now + penalty * 1000)
        // Tarayıcıdan yapılan aramalar da aynı sayaca yazılır: sunucu daha çok sayıyorsa ona uy.
        // Fazlalık daha kısa pencerede görünmediyse o pencereden eskidir; yoksa kısa limitleri boş yere doldururuz.
        const mine = this.stamps.filter(t => t > now - period! * 1000).length
        for (let i = mine; i < used!; i++) this.stamps.push(shorter ? now - shorter * 1000 : now)
        shorter = period!
      }
    }
    if (rules.length) this.rules = rules
    const retry = Number(headers.get('retry-after'))
    if (retry > 0) this.blockedUntil = Math.max(this.blockedUntil, now + retry * 1000)
    this.stamps.sort((a, b) => a - b)
  }
}
