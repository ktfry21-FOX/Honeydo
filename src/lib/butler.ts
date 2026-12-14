import { CATEGORIES, findCategory, taskNounHit, taskVerbHit } from './categories'
import { addDays, dayDiff, startOfDay, toISO } from './dates'
import { ALL_LISTS, DEFAULT_LISTS, GROCERY_LIST_ID, TODO_LIST_ID } from './lists'
import type {
  ButlerIntent,
  ButlerOutcome,
  CategoryId,
  Kind,
  ListDef,
  ListItem,
  ParsedItem,
  Priority,
} from './types'

const WEEKDAYS = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
]

const PROTECTED_PHRASES = [
  'mac and cheese',
  'salt and pepper',
  'fish and chips',
  'bread and butter',
  'peanut butter and jelly',
  'chicken and rice',
  'cheese and crackers',
  'oil and vinegar',
  'sweet and sour',
  'biscuits and gravy',
  'half and half',
  'sausage and peppers',
  'ben and jerry',
]

const NUMBER_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
}

const UNIT_PATTERN =
  '(?:bottles?|cartons?|packs?|packets?|bags?|boxes?|box|cans?|jars?|bunch(?:es)?|loaves?|loaf|lbs?|pounds?|kilos?|kg|g|grams?|oz|ounces?|gallons?|lit(?:er|re)s?|ml|pints?|quarts?|dozen|pieces?|items?)'

