import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { CATEGORIES } from '../lib/categories'
import { formatDue, isOverdue } from '../lib/dates'
import { ALL_LISTS, GROCERY_LIST_ID, TODO_LIST_ID } from '../lib/lists'
import type { ActionResult } from '../lib/store'
import type { Kind, ListDef, ListItem } from '../lib/types'
import { ChevronIcon, CheckIcon, MicIcon, TrashIcon } from './icons'
import { QuickAdd } from './QuickAdd'

interface ListBoardProps {
  items: ListItem[]
  lists: ListDef[]
  activeListId: string
  onActiveList: (id: string) => void
  onToggle: (id: string) => void
  onRemove: (id: string) => void
  onClearCompleted: (scopeListId: string) => void
  onQuickAdd: (text: string, listId: string) => string | null
  onSpeak: () => void
  onCreateList: (name: string, kind: Kind) => ActionResult
  onDeleteList: (id: string) => ActionResult
}

const PRIORITY_RANK = { high: 0, normal: 1, low: 2 }

function sortTasks(a: ListItem, b: ListItem): number {
  const dueA = a.due ?? '9999-12-31'
  const dueB = b.due ?? '9999-12-31'
  if (dueA !== dueB) return dueA.localeCompare(dueB)
  const priority = PRIORITY_RANK[a.priority ?? 'normal'] - PRIORITY_RANK[b.priority ?? 'normal']
  if (priority !== 0) return priority
  return a.title.localeCompare(b.title)
}

function sortGroceries(a: ListItem, b: ListItem): number {
  const order =
    CATEGORIES.findIndex((category) => category.id === a.category) -
    CATEGORIES.findIndex((category) => category.id === b.category)
  return order || a.title.localeCompare(b.title)
}

function sortItems(items: ListItem[]): ListItem[] {
  return [...items].sort((a, b) =>
    a.kind === 'task' ? sortTasks(a, b) : sortGroceries(a, b),
  )
}

interface ItemRowProps {
  item: ListItem
  index: number
  onToggle: (id: string) => void
  onRemove: (id: string) => void
}

function ItemRow({ item, index, onToggle, onRemove }: ItemRowProps) {
  const overdue = item.kind === 'task' && !item.done && isOverdue(item.due)
  const due = item.kind === 'task' ? formatDue(item.due) : ''

  return (
    <li
      className={`item${item.done ? ' is-done' : ''}`}
      style={{ animationDelay: `${Math.min(index, 14) * 32}ms` }}
    >
      <button
        type="button"
        className="item-check"
        onClick={() => onToggle(item.id)}
        aria-label={item.done ? `Mark ${item.title} as not done` : `Mark ${item.title} as done`}
        aria-pressed={item.done}
      >
        <CheckIcon size={13} />
      </button>
      <div className="item-main">
        <div className="item-title-row">
          <span className="item-title">{item.title}</span>
          {item.quantity && <span className="item-qty">{item.quantity}</span>}
        </div>
        {(due || item.priority === 'high') && (
          <div className="item-meta">
            {due && (
              <span className={`meta-chip${overdue ? ' is-overdue' : ''}`}>
                {overdue ? `Overdue · ${due}` : due}
              </span>
            )}
            {item.priority === 'high' && <span className="meta-chip is-urgent">Urgent</span>}
          </div>
        )}
      </div>
      <button
        type="button"
        className="item-remove"
        onClick={() => onRemove(item.id)}
        aria-label={`Remove ${item.title}`}
        title="Remove"
      >
        <TrashIcon size={15} />
      </button>
    </li>
  )
}

interface BoardGroup {
  id: string
  label: string
  color: string
  items: ListItem[]
}

