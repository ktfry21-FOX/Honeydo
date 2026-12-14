import type { ListDef } from './types'

export const ALL_LISTS = 'all'
export const GROCERY_LIST_ID = 'groceries'
export const TODO_LIST_ID = 'todos'

export const DEFAULT_LISTS: ListDef[] = [
  {
    id: GROCERY_LIST_ID,
    name: 'Groceries',
    kind: 'grocery',
    color: '#7fe0a5',
    builtIn: true,
    createdAt: 0,
  },
  {
    id: TODO_LIST_ID,
    name: 'To-dos',
    kind: 'task',
    color: '#ffc94a',
    builtIn: true,
    createdAt: 0,
  },
]

export const LIST_COLORS = ['#8fd8ff', '#d9b4ff', '#ffa8d5', '#7fe6d8', '#ffb57d', '#b9d98a']

export function findList(lists: ListDef[], id: string): ListDef | null {
  return lists.find((list) => list.id === id) ?? null
}

export function isBuiltInList(id: string): boolean {
  return id === GROCERY_LIST_ID || id === TODO_LIST_ID
}

export function makeListId(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 24)
  return `list-${slug || 'custom'}-${Math.random().toString(36).slice(2, 7)}`
}
