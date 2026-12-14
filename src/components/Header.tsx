import { BrandMark } from './BrandMark'
import { DownloadIcon, SoundOffIcon, SoundOnIcon } from './icons'

interface HeaderProps {
  muted: boolean
  soundSupported: boolean
  onToggleMuted: () => void
  canInstall: boolean
  onInstall: () => void
  onOpenButler: () => void
}

export function Header({
  muted,
  soundSupported,
  onToggleMuted,
  canInstall,
  onInstall,
  onOpenButler,
}: HeaderProps) {
  return (
    <header className="site-header">
      <div className="header-inner">
        <a className="brand" href="#top" aria-label="HONEY DO home">
          <BrandMark size={40} className="brand-mark" />
          <span className="brand-text">
            <span className="brand-name">HONEY DO</span>
            <span className="brand-sub">Personal Concierge</span>
          </span>
        </a>

        <div className="header-right">
          <span className="status-pill">
            <span className="status-dot" aria-hidden="true" />
            Butler online
          </span>
          {soundSupported && (
            <button
              type="button"
              className="icon-button"
              onClick={onToggleMuted}
              aria-label={muted ? 'Turn butler voice on' : 'Mute butler voice'}
              title={muted ? 'Voice off' : 'Voice on'}
            >
              {muted ? <SoundOffIcon size={18} /> : <SoundOnIcon size={18} />}
            </button>
          )}
          {canInstall && (
            <button
              type="button"
              className="install-button"
              onClick={onInstall}
              aria-label="Install HONEY DO app"
              title="Install HONEY DO"
            >
              <DownloadIcon size={15} />
              <span>Install</span>
            </button>
          )}
          <button type="button" className="header-cta" onClick={onOpenButler}>
            <span className="header-cta-orb" aria-hidden="true" />
            Ask HONEY DO
          </button>
        </div>
      </div>
    </header>
  )
}
