import type { CategoryId } from './types'

export interface Category {
  id: CategoryId
  label: string
  color: string
}

export const CATEGORIES: Category[] = [
  { id: 'produce', label: 'Produce', color: '#7fe0a5' },
  { id: 'dairy', label: 'Dairy & Eggs', color: '#ffd479' },
  { id: 'bakery', label: 'Bakery', color: '#e9b57c' },
  { id: 'meat', label: 'Meat & Fish', color: '#ff8d7d' },
  { id: 'pantry', label: 'Pantry', color: '#d9b4ff' },
  { id: 'frozen', label: 'Frozen', color: '#8fd8ff' },
  { id: 'drinks', label: 'Drinks', color: '#7fe6d8' },
  { id: 'snacks', label: 'Snacks', color: '#ffa8d5' },
  { id: 'household', label: 'Household', color: '#bdc7d8' },
  { id: 'personal', label: 'Personal Care', color: '#f0a9ff' },
  { id: 'pet', label: 'Pets', color: '#cbb08f' },
  { id: 'other', label: 'Everything Else', color: '#a59b8d' },
]

export const CATEGORY_MAP: Record<CategoryId, Category> = CATEGORIES.reduce(
  (acc, category) => {
    acc[category.id] = category
    return acc
  },
  {} as Record<CategoryId, Category>,
)