export function ListBoard({
  items,
  lists,
  activeListId,
  onActiveList,
  onToggle,
  onRemove,
  onClearCompleted,
  onQuickAdd,
  onSpeak,
  onCreateList,
  onDeleteList,
}: ListBoardProps) {
  const [showCompleted, setShowCompleted] = useState(false)
  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const [newKind, setNewKind] = useState<Kind>('task')
  const [listError, setListError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const activeList = lists.find((list) => list.id === activeListId) ?? null
  const scopeItems = activeList ? items.filter((item) => item.listId === activeList.id) : items
  const open = scopeItems.filter((item) => !item.done)
  const completed = scopeItems
    .filter((item) => item.done)
    .sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0))
  const total = scopeItems.length
  const percent = total ? Math.round((completed.length / total) * 100) : 0

  useEffect(() => {
    setShowCompleted(false)
    setConfirmDelete(false)
    setDeleteError(null)
    setCreating(false)
    setListError(null)
  }, [activeListId])

  const groups: BoardGroup[] = []
  if (!activeList) {
    const todos = open.filter((item) => item.listId === TODO_LIST_ID).sort(sortTasks)
    if (todos.length) {
      groups.push({ id: 'todos', label: 'To-dos', color: '#ffc94a', items: todos })
    }
    for (const list of lists.filter((entry) => !entry.builtIn)) {
      const listItems = sortItems(open.filter((item) => item.listId === list.id))
      if (listItems.length) {
        groups.push({ id: list.id, label: list.name, color: list.color, items: listItems })
      }
    }
    const groceries = open.filter((item) => item.listId === GROCERY_LIST_ID)
    for (const category of CATEGORIES) {
      const categoryItems = groceries
        .filter((item) => item.category === category.id)
        .sort((a, b) => a.title.localeCompare(b.title))
      if (categoryItems.length) {
        groups.push({
          id: `grocery-${category.id}`,
          label: category.label,
          color: category.color,
          items: categoryItems,
        })
      }
    }
  } else if (activeList.kind === 'task') {
    if (open.length) {
      groups.push({
        id: activeList.id,
        label: activeList.name,
        color: activeList.color,
        items: [...open].sort(sortTasks),
      })
    }
  } else {
    for (const category of CATEGORIES) {
      const categoryItems = open
        .filter((item) => item.category === category.id)
        .sort((a, b) => a.title.localeCompare(b.title))
      if (categoryItems.length) {
        groups.push({
          id: `${activeList.id}-${category.id}`,
          label: category.label,
          color: category.color,
          items: categoryItems,
        })
      }
    }
  }

  let rowIndex = 0
  const nextDelay = () => {
    const value = rowIndex
    rowIndex += 1
    return value
  }

  const title = activeList?.name ?? 'Your list'
  const isCustom = Boolean(activeList && !activeList.builtIn)
  const emptyTitle =
    activeList?.id === TODO_LIST_ID
      ? 'No to-dos. A rare and beautiful thing.'
      : activeList?.id === GROCERY_LIST_ID
        ? 'The grocery list is clear.'
        : activeList
          ? `${activeList.name} is clear.`
          : 'Nothing on the list yet.'
  const emptyBody = activeList
    ? 'Add something by hand above, or ask your butler. It will land here.'
    : 'Tell your butler what you need, or add it by hand above. It will sort itself into place.'

  const countFor = (listId: string) =>
    items.filter((item) => !item.done && (listId === ALL_LISTS || item.listId === listId))
      .length

  const selectList = (listId: string) => {
    setCreating(false)
    setListError(null)
    setConfirmDelete(false)
    onActiveList(listId)
  }

  const submitNewList = (event: FormEvent) => {
    event.preventDefault()
    const result = onCreateList(newName, newKind)
    if (!result.ok) {
      setListError(result.message)
      return
    }
    setNewName('')
    setListError(null)
    setCreating(false)
  }

  const deleteActiveList = () => {
    if (!activeList) return
    const result = onDeleteList(activeList.id)
    if (!result.ok) {
      setDeleteError(result.message)
      return
    }
    setConfirmDelete(false)
    setDeleteError(null)
  }

  return (
    <section className="board" id="list" aria-labelledby="board-title">
      <header className="board-head">
        <div className="board-title-wrap">
          <p className="micro">Mission control</p>
          <div className="board-title-line">
            <h2 id="board-title">{title}</h2>
            {isCustom && activeList && (
              <button
                type="button"
                className="board-delete"
                onClick={() => {
                  setDeleteError(null)
                  setConfirmDelete(true)
                }}
              >
                Delete list
              </button>
            )}
          </div>
        </div>
        <div className="list-pills" aria-label="Your lists">
          <button
            type="button"
            className={`list-pill${activeListId === ALL_LISTS ? ' is-active' : ''}`}
            onClick={() => selectList(ALL_LISTS)}
            aria-pressed={activeListId === ALL_LISTS}
          >
            <span className="list-pill-dot" style={{ background: '#ffc94a' }} />
            All
            <span className="list-pill-count">{countFor(ALL_LISTS)}</span>
          </button>
          {lists.map((list) => (
            <button
              key={list.id}
              type="button"
              className={`list-pill${activeListId === list.id ? ' is-active' : ''}`}
              onClick={() => selectList(list.id)}
              aria-pressed={activeListId === list.id}
            >
              <span className="list-pill-dot" style={{ background: list.color }} />
              {list.name}
              <span className="list-pill-count">{countFor(list.id)}</span>
            </button>
          ))}
          <button
            type="button"
            className="list-pill list-pill-new"
            onClick={() => {
              setCreating((value) => !value)
              setListError(null)
            }}
            aria-expanded={creating}
          >
            + New list
          </button>
        </div>
      </header>

      {confirmDelete && activeList && isCustom && (
        <div className="confirm-strip" role="alert">
          <p>
            Delete <strong>{activeList.name}</strong> and its{' '}
            {scopeItems.length} {scopeItems.length === 1 ? 'item' : 'items'}?
          </p>
          <div className="confirm-actions">
            <button type="button" className="button button-danger" onClick={deleteActiveList}>
              Delete list
            </button>
            <button
              type="button"
              className="button button-ghost"
              onClick={() => setConfirmDelete(false)}
            >
              Keep
            </button>
          </div>
          {deleteError && (
            <p className="field-error" role="alert">
              {deleteError}
            </p>
          )}
        </div>
      )}

      {creating && (
        <form className="new-list-form" onSubmit={submitNewList}>
          <div className="new-list-top">
            <span className="micro">New list</span>
            <button
              type="button"
              className="new-list-close"
              onClick={() => {
                setCreating(false)
                setListError(null)
              }}
              aria-label="Cancel new list"
            >
              ×
            </button>
          </div>
          <label className="new-list-label" htmlFor="new-list-name">
            Name
          </label>
          <input
            id="new-list-name"
            className="new-list-input"
            value={newName}
            onChange={(event) => {
              setNewName(event.target.value)
              setListError(null)
            }}
            placeholder="Camping, Costco run, Party prep"
            autoComplete="off"
            autoFocus
          />
          <div className="new-list-kinds" role="group" aria-label="List type">
            <button
              type="button"
              className={`new-list-kind${newKind === 'task' ? ' is-active' : ''}`}
              onClick={() => setNewKind('task')}
              aria-pressed={newKind === 'task'}
            >
              Checklist
            </button>
            <button
              type="button"
              className={`new-list-kind${newKind === 'grocery' ? ' is-active' : ''}`}
              onClick={() => setNewKind('grocery')}
              aria-pressed={newKind === 'grocery'}
            >
              Shopping list
            </button>
          </div>
          {listError && (
            <p className="field-error" role="alert">
              {listError}
            </p>
          )}
          <div className="new-list-actions">
            <button type="submit" className="button button-primary">
              Create list
            </button>
            <button
              type="button"
              className="button button-ghost"
              onClick={() => {
                setCreating(false)
                setListError(null)
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="board-progress">
        <div className="progress-meta">
          <span>
            <strong>{completed.length}</strong> of {total} complete
          </span>
          <span className="progress-left">
            {open.length} {open.length === 1 ? 'item' : 'items'} left
          </span>
        </div>
        <div
          className="progress-bar"
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${title} progress`}
        >
          <span className="progress-fill" style={{ width: `${percent}%` }} />
        </div>
      </div>

      <QuickAdd
        lists={lists}
        activeListId={activeListId}
        onAdd={onQuickAdd}
        onSpeak={onSpeak}
      />

      <div className="groups">
        {groups.map((group) => (
          <section className="group" key={group.id} aria-labelledby={`group-${group.id}`}>
            <div className="group-head">
              <span
                className="group-dot"
                style={{ background: group.color, boxShadow: `0 0 12px ${group.color}66` }}
              />
              <h3 className="group-title" id={`group-${group.id}`}>
                {group.label}
              </h3>
              <span className="group-count">{group.items.length}</span>
              <span className="group-line" />
            </div>
            <ul className="items">
              {group.items.map((item) => (
                <ItemRow
                  key={item.id}
                  item={item}
                  index={nextDelay()}
                  onToggle={onToggle}
                  onRemove={onRemove}
                />
              ))}
            </ul>
          </section>
        ))}

        {groups.length === 0 && (
          <div className="empty-state">
            <span className="empty-hex" aria-hidden="true">
              <span />
            </span>
            <h3>{emptyTitle}</h3>
            <p>{emptyBody}</p>
            <button type="button" className="button button-ghost" onClick={onSpeak}>
              <MicIcon size={16} />
              Speak to your butler
            </button>
          </div>
        )}

        {completed.length > 0 && (
          <section className="completed" aria-label="Collected items">
            <button
              type="button"
              className="completed-toggle"
              onClick={() => setShowCompleted((value) => !value)}
              aria-expanded={showCompleted}
            >
              <span className={`completed-chevron${showCompleted ? ' is-open' : ''}`}>
                <ChevronIcon size={16} />
              </span>
              <span>Collected</span>
              <span className="completed-count">{completed.length}</span>
              <span className="group-line" />
            </button>
            {showCompleted && (
              <>
                <ul className="items completed-items">
                  {completed.map((item) => (
                    <ItemRow
                      key={item.id}
                      item={item}
                      index={nextDelay()}
                      onToggle={onToggle}
                      onRemove={onRemove}
                    />
                  ))}
                </ul>
                <button
                  type="button"
                  className="clear-done"
                  onClick={() => onClearCompleted(activeList ? activeList.id : ALL_LISTS)}
                >
                  Clear collected
                </button>
              </>
            )}
          </section>
        )}
      </div>
    </section>
  )
}
