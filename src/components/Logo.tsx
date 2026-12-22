interface LogoProps {
  compact?: boolean;
}

export function FreshVisionLogo({ compact = false }: LogoProps) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#15803D] text-white shadow-sm">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          {/* Minimalist leaf inside precision camera aperture corners */}
          <path
            d="M4 8V5.5C4 4.67 4.67 4 5.5 4H8M16 4H18.5C19.33 4 20 4.67 20 5.5V8M20 16V18.5C20 19.33 19.33 20 18.5 20H16M8 20H5.5C4.67 20 4 19.33 4 18.5V16"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <path
            d="M16.5 7.5C12.2 7.5 8.5 10.6 8.5 15.5C13.4 15.5 16.5 11.8 16.5 7.5Z"
            fill="currentColor"
            fillOpacity="0.22"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M8.5 15.5C10.5 13.5 12.2 11.8 14.2 9.8"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      </div>
      {!compact && (
        <span className="font-display text-[17px] font-bold tracking-tight text-[#10231A] whitespace-nowrap">
          FreshVision AI
        </span>
      )}
    </div>
  );
}
