interface FishIconProps {
  color: string;
  className?: string;
}

/**
 * Geometric flat fish mark matching the attached Macher Haat demo screens.
 */
export function FishIcon({ color, className = 'w-12 h-12' }: FishIconProps) {
  return (
    <svg
      viewBox="0 0 120 72"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M84 36L114 14V58L84 36Z"
        fill={color}
      />
      <path
        d="M12 36C27 11 63 8 88 36C63 64 27 61 12 36Z"
        fill={color}
      />
      <circle cx="34" cy="29" r="5.5" fill="#FFFFFF" />
    </svg>
  );
}
