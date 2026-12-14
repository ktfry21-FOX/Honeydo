import type { CSSProperties } from 'react'
import { MicIcon } from './icons'

interface OrbProps {
  size?: number
  listening?: boolean
  onClick: () => void
  label?: string
  showCaption?: boolean
  className?: string
}

export function Orb({
  size = 160,
  listening = false,
  onClick,
  label = 'Speak to your butler',
  showCaption = true,
  className = '',
}: OrbProps) {
  const style = { '--orb-size': `${size}px` } as CSSProperties
  return (
    <div
      className={`orb-scene${listening ? ' is-listening' : ''} ${className}`.trim()}
      style={style}
    >
      <span className="orb-halo" aria-hidden="true" />
      <span className="orb-ring orb-ring-outer" aria-hidden="true" />
      <span className="orb-ring orb-ring-inner" aria-hidden="true" />
      <button
        type="button"
        className="orb"
        onClick={onClick}
        aria-label={listening ? 'Stop listening' : label}
        aria-pressed={listening}
      >
        <span className="orb-sheen" aria-hidden="true" />
        <span className="orb-glyph" aria-hidden="true">
          {listening ? (
            <span className="orb-bars">
              <i />
              <i />
              <i />
              <i />
            </span>
          ) : (
            <MicIcon size={Math.max(22, Math.round(size * 0.17))} />
          )}
        </span>
      </button>
      {showCaption && (
        <span className="orb-caption">
          <span className="orb-caption-dot" />
          {listening ? 'Listening' : label}
        </span>
      )}
    </div>
  )
}
