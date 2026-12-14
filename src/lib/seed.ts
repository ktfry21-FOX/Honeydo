import { daysFromNow, greetingFor, nextWeekday } from './dates'
import { GROCERY_LIST_ID, TODO_LIST_ID } from './lists'
import type { ChatMessage, ListItem } from './types'

function starter(
  title: string,
  kind: 'grocery' | 'task',
  extra: Partial<ListItem> = {},
): ListItem {
  return {
    id: `seed-${kind}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    title,
    kind,
    listId: kind === 'grocery' ? GROCERY_LIST_ID : TODO_LIST_ID,
    category: 'other',
    done: false,
    createdAt: Date.now(),
    ...extra,
  }
}

export function seedItems(now = new Date()): ListItem[] {
  return [
    starter('Pay the electricity bill', 'task', {
      due: daysFromNow(0, now),
      priority: 'high',
    }),
    starter('Call the dentist', 'task', { due: daysFromNow(1, now) }),
    starter('Pick up the dry cleaning', 'task', { due: nextWeekday(6, now) }),
    starter('Oat milk', 'grocery', { category: 'dairy', quantity: '2 cartons' }),
    starter('Free-range eggs', 'grocery', { category: 'dairy', quantity: '1 dozen' }),
    starter('Sourdough loaf', 'grocery', { category: 'bakery' }),
    starter('Baby spinach', 'grocery', { category: 'produce' }),
    starter('Avocados', 'grocery', { category: 'produce', quantity: '3' }),
    starter('Cold brew coffee', 'grocery', { category: 'drinks' }),
    starter('Greek yogurt', 'grocery', {
      category: 'dairy',
      done: true,
      completedAt: Date.now() - 1000 * 60 * 90,
    }),
    starter('Book the car service', 'task', {
      done: true,
      completedAt: Date.now() - 1000 * 60 * 150,
    }),
  ]
}

export function seedMessages(now = new Date()): ChatMessage[] {
  return [
    {
      id: 'welcome-butler',
      role: 'butler',
      text: `${greetingFor(now)}. I am HONEY DO, your personal concierge. I have prepared a small starter list for you. Tell me what you need — groceries, errands, or both — and consider it handled.`,
      at: Date.now() - 1000 * 60 * 2,
    },
  ]
}
