const BILLS = [
  { id: 1, left: '6%', delay: '0s', duration: '9.5s', scale: 0.9, opacity: 0.24 },
  { id: 2, left: '16%', delay: '-3.2s', duration: '11s', scale: 0.72, opacity: 0.18 },
  { id: 3, left: '28%', delay: '-6.5s', duration: '10.2s', scale: 0.85, opacity: 0.22 },
  { id: 4, left: '42%', delay: '-1.8s', duration: '12s', scale: 0.68, opacity: 0.16 },
  { id: 5, left: '55%', delay: '-4.7s', duration: '9.8s', scale: 0.95, opacity: 0.25 },
  { id: 6, left: '68%', delay: '-7.9s', duration: '11.4s', scale: 0.76, opacity: 0.2 },
  { id: 7, left: '80%', delay: '-2.4s', duration: '10.6s', scale: 0.88, opacity: 0.22 },
  { id: 8, left: '91%', delay: '-5.6s', duration: '12.5s', scale: 0.7, opacity: 0.17 },
];

function WavyDollarBillSvg() {
  return (
    <svg viewBox="0 0 120 62" className="w-24 h-12 drop-shadow-md" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M8 18C28 6 52 28 76 16C94 7 106 11 114 16L106 48C94 42 80 41 64 49C42 60 22 42 4 49L8 18Z"
        fill="#065F46"
        fillOpacity="0.88"
        stroke="#10B981"
        strokeWidth="1.8"
      />
      <path
        d="M15 22C31 13 52 31 74 20C89 13 99 16 107 20L101 43C90 38 78 38 64 44C45 53 27 38 11 44L15 22Z"
        stroke="#A7F3D0"
        strokeOpacity="0.55"
        strokeWidth="1"
        strokeDasharray="3 2"
      />
      <ellipse cx="58" cy="32" rx="14" ry="10" fill="#10B981" fillOpacity="0.25" stroke="#6EE7B7" strokeWidth="1.2" />
      <text
        x="58"
        y="36"
        textAnchor="middle"
        fill="#ECFDF5"
        fontSize="12"
        fontWeight="800"
        fontFamily="Inter, system-ui, sans-serif"
      >
        $100
      </text>
      <text x="20" y="34" fill="#A7F3D0" fontSize="8" fontWeight="700">
        $
      </text>
      <text x="92" y="34" fill="#A7F3D0" fontSize="8" fontWeight="700">
        $
      </text>
    </svg>
  );
}

export default function FallingDollarsOverlay() {
  return (
    <div
      aria-hidden="true"
      className="mv-dollar-rain pointer-events-none absolute inset-0 overflow-hidden z-[1]"
    >
      {BILLS.map((bill) => (
        <div
          key={bill.id}
          className="mv-dollar-item absolute -top-20"
          style={{
            left: bill.left,
            opacity: bill.opacity,
            transform: `scale(${bill.scale})`,
            animation: `mv-dollar-fall ${bill.duration} linear ${bill.delay} infinite`,
          }}
        >
          <WavyDollarBillSvg />
        </div>
      ))}
    </div>
  );
}
