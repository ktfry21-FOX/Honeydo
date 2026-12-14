import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ALL_LISTS, GROCERY_LIST_ID } from '../lib/lists'
import type { ListDef } from '../lib/types'
import { ArrowUpIcon, MicIcon, SparkleIcon } from './icons'

interface QuickAddProps {
  lists: ListDef[]
  activeListId: string
  onAdd: (text: string, listId: string) => string | null
  onSpeak: () => void
}

export function QuickAdd({ lists, activeListId, onAdd, onSpeak }: QuickAddProps) {
  const fallback = activeListId === ALL_LISTS ? GROCERY_LIST_ID : activeListId
  const [value, setValue] = useState('')
  const [target, setTarget] = useState(fallback)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setTarget(activeListId === ALL_LISTS ? GROCERY_LIST_ID : activeListId)
  }, [activeListId])

  useEffect(() => {
    if (!lists.some((list) => list.id === target)) setTarget(fallback)
  }, [fallback, lists, target])

  const targetName = lists.find((list) => list.id === target)?.name ?? 'your list'

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!value.trim()) return
    const message = onAdd(value, target)
    if (message) {
      setError(message)
      return
    }
    setValue('')
    setError(null)
  }

  return (
    <div className="quick-add">
      <form className="quick-form" onSubmit={submit}>
        <span className="quick-icon" aria-hidden="true">
          <SparkleIcon size={17} />
        </span>
        <label className="sr-only" htmlFor="quick-input">
          Add an item
        </label>
        <input
          id="quick-input"
          className="quick-input"
          value={value}
          onChange={(event) => {
            setValue(event.target.value)
            setError(null)
          }}
          placeholder="Add an item — milk, stamps, call the dentist"
          autoComplete="off"
          spellCheck={false}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'quick-error' : undefined}
        />
        <label className="sr-only" htmlFor="quick-target">
          Add to list
        </label>
        <div className="quick-target">
          <select
            id="quick-target"
            value={target}
            onChange={(event) => {
              setTarget(event.target.value)
              setError(null)
            }}
            aria-label="Choose a list"
          >
            {lists.map((list) => (
              <option key={list.id} value={list.id}>
                {list.name}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          className="quick-mic"
          onClick={onSpeak}
          aria-label="Add by voice"
          title="Add by voice"
        >
          <MicIcon size={17} />
        </button>
        <button
          type="submit"
          className="quick-submit"
          disabled={!value.trim()}
          aria-label={`Add to ${targetName}`}
        >
          <span>Add</span>
          <ArrowUpIcon size={13} />
        </button>
      </form>
      {error ? (
        <p className="quick-error" id="quick-error" role="alert">
          {error}
        </p>
      ) : (
        <p className="quick-hint">Saving to {targetName}. Choose another list above.</p>
      )}
    </div>
  )
}