/** Longer phrases are checked first so "oat milk" files as dairy, not "milk". */
const LEXICON: Array<[string, CategoryId]> = [
  // Produce
  ['apple', 'produce'], ['banana', 'produce'], ['orange', 'produce'], ['lemon', 'produce'],
  ['lime', 'produce'], ['grape', 'produce'], ['strawberry', 'produce'], ['blueberry', 'produce'],
  ['raspberry', 'produce'], ['blackberry', 'produce'], ['berry', 'produce'], ['avocado', 'produce'],
  ['lettuce', 'produce'], ['romaine', 'produce'], ['spinach', 'produce'], ['kale', 'produce'],
  ['arugula', 'produce'], ['tomato', 'produce'], ['cherry tomato', 'produce'], ['onion', 'produce'],
  ['red onion', 'produce'], ['garlic', 'produce'], ['ginger', 'produce'], ['carrot', 'produce'],
  ['potato', 'produce'], ['sweet potato', 'produce'], ['broccoli', 'produce'], ['cauliflower', 'produce'],
  ['cucumber', 'produce'], ['zucchini', 'produce'], ['bell pepper', 'produce'], ['pepper', 'pantry'],
  ['jalapeno', 'produce'], ['jalapeño', 'produce'], ['mushroom', 'produce'], ['celery', 'produce'],
  ['corn', 'produce'], ['cabbage', 'produce'], ['asparagus', 'produce'], ['green bean', 'produce'],
  ['peas', 'produce'], ['cilantro', 'produce'], ['parsley', 'produce'], ['basil', 'produce'],
  ['mint', 'produce'], ['dill', 'produce'], ['rosemary', 'produce'], ['thyme', 'produce'],
  ['scallion', 'produce'], ['shallot', 'produce'], ['sprout', 'produce'], ['leek', 'produce'],
  ['beet', 'produce'], ['radish', 'produce'], ['squash', 'produce'], ['pumpkin', 'produce'],
  ['mango', 'produce'], ['pineapple', 'produce'], ['peach', 'produce'], ['pear', 'produce'],
  ['cherry', 'produce'], ['watermelon', 'produce'], ['melon', 'produce'], ['grapefruit', 'produce'],
  ['kiwi', 'produce'], ['fig', 'produce'], ['date', 'produce'], ['plum', 'produce'],
  ['apricot', 'produce'], ['fruit', 'produce'], ['vegetable', 'produce'], ['salad', 'produce'],

  // Dairy & eggs
  ['oat milk', 'dairy'], ['almond milk', 'dairy'], ['soy milk', 'dairy'], ['coconut milk', 'dairy'],
  ['butter', 'dairy'], ['cheese', 'dairy'], ['cheddar', 'dairy'], ['mozzarella', 'dairy'],
  ['parmesan', 'dairy'], ['yogurt', 'dairy'], ['yoghurt', 'dairy'], ['greek yogurt', 'dairy'],
  ['egg', 'dairy'], ['sour cream', 'dairy'], ['cottage cheese', 'dairy'], ['feta', 'dairy'],
  ['ricotta', 'dairy'], ['half and half', 'dairy'], ['whipped cream', 'dairy'], ['cream', 'dairy'],
  ['creamer', 'dairy'], ['milk', 'dairy'],

  // Bakery
  ['sourdough', 'bakery'], ['baguette', 'bakery'], ['bagel', 'bakery'], ['croissant', 'bakery'],
  ['tortilla', 'bakery'], ['pita', 'bakery'], ['naan', 'bakery'], ['burger bun', 'bakery'],
  ['dinner roll', 'bakery'], ['english muffin', 'bakery'], ['muffin', 'bakery'], ['bun', 'bakery'],
  ['roll', 'bakery'], ['bread', 'bakery'], ['loaf', 'bakery'], ['cake', 'bakery'], ['pie', 'bakery'],

  // Meat & fish
  ['chicken breast', 'meat'], ['chicken thigh', 'meat'], ['ground beef', 'meat'], ['ground turkey', 'meat'],
  ['pork chop', 'meat'], ['steak', 'meat'], ['bacon', 'meat'], ['sausage', 'meat'], ['turkey', 'meat'],
  ['salmon', 'meat'], ['tuna', 'meat'], ['shrimp', 'meat'], ['cod', 'meat'], ['tilapia', 'meat'],
  ['lamb', 'meat'], ['ham', 'meat'], ['prosciutto', 'meat'], ['deli meat', 'meat'], ['hot dog', 'meat'],
  ['chicken', 'meat'], ['beef', 'meat'], ['pork', 'meat'], ['fish', 'meat'],

  // Pantry
  ['spaghetti', 'pantry'], ['penne', 'pantry'], ['noodle', 'pantry'], ['pasta', 'pantry'],
  ['brown sugar', 'pantry'], ['olive oil', 'pantry'], ['soy sauce', 'pantry'], ['hot sauce', 'pantry'],
  ['peanut butter', 'pantry'], ['maple syrup', 'pantry'], ['coffee bean', 'pantry'], ['coffee', 'pantry'],
  ['tea bag', 'pantry'], ['green tea', 'pantry'], ['black bean', 'pantry'], ['canned tomato', 'pantry'],
  ['tomato sauce', 'pantry'], ['pasta sauce', 'pantry'], ['marinara', 'pantry'], ['canned corn', 'pantry'],
  ['baking powder', 'pantry'], ['baking soda', 'pantry'], ['chocolate chip', 'pantry'], ['breadcrumb', 'pantry'],
  ['curry paste', 'pantry'], ['energy bar', 'pantry'], ['protein powder', 'pantry'], ['rice', 'pantry'],
  ['quinoa', 'pantry'], ['flour', 'pantry'], ['sugar', 'pantry'], ['salt', 'pantry'], ['oil', 'pantry'],
  ['vinegar', 'pantry'], ['ketchup', 'pantry'], ['mustard', 'pantry'], ['mayonnaise', 'pantry'],
  ['mayo', 'pantry'], ['jam', 'pantry'], ['jelly', 'pantry'], ['honey', 'pantry'], ['syrup', 'pantry'],
  ['cereal', 'pantry'], ['oats', 'pantry'], ['oatmeal', 'pantry'], ['granola', 'pantry'], ['tea', 'pantry'],
  ['bean', 'pantry'], ['chickpea', 'pantry'], ['lentil', 'pantry'], ['broth', 'pantry'], ['stock', 'pantry'],
  ['spice', 'pantry'], ['salt and pepper', 'pantry'], ['cinnamon', 'pantry'], ['paprika', 'pantry'], ['cumin', 'pantry'], ['oregano', 'pantry'],
  ['vanilla', 'pantry'], ['salsa', 'pantry'], ['hummus', 'pantry'], ['pickle', 'pantry'], ['olive', 'pantry'],
  ['raisin', 'pantry'], ['tahini', 'pantry'], ['bbq sauce', 'pantry'], ['canned soup', 'pantry'],
  ['noodle soup', 'pantry'], ['ramen', 'pantry'], ['cracker', 'snacks'], ['nut', 'snacks'],

  // Frozen
  ['frozen pizza', 'frozen'], ['frozen pea', 'frozen'], ['frozen berry', 'frozen'],
  ['frozen vegetable', 'frozen'], ['ice cream', 'frozen'], ['frozen fry', 'frozen'],
  ['french fry', 'frozen'], ['waffle', 'frozen'], ['dumpling', 'frozen'], ['edamame', 'frozen'],
  ['popsicle', 'frozen'], ['frozen yogurt', 'frozen'], ['ice', 'frozen'], ['pizza', 'frozen'],

  // Drinks
  ['sparkling water', 'drinks'], ['mineral water', 'drinks'], ['orange juice', 'drinks'],
  ['apple juice', 'drinks'], ['iced tea', 'drinks'], ['red wine', 'drinks'], ['white wine', 'drinks'],
  ['energy drink', 'drinks'], ['sports drink', 'drinks'], ['coconut water', 'drinks'], ['water', 'drinks'],
  ['juice', 'drinks'], ['soda', 'drinks'], ['coke', 'drinks'], ['cola', 'drinks'], ['lemonade', 'drinks'],
  ['beer', 'drinks'], ['wine', 'drinks'], ['kombucha', 'drinks'], ['tonic', 'drinks'], ['gin', 'drinks'],
  ['vodka', 'drinks'], ['whisky', 'drinks'], ['whiskey', 'drinks'], ['champagne', 'drinks'],
  ['prosecco', 'drinks'], ['cider', 'drinks'], ['drink', 'drinks'],

  // Snacks
  ['tortilla chip', 'snacks'], ['granola bar', 'snacks'], ['protein bar', 'snacks'],
  ['trail mix', 'snacks'], ['chocolate bar', 'snacks'], ['chocolate', 'snacks'], ['chip', 'snacks'],
  ['popcorn', 'snacks'], ['candy', 'snacks'], ['gummie', 'snacks'], ['cookie', 'snacks'],
  ['biscuit', 'snacks'], ['pretzel', 'snacks'], ['almond', 'snacks'], ['cashew', 'snacks'],
  ['walnut', 'snacks'], ['dip', 'snacks'], ['snack', 'snacks'],

  // Household
  ['paper towel', 'household'], ['toilet paper', 'household'], ['toilet roll', 'household'],
  ['tissue', 'household'], ['napkin', 'household'], ['dish soap', 'household'], ['dish detergent', 'household'],
  ['laundry detergent', 'household'], ['fabric softener', 'household'], ['laundry pod', 'household'],
  ['cleaning spray', 'household'], ['trash bag', 'household'], ['garbage bag', 'household'],
  ['bin bag', 'household'], ['aluminum foil', 'household'], ['cling film', 'household'],
  ['plastic wrap', 'household'], ['parchment paper', 'household'], ['zip bag', 'household'],
  ['ziplock bag', 'household'], ['light bulb', 'household'], ['air freshener', 'household'],
  ['detergent', 'household'], ['bleach', 'household'], ['cleaner', 'household'], ['sponge', 'household'],
  ['foil', 'household'], ['battery', 'household'], ['candle', 'household'], ['match', 'household'],
  ['mop', 'household'], ['broom', 'household'], ['household', 'household'],

  // Personal care
  ['toothpaste', 'personal'], ['toothbrush', 'personal'], ['mouthwash', 'personal'], ['floss', 'personal'],
  ['shampoo', 'personal'], ['conditioner', 'personal'], ['body wash', 'personal'], ['hand soap', 'personal'],
  ['deodorant', 'personal'], ['antiperspirant', 'personal'], ['lotion', 'personal'], ['moisturizer', 'personal'],
  ['sunscreen', 'personal'], ['sunblock', 'personal'], ['shaving cream', 'personal'], ['razor', 'personal'],
  ['makeup', 'personal'], ['mascara', 'personal'], ['tampon', 'personal'], ['sanitary pad', 'personal'],
  ['cotton pad', 'personal'], ['cotton swab', 'personal'], ['q-tip', 'personal'], ['perfume', 'personal'],
  ['cologne', 'personal'], ['hairspray', 'personal'], ['nail polish', 'personal'], ['face wash', 'personal'],
  ['cleanser', 'personal'], ['vitamin', 'personal'], ['painkiller', 'personal'], ['ibuprofen', 'personal'],
  ['aspirin', 'personal'], ['band-aid', 'personal'], ['plaster', 'personal'], ['contact solution', 'personal'],
  ['diaper', 'personal'], ['baby wipe', 'personal'], ['formula', 'personal'], ['soap', 'personal'],
  ['tooth', 'personal'], ['floss pick', 'personal'],

  // Pets
  ['dog food', 'pet'], ['cat food', 'pet'], ['cat litter', 'pet'], ['pet food', 'pet'],
  ['dog treat', 'pet'], ['cat treat', 'pet'], ['pet', 'pet'],

  // Other common store items
  ['batteries', 'household'], ['flower', 'other'], ['gift wrap', 'other'], ['card', 'other'],
]

