import { formatDue, headerDate } from '../lib/dates'
import type { ListItem } from '../lib/types'
import { ArrowRightIcon, LockIcon, MicIcon } from './icons'
import { BrandMark } from './BrandMark'
import { Orb } from './Orb'

interface HeroProps {
  items: ListItem[]
  onSpeak: () => void
}

export function Hero({ items, onSpeak }: HeroProps) {
  const openItems = items.filter((item) => !item.done)
  const startOfToday = new Date()
  startOfToday.setHours(0, 0, 0, 0)
  const doneToday = items.filter(
    (item) => item.done && (item.completedAt ?? 0) >= startOfToday.getTime(),
  ).length
  const nextTask = openItems
    .filter((item) => item.kind === 'task' && item.due)
    .sort((a, b) => String(a.due).localeCompare(String(b.due)))[0]

  return (
    <section className="hero" aria-labelledby="hero-heading">
      <div className="hero-copy">
        <p className="eyebrow">
          <span className="eyebrow-rule" aria-hidden="true" />
          Personal AI concierge
          <span className="eyebrow-divider" aria-hidden="true" />
          <span className="eyebrow-date">{headerDate()}</span>
        </p>
        <h1 id="hero-heading">
          Consider it
          <em>handled.</em>
        </h1>
        <p className="hero-sub">
          Tell HONEY DO what you need. Your butler sorts the groceries, remembers
          the errands, and keeps one beautiful list ready for the aisle.
        </p>
        <div className="hero-actions">
          <button type="button" className="button button-primary" onClick={onSpeak}>
            <MicIcon size={17} />
            Speak to your butler
          </button>
          <a className="button button-ghost" href="#list">
            View your list
            <ArrowRightIcon size={16} />
          </a>
        </div>

        <dl className="hero-stats">
          <div className="hero-stat">
            <dt>Open items</dt>
            <dd>{openItems.length.toString().padStart(2, '0')}</dd>
          </div>
          <div className="hero-stat">
            <dt>Gathered today</dt>
            <dd>{doneToday.toString().padStart(2, '0')}</dd>
          </div>
          <div className="hero-stat hero-stat-next">
            <dt>Next up</dt>
            <dd>
              {nextTask ? (
                <>
                  {nextTask.title}
                  <span className="hero-stat-due">{formatDue(nextTask.due)}</span>
                </>
              ) : (
                'All clear'
              )}
            </dd>
          </div>
        </dl>
      </div>

      <div className="hero-visual">
        <div className="hero-frame">
          <div className="hero-art" role="img" aria-label="Liquid gold ribbons in a dark space" />
          <div className="hero-frame-grid" aria-hidden="true" />
          <div className="hero-frame-top">
            <span className="hero-frame-label">
              <BrandMark size={18} />
              Butler channel
            </span>
            <span className="live-tag">
              <span className="live-dot" />
              Voice ready
            </span>
          </div>
          <div className="hero-orb">
            <Orb size={176} onClick={onSpeak} label="Tap to speak" showCaption={false} />
            <span className="orb-caption hero-orb-caption">
              <span className="orb-caption-dot" />
              AI butler · online
            </span>
          </div>
          <div className="hero-frame-bottom">
            <span className="hero-frame-note">
              <LockIcon size={13} />
              Private by design
            </span>
            <span className="hero-frame-note">Tap the glow to speak</span>
          </div>
        </div>
      </div>
    </section>
  )
}
