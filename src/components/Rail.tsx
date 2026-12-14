import { CATEGORIES } from '../lib/categories'
import { GROCERY_LIST_ID, TODO_LIST_ID } from '../lib/lists'
import type { ChatMessage, ListItem } from '../lib/types'
import { LockIcon, SparkleIcon } from './icons'

interface RailProps {
  items: ListItem[]
  messages: ChatMessage[]
  onAsk: (text: string) => void
  onOpenButler: () => void
}

const SUGGESTIONS = [
  'Add bananas, ice cream and honey to my grocery list',
  'Can I see my grocery list?',
  'Add call the plumber to my to-do list',
]

export function Rail({ items, messages, onAsk, onOpenButler }: RailProps) {
  const open = items.filter((item) => !item.done)
  const done = items.filter((item) => item.done)
  const percent = items.length ? Math.round((done.length / items.length) * 100) : 0
  const openGroceries = open.filter((item) => item.listId === GROCERY_LIST_ID).length
  const openTasks = open.filter((item) => item.listId === TODO_LIST_ID).length
  const lastButler = [...messages].reverse().find((message) => message.role === 'butler')
  const circumference = 2 * Math.PI * 38
  const topCategories = CATEGORIES.map((category) => ({
    ...category,
    count: open.filter(
      (item) => item.listId === GROCERY_LIST_ID && item.category === category.id,
    ).length,
  }))
    .filter((category) => category.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 3)

  return (
    <aside className="rail" aria-label="Butler overview">
      <section className="rail-card progress-card">
        <div className="rail-top">
          <p className="micro">The day so far</p>
          <span className="rail-live">
            <span className="live-dot" />
            Live
          </span>
        </div>

        <div className="ring-row">
          <div className="ring-wrap">
            <svg className="ring" viewBox="0 0 92 92" role="img" aria-label={`${percent}% complete`}>
              <circle className="ring-track" cx="46" cy="46" r="38" />
              <circle
                className="ring-value"
                cx="46"
                cy="46"
                r="38"
                strokeDasharray={circumference}
                strokeDashoffset={circumference * (1 - percent / 100)}
              />
            </svg>
            <div className="ring-center">
              <strong>{percent}%</strong>
              <span>handled</span>
            </div>
          </div>
          <div className="ring-copy">
            <h3>
              {done.length} <span>of</span> {items.length}
            </h3>
            <p>items collected</p>
            <span className="ring-note">
              {open.length ? `${open.length} to go` : 'Everything is clear'}
            </span>
          </div>
        </div>

        <div className="rail-split">
          <div>
            <span>Groceries</span>
            <b>{openGroceries.toString().padStart(2, '0')}</b>
          </div>
          <div>
            <span>To-dos</span>
            <b>{openTasks.toString().padStart(2, '0')}</b>
          </div>
          <div>
            <span>Collected</span>
            <b>{done.length.toString().padStart(2, '0')}</b>
          </div>
        </div>

        {topCategories.length > 0 && (
          <div className="aisles">
            <p className="aisle-title">Next aisles</p>
            {topCategories.map((category) => (
              <div className="aisle-row" key={category.id}>
                <span className="aisle-dot" style={{ background: category.color }} />
                <span className="aisle-label">{category.label}</span>
                <span className="aisle-dashes" aria-hidden="true" />
                <span className="aisle-count">{category.count}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rail-card butler-card">
        <div className="rail-top">
          <p className="micro">Butler's note</p>
          <span className="butler-chip">
            <SparkleIcon size={11} />
            AI
          </span>
        </div>
        <p className="butler-quote">
          {lastButler?.text ??
            'At your service. Tell me what you need and I shall arrange it.'}
        </p>
        <div className="chips">
          {SUGGESTIONS.map((suggestion) => (
            <button
              type="button"
              className="chip"
              key={suggestion}
              onClick={() => onAsk(suggestion)}
            >
              {suggestion}
            </button>
          ))}
        </div>
        <button type="button" className="button button-primary button-wide" onClick={onOpenButler}>
          Talk to your butler
        </button>
        <p className="rail-privacy">
          <LockIcon size={12} />
          Your list is stored on this device.
        </p>
      </section>
    </aside>
  )
}