const sortedLexicon = [...LEXICON].sort((a, b) => b[0].length - a[0].length)

function hasTerm(haystack: string, term: string): boolean {
  const padded = ` ${haystack} `
  if (padded.includes(` ${term} `)) return true
  if (padded.includes(` ${term}s `)) return true
  if (term.endsWith('y') && padded.includes(` ${term.slice(0, -1)}ies `)) return true
  if (term.endsWith('o') && padded.includes(` ${term}es `)) return true
  return false
}

export function findCategory(text: string): CategoryId | null {
  const normalized = ` ${text.toLowerCase().replace(/[^a-z0-9'’\- ]/g, ' ').replace(/\s+/g, ' ').trim()} `
  for (const [term, category] of sortedLexicon) {
    if (hasTerm(normalized.trim(), term)) return category
  }
  return null
}

export const TASK_VERBS = [
  'call', 'email', 'text', 'phone', 'book', 'schedule', 'reschedule', 'cancel', 'pay', 'renew',
  'fix', 'repair', 'clean', 'tidy', 'wash', 'do', 'finish', 'send', 'write', 'submit', 'file',
  'return', 'pick up', 'drop off', 'take out', 'organize', 'organise', 'sort', 'pack', 'unpack',
  'plan', 'prepare', 'order', 'collect', 'print', 'sign', 'post', 'ship', 'update', 'review',
  'ask', 'tell', 'remind', 'go to', 'visit', 'arrange', 'set up', 'install', 'replace', 'water',
  'feed', 'walk', 'bring', 'follow up', 'look into', 'chase', 'reserve', 'request', 'confirm',
  'apply', 'register', 'check', 'change', 'clear', 'cancel', 'hire', 'find', 'compare', 'buy',
  'have', 'give', 'attend', 'meet',
]

export const TASK_NOUNS = [
  'dentist', 'doctor', 'physician', 'optician', 'optometrist', 'veterinarian', 'vet', 'haircut',
  'barber', 'salon', 'meeting', 'rent', 'mortgage', 'bill', 'invoice', 'taxes', 'tax return',
  'insurance', 'passport', 'license', 'licence', 'registration', 'oil change', 'mot', 'car service',
  'dry cleaning', 'laundry', 'prescription', 'reservation', 'booking', 'flight', 'hotel', 'gym',
  'workout', 'birthday', 'anniversary', 'gift', 'present', 'package', 'parcel', 'refund',
  'subscription', 'renewal', 'interview', 'application', 'form', 'report', 'presentation',
  'project', 'deadline', 'homework', 'appointment', 'post office', 'delivery', 'plumber',
  'electrician', 'landlord', 'maintenance', 'brake', 'tyre',
]

export function taskVerbHit(text: string): boolean {
  const normalized = ` ${text.toLowerCase()} `
  return TASK_VERBS.some((verb) => normalized.includes(` ${verb} `))
}

export function taskNounHit(text: string): boolean {
  const normalized = ` ${text.toLowerCase()} `
  return TASK_NOUNS.some((noun) => normalized.includes(` ${noun} `))
}
