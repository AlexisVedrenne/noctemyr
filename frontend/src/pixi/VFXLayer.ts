import { Container, Graphics, type Ticker } from 'pixi.js'
import { vfxBus } from 'src/game-systems/vfxBus'
import type { VFXPayload } from 'src/game-systems/vfxTypes'

type EffectFn = (dt: number) => boolean // returns true while still alive

export class VFXLayer {
  private container: Container
  private ticker: Ticker
  private effects = new Map<Graphics, EffectFn>()
  private unsub: (() => void) | null = null
  private tickFn: ((ticker: Ticker) => void) | null = null

  constructor(parent: Container, ticker: Ticker) {
    this.container = new Container()
    this.container.eventMode = 'none'
    parent.addChild(this.container)
    this.ticker = ticker

    this.tickFn = () => this._tick()
    ticker.add(this.tickFn)

    this.unsub = vfxBus.on((p) => this._play(p))
  }

  private _tick() {
    for (const [gfx, fn] of this.effects) {
      const alive = fn(this.ticker.deltaMS)
      if (!alive) {
        this.container.removeChild(gfx)
        gfx.destroy()
        this.effects.delete(gfx)
      }
    }
  }

  private _play(p: VFXPayload) {
    switch (p.type) {
      case 'hit':          this._hit(p);          break
      case 'crit':         this._crit(p);         break
      case 'miss':         this._miss(p);         break
      case 'death':        this._death(p);        break
      case 'heal':         this._heal(p);         break
      case 'shield':       this._shield(p);       break
      case 'warcry':       this._warcry(p);       break
      case 'power_strike': this._powerStrike(p);  break
      case 'projectile':   this._projectile(p);   break
      case 'frost':        this._frost(p);        break
      case 'lightning':    this._lightning(p);    break
      case 'explosion':    this._explosion(p);    break
      case 'storm':        this._storm(p);        break
      case 'resurrection': this._resurrection(p); break
    }
  }

  private _spawn(fn: EffectFn): Graphics {
    const gfx = new Graphics()
    this.container.addChild(gfx)
    this.effects.set(gfx, fn)
    return gfx
  }

  // smooth alpha — stays opaque longer, fades gently at the end
  private static _a(t: number, exp = 0.55): number { return Math.pow(1 - t, exp) }
  // cubic ease-out expansion — fast initial pop, smooth settle
  private static _eOut(t: number): number { return 1 - Math.pow(1 - t, 3) }
  // quartic ease-out — even smoother for large effects
  private static _eOut4(t: number): number { return 1 - Math.pow(1 - t, 4) }

  // ── Effects ───────────────────────────────────────────────────────────

  private _hit(p: VFXPayload) {
    let elapsed = 0
    const D = 1400
    const gfx = this._spawn((dt) => {
      elapsed += dt
      const t = Math.min(elapsed / D, 1)
      const ease = VFXLayer._eOut4(t)
      const r = 30 + ease * 140
      const a = VFXLayer._a(t) * 0.92
      gfx.clear()
      gfx.circle(p.x, p.y, r).fill({ color: 0xff2222, alpha: a })
      gfx.circle(p.x, p.y, r * 0.48).fill({ color: 0xff7777, alpha: a * 0.75 })
      gfx.circle(p.x, p.y, r * 0.2).fill({ color: 0xffcccc, alpha: a * 0.6 })
      return elapsed < D
    })
    return gfx
  }

  private _crit(p: VFXPayload) {
    let elapsed = 0
    const D = 1800
    const SPOKES = 12
    const gfx = this._spawn((dt) => {
      elapsed += dt
      const t = Math.min(elapsed / D, 1)
      const ease = VFXLayer._eOut4(t)
      const r = 40 + ease * 210
      const a = VFXLayer._a(t)
      gfx.clear()
      gfx.circle(p.x, p.y, r).stroke({ color: 0xffd700, width: 5, alpha: a })
      gfx.circle(p.x, p.y, r * 0.5).fill({ color: 0xffe066, alpha: a * 0.7 })
      gfx.circle(p.x, p.y, r * 0.22).fill({ color: 0xffffff, alpha: a * 0.9 })
      for (let i = 0; i < SPOKES; i++) {
        const angle = (i / SPOKES) * Math.PI * 2
        const inner = r * 0.6
        const outer = r + 45
        gfx.moveTo(p.x + Math.cos(angle) * inner, p.y + Math.sin(angle) * inner)
          .lineTo(p.x + Math.cos(angle) * outer, p.y + Math.sin(angle) * outer)
          .stroke({ color: 0xffd700, width: 4, alpha: a })
      }
      return elapsed < D
    })
    return gfx
  }

