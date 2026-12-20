import { useEffect, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import AtmosphericStage from './AtmosphericStage'
import ChristmasLights from './ChristmasLights'

const SECTIONS = [
  { id: 'top', label: 'Top' },
  { id: 'problem', label: 'The problem' },
  { id: 'answer', label: 'The answer' },
]

const STAGES = [
  { scene: 'Clear \u00b7 2,500 m', verdict: 'Connection safe', tone: '#62E3A4', figure: '30 min', note: 'to spare at Lucknow when the air is clear.' },
  { scene: 'Fog \u00b7 800 m', verdict: 'Getting tight', tone: '#FFC45C', figure: '10 min', note: 'to spare once fog slows the first train by 20.' },
  { scene: 'Dense fog \u00b7 150 m', verdict: 'Connection lost', tone: '#FF7A88', figure: '\u221237 min', note: 'short. The onward train leaves without you.' },
]

const PLANS = [
  { name: 'Earliest arrival', times: '12:30 \u2013 18:20', note: '38 min to spare \u00b7 67% reliable' },
  { name: 'Most reliable', times: '13:15 \u2013 18:24', note: '83 min to spare \u00b7 99% reliable', best: true },
  { name: 'Direct, no change', times: '13:00 \u2013 01:02', note: 'No transfers \u00b7 68% reliable' },
]

const STEPS = [
  { t: 'Reads the weather', b: 'Live visibility along your corridor, turned into minutes of delay for each train.' },
  { t: 'Finds another way', b: 'Fastest, most reliable and direct options, ranked, with the trade-off explained in plain words.' },
  { t: 'Tells your family', b: 'A short message, ready to copy or sent as an alert, so nobody waits at the wrong platform.' },
]

function go(id) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
}