const FILLER_ITEMS = new Set([
  'groceries',
  'grocery',
  'shopping',
  'list',
  'the list',
  'my list',
  'item',
  'items',
  'stuff',
  'things',
  'something',
  'anything',
  'tasks',
  'task',
  'to dos',
  'to-do',
  'todays list',
  'it',
  'them',
])

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `honeydo-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

function cap(value: string): string {
  if (!value) return value
  return value.charAt(0).toUpperCase() + value.slice(1)
}

function lowerFirst(value: string): string {
  if (!value) return value
  return value.charAt(0).toLowerCase() + value.slice(1)
}

function normalise(value: string): string {
  return value
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function titleKey(value: string): string {
  return normalise(value).replace(/^(the|a|an|some|my)\s+/, '')
}

function joinWords(items: string[]): string {
  const clean = items.filter(Boolean)
  if (clean.length === 0) return ''
  if (clean.length === 1) return clean[0]
  if (clean.length === 2) return `${clean[0]} and ${clean[1]}`
  return `${clean.slice(0, -1).join(', ')} and ${clean[clean.length - 1]}`
}

function summarise(items: string[], max: number): string {
  if (items.length <= max) return joinWords(items)
  const head = items.slice(0, max).join(', ')
  return `${head} and ${items.length - max} more`
}

function plural(count: number, singular: string, pluralWord = `${singular}s`): string {
  return count === 1 ? singular : pluralWord
}

function quote(value: string): string {
  return `"${value}"`
}

function isPluralNoun(title: string): boolean {
  const lastWord = title.trim().split(/\s+/).pop()?.toLowerCase() ?? ''
  return lastWord.endsWith('s') && !lastWord.endsWith('ss')
}

function beVerbFor(count: number, title: string, singular: string, plural: string): string {
  return count === 1 && !isPluralNoun(title) ? singular : plural
}

function spokenName(item: ListItem): string {
  return item.kind === 'task' ? quote(item.title) : lowerFirst(item.title)
}

function result(
  items: ListItem[],
  reply: string,
  intent: ButlerIntent,
  extra: Partial<ButlerOutcome> = {},
): ButlerOutcome {
  const base: ButlerOutcome = {
    items,
    reply,
    intent,
    addedGrocery: 0,
    addedTask: 0,
    completed: 0,
    removed: 0,
    cleared: 0,
    ...extra,
  }
  const bits: string[] = []
  if (base.addedGrocery) bits.push(`+${base.addedGrocery} ${plural(base.addedGrocery, 'grocery', 'groceries')}`)
  if (base.addedTask) bits.push(`+${base.addedTask} ${plural(base.addedTask, 'task')}`)
  if (base.completed) bits.push(`${base.completed} collected`)
  if (base.removed) bits.push(`${base.removed} removed`)
  if (base.cleared) bits.push(`${base.cleared} cleared`)
  if (!bits.length && (intent === 'add' || intent === 'complete')) bits.push('no change')
  return { ...base, tag: bits.length ? bits.join(' · ') : undefined }
}

function stripWake(input: string): string {
  let text = input.trim()
  text = text.replace(/^(?:hey|hi|hello|yo|okay|ok|alright)[,\s]+/i, '')
  text = text.replace(/^(?:there|honey\s*do|honey|butler)[,:\s]+/i, '')
  text = text.replace(/^please[,\s]+/i, '')
  return text
}

function stripPoliteness(input: string): string {
  return input
    .replace(/^(?:can|could|would|will)\s+you\s+(?:please\s+)?/i, '')
    .replace(/^(?:i\s+)?(?:want|need)\s+you\s+to\s+/i, '')
    .replace(/^please[,\s]+/i, '')
    .trim()
}

function stripListSuffix(input: string): string {
  return input
    .replace(
      /\s+(?:on|to|in|from)\s+(?:my|the)\s+(?:grocery|groceries|shopping|to.?do|task)?\s*list\b.*$/i,
      '',
    )
    .replace(/\s+(?:please|thanks|thank you)[.!?]*$/i, '')
    .replace(/\s+(?:as well|too)[.!?]*$/i, '')
    .trim()
}

function stripAddCommand(input: string): { content: string; force?: Kind } {
  const lower = normalise(input)
  let force: Kind | undefined
  if (/\b(remind me|to do list|task list|my tasks|errand)\b/.test(lower)) {
    force = 'task'
  } else if (/\b(grocer|grocery|groceries|shopping list|supermarket|store)\b/.test(lower)) {
    force = 'grocery'
  }

  let text = stripWake(input)
  text = stripPoliteness(text)

  text = text.replace(/^note to self[,:\s]+/i, '')
  text = text.replace(
    /^(?:please\s+)?(?:add|put|place|append|include|jot down|write down|note down)\s+(?:to|on|in)\s+(?:my|the)?\s*(?:grocery|groceries|shopping|to.?do|task)?\s*list[,:\s]+/i,
    '',
  )
  text = text.replace(
    /^(?:groceries|grocery list|shopping list|to.?do list|task list|tasks)\s*[:\-–—]\s*/i,
    '',
  )
  text = text.replace(
    /^(?:remind me to|don'?t forget to|remember to|make sure to)\s+/i,
    '',
  )
  text = text.replace(/^(?:i|we)\s+(?:have|need|want|'ve|got)\s+to\s+/i, '')
  text = text.replace(/^(?:i|we)\s+(?:need|want|would like|must|should)\s+(?:to\s+)?/i, '')
  text = text.replace(
    /^(?:please\s+)?(?:add|put|place|append|include|jot down|write down|note down)\s+/i,
    '',
  )
  if (force !== 'task') {
    text = text.replace(
      /^(?:please\s+)?(?:buy|get|grab|pick up|go to the store for)\s+/i,
      '',
    )
  }
  text = text.replace(
    /^(?:to|on|in)\s+(?:my|the)\s+(?:grocery|groceries|shopping|to.?do|task)?\s*list[,:\s]+/i,
    '',
  )
  text = text.replace(
    /^(?:my|the)\s+(?:grocery|groceries|shopping|to.?do|task)\s+list[,:\s]+/i,
    '',
  )
  text = text.replace(
    /^(?:please\s+)?(?:add|put|place|append|include|jot down|write down|note down)\s+/i,
    '',
  )

  text = stripListSuffix(text)
  return { content: text.trim(), force }
}

function splitItems(input: string): string[] {
  let text = input
  const placeholders: string[] = []
  PROTECTED_PHRASES.forEach((phrase, index) => {
    const token = `\u0000${index}\u0000`
    placeholders.push(phrase)
    text = text.replace(new RegExp(phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), token)
  })

  const chunks = text
    .split(/\s*(?:,|;|\+|&|\band\b|\bplus\b|\balso\b|\n)\s*/i)
    .map((chunk) =>
      chunk
        .replace(/\u0000(\d+)\u0000/g, (_, index: string) => placeholders[Number(index)] ?? '')
        .replace(/^(?:and|also|plus|then|some more|more)\s+/i, '')
        .replace(/^[-–—:;\s]+/, '')
        .replace(/[.!?]+$/, '')
        .trim(),
    )
    .filter(Boolean)

  return chunks
}

function cleanGroceryTitle(input: string): string {
  let title = input.replace(/\s+/g, ' ').trim()
  title = title.replace(/^[-–—:;,\s]+/, '').replace(/[-–—:;,\s]+$/, '')
  title = title.replace(/^(?:the|a|an|some|my)\s+/i, '')
  title = title.replace(/\s+(?:please|thanks|thank you)[.!?]*$/i, '')
  title = stripListSuffix(title)
  return cap(title)
}

function cleanTaskTitle(input: string): string {
  let title = input.replace(/\s+/g, ' ').trim()
  title = title.replace(/^[-–—:;,\s]+/, '').replace(/[-–—:;,\s]+$/, '')
  title = title.replace(/^(?:to|that)\s+/i, '')
  title = title.replace(/\s+(?:please|thanks|thank you)[.!?]*$/i, '')
  title = title.replace(/\s+(?:at the latest|as soon as possible|asap|when you can|if you can)\s*$/i, '')
  title = title.replace(/\s+(?:morning|afternoon|evening)$/i, '')
  title = stripListSuffix(title)
  title = title.replace(/\s+(?:on|by|before|for)$/i, '')
  return cap(title)
}

function parseQuantity(input: string): { quantity?: string; rest: string } {
  let text = input.trim()

  let match = text.match(/^(?:a\s+)?couple\s+(?:of\s+)?(.+)$/i)
  if (match) return { quantity: '2', rest: match[1] }

  match = text.match(/^a\s+few\s+(?:of\s+)?(.+)$/i)
  if (match) return { quantity: 'a few', rest: match[1] }

  match = text.match(/^half\s+(?:a\s+)?dozen\s+(.+)$/i)
  if (match) return { quantity: '6', rest: match[1] }

  match = text.match(/^(?:a\s+)?dozen\s+(.+)$/i)
  if (match) return { quantity: '12', rest: match[1] }

  match = text.match(/^half\s+(?:a\s+)?(gallon|pound|kilo|liter|litre|dozen)\s+(?:of\s+)?(.+)$/i)
  if (match) {
    const short: Record<string, string> = {
      gallon: 'gal',
      pound: 'lb',
      kilo: 'kg',
      liter: 'L',
      litre: 'L',
    }
    const unit = short[match[1].toLowerCase()] ?? match[1].toLowerCase()
    return { quantity: `½ ${unit}`, rest: match[2] }
  }

  match = text.match(/^half\s+(?:an?\s+)?(.+)$/i)
  if (match) return { quantity: '½', rest: match[1] }

  const numeric = new RegExp(
    `^(\\d+(?:\\.\\d+)?)\\s*(?:x\\s+)?(${UNIT_PATTERN})?\\s+(?:of\\s+)?(.+)$`,
    'i',
  )
  match = text.match(numeric)
  if (match) {
    const amount = match[1]
    const unit = match[2]?.toLowerCase()
    if (unit === 'dozen') {
      return { quantity: `${Number(amount) * 12}`, rest: match[3] }
    }
    return { quantity: unit ? `${amount} ${unit}` : amount, rest: match[3] }
  }

  const wordUnit = new RegExp(
    `^(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\\s+(${UNIT_PATTERN})\\s+(?:of\\s+)?(.+)$`,
    'i',
  )
  match = text.match(wordUnit)
  if (match) {
    const num = NUMBER_WORDS[match[1].toLowerCase()] ?? 2
    const unit = match[2].toLowerCase()
    if (unit === 'dozen') return { quantity: `${num * 12}`, rest: match[3] }
    return { quantity: `${num} ${unit}`, rest: match[3] }
  }

  match = text.match(/^(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+(.+)$/i)
  if (match) {
    return { quantity: `${NUMBER_WORDS[match[1].toLowerCase()]}`, rest: match[2] }
  }

  match = text.match(/^(a|an|some)\s+(.+)$/i)
  if (match) return { rest: match[2] }

  return { rest: text }
}

function extractDue(input: string, now: Date): { due: string | null; text: string } {
  const text = input
  const patterns: Array<{ pattern: RegExp; due: () => string }> = [
    {
      pattern: /\b(?:day after tomorrow)\b/i,
      due: () => toISO(addDays(startOfDay(now), 2)),
    },
    {
      pattern: /\b(?:by|before|on|due)?\s*today\b/i,
      due: () => toISO(startOfDay(now)),
    },
    {
      pattern: /\b(?:by|before|on|due)?\s*tonight\b/i,
      due: () => toISO(startOfDay(now)),
    },
    {
      pattern: /\b(?:by|before|on|due)?\s*(?:this morning|this afternoon|this evening)\b/i,
      due: () => toISO(startOfDay(now)),
    },
    {
      pattern: /\b(?:by|before|on|due)?\s*tomorrow\b/i,
      due: () => toISO(addDays(startOfDay(now), 1)),
    },
    {
      pattern: /\b(?:by|before|on|due)?\s*next week\b/i,
      due: () => toISO(addDays(startOfDay(now), 7)),
    },
    {
      pattern: /\b(?:by|before|on|due)?\s*(?:this weekend|the weekend)\b/i,
      due: () => {
        const base = startOfDay(now)
        let diff = (6 - base.getDay() + 7) % 7
        if (diff === 0 && base.getDay() === 0) diff = 0
        return toISO(addDays(base, diff))
      },
    },
    {
      pattern: /\bin\s+(\d+)\s+days?\b/i,
      due: () => {
        const found = text.match(/\bin\s+(\d+)\s+days?\b/i)
        return toISO(addDays(startOfDay(now), Number(found?.[1] ?? 1)))
      },
    },
    {
      pattern: /\bin\s+(\d+)\s+weeks?\b/i,
      due: () => {
        const found = text.match(/\bin\s+(\d+)\s+weeks?\b/i)
        return toISO(addDays(startOfDay(now), Number(found?.[1] ?? 1) * 7))
      },
    },
    {
      pattern: /\b(?:by|before|on|due)?\s*next\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i,
      due: () => {
        const found = text.match(
          /\bnext\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i,
        )
        const target = WEEKDAYS.indexOf(found?.[1]?.toLowerCase() ?? '')
        let diff = (target - startOfDay(now).getDay() + 7) % 7
        if (diff === 0) diff = 7
        return toISO(addDays(startOfDay(now), diff + 7))
      },
    },
    {
      pattern: /\b(?:by|before|on|due)?\s*(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i,
      due: () => {
        const found = text.match(
          /\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i,
        )
        const target = WEEKDAYS.indexOf(found?.[1]?.toLowerCase() ?? '')
        let diff = (target - startOfDay(now).getDay() + 7) % 7
        if (diff === 0) diff = 7
        return toISO(addDays(startOfDay(now), diff))
      },
    },
  ]

  for (const entry of patterns) {
    const match = text.match(entry.pattern)
    if (match) {
      const due = entry.due()
      return {
        due,
        text: text.replace(match[0], ' ').replace(/\s+/g, ' ').trim(),
      }
    }
  }
  return { due: null, text }
}

function extractPriority(input: string): { priority: Priority; text: string } {
  const high = /\b(urgent|asap|high priority|important|critical|top priority|must do|as soon as possible)\b/i
  const low = /\b(low priority|no rush|whenever|eventually|someday)\b/i
  if (high.test(input)) {
    return { priority: 'high', text: input.replace(high, ' ').replace(/\s+/g, ' ').trim() }
  }
  if (low.test(input)) {
    return { priority: 'low', text: input.replace(low, ' ').replace(/\s+/g, ' ').trim() }
  }
  return { priority: 'normal', text: input }
}

function classifyItem(chunk: string, force?: Kind): Kind {
  if (force) return force
  const category = findCategory(chunk)
  if (category) return 'grocery'
  if (taskVerbHit(chunk) || taskNounHit(chunk)) return 'task'
  return 'grocery'
}

function duePhrase(iso: string | null, now: Date): string {
  if (!iso) return ''
  const diff = dayDiff(iso, now)
  if (diff === 0) return 'today'
  if (diff === 1) return 'tomorrow'
  if (diff === -1) return 'yesterday'
  const date = new Date(`${iso}T12:00:00`)
  if (diff > 1 && diff < 7) {
    return date.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase()
  }
  return `on ${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
}

function categoryLabel(category: CategoryId): string {
  return CATEGORIES.find((entry) => entry.id === category)?.label ?? 'Everything Else'
}

function listPossessive(list: ListDef): string {
  if (list.id === GROCERY_LIST_ID) return 'your grocery list'
  if (list.id === TODO_LIST_ID) return 'your to-do list'
  return `your ${list.name} list`
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function extractCustomListMention(
  input: string,
  lists: ListDef[],
): { list: ListDef; cleaned: string } | null {
  const customLists = lists
    .filter((list) => !list.builtIn && list.name.trim())
    .sort((a, b) => b.name.length - a.name.length)

  for (const list of customLists) {
    const name = escapeRegExp(list.name.trim())
    const patterns = [
      new RegExp(`\\s*(?:,|on|to|in|for)?\\s*(?:my|the)\\s+${name}\\s+list\\b[:\\s]*`, 'i'),
      new RegExp(`\\s*(?:,|on|to|in|for)\\s+(?:my|the)\\s+${name}\\b[:\\s]*`, 'i'),
      new RegExp(`\\s*${name}\\s+list\\b[:\\s]*`, 'i'),
    ]
    for (const pattern of patterns) {
      const match = input.match(pattern)
      if (match) {
        return {
          list,
          cleaned: input
            .replace(match[0], ' ')
            .replace(/\s+/g, ' ')
            .replace(/\s+(?:to|on|in|for|from)$/i, '')
            .trim(),
        }
      }
    }
  }
  return null
}

function resolveQueryScope(
  text: string,
  lists: ListDef[],
  activeListId: string,
): string {
  const mention = extractCustomListMention(text, lists)
  if (mention) return mention.list.id
  if (/\b(grocer|grocery|groceries|shopping|supermarket|store)\b/i.test(text)) {
    return GROCERY_LIST_ID
  }
  if (/\b(to.?do|task|errand)\b/i.test(text)) return TODO_LIST_ID
  if (activeListId !== ALL_LISTS && lists.some((list) => list.id === activeListId)) {
    return activeListId
  }
  return ALL_LISTS
}

function addItems(
  items: ListItem[],
  parsed: ParsedItem[],
  now: Date,
  lists: ListDef[],
): ButlerOutcome {
  const existingKeys = new Set(
    items.filter((item) => !item.done).map((item) => `${item.listId}:${titleKey(item.title)}`),
  )
  const seen = new Set<string>()
  const created: ParsedItem[] = []
  const duplicates: ParsedItem[] = []

  for (const candidate of parsed) {
    if (!candidate.title) continue
    const key = `${candidate.listId}:${titleKey(candidate.title)}`
    if (FILLER_ITEMS.has(titleKey(candidate.title))) continue
    if (existingKeys.has(key) || seen.has(key)) {
      duplicates.push(candidate)
      continue
    }
    seen.add(key)
    created.push(candidate)
  }

  const duplicateLists = duplicates
    .map((duplicate) => lists.find((list) => list.id === duplicate.listId))
    .filter((list): list is ListDef => Boolean(list))
    .filter(
      (list, index, all) => all.findIndex((entry) => entry.id === list.id) === index,
    )
  const duplicatePlace =
    duplicateLists.length === 1 ? listPossessive(duplicateLists[0]) : 'your lists'

  const stamp = now.getTime()
  const createdItems: ListItem[] = created.map((candidate) => ({
    id: makeId(),
    title: candidate.title,
    kind: candidate.kind,
    listId: candidate.listId,
    category: candidate.category,
    quantity: candidate.quantity,
    due: candidate.due ?? null,
    priority: candidate.priority ?? 'normal',
    done: false,
    createdAt: stamp,
    completedAt: null,
  }))

  const next = [...createdItems, ...items]
  const duplicateNames = duplicates.map((duplicate) =>
    duplicate.kind === 'task' ? quote(duplicate.title) : lowerFirst(duplicate.title),
  )

  if (!createdItems.length) {
    if (duplicates.length) {
      return result(
        next,
        `${cap(joinWords(duplicateNames))} ${beVerbFor(duplicates.length, duplicates[0].title, 'is', 'are')} already on ${duplicatePlace}. I didn't add ${duplicates.length === 1 ? 'a second' : 'duplicates'}.`,
        'add',
      )
    }
    return result(
      next,
      'I am not sure what to add. Try "add milk and eggs" or "remind me to call the dentist".',
      'unknown',
    )
  }

  const groups = lists
    .map((list) => ({
      list,
      items: createdItems.filter((item) => item.listId === list.id),
    }))
    .filter((group) => group.items.length > 0)
  const groceries = groups.find((group) => group.list.id === GROCERY_LIST_ID)?.items ?? []
  const tasks = groups.find((group) => group.list.id === TODO_LIST_ID)?.items ?? []
  const customGroups = groups.filter((group) => !group.list.builtIn)
  const sentences: string[] = []
  const opener =
    groups.length > 1
      ? 'Consider it done.'
      : groups[0]?.list.id === TODO_LIST_ID
        ? 'Very good.'
        : 'With pleasure.'

  if (groceries.length) {
    if (groceries.length === 1) {
      sentences.push(`I've added ${lowerFirst(groceries[0].title)} to your grocery list.`)
      if (groceries[0].category !== 'other') {
        sentences.push(`It's filed under ${categoryLabel(groceries[0].category)}.`)
      }
    } else {
      const names = joinWords(groceries.map((item) => lowerFirst(item.title)))
      sentences.push(`I've added ${names} to your grocery list.`)
      const categories = Array.from(
        new Set(groceries.map((item) => item.category).filter((category) => category !== 'other')),
      ).map(categoryLabel)
      if (categories.length === 1) sentences.push(`They are filed under ${categories[0]}.`)
      else if (categories.length > 1) sentences.push(`Filed under ${joinWords(categories)}.`)
    }
  }

  if (tasks.length) {
    if (tasks.length === 1) {
      const task = tasks[0]
      const details: string[] = []
      if (task.due) details.push(`due ${duePhrase(task.due, now)}`)
      if (task.priority === 'high') details.push('marked urgent')
      sentences.push(
        `I've noted ${quote(task.title)}${details.length ? `, ${joinWords(details)}` : ''}.`,
      )
    } else {
      sentences.push(`I've noted ${tasks.length} tasks: ${joinWords(tasks.map((task) => quote(task.title)))}.`)
    }
  }

  for (const group of customGroups) {
    if (group.items.length === 1) {
      const item = group.items[0]
      const details: string[] = []
      if (group.list.kind === 'task' && item.due) {
        details.push(`due ${duePhrase(item.due, now)}`)
      }
      if (group.list.kind === 'task' && item.priority === 'high') {
        details.push('marked urgent')
      }
      const name =
        group.list.kind === 'task' ? quote(item.title) : lowerFirst(item.title)
      sentences.push(
        `I've added ${name} to ${group.list.name}${details.length ? `, ${joinWords(details)}` : ''}.`,
      )
    } else {
      const names =
        group.list.kind === 'task'
          ? group.items.map((item) => quote(item.title))
          : group.items.map((item) => lowerFirst(item.title))
      sentences.push(
        `I've added ${group.items.length} items to ${group.list.name}: ${joinWords(names)}.`,
      )
    }
  }

  if (duplicates.length) {
    sentences.push(
      `${cap(joinWords(duplicateNames))} ${beVerbFor(duplicates.length, duplicates[0].title, 'was', 'were')} already there, so I left ${duplicates.length === 1 ? 'it' : 'them'}.`,
    )
  }

  return result(next, `${opener} ${sentences.join(' ')}`.trim(), 'add', {
    addedGrocery: createdItems.filter((item) => item.kind === 'grocery').length,
    addedTask: createdItems.filter((item) => item.kind === 'task').length,
  })
}

function parseAddContent(
  content: string,
  force: Kind | undefined,
  now: Date,
  targetList: ListDef | null,
): ParsedItem[] {
  const chunks = splitItems(content)
  const parsed: ParsedItem[] = []

  for (const chunk of chunks) {
    let working = chunk
      .replace(/^(?:and|also|plus|then|some more|more)\s+/i, '')
      .replace(/^[-–—:;\s]+/, '')
      .trim()
    if (!working) continue

    const kind = targetList ? targetList.kind : classifyItem(working, force)
    const listId =
      targetList?.id ?? (kind === 'grocery' ? GROCERY_LIST_ID : TODO_LIST_ID)

    if (kind === 'task') {
      const dueResult = extractDue(working, now)
      const priorityResult = extractPriority(dueResult.text)
      let title = cleanTaskTitle(priorityResult.text)
      if (!title) title = cleanTaskTitle(working)
      if (title && titleKey(title).length > 1) {
        parsed.push({
          title,
          kind: 'task',
          listId,
          category: 'other',
          due: dueResult.due,
          priority: priorityResult.priority,
        })
      }
    } else {
      const quantityResult = parseQuantity(working)
      const title = cleanGroceryTitle(quantityResult.rest)
      if (title && titleKey(title).length > 1) {
        parsed.push({
          title,
          kind: 'grocery',
          listId,
          category: findCategory(title) ?? findCategory(working) ?? 'other',
          quantity: quantityResult.quantity,
        })
      }
    }
  }

  return parsed
}

function removePreamble(input: string): string {
  let text = stripWake(input)
  text = stripPoliteness(text)
  return text.trim()
}

function isGreeting(text: string): boolean {
  const cleaned = text.replace(/[.!?]+$/, '').trim()
  return /^(?:hi|hey|hello|yo|hiya|good (?:morning|afternoon|evening|day)|how are you|how are you doing)(?:\s+(?:there|honey|honey do|butler))?$/i.test(
    cleaned,
  )
}

function isThanks(text: string): boolean {
  const cleaned = text.replace(/[.!?]+$/, '').trim()
  return /^(?:thanks|thank you|thanks a lot|thank you so much|cheers|much appreciated|nice|great|perfect|lovely|cancel that|never mind|nevermind|stop|that's all)$/i.test(
    cleaned,
  )
}

function isHelp(text: string): boolean {
  return /\b(what can you do|how (?:do|does) (?:you|this) work|what do you do|help me|commands|instructions|how do i use)\b/i.test(
    text,
  )
}

function isClearDone(text: string): boolean {
  return /\b(?:clear|remove|delete|empty|wipe)\b.*\b(?:done|completed|collected|finished|checked)\b/i.test(
    text,
  )
}

function isCompleteIntent(text: string): boolean {
  if (/^(?:add|put|note|jot|remind|remember)\b/i.test(text)) return false
  return (
    /\b(?:mark|tick|check)\b.+\b(?:done|off|complete|completed|collected|bought|finished|got)\b/i.test(
      text,
    ) ||
    /^(?:i(?:'m| am)?\s+)?(?:done|finished|completed)\s+with\b/i.test(text) ||
    /^i(?:'ve| have|'m| am)?\s+(?:already\s+)?(?:got|bought|picked up|collected|finished|completed)\b(?!\s+to\b)/i.test(text) ||
    /^(?:got|bought|picked up|collected|finished|completed)\s+/i.test(text) ||
    /^check\s+off\b/i.test(text)
  )
}

function isRemoveIntent(text: string): boolean {
  if (/don'?t forget/i.test(text)) return false
  if (/^(?:add|put|note|jot|remind|remember)\b/i.test(text)) return false
  return /\b(?:remove|delete|erase|forget)\b|\btake\b.+\boff\b/i.test(text)
}

function isStatusIntent(text: string): boolean {
  return (
    /^(?:do|did)\s+i\s+(?:have|got|get|buy|add|need|still need)\b/i.test(text) ||
    /^have\s+i\s+got\b/i.test(text) ||
    /^is\s+there\b/i.test(text) ||
    /^are\s+there\b/i.test(text) ||
    /^is\s+.+\s+on\s+(?:my|the)\s+(?:list|fridge|pantry)\b/i.test(text) ||
    /^where(?:'s| is)\b.+\b(?:list|fridge|pantry)\b/i.test(text) ||
    /^am\s+i\s+(?:out of|missing)\b/i.test(text)
  )
}

function isQueryIntent(text: string): boolean {
  return (
    /what(?:'s|s| is)?\s+(?:on|in)\s+(?:my|the)\s+(?:list|grocery|shopping|to.?do|task|fridge|pantry)/i.test(
      text,
    ) ||
    /what\s+(?:do|should)\s+i\s+(?:need|have|buy|get|still need)\b/i.test(text) ||
    /what(?:'s|s| is)\s+(?:left|remaining|next|due)\b/i.test(text) ||
    /^(?:can|could|would|will|may)\s+(?:i|you|we)\s+(?:please\s+)?(?:see|view|read|show|display|list|give|have)\b.*\b(?:list|grocer|shopping|tasks?|to.?do|errand|it|that)\b/i.test(
      text,
    ) ||
    /^(?:can|could|would)\s+i\s+(?:see|view|read|check)\s+(?:it|that)\b/i.test(text) ||
    /^(?:i(?:'d| would)?\s+(?:like|want)\s+to|let me)\s+(?:see|view|read|check)\b/i.test(
      text,
    ) ||
    /^(?:show|read|display|view|open|pull up)\b.*\b(?:list|items|groceries|tasks?|to.?dos?)\b/i.test(
      text,
    ) ||
    /^(?:read|show|tell|list)\b.*\b(?:list|items|groceries|tasks?|to.?dos?)\b/i.test(text) ||
    /^(?:show|read)\s+me\b/i.test(text) ||
    /^(?:how many|how much)\b.*\b(?:items?|things?|left|tasks?|groceries)\b/i.test(text) ||
    /^(?:anything)\b.*\b(?:left|on my list)\b/i.test(text) ||
    /^(?:my|the)\s+(?:grocer|grocery|shopping|to.?do|task)?\s*list\b/i.test(text)
  )
}

function stripCompleteTargets(input: string): string {
  let text = removePreamble(input)
  text = text.replace(/^(?:please\s+)?(?:mark|tick|check)\s+/i, '')
  text = text.replace(/^off\s+/i, '')
  text = text.replace(/^(?:i(?:'m| am)?\s+)?(?:already\s+)?(?:done\s+with|finished\s+with)\s+/i, '')
  text = text.replace(
    /^i(?:'ve| have)?\s+(?:already\s+)?(?:got|bought|picked up|collected|finished|completed)\s+/i,
    '',
  )
  text = text.replace(/^(?:done\s+with|finished\s+with)\s+/i, '')
  text = text.replace(/^(?:got|bought|picked up|collected|finished|completed)\s+/i, '')
  text = text.replace(
    /\s+(?:from|off|on)\s+(?:my|the)\s+(?:list|to.?do list|task list|grocery list)\b/gi,
    '',
  )
  text = text.replace(/\s+(?:as\s+)?(?:done|off|complete|completed|collected|finished|bought|got)\b/gi, ' ')
  text = text.replace(/\s+(?:please|thanks|thank you)[.!?]*$/i, '')
  return text.replace(/[.!?]+$/, '').replace(/\s+/g, ' ').trim()
}

function stripRemoveTargets(input: string): string {
  let text = removePreamble(input)
  text = text.replace(/^(?:please\s+)?(?:remove|delete|erase|forget)\s+/i, '')
  text = text.replace(/^take\s+/i, '')
  text = text.replace(/\s+off\s+(?:my|the)\s+(?:list|to.?do list|task list|grocery list)\b/i, '')
  text = text.replace(
    /\s+(?:from|off|on)\s+(?:my|the)\s+(?:list|to.?do list|task list|grocery list)\b/gi,
    '',
  )
  text = text.replace(/\s+(?:please|thanks)[.!?]*$/i, '')
  return text.replace(/[.!?]+$/, '').replace(/\s+/g, ' ').trim()
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  if (!a.length) return b.length
  if (!b.length) return a.length
  const previous = new Array<number>(b.length + 1)
  for (let i = 0; i <= b.length; i += 1) previous[i] = i
  for (let i = 1; i <= a.length; i += 1) {
    let diagonal = previous[0]
    previous[0] = i
    for (let j = 1; j <= b.length; j += 1) {
      const temp = previous[j]
      previous[j] = Math.min(
        previous[j] + 1,
        previous[j - 1] + 1,
        diagonal + (a[i - 1] === b[j - 1] ? 0 : 1),
      )
      diagonal = temp
    }
  }
  return previous[b.length]
}

function overlapScore(a: string, b: string): number {
  const first = a.split(' ').filter(Boolean)
  const second = new Set(b.split(' ').filter(Boolean))
  if (!first.length || !second.size) return 0
  let hits = 0
  for (const word of first) {
    if (second.has(word)) hits += 1
  }
  return hits / Math.max(first.length, second.size)
}

function findBestMatch(target: string, items: ListItem[]): ListItem | null {
  const needle = titleKey(target)
  if (!needle) return null
  let best: { item: ListItem; score: number } | null = null

  for (const item of items) {
    const haystack = titleKey(item.title)
    let score = 0
    if (haystack === needle) score = 6
    else if (needle.length >= 3 && haystack.includes(needle)) score = 4
    else if (haystack.length >= 3 && needle.includes(haystack)) score = 3.5
    else if (needle.length > 3 && haystack.length > 3 && levenshtein(needle, haystack) <= 2) {
      score = 3
    } else {
      const overlap = overlapScore(needle, haystack)
      if (overlap >= 0.5) score = 2 + overlap
    }
    if (item.done) score -= 0.2
    if (!best || score > best.score) best = { item, score }
  }

  return best && best.score >= 2.4 ? best.item : null
}

function completeHandler(text: string, items: ListItem[], now: Date): ButlerOutcome {
  const raw = stripCompleteTargets(text)
  const targets = splitItems(raw)

  if (!targets.length) {
    return result(items, 'Tell me which item to check off, and I will take care of it.', 'complete')
  }

  if (targets.some((target) => /^(?:all|everything|the whole list|the entire list|all of it)$/i.test(target))) {
    const open = items.filter((item) => !item.done)
    if (!open.length) {
      return result(items, 'Everything is already collected. The list is beautifully clear.', 'complete')
    }
    const stamp = now.getTime()
    const next = items.map((item) =>
      item.done ? item : { ...item, done: true, completedAt: stamp },
    )
    return result(next, `Splendid. All ${open.length} ${plural(open.length, 'item')} are checked off. Beautifully done.`, 'complete', {
      completed: open.length,
    })
  }

  const matched: ListItem[] = []
  const already: ListItem[] = []
  const missing: string[] = []
  const used = new Set<string>()

  for (const target of targets) {
    const found = findBestMatch(target, items)
    if (!found) {
      missing.push(target.replace(/^(?:the|my)\s+/i, ''))
    } else if (found.done) {
      if (!used.has(found.id)) {
        already.push(found)
        used.add(found.id)
      }
    } else if (!used.has(found.id)) {
      matched.push(found)
      used.add(found.id)
    }
  }

  const stamp = now.getTime()
  const next = items.map((item) =>
    matched.some((entry) => entry.id === item.id)
      ? { ...item, done: true, completedAt: stamp }
      : item,
  )
  const remaining = next.filter((item) => !item.done).length
  const sentences: string[] = []

  if (matched.length) {
    const allGrocery = matched.every((item) => item.kind === 'grocery')
    const allTask = matched.every((item) => item.kind === 'task')
    const verb = allGrocery ? 'collected' : allTask ? 'completed' : 'handled'
    const names = joinWords(matched.map(spokenName))
    sentences.push(`${cap(names)} ${beVerbFor(matched.length, matched[0].title, 'is', 'are')} ${verb}.`)
    if (remaining === 0) sentences.push('That is the entire list — beautifully done.')
    else sentences.push(`${remaining} ${plural(remaining, 'item')} to go.`)
  }

  if (already.length) {
    const names = joinWords(already.map(spokenName))
    sentences.push(
      `${cap(names)} ${beVerbFor(already.length, already[0].title, 'was', 'were')} already collected.`,
    )
  }

  if (missing.length) {
    sentences.push(
      missing.length === 1
        ? `I couldn't find ${lowerFirst(missing[0])} on your list.`
        : `I couldn't find ${joinWords(missing.map(lowerFirst))} on your list.`,
    )
  }

  const reply = sentences.length
    ? `${matched.length || already.length ? 'Splendid. ' : ''}${sentences.join(' ')}`
    : 'I could not match that to anything on your list. Nothing was changed.'

  return result(next, reply, 'complete', { completed: matched.length })
}

function removeHandler(text: string, items: ListItem[]): ButlerOutcome {
  const raw = stripRemoveTargets(text)
  const targets = splitItems(raw)
  if (!targets.length) {
    return result(items, 'Tell me which item to remove, and I will take it off the list.', 'remove')
  }

  const matched: ListItem[] = []
  const missing: string[] = []
  const used = new Set<string>()

  for (const target of targets) {
    const found = findBestMatch(target, items)
    if (!found) missing.push(target.replace(/^(?:the|my)\s+/i, ''))
    else if (!used.has(found.id)) {
      matched.push(found)
      used.add(found.id)
    }
  }

  if (!matched.length) {
    return result(
      items,
      `I couldn't find ${joinWords(missing.map(lowerFirst))} on your list. Nothing was removed.`,
      'remove',
    )
  }

  const next = items.filter((item) => !matched.some((entry) => entry.id === item.id))
  const remaining = next.filter((item) => !item.done).length
  const names = joinWords(matched.map(spokenName))
  let reply = `Very good. I've removed ${names} from your list. ${remaining} ${plural(remaining, 'item')} ${remaining === 1 ? 'remains' : 'remain'}.`
  if (remaining === 0) reply = `Very good. I've removed ${names}. Your list is now clear.`
  if (missing.length) reply += ` I couldn't find ${joinWords(missing.map(lowerFirst))}.`

  return result(next, reply, 'remove', { removed: matched.length })
}

function itemStatusHandler(
  text: string,
  items: ListItem[],
  lists: ListDef[],
): ButlerOutcome {
  let raw = removePreamble(text)
  raw = raw.replace(/^(?:do|did)\s+i\s+(?:have|got|get|buy|add|need|still need)\s+/i, '')
  raw = raw.replace(/^have\s+i\s+got\s+/i, '')
  raw = raw.replace(/^(?:is|are)\s+there\s+/i, '')
  raw = raw.replace(/^is\s+/i, '')
  raw = raw.replace(/^am\s+i\s+(?:out of|missing)\s+/i, '')
  raw = raw.replace(/\s+(?:on|in)\s+(?:my|the)\s+(?:list|fridge|pantry)\b.*$/i, '')
  raw = raw.replace(/\s+on\s+my\s+list\b.*$/i, '')
  raw = raw.replace(/[?.!]+$/, '')

  const targets = splitItems(raw).filter(Boolean)
  if (!targets.length) {
    return queryHandler(ALL_LISTS, items, lists)
  }

  const clauses = targets.map((target) => {
    const found = findBestMatch(target, items)
    if (!found) return `I don't see ${lowerFirst(target.replace(/^(?:the|my)\s+/i, ''))} on your list`
    const sourceList = lists.find((list) => list.id === found.listId)
    const source = sourceList ? listPossessive(sourceList) : 'your list'
    if (found.done) {
      return `${lowerFirst(found.title)} ${beVerbFor(1, found.title, 'is', 'are')} already ${found.kind === 'grocery' ? 'collected' : 'completed'}`
    }
    return `${lowerFirst(found.title)} ${beVerbFor(1, found.title, 'is', 'are')} on ${source}`
  })

  if (clauses.length === 1) {
    const clause = clauses[0]
    if (clause.startsWith('I don')) return result(items, `${clause}.`, 'itemStatus')
    return result(items, `Yes — ${clause}.`, 'itemStatus')
  }
  return result(items, `Let me see. ${cap(joinWords(clauses))}.`, 'itemStatus')
}

function queryHandler(scopeId: string, items: ListItem[], lists: ListDef[]): ButlerOutcome {
  const open = items.filter((item) => !item.done)
  const list = lists.find((entry) => entry.id === scopeId) ?? null

  if (list) {
    const scoped = open.filter((item) => item.listId === list.id)
    if (!scoped.length) {
      if (list.id === GROCERY_LIST_ID) {
        return result(items, 'Your grocery list is clear. Nothing to gather.', 'query')
      }
      if (list.id === TODO_LIST_ID) {
        return result(items, 'You have no tasks left. Everything is handled.', 'query')
      }
      return result(items, `${list.name} is clear. Nothing on it yet.`, 'query')
    }

    const ordered = [...scoped].sort((a, b) => {
      if (list.kind === 'task') {
        return String(a.due ?? '9999').localeCompare(String(b.due ?? '9999'))
      }
      const order =
        CATEGORIES.findIndex((category) => category.id === a.category) -
        CATEGORIES.findIndex((category) => category.id === b.category)
      return order || a.title.localeCompare(b.title)
    })
    const names = summarise(ordered.map((item) => lowerFirst(item.title)), 6)

    if (list.id === GROCERY_LIST_ID) {
      return result(
        items,
        `Your grocery list has ${scoped.length} ${plural(scoped.length, 'item')}: ${names}.`,
        'query',
      )
    }
    if (list.id === TODO_LIST_ID) {
      return result(
        items,
        `You have ${scoped.length} ${plural(scoped.length, 'task')}: ${names}.`,
        'query',
      )
    }
    return result(
      items,
      `${list.name} has ${scoped.length} open ${plural(scoped.length, 'item')}: ${names}.`,
      'query',
    )
  }

  if (!open.length) {
    return result(items, 'Your list is clear. Nothing to gather and nothing to chase. Enjoy the quiet.', 'query')
  }

  const groceries = open
    .filter((item) => item.listId === GROCERY_LIST_ID)
    .sort((a, b) => {
      const order = CATEGORIES.findIndex((category) => category.id === a.category) -
        CATEGORIES.findIndex((category) => category.id === b.category)
      return order || a.title.localeCompare(b.title)
    })
  const todos = open
    .filter((item) => item.listId === TODO_LIST_ID)
    .sort((a, b) => String(a.due ?? '9999').localeCompare(String(b.due ?? '9999')))
  const customSummaries = lists
    .filter((entry) => !entry.builtIn)
    .map((entry) => ({
      list: entry,
      count: open.filter((item) => item.listId === entry.id).length,
    }))
    .filter((entry) => entry.count > 0)

  const parts: string[] = []
  if (groceries.length) {
    parts.push(`Groceries: ${summarise(groceries.map((item) => lowerFirst(item.title)), 6)}`)
  }
  if (todos.length) {
    parts.push(`To-dos: ${summarise(todos.map((item) => lowerFirst(item.title)), 5)}`)
  }
  if (customSummaries.length) {
    const shown = customSummaries
      .slice(0, 3)
      .map((entry) => `${entry.list.name} (${entry.count})`)
    const extra =
      customSummaries.length > 3 ? ` and ${customSummaries.length - 3} more` : ''
    parts.push(`Other lists: ${joinWords(shown)}${extra}`)
  }
  const intro = `You have ${open.length} ${plural(open.length, 'item')} open.`
  return result(items, `${intro} ${parts.join('. ')}.`, 'query')
}

function greetingHandler(items: ListItem[], now: Date): ButlerOutcome {
  const hour = now.getHours()
  const part = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const open = items.filter((item) => !item.done).length
  if (!open) {
    return result(items, `${part}. Your list is clear. What can I get for you?`, 'greet')
  }
  return result(
    items,
    `${part}. You have ${open} ${plural(open, 'item')} open. What shall I add?`,
    'greet',
  )
}

export function handleUtterance(
  input: string,
  items: ListItem[],
  lists: ListDef[] = DEFAULT_LISTS,
  activeListId = ALL_LISTS,
  now = new Date(),
): ButlerOutcome {
  const text = input.trim()
  if (!text) {
    return result(items, 'I am listening. Tell me what you need.', 'unknown')
  }

  const cleaned = text
    .replace(/\s+/g, ' ')
    .replace(/\bgrocceries\b/gi, 'groceries')
    .replace(/\bgroccery\b/gi, 'grocery')

  if (isGreeting(cleaned)) return greetingHandler(items, now)
  if (isThanks(cleaned)) {
    return result(items, 'Always a pleasure. I am here when you need me.', 'thanks')
  }
  if (isHelp(cleaned)) {
    return result(
      items,
      'Of course. Try "add milk and eggs", "add milk to my grocery list", "remind me to call the dentist tomorrow", "mark milk done", or "what is on my list?". I can also remove items, clear collected ones, and read any list you name.',
      'help',
    )
  }
  if (isClearDone(cleaned)) {
    const completed = items.filter((item) => item.done)
    if (!completed.length) {
      return result(items, 'There is nothing collected to clear. The list is already tidy.', 'clearDone')
    }
    const next = items.filter((item) => !item.done)
    const open = next.length
    return result(
      next,
      `Very good. I cleared ${completed.length} collected ${plural(completed.length, 'item')}. ${open ? `${open} ${plural(open, 'item')} remain.` : 'The list is beautifully clear.'}`,
      'clearDone',
      { cleared: completed.length },
    )
  }
  if (isCompleteIntent(cleaned)) return completeHandler(cleaned, items, now)
  if (isRemoveIntent(cleaned)) return removeHandler(cleaned, items)
  if (isStatusIntent(cleaned)) return itemStatusHandler(cleaned, items, lists)

  const customMention = extractCustomListMention(cleaned, lists)
  if (
    isQueryIntent(cleaned) ||
    (customMention &&
      /^(?:what|show|see|read|tell|can|let|do|is|are|how|anything|list)\b/i.test(cleaned))
  ) {
    return queryHandler(resolveQueryScope(cleaned, lists, activeListId), items, lists)
  }

  const source = cleaned
  const explicitGrocery = /\b(groceries|grocery|shopping list|supermarket)\b/i.test(source)
  const explicitTask = /\b(to.?do list|task list|my tasks|my to.?dos|errand list)\b/i.test(
    source,
  )
  const active = lists.find((list) => list.id === activeListId) ?? null
  const activeCustom = active && !active.builtIn ? active : null

  let targetList: ListDef | null = null
  if (customMention) targetList = customMention.list
  else if (explicitGrocery) {
    targetList = lists.find((list) => list.id === GROCERY_LIST_ID) ?? null
  } else if (explicitTask) {
    targetList = lists.find((list) => list.id === TODO_LIST_ID) ?? null
  } else if (activeCustom) {
    targetList = activeCustom
  }

  const { content, force } = stripAddCommand(customMention ? customMention.cleaned : source)
  if (!content || !/[a-z0-9]/i.test(content)) {
    return result(
      items,
      'I am not sure I caught that. Try "add milk and eggs", or ask "what is on my list?".',
      'unknown',
    )
  }

  const parsed = parseAddContent(content, targetList ? targetList.kind : force, now, targetList)
  if (!parsed.length) {
    return result(
      items,
      'I am not sure I caught that. Try "add milk and eggs", or ask "what is on my list?".',
      'unknown',
    )
  }

  return addItems(items, parsed, now, lists)
}