  private _miss(p: VFXPayload) {
    const puffs = [
      { dx: -35, dy:  8, delay:   0 },
      { dx:  35, dy:-12, delay:  80 },
      { dx:   5, dy: 20, delay:  40 },
      { dx: -18, dy:-25, delay: 120 },
      { dx:  22, dy: 15, delay:  20 },
    ]
    let elapsed = 0
    const D = 1300
    const gfx = this._spawn((dt) => {
      elapsed += dt
      gfx.clear()
      for (const puff of puffs) {
        const local = elapsed - puff.delay
        if (local < 0) continue
        const t = Math.min(local / D, 1)
        const rise = VFXLayer._eOut(t) * 80
        const r = 20 + t * 38
        const a = t < 0.12 ? t / 0.12 : VFXLayer._a(t, 0.6) * 0.88
        gfx.circle(p.x + puff.dx, p.y + puff.dy - rise, r).fill({ color: 0xe0e0e0, alpha: a })
      }
      if (elapsed < 600) {
        const ta = Math.min(elapsed / 600, 1)
        const a2 = VFXLayer._a(ta, 0.6)
        const len = 38
        gfx.moveTo(p.x - len, p.y - len).lineTo(p.x + len, p.y + len).stroke({ color: 0xffffff, width: 5, alpha: a2 })
        gfx.moveTo(p.x + len, p.y - len).lineTo(p.x - len, p.y + len).stroke({ color: 0xffffff, width: 5, alpha: a2 })
      }
      return elapsed < D + 150
    })
    return gfx
  }

  private _death(p: VFXPayload) {
    let elapsed = 0
    const D = 1800
    const gfx = this._spawn((dt) => {
      elapsed += dt
      const t = Math.min(elapsed / D, 1)
      const ease = VFXLayer._eOut4(t)
      const r = 35 + ease * 220
      const a = VFXLayer._a(t, 0.5) * 0.92
      gfx.clear()
      gfx.circle(p.x, p.y, r).fill({ color: 0xcc0000, alpha: a })
      gfx.circle(p.x, p.y, r * 0.58).fill({ color: 0x660000, alpha: a * 0.88 })
      gfx.circle(p.x, p.y, r * 0.28).fill({ color: 0x110000, alpha: a * 0.75 })
      return elapsed < D
    })
    return gfx
  }

  private _heal(p: VFXPayload) {
    const particles = Array.from({ length: 12 }, (_, i) => ({
      dx: (Math.random() - 0.5) * 80,
      delay: i * 60,
      speed: 80 + Math.random() * 70,
    }))
    let elapsed = 0
    const D = 1400
    const gfx = this._spawn((dt) => {
      elapsed += dt
      gfx.clear()
      for (const par of particles) {
        const local = elapsed - par.delay
        if (local < 0) continue
        const t = Math.min(local / D, 1)
        const rise = VFXLayer._eOut(t) * par.speed
        const a = t < 0.2 ? t / 0.2 : VFXLayer._a(t, 0.6) * 0.92
        gfx.circle(p.x + par.dx, p.y - rise, 14).fill({ color: 0x44ff88, alpha: a * 0.9 })
        gfx.circle(p.x + par.dx, p.y - rise,  6).fill({ color: 0xaaffcc, alpha: a })
      }
      return elapsed < D + 720
    })
    return gfx
  }

  private _ring(p: VFXPayload, color: number, D: number, maxR: number, rings = 1) {
    let elapsed = 0
    const gfx = this._spawn((dt) => {
      elapsed += dt
      const t = Math.min(elapsed / D, 1)
      const ease = VFXLayer._eOut4(t)
      const r = 40 + ease * (maxR - 40)
      const a = VFXLayer._a(t)
      gfx.clear()
      gfx.circle(p.x, p.y, r).stroke({ color, width: 6 - t * 4, alpha: a })
      if (rings > 1) {
        gfx.circle(p.x, p.y, r * 0.62).stroke({ color, width: 3, alpha: a * 0.55 })
        gfx.circle(p.x, p.y, r * 0.35).stroke({ color, width: 2, alpha: a * 0.3 })
      }
      return elapsed < D
    })
    return gfx
  }

  private _shield(p: VFXPayload) { this._ring(p, 0x4488ff, 1500, 160, 2) }
  private _warcry(p: VFXPayload) { this._ring(p, 0xff8800, 1600, 190, 2) }