export default function LandingPage({ onEnterDashboard }) {
  const [active, setActive] = useState('top')
  const [progress, setProgress] = useState(0)

  // Scroll drives the sky: clear at the top, fog closes in, then thins as the answer arrives.
  useEffect(() => {
    let ticking = false
    function update() {
      ticking = false
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
      const next = Math.min(1, Math.max(0, (window.scrollY || 0) / max))
      setProgress(Math.round(next * 100) / 100)
    }
    function onScroll() {
      if (!ticking) {
        ticking = true
        requestAnimationFrame(update)
      }
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', update)
    }
  }, [])

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: '-45% 0px -50% 0px' }
    )
    SECTIONS.forEach((s) => {
      const el = document.getElementById(s.id)
      if (el) io.observe(el)
    })
    return () => io.disconnect()
  }, [])

  const storm = progress < 0.5 ? 0.04 + (progress / 0.5) * 0.96 : 0.2 + ((1 - progress) / 0.5) * 0.8

  return (
    <div className="relative min-h-screen text-white">
      <AtmosphericStage stormIntensity={storm} />
      <ChristmasLights />

      {/* Rails: quiet decoration on wide screens */}
      <aside aria-hidden="true" className="pointer-events-none fixed inset-y-0 left-0 z-10 hidden w-16 flex-col items-center justify-center gap-6 xl:flex">
        <span className="h-24 w-px bg-[var(--line)]" />
        <span className="vertical-text t-muted text-[11px] uppercase tracking-[0.28em]">Winter 2026 &mdash; North India fog corridor</span>
        <span className="h-24 w-px bg-[var(--line)]" />
      </aside>
      <nav aria-label="Sections" className="fixed inset-y-0 right-0 z-10 hidden w-16 flex-col items-center justify-center gap-4 xl:flex">
        <span className="mb-2 h-16 w-px bg-[var(--line)]" aria-hidden="true" />
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => go(s.id)}
            aria-label={s.label}
            aria-current={active === s.id}
            className="flex h-5 w-5 items-center justify-center"
          >
            <span
              className="block rounded-full bg-white transition-all duration-300"
              style={{ width: active === s.id ? 8 : 5, height: active === s.id ? 8 : 5, opacity: active === s.id ? 1 : 0.4 }}
            />
          </button>
        ))}
        <span className="mt-2 h-16 w-px bg-[var(--line)]" aria-hidden="true" />
      </nav>

      <header className="bar sticky top-0 z-30">
        <div className="mx-auto flex max-w-[1240px] items-center justify-between px-6 pb-3 pt-9 sm:px-10">
          <span className="script text-[2.3rem] leading-none">FogLine</span>
          <button type="button" onClick={onEnterDashboard} className="btn btn-primary">
            Get started
          </button>
        </div>
      </header>

      <main className="relative z-10">
        {/* Hero */}
        <section id="top" className="mx-auto flex min-h-[calc(100svh-96px)] max-w-[1240px] flex-col justify-center px-6 pb-24 sm:px-10 ">
          <h1 className="display max-w-[11em] text-[clamp(3.9rem,5.6vw,2.8rem)] leading-[1.02] mt-20">
            Fog shouldn&rsquo;t cost you the <span style={{ color: '#FFDDA6' }}>connection.</span>
          </h1>
          <p className="t-muted mt-8 max-w-[28rem] leading-relaxed">
            FogLine watches visibility along your rail route, recalculates every layover, and finds another
            way through before a delay becomes a missed connection.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <button type="button" onClick={onEnterDashboard} className="btn btn-primary">
              Get started
              <ArrowRight size={15} aria-hidden="true" />
            </button>
            <button type="button" onClick={() => go('problem')} className="btn btn-ghost">
              How it works
            </button>
          </div>
        </section>

        {/* Problem */}
        <section id="problem" className="mx-auto max-w-[1240px] px-6 pb-28 pt-16 sm:px-10">
          <div className="grid gap-8 lg:grid-cols-12">
            <h2 className="display text-[clamp(2.3rem,3.8vw,4.2rem)] leading-[1.04] lg:col-span-7">
              One late train breaks the whole journey.
            </h2>
            <p className="t-muted max-w-sm leading-relaxed lg:col-span-4 lg:col-start-9 lg:pt-3">
              Visibility drops, the first train runs late, and the layover you planned around quietly
              disappears. By the time the departure board shows it, the connection is already gone.
            </p>
          </div>

          <div className="mt-20 grid gap-12 md:grid-cols-3">
            {STAGES.map((s) => (
              <div key={s.scene} className="border-t pt-5 hair">
                <p className="t-muted text-sm">{s.scene}</p>
                <p className="display num mt-6 text-[4rem] leading-none">{s.figure}</p>
                <p className="mt-4 text-sm font-medium" style={{ color: s.tone }}>{s.verdict}</p>
                <p className="t-muted mt-1 max-w-[17rem] text-sm leading-relaxed">{s.note}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Answer */}
        <section id="answer" className="mx-auto max-w-[1240px] px-6 pb-28 pt-16 sm:px-10">
          <h2 className="display max-w-[14em] text-[clamp(2.3rem,3.8vw,4.2rem)] leading-[1.04]">
            FogLine finds the way through.
          </h2>

          <div className="mt-16 grid gap-12 md:grid-cols-3">
            {STEPS.map((s) => (
              <div key={s.t} className="border-t pt-5 hair">
                <h3 className="text-sm font-medium tracking-tight">{s.t}</h3>
                <p className="t-muted mt-2 max-w-[22rem] text-sm leading-relaxed">{s.b}</p>
              </div>
            ))}
          </div>

          <div className="mt-24 grid gap-12 md:grid-cols-3">
            {PLANS.map((p) => (
              <div key={p.name} className="border-t-2 pt-5" style={{ borderColor: p.best ? '#62E3A4' : 'var(--line)' }}>
                <p className="flex items-center justify-between text-sm">
                  <span className="t-muted">{p.name}</span>
                  {p.best && <span className="text-xs font-medium" style={{ color: '#62E3A4' }}>Our pick</span>}
                </p>
                <p className="display num mt-5 text-[2.6rem] leading-none">{p.times}</p>
                <p className="t-muted mt-3 text-sm">{p.note}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Sign-off */}
        <section className="mx-auto max-w-[1240px] border-t px-6 pb-24 pt-20 hair sm:px-10">
          <p className="t-muted max-w-md leading-relaxed">
            Thank you for reading this far. Wherever you&rsquo;re heading this winter, we hope you get there on time.
          </p>
          <p className="script mt-8 text-6xl leading-none">FogLine</p>
          <div className="mt-10 flex flex-wrap gap-3">
            <button type="button" onClick={onEnterDashboard} className="btn btn-primary">Get started</button>
            <button type="button" onClick={() => go('top')} className="btn btn-ghost">Back to top</button>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t hair">
        <div className="t-muted mx-auto flex max-w-[1240px] items-center justify-between px-6 py-6 text-xs sm:px-10">
          <span>&copy; 2026 FogLine</span>
          <span>Winter Hacks 2026</span>
        </div>
      </footer>
    </div>
  )
}