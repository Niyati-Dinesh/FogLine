import { useEffect, useRef } from 'react'

export function fogWord(vis) {
  if (vis == null) return 'No reading'
  if (vis <= 200) return 'Dense fog'
  if (vis <= 500) return 'Fog'
  if (vis <= 1000) return 'Thick mist'
  if (vis <= 2000) return 'Haze'
  return 'Clear'
}

/** A light snowfall: ~60 flakes on one small canvas, paused when off-screen. */
export function Snow({ count = 60 }) {
  const ref = useRef(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return undefined
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const ctx = canvas.getContext('2d')
    let w = 0
    let h = 0
    let raf = 0
    let visible = true
    const flakes = Array.from({ length: count }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.8 + Math.random() * 1.8,
      v: 0.02 + Math.random() * 0.05,
      s: Math.random() * Math.PI * 2,
      a: 0.45 + Math.random() * 0.5,
    }))

    function resize() {
      const rect = canvas.getBoundingClientRect()
      w = canvas.width = Math.max(2, Math.floor(rect.width))
      h = canvas.height = Math.max(2, Math.floor(rect.height))
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
    })
    io.observe(canvas)

    let last = performance.now()
    function frame(now) {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (!visible || document.hidden) return
      ctx.clearRect(0, 0, w, h)
      ctx.fillStyle = '#fff'
      for (const f of flakes) {
        f.y += f.v * dt * 6
        f.s += dt * 0.8
        f.x += Math.sin(f.s) * 0.0004 + 0.0006
        if (f.y > 1.02) { f.y = -0.02; f.x = Math.random() }
        if (f.x > 1.02) f.x = -0.02
        ctx.globalAlpha = f.a
        ctx.beginPath()
        ctx.arc(f.x * w, f.y * h, f.r, 0, 6.2832)
        ctx.fill()
      }
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
    }
  }, [count])

  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />
}