  private _powerStrike(p: VFXPayload) {
    const LINES = 12
    let elapsed = 0
    const D = 1500
    const gfx = this._spawn((dt) => {
      elapsed += dt
      const t = Math.min(elapsed / D, 1)
      const ease = VFXLayer._eOut4(t)
      const a = VFXLayer._a(t)
      const halo = 18 + ease * 22
      gfx.clear()
      gfx.circle(p.x, p.y, halo).fill({ color: 0xfbbf24, alpha: a * 0.55 })
      for (let i = 0; i < LINES; i++) {
        const angle = (i / LINES) * Math.PI * 2
        const inner = 18 + ease * 22
        const outer = 45 + ease * 110
        gfx.moveTo(p.x + Math.cos(angle) * inner, p.y + Math.sin(angle) * inner)
          .lineTo(p.x + Math.cos(angle) * outer, p.y + Math.sin(angle) * outer)
          .stroke({ color: 0xfbbf24, width: 4, alpha: a })
      }
      return elapsed < D
    })
    return gfx
  }

  private _projectile(p: VFXPayload) {
    const sx = p.srcX ?? p.x
    const sy = p.srcY ?? p.y
    const TRAVEL = 1200
    const BURST  = 600
    let elapsed  = 0
    const gfx = this._spawn((dt) => {
      elapsed += dt
      gfx.clear()
      if (elapsed < TRAVEL) {
        const t = elapsed / TRAVEL
        const cx = sx + (p.x - sx) * t
        const cy = sy + (p.y - sy) * t
        gfx.circle(cx, cy, 16).fill({ color: 0xc084fc, alpha: 0.95 })
        gfx.circle(cx, cy, 28).fill({ color: 0x7c3aed, alpha: 0.45 })
        gfx.circle(cx, cy, 42).fill({ color: 0x4c1d95, alpha: 0.18 })
      } else {
        const t = Math.min((elapsed - TRAVEL) / BURST, 1)
        const ease = VFXLayer._eOut4(t)
        const r = 18 + ease * 110
        const a = VFXLayer._a(t)
        gfx.circle(p.x, p.y, r).fill({ color: 0xc084fc, alpha: a * 0.82 })
        gfx.circle(p.x, p.y, r * 0.48).fill({ color: 0xffffff, alpha: a * 0.72 })
      }
      return elapsed < TRAVEL + BURST
    })
    return gfx
  }

  private _frost(p: VFXPayload) {
    let elapsed = 0
    const D = 1100
    const ARMS = 6
    const gfx = this._spawn((dt) => {
      elapsed += dt
      const t = Math.min(elapsed / D, 1)
      const ease = VFXLayer._eOut4(t)
      const len = 22 + ease * 130
      const a = t < 0.2 ? t / 0.2 : VFXLayer._a(t, 0.65) * 0.95
      gfx.clear()
      for (let i = 0; i < ARMS; i++) {
        const angle = (i / ARMS) * Math.PI * 2
        gfx.moveTo(p.x, p.y)
          .lineTo(p.x + Math.cos(angle) * len, p.y + Math.sin(angle) * len)
          .stroke({ color: 0x93c5fd, width: 5, alpha: a })
        const mid = len * 0.55
        const cx = p.x + Math.cos(angle) * mid
        const cy = p.y + Math.sin(angle) * mid
        const perp = angle + Math.PI / 2
        const bar = len * 0.32
        gfx.moveTo(cx + Math.cos(perp) * bar, cy + Math.sin(perp) * bar)
          .lineTo(cx - Math.cos(perp) * bar, cy - Math.sin(perp) * bar)
          .stroke({ color: 0xbfdbfe, width: 3.5, alpha: a * 0.9 })
      }
      gfx.circle(p.x, p.y, 14 + ease * 14).fill({ color: 0xe0f2fe, alpha: a })
      return elapsed < D
    })
    return gfx
  }

