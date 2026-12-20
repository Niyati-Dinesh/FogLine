const COLORS = ['#FF5C6C', '#FFD27A', '#6EE7A8', '#8EC5FF', '#FFF1C9']
const SEGMENTS = Array.from({ length: 42 }, (_, i) => i)

export default function ChristmasLights() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-40 flex h-[28px] overflow-hidden">
      {SEGMENTS.map((i) => {
        const c = COLORS[i % COLORS.length]
        return (
          <div key={i} className="relative h-full w-[72px] shrink-0">
            <svg width="72" height="28" viewBox="0 0 72 28" className="absolute inset-0">
              <path d="M0 2 Q36 15 72 2" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="1" />
            </svg>
            <span
              className="xmas-bulb absolute"
              style={{
                left: 33,
                top: 9,
                width: 6,
                height: 9,
                borderRadius: '50% 50% 50% 50% / 40% 40% 60% 60%',
                background: c,
                boxShadow: `0 0 8px 1px ${c}88`,
                animationDelay: `${(i % 7) * 0.5}s`,
              }}
            />
          </div>
        )
      })}
    </div>
  )
}