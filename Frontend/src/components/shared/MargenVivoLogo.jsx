export default function MargenVivoLogo({ size = 36, showWordmark = true, darkText = false }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none" data-no-translate>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 rounded-md shadow-xs"
      >
        <rect width="64" height="64" rx="6" fill="#0B1526" />
        <path
          d="M14 50V14L32 34L50 14V50H42V28L32 39L22 28V50H14Z"
          fill="#059669"
        />
        <circle cx="46" cy="18" r="6.5" fill="#E58500" />
      </svg>

      {showWordmark && (
        <span className="font-bold tracking-tight text-xl leading-none">
          <span className={darkText ? 'text-[#0B1526]' : 'text-white'}>Margen</span>
          <span className="text-[#059669]">Vivo</span>
        </span>
      )}
    </div>
  );
}