  private _lightning(p: VFXPayload) {
    const sx = p.srcX ?? p.x - 80
    const sy = p.srcY ?? p.y
    const D = 1000
    const SEGS = 5
    const jitterPts: { x: number; y: number }[] = []
    for (let i = 1; i < SEGS; i++) {
      const frac = i / SEGS
      jitterPts.push({
        x: sx + (p.x - sx) * frac + (Math.random() - 0.5) * 50,
        y: sy + (p.y - sy) * frac + (Math.random() - 0.5) * 50,
      })
    }
    let elapsed = 0
    const gfx = this._spawn((dt) => {
      elapsed += dt
      const a = VFXLayer._a(Math.min(elapsed / D, 1), 0.6)
      gfx.clear()
      let prev = { x: sx, y: sy }
      for (const pt of jitterPts) {
        gfx.moveTo(prev.x, prev.y).lineTo(pt.x, pt.y).stroke({ color: 0xfde047, width: 5, alpha: a })
        gfx.moveTo(prev.x, prev.y).lineTo(pt.x, pt.y).stroke({ color: 0xffffff, width: 2, alpha: a * 0.7 })
        prev = pt
      }
      gfx.moveTo(prev.x, prev.y).lineTo(p.x, p.y).stroke({ color: 0xfde047, width: 5, alpha: a })
      gfx.moveTo(prev.x, prev.y).lineTo(p.x, p.y).stroke({ color: 0xffffff, width: 2, alpha: a * 0.7 })
      gfx.circle(p.x, p.y, 22).fill({ color: 0xfef08a, alpha: a * 0.65 })
      gfx.circle(p.x, p.y,  9).fill({ color: 0xffffff, alpha: a * 0.85 })
      return elapsed < D
    })
    return gfx
  }

  private _explosion(p: VFXPayload) {
    let elapsed = 0
    const D = 1300
    const gfx = this._spawn((dt) => {
      elapsed += dt
      const t = Math.min(elapsed / D, 1)
      const ease = VFXLayer._eOut4(t)
      const r = 25 + ease * 175
      const a = VFXLayer._a(t, 0.55)
      gfx.clear()
      gfx.circle(p.x, p.y, r).fill({ color: 0xf97316, alpha: a * 0.82 })
      gfx.circle(p.x, p.y, r * 0.58).fill({ color: 0xfbbf24, alpha: a * 0.75 })
      gfx.circle(p.x, p.y, r * 0.26).fill({ color: 0xfef9c3, alpha: a * 0.88 })
      gfx.circle(p.x, p.y, r * 0.1).fill({ color: 0xffffff, alpha: a })
      return elapsed < D
    })
    return gfx
  }

  private _storm(p: VFXPayload) {
    let elapsed = 0
    const D = 1500
    const ARCS = 4
    const gfx = this._spawn((dt) => {
      elapsed += dt
      const t = Math.min(elapsed / D, 1)
      const a = t < 0.15 ? t / 0.15 : VFXLayer._a(t, 0.65) * 0.92
      const r = 40 + t * 55
      const spin = elapsed * 0.004
      gfx.clear()
      for (let i = 0; i < ARCS; i++) {
        const base = spin + (i / ARCS) * Math.PI * 2
        gfx.arc(p.x, p.y, r, base, base + 1.7)
          .stroke({ color: 0xa78bfa, width: 6, alpha: a })
        gfx.arc(p.x, p.y, r * 0.65, base + 0.4, base + 1.4)
          .stroke({ color: 0xc4b5fd, width: 3, alpha: a * 0.55 })
      }
      return elapsed < D
    })
    return gfx
  }

  private _resurrection(p: VFXPayload) {
    let elapsed = 0
    const D = 1800
    const RAYS = 12
    const gfx = this._spawn((dt) => {
      elapsed += dt
      const t = Math.min(elapsed / D, 1)
      const ease = VFXLayer._eOut4(t)
      const r = 30 + ease * 240
      const a = VFXLayer._a(t, 0.5)
      gfx.clear()
      gfx.circle(p.x, p.y, r).fill({ color: 0xffffff, alpha: a * 0.28 })
      gfx.circle(p.x, p.y, r).stroke({ color: 0xfde68a, width: 4, alpha: a * 0.85 })
      gfx.circle(p.x, p.y, r * 0.35).fill({ color: 0xfff8dc, alpha: a * 0.5 })
      for (let i = 0; i < RAYS; i++) {
        const angle = (i / RAYS) * Math.PI * 2
        const inner = r * 0.55
        const outer = r + 35 + ease * 55
        gfx.moveTo(p.x + Math.cos(angle) * inner, p.y + Math.sin(angle) * inner)
          .lineTo(p.x + Math.cos(angle) * outer, p.y + Math.sin(angle) * outer)
          .stroke({ color: 0xfde68a, width: 3.5, alpha: a })
      }
      return elapsed < D
    })
    return gfx
  }

  destroy() {
    if (this.tickFn) this.ticker.remove(this.tickFn)
    this.unsub?.()
    for (const gfx of this.effects.keys()) {
      gfx.destroy()
    }
    this.effects.clear()
    this.container.destroy({ children: true })
  }
}
