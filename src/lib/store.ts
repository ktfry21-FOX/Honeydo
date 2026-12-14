import { useCallback, useEffect, useRef, useState } from 'react'
import { handleUtterance } from './butler'
import { findCategory } from './categories'
import {
  ALL_LISTS,
  DEFAULT_LISTS,
  GROCERY_LIST_ID,
  LIST_COLORS,
  TODO_LIST_ID,
  isBuiltInList,
  makeListId,
} from './lists'
import { seedItems, seedMessages } from './seed'
import type {
  ButlerOutcome,
  CategoryId,
  ChatMessage,
  Kind,
  ListDef,
  ListItem,
} from './types'

const STORAGE_KEY = 'honeydo:state:v2'
const LEGACY_KEY = 'honeydo:state:v1'

interface StoredState {
  items: ListItem[]
  messages: ChatMessage[]
  lists: ListDef[]
  activeListId: string
}

export interface ActionResult {
  ok: boolean
  message: string
  list?: ListDef
  count?: number
}

const CATEGORY_IDS: CategoryId[] = [
  'produce',
  'dairy',
  'bakery',
  'meat',
  'pantry',
  'frozen',
  'drinks',
  'snacks',
  'household',
  'personal',
  'pet',
  'other',
]

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `honeydo-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

function cap(value: string): string {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : value
}

function normaliseTitle(value: string): string {
  return value.toLowerCase().replace(/[’']/g, '').replace(/\s+/g, ' ').trim()
}

function cleanListName(value: string): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, 40)
}

function readCustomLists(raw: unknown): ListDef[] {
  if (!Array.isArray(raw)) return []
  const custom: ListDef[] = []
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue
    const record = entry as Partial<ListDef>
    if (typeof record.name !== 'string' || !record.name.trim()) continue
    if (typeof record.id !== 'string' || !record.id) continue
    if (isBuiltInList(record.id)) continue
    const name = cleanListName(record.name)
    if (!name) continue
    if (custom.some((list) => list.name.toLowerCase() === name.toLowerCase())) continue
    custom.push({
      id: record.id,
      name: cap(name),
      kind: record.kind === 'grocery' ? 'grocery' : 'task',
      color: typeof record.color === 'string' && record.color ? record.color : LIST_COLORS[custom.length % LIST_COLORS.length],
      builtIn: false,
      createdAt: typeof record.createdAt === 'number' ? record.createdAt : Date.now(),
    })
  }
  return custom
}

function normaliseLists(raw: unknown): ListDef[] {
  return [...DEFAULT_LISTS.map((list) => ({ ...list })), ...readCustomLists(raw)]
}

function normaliseItem(raw: unknown, lists: ListDef[]): ListItem | null {
  if (!raw || typeof raw !== 'object') return null
  const record = raw as Partial<ListItem>
  if (typeof record.title !== 'string' || !record.title.trim()) return null
  const kind: Kind = record.kind === 'grocery' ? 'grocery' : 'task'
  const fallbackListId = kind === 'grocery' ? GROCERY_LIST_ID : TODO_LIST_ID
  const listId =
    typeof record.listId === 'string' && lists.some((list) => list.id === record.listId)
      ? record.listId
      : fallbackListId
  return {
    id: typeof record.id === 'string' && record.id ? record.id : makeId(),
    title: record.title.trim(),
    kind,
    listId,
    category: CATEGORY_IDS.includes(record.category as CategoryId)
      ? (record.category as CategoryId)
      : 'other',
    quantity: typeof record.quantity === 'string' ? record.quantity : undefined,
    due: typeof record.due === 'string' ? record.due : null,
    priority:
      record.priority === 'high' || record.priority === 'low' || record.priority === 'normal'
        ? record.priority
        : 'normal',
    done: Boolean(record.done),
    createdAt: typeof record.createdAt === 'number' ? record.createdAt : Date.now(),
    completedAt: typeof record.completedAt === 'number' ? record.completedAt : null,
  }
}

function normaliseMessages(raw: unknown): ChatMessage[] {
  if (!Array.isArray(raw)) return seedMessages()
  const messages = raw.flatMap((entry) => {
    if (!entry || typeof entry !== 'object') return []
    const record = entry as Partial<ChatMessage>
    if (typeof record.text !== 'string' || !record.text) return []
    return [
      {
        id: typeof record.id === 'string' && record.id ? record.id : makeId(),
        role: record.role === 'user' ? 'user' : 'butler',
        text: record.text,
        at: typeof record.at === 'number' ? record.at : Date.now(),
        tag: typeof record.tag === 'string' ? record.tag : undefined,
      } satisfies ChatMessage,
    ]
  })
  return messages.length ? messages : seedMessages()
}

function finishState(
  rawItems: unknown,
  rawMessages: unknown,
  rawLists: unknown,
  rawActiveId: unknown,
): StoredState {
  const lists = normaliseLists(rawLists)
  const items = Array.isArray(rawItems)
    ? rawItems.map((item) => normaliseItem(item, lists)).filter((item): item is ListItem => Boolean(item))
    : seedItems()
  const storedActive = typeof rawActiveId === 'string' ? rawActiveId : ALL_LISTS
  const activeListId =
    storedActive === ALL_LISTS || lists.some((list) => list.id === storedActive)
      ? storedActive
      : ALL_LISTS
  return {
    items,
    messages: normaliseMessages(rawMessages),
    lists,
    activeListId,
  }
}

function loadState(): StoredState {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<StoredState>
      if (Array.isArray(parsed.items)) {
        return finishState(parsed.items, parsed.messages, parsed.lists, parsed.activeListId)
      }
    }
    const legacy = localStorage.getItem(LEGACY_KEY)
    if (legacy) {
      const parsed = JSON.parse(legacy) as { items?: unknown; messages?: unknown }
      if (Array.isArray(parsed.items)) {
        return finishState(parsed.items, parsed.messages, undefined, ALL_LISTS)
      }
    }
  } catch {
    // A broken save should not block a fresh list.
  }
  return {
    items: seedItems(),
    messages: seedMessages(),
    lists: DEFAULT_LISTS.map((list) => ({ ...list })),
    activeListId: ALL_LISTS,
  }
}

export function useHoneyDo() {
  const [state, setState] = useState<StoredState>(loadState)
  const itemsRef = useRef(state.items)
  const listsRef = useRef(state.lists)
  const activeRef = useRef(state.activeListId)
  itemsRef.current = state.items
  listsRef.current = state.lists
  activeRef.current = state.activeListId

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // Full storage should not stop the app.
    }
  }, [state])

  const send = useCallback((text: string): ButlerOutcome | null => {
    const trimmed = text.trim()
    if (!trimmed) return null
    const outcome = handleUtterance(
      trimmed,
      itemsRef.current,
      listsRef.current,
      activeRef.current,
    )
    itemsRef.current = outcome.items
    const timestamp = Date.now()
    const userMessage: ChatMessage = {
      id: makeId(),
      role: 'user',
      text: trimmed,
      at: timestamp,
    }
    const butlerMessage: ChatMessage = {
      id: makeId(),
      role: 'butler',
      text: outcome.reply,
      at: timestamp + 1,
      tag: outcome.tag,
    }
    setState((previous) => ({
      ...previous,
      items: outcome.items,
      messages: [...previous.messages, userMessage, butlerMessage].slice(-80),
    }))
    return outcome
  }, [])

  const addManualItem = useCallback((text: string, listId: string): ActionResult => {
    const title = cleanListName(text)
    if (!title) return { ok: false, message: 'Type an item first.' }
    const list = listsRef.current.find((entry) => entry.id === listId)
    if (!list) return { ok: false, message: 'Choose a list first.' }
    const duplicate = itemsRef.current.some(
      (item) =>
        !item.done &&
        item.listId === list.id &&
        normaliseTitle(item.title) === normaliseTitle(title),
    )
    if (duplicate) {
      return { ok: false, message: `${cap(title)} is already on ${list.name}.` }
    }
    const item: ListItem = {
      id: makeId(),
      title: cap(title),
      kind: list.kind,
      listId: list.id,
      category: list.kind === 'grocery' ? findCategory(title) ?? 'other' : 'other',
      priority: 'normal',
      due: null,
      done: false,
      createdAt: Date.now(),
      completedAt: null,
    }
    const items = [item, ...itemsRef.current]
    itemsRef.current = items
    setState((previous) => ({ ...previous, items }))
    return { ok: true, message: `Added ${item.title} to ${list.name}.`, list }
  }, [])

  const createList = useCallback((name: string, kind: Kind): ActionResult => {
    const cleanName = cleanListName(name)
    if (!cleanName) return { ok: false, message: 'Give the list a name.' }
    if (
      listsRef.current.some(
        (list) => list.name.toLowerCase() === cleanName.toLowerCase(),
      )
    ) {
      return { ok: false, message: 'A list with that name already exists.' }
    }
    const customCount = listsRef.current.filter((list) => !list.builtIn).length
    const list: ListDef = {
      id: makeListId(cleanName),
      name: cap(cleanName),
      kind: kind === 'grocery' ? 'grocery' : 'task',
      color: LIST_COLORS[customCount % LIST_COLORS.length],
      builtIn: false,
      createdAt: Date.now(),
    }
    const lists = [...listsRef.current, list]
    const items = itemsRef.current
    listsRef.current = lists
    activeRef.current = list.id
    setState((previous) => ({
      ...previous,
      lists,
      activeListId: list.id,
      items,
    }))
    return { ok: true, message: `Created ${list.name}.`, list }
  }, [])

  const deleteList = useCallback((id: string): ActionResult => {
    const list = listsRef.current.find((entry) => entry.id === id)
    if (!list || list.builtIn) {
      return { ok: false, message: 'That list cannot be deleted.' }
    }
    const count = itemsRef.current.filter((item) => item.listId === id).length
    const lists = listsRef.current.filter((entry) => entry.id !== id)
    const items = itemsRef.current.filter((item) => item.listId !== id)
    const activeListId = activeRef.current === id ? ALL_LISTS : activeRef.current
    listsRef.current = lists
    itemsRef.current = items
    activeRef.current = activeListId
    setState((previous) => ({ ...previous, lists, items, activeListId }))
    return {
      ok: true,
      message: `Deleted ${list.name}${count ? ` and ${count} ${count === 1 ? 'item' : 'items'}` : ''}.`,
      count,
    }
  }, [])

  const setActiveList = useCallback((id: string) => {
    const next =
      id === ALL_LISTS || listsRef.current.some((list) => list.id === id)
        ? id
        : ALL_LISTS
    if (next === activeRef.current) return
    activeRef.current = next
    setState((previous) => ({ ...previous, activeListId: next }))
  }, [])

  const toggleDone = useCallback((id: string) => {
    setState((previous) => {
      const items = previous.items.map((item) =>
        item.id === id
          ? {
              ...item,
              done: !item.done,
              completedAt: !item.done ? Date.now() : null,
            }
          : item,
      )
      itemsRef.current = items
      return { ...previous, items }
    })
  }, [])

  const removeItem = useCallback((id: string) => {
    setState((previous) => {
      const items = previous.items.filter((item) => item.id !== id)
      itemsRef.current = items
      return { ...previous, items }
    })
  }, [])

  const clearCompleted = useCallback((scopeListId: string = ALL_LISTS) => {
    setState((previous) => {
      const items = previous.items.filter(
        (item) =>
          !item.done ||
          (scopeListId !== ALL_LISTS && item.listId !== scopeListId),
      )
      itemsRef.current = items
      return { ...previous, items }
    })
  }, [])

  return {
    items: state.items,
    messages: state.messages,
    lists: state.lists,
    activeListId: state.activeListId,
    send,
    addManualItem,
    createList,
    deleteList,
    setActiveList,
    toggleDone,
    removeItem,
    clearCompleted,
  }
}
