import { useId } from "react";

interface ZubroLogoProps {
  className?: string;
}

/** Zubro Cost custom geometric Z + wallet-route emblem */
export function ZubroLogo({ className = "h-10 w-10" }: ZubroLogoProps) {
  const gradId = useId();
  const accentId = useId();

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 128 128"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1D4E37" />
          <stop offset="55%" stopColor="#2E6B4E" />
          <stop offset="100%" stopColor="#3D8461" />
        </linearGradient>
        <linearGradient id={accentId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FCE694" />
          <stop offset="100%" stopColor="#E6A12E" />
        </linearGradient>
      </defs>

      <rect width="128" height="128" rx="34" fill={`url(#${gradId})`} />
      <rect
        x="10"
        y="10"
        width="108"
        height="108"
        rx="26"
        fill="none"
        stroke="#FAF7F0"
        strokeOpacity="0.18"
        strokeWidth="2.5"
      />

      {/* Sleek geometric Z ribbon path */}
      <path
        d="M35 38h52c3.2 0 4.9 3.8 2.7 6.3L41 90h52"
        fill="none"
        stroke="#FAF7F0"
        strokeWidth="12.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Top-right coin / compass accent with crisp dark-emerald halo */}
      <circle cx="91" cy="37" r="12" fill="#1D4E37" />
      <circle cx="91" cy="37" r="8.5" fill={`url(#${accentId})`} />
      {/* Subtle bottom-right destination pin dot */}
      <circle cx="93" cy="90" r="6" fill={`url(#${accentId})`} />
    </svg>
  );
}
