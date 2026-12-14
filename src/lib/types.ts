export type Kind = 'grocery' | 'task'

export interface ListDef {
  id: string
  name: string
  kind: Kind
  color: string
  builtIn: boolean
  createdAt: number
}

export type CategoryId =
  | 'produce'
  | 'dairy'
  | 'bakery'
  | 'meat'
  | 'pantry'
  | 'frozen'
  | 'drinks'
  | 'snacks'
  | 'household'
  | 'personal'
  | 'pet'
  | 'other'

export type Priority = 'high' | 'normal' | 'low'

export interface ListItem {
  id: string
  title: string
  kind: Kind
  listId: string
  category: CategoryId
  quantity?: string
  due?: string | null
  priority?: Priority
  done: boolean
  createdAt: number
  completedAt?: number | null
}

export interface ChatMessage {
  id: string
  role: 'user' | 'butler'
  text: string
  at: number
  tag?: string
}

export type ButlerIntent =
  | 'add'
  | 'complete'
  | 'remove'
  | 'query'
  | 'itemStatus'
  | 'clearDone'
  | 'help'
  | 'greet'
  | 'thanks'
  | 'unknown'

export interface ParsedItem {
  title: string
  kind: Kind
  listId: string
  category: CategoryId
  quantity?: string
  due?: string | null
  priority?: Priority
}

export interface ButlerOutcome {
  items: ListItem[]
  reply: string
  intent: ButlerIntent
  tag?: string
  addedGrocery: number
  addedTask: number
  completed: number
  removed: number
  cleared: number
}
