import { useId } from 'react'

interface BrandMarkProps {
  size?: number
  className?: string
}

export function BrandMark({ size = 38, className }: BrandMarkProps) {
  const gradientId = useId()
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={gradientId} x1="8" y1="6" x2="40" y2="43" gradientUnits="userSpaceOnUse">
          <stop stopColor="#fff1bb" />
          <stop offset="0.45" stopColor="#ffc94a" />
          <stop offset="1" stopColor="#c3770b" />
        </linearGradient>
      </defs>
      <path
        d="M24 3.2 42.4 13.7v20.6L24 44.8 5.6 34.3V13.7L24 3.2Z"
        fill="rgba(255, 196, 77, 0.05)"
        stroke={`url(#${gradientId})`}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M24 9.2 37 16.6v14.8L24 38.8 11 31.4V16.6L24 9.2Z"
        stroke="rgba(255, 201, 74, 0.2)"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
      <path
        d="m15.5 24.6 6 6 11-12.4"
        stroke={`url(#${gradientId})`}
        strokeWidth="2.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
