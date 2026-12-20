const BULBS = [
  4, 10, 16, 22, 28, 34, 40, 46, 52, 58, 64, 70, 76, 82, 88, 94,
]

export default function ChristmasWire() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 -bottom-[9px] h-[14px] overflow-hidden"
    >
      <svg
        viewBox="0 0 1200 18"
        preserveAspectRatio="none"
        className="h-full w-full"
      >
        <path
          d="M 0 2 Q 75 9 150 2 T 300 2 T 450 2 T 600 2 T 750 2 T 900 2 T 1050 2 T 1200 2"
          fill="none"
          stroke="rgba(226, 232, 240, 0.2)"
          strokeWidth="0.9"
        />
        {BULBS.map((pct, idx) => {
          const x = pct * 12
          const isEven = idx % 2 === 0
          return (
            <g key={pct} className={isEven ? 'xmas-bulb-a' : 'xmas-bulb-b'}>
              <line
                x1={x}
                y1="4.5"
                x2={x}
                y2="8"
                stroke="rgba(226, 232, 240, 0.25)"
                strokeWidth="0.8"
              />
              <circle
                cx={x}
                cy="9.5"
                r="4.2"
                fill={isEven ? 'rgba(254, 243, 199, 0.16)' : 'rgba(253, 230, 138, 0.16)'}
              />
              <circle
                cx={x}
                cy="9.5"
                r="1.9"
                fill={isEven ? '#FEF3C7' : '#FDE68A'}
              />
            </g>
          )
        })}
      </svg>
    </div>
  )
}
