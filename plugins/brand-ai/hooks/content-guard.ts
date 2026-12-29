/**
 * The store-content half of the guard (live-guard.ts runs it): what a change to the store's content does, and whether a
 * person has to type a yes first.
 *
 * The rule: a change customers can see at once, or one that deletes something, waits for the person. A hidden draft
 * doesn't. So the list below names what is known to stay hidden, and everything else asks, a mutation Shopify adds
 * later too:
 *   passes      a post or page created with `isPublished: false` and no publish date; a new product, collection or
 *               menu (Shopify makes them unpublished); an uploaded file that replaces nothing; definitions; bulk reads
 *   passes, once the store says the item is hidden now: a change to a post, page or product that leaves it hidden
 *   asks        everything else: menus, discounts, redirects, prices, publishing, files replaced, orders, every delete
 */

/** One change a call makes. With `hiddenIf`, it needs no yes when every item in it is hidden in the store now. */
export type Change = { what: string; deletes: boolean; ids: string[]; hiddenIf: boolean }
/** An item the store was asked about: its title, and whether customers can't see it. */
export type ItemState = { title: string; isHidden: boolean }

// ------------------------------------------------------------------------------------------------ reading GraphQL

/** A value the check can't know: a variable that wasn't sent, so nothing may be assumed about it. */
const UNKNOWN = Symbol('unknown')
type Token = { kind: 'name' | 'text' | 'number' | 'mark'; value: string }
type Args = Record<string, unknown>
type Field = { name: string; args: Args }

const isObject = (v: unknown): v is Args => typeof v === 'object' && v !== null && !Array.isArray(v)
const TOKEN = /[\s,\uFEFF]+|#[^\n]*|"""((?:\\"""|[\s\S])*?)"""|"((?:[^"\\\n]|\\.)*)"|(-?\d[\w.+-]*)|([A-Za-z_]\w*)|(\.\.\.|[!$&()=:@[\]{}|])/y

function tokensOf(source: string): Token[] {
  const out: Token[] = []
  TOKEN.lastIndex = 0
  while (TOKEN.lastIndex < source.length) {
    const m = TOKEN.exec(source)
    if (!m) throw new Error('not GraphQL')
    if (m[1] !== undefined) out.push({ kind: 'text', value: m[1] })
    else if (m[2] !== undefined) out.push({ kind: 'text', value: unescaped(m[2]) })
    else if (m[3] !== undefined) out.push({ kind: 'number', value: m[3] })
    else if (m[4] !== undefined) out.push({ kind: 'name', value: m[4] })
    else if (m[5] !== undefined) out.push({ kind: 'mark', value: m[5] })
  }
  return out
}

function unescaped(text: string): string {
  try { return String(JSON.parse(`"${text}"`)) } catch { return text }
}

/** The changes a GraphQL document asks for: the fields of its mutations, with their arguments filled in from the
 *  variables. Throws on what it can't follow (a fragment in a mutation, text that isn't GraphQL). */
function mutationFields(source: string, variables: Args): Field[] {
  const tokens = tokensOf(source)
  const fields: Field[] = []
  let at = 0
  const is = (value: string) => tokens[at]?.kind === 'mark' && tokens[at]?.value === value
  const take = (value?: string): Token => {
    const t = tokens[at++]
    if (!t || (value !== undefined && (t.kind !== 'mark' || t.value !== value))) throw new Error('not GraphQL')
    return t
  }
  const skip = (open: string, close: string) => {
    take(open)
    for (let depth = 1; depth > 0;) {
      if (is(open)) depth++
      else if (is(close)) depth--
      take()
    }
  }
  const value = (known: (name: string) => unknown): unknown => {
    const t = take()
    if (t.kind === 'text') return t.value
    if (t.kind === 'number') return Number(t.value)
    if (t.kind === 'name') return t.value === 'true' ? true : t.value === 'false' ? false : t.value === 'null' ? null : t.value
    if (t.value === '$') return known(take().value)
    if (t.value === '[') {
      const list: unknown[] = []
      while (!is(']')) list.push(value(known))
      take(']')
      return list
    }
    if (t.value !== '{') throw new Error('not GraphQL')
    const object: Args = {}
    while (!is('}')) {
      const key = take().value
      take(':')
      object[key] = value(known)
    }
    take('}')
    return object
  }
  const directives = () => { while (is('@')) { take(); take(); if (is('(')) skip('(', ')') } }

  while (at < tokens.length) {
    const start = tokens[at]
    if (start?.kind !== 'name' || start.value !== 'mutation') {   // a query, a subscription or a fragment changes nothing
      while (at < tokens.length && !is('{')) { if (is('(')) skip('(', ')'); else take() }
      skip('{', '}')
      continue
    }
    take()
    if (tokens[at]?.kind === 'name') take()
    const defaults: Args = {}
    if (is('(')) {
      take('(')
      while (!is(')')) {
        take('$')
        const name = take().value
        take(':')
        while (!is('$') && !is(')') && !is('=') && !is('@')) take()
        if (is('=')) { take(); defaults[name] = value(() => UNKNOWN) }
        directives()
      }
      take(')')
    }
    const known = (name: string) => (Object.hasOwn(variables, name) ? variables[name] : Object.hasOwn(defaults, name) ? defaults[name] : UNKNOWN)
    directives()
    take('{')
    while (!is('}')) {
      let name = take()
      if (name.kind !== 'name') throw new Error('a fragment')
      if (is(':')) { take(); name = take() }
      const args: Args = {}
      if (is('(')) {
        take('(')
        while (!is(')')) {
          const key = take().value
          take(':')
          args[key] = value(known)
        }
        take(')')
      }
      directives()
      if (is('{')) skip('{', '}')
      fields.push({ name: name.value, args })
    }
    take('}')
  }
  return fields
}

// ------------------------------------------------------------------------------------------------ what each change does

/** Theme mutations have their own rules (live-guard.ts). */
const THEME = /^theme[A-Z]/
/** Nothing a customer sees: new things Shopify keeps unpublished, uploads, definitions and bulk reads. */
const STAYS_HIDDEN = new Set([
  'stagedUploadsCreate', 'productCreate', 'collectionCreate', 'menuCreate', 'metafieldDefinitionCreate',
  'metaobjectDefinitionCreate', 'savedSearchCreate', 'bulkOperationRunQuery', 'bulkOperationCancel',
])
/** Changes to one product, by the argument that names it: hidden when the product is. */
const PRODUCT_CHANGES: Record<string, string> = {
  productVariantsBulkCreate: 'productId', productVariantsBulkUpdate: 'productId', productVariantsBulkReorder: 'productId',
  productOptionsCreate: 'productId', productOptionUpdate: 'productId', productOptionsReorder: 'productId',
  productCreateMedia: 'productId', productUpdateMedia: 'productId', productReorderMedia: 'id',
}
const CAN_BE_HIDDEN = /^gid:\/\/shopify\/(?:Article|Page|Product)\/\d+$/
const HAS_TITLE = /^gid:\/\/shopify\/(?:Article|Page|Product|Collection|Menu)\/\d+$/
/** Plain words for the changes whose API name says little. */
const WORDS: Record<string, string> = {
  publishablePublish: 'make an item visible in the store', publishablePublishToCurrentChannel: 'make an item visible in the store',
  publishableUnpublish: 'take an item out of the store', publishableUnpublishToCurrentChannel: 'take an item out of the store',
  articleCreate: 'publish a new blog post', articleUpdate: 'change a blog post', pageCreate: 'publish a new page',
  metafieldsSet: 'change extra details of an item', urlRedirectCreate: 'send visitors of one address to another',
  fileCreate: 'replace a file', fileUpdate: 'change a file', translationsRegister: 'change translations',
  productSet: 'change a product', productVariantsBulkUpdate: 'change product options or prices',
  bulkOperationRunMutation: 'change many items at once from a file',
}
const UNREADABLE: Change = { what: "a change this check can't read", deletes: false, ids: [], hiddenIf: false }

const clean = (text: string) => text.replace(/[\s"“”]+/g, ' ').trim().slice(0, 60)

/** `discountCodeBasicCreate` as "create a discount code basic". */
function words(name: string): string {
  const own = WORDS[name]
  if (own) return own
  const all = name.replace(/([a-z\d])([A-Z])/g, '$1 $2').toLowerCase().split(' ')
  const verb = all[all.length - 1] ?? ''
  if (all.length < 2 || !/^(?:create|update|delete|set|add|remove|activate|deactivate|register|reorder|publish|unpublish|send|cancel|close|open|approve|duplicate|upsert)$/.test(verb)) return all.join(' ')
  return `${verb} ${all.slice(0, -1).join(' ')}`
}

/** The item's own object in the arguments, by the names Shopify gives it. Empty when it isn't there to read. */
const itemIn = (args: Args): Args => [args.article, args.page, args.product, args.input, args.collection].find(isObject) ?? {}

function titleIn(args: Args): string {
  for (const o of [itemIn(args), ...Object.values(args).filter(isObject), args]) {
    for (const key of ['title', 'code', 'name', 'handle', 'path']) if (typeof o[key] === 'string' && o[key]) return clean(o[key] as string)
  }
  return ''
}

/** Every id in the arguments of an item whose title can be read back. */
function idsIn(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') { if (HAS_TITLE.test(value) && !out.includes(value)) out.push(value) }
  else if (Array.isArray(value)) for (const v of value) idsIn(v, out)
  else if (isObject(value)) for (const v of Object.values(value)) idsIn(v, out)
  return out
}

/** Does this keep a post or page hidden: nothing here makes it visible, now or on a date? */
const staysUnpublished = (o: Args) => (o.isPublished === undefined || o.isPublished === false) && (o.publishDate === undefined || o.publishDate === null)

/** What one mutation field does, or null when customers can't see it. */
function changeOf({ name, args }: Field): Change | null {
  if (THEME.test(name)) return null
  const deletes = /Delete|Erasure/.test(name)
  const title = titleIn(args)
  const asks: Change = { what: words(name) + (title ? ` "${title}"` : ''), deletes, ids: title ? [] : idsIn(args), hiddenIf: false }
  /** The same, passing when these items are all hidden now. */
  const unlessHidden = (ids: unknown[]): Change =>
    ids.length && ids.every(id => typeof id === 'string' && CAN_BE_HIDDEN.test(id)) ? { ...asks, ids: [...new Set(ids as string[])], hiddenIf: true } : asks
  const item = itemIn(args)

  if (deletes) return asks
  if (STAYS_HIDDEN.has(name)) return /publications/i.test(Object.values(args).filter(isObject).flatMap(o => Object.keys(o)).join(' ')) || Object.values(args).includes(UNKNOWN) ? asks : null
  if (name === 'fileCreate') {
    const files = Array.isArray(args.files) ? args.files : isObject(args.files) ? [args.files] : null
    return files?.every(f => isObject(f) && (f.duplicateResolutionMode === undefined || f.duplicateResolutionMode === 'APPEND_UUID' || f.duplicateResolutionMode === 'RAISE_ERROR')) ? null : asks
  }
  if (name === 'articleCreate' || name === 'pageCreate') return item.isPublished === false && staysUnpublished(item) ? null : asks
  if (name === 'productDuplicate') return args.newStatus === 'DRAFT' ? null : asks
  if (name === 'articleUpdate' || name === 'pageUpdate') return isObject(args.article ?? args.page) && staysUnpublished(item) ? unlessHidden([args.id]) : asks
  if (name === 'productUpdate') return args.identifier === undefined && Object.values(args).every(v => v !== UNKNOWN) && (item.status === undefined || item.status === 'DRAFT' || item.status === 'ARCHIVED') ? unlessHidden([item.id]) : asks
  const product = PRODUCT_CHANGES[name]
  if (product) return unlessHidden([args[product]])
  if (name === 'tagsAdd' || name === 'tagsRemove') return unlessHidden([args.id])
  if (name === 'metafieldsSet') return unlessHidden((Array.isArray(args.metafields) ? args.metafields : [null]).map(m => (isObject(m) ? m.ownerId : null)))
  return asks
}

/** The changes in a GraphQL request that may need a person's yes. An empty list: customers see none of it. */
export function changesIn(query: string, variables: unknown): Change[] {
  try {
    const vars = typeof variables === 'string' && variables.trim() ? (JSON.parse(variables) as unknown) : variables
    return mutationFields(query, isObject(vars) ? vars : {}).map(changeOf).filter((c): c is Change => c !== null)
  } catch {
    return [UNREADABLE]
  }
}

/** The changes in a REST call to the Admin API: only a new post, page or product sent as hidden needs no yes. */
export function restChange(method: string, path: string, body: string): Change[] {
  const resource = path.replace(/\.json.*$/i, '').split('/').filter(p => p && !/^\d+$/.test(p)).pop() ?? 'item'
  const isNew = method === 'POST' && !/\/\d+\/?(?:\.json)?$/.test(path)
  if (isNew && /^(?:articles|pages)$/.test(resource) && /["']?published["']?\s*[:=]\s*(?:false|False)/.test(body)) return []
  if (isNew && resource === 'products' && /["']?status["']?\s*[:=]\s*["']draft["']/.test(body)) return []
  const verb = method === 'DELETE' ? 'delete' : method === 'POST' ? 'add or change' : 'change'
  return [{ what: `${verb} ${resource.replace(/_/g, ' ')}`, deletes: method === 'DELETE', ids: [], hiddenIf: false }]
}

// ------------------------------------------------------------------------------------------------ asking the store

/** The most items looked up for one call. Past it, the change asks. */
export const MOST_ITEMS = 100
export const STATE_QUERY = `query BrandAiItems($ids: [ID!]!) { nodes(ids: $ids) { id
  ... on Article { title isPublished } ... on Page { title isPublished } ... on Product { title status }
  ... on Collection { title } ... on Menu { title } } }`

/** The items in the connector's answer, by id. Anything it doesn't say is hidden counts as visible. */
export function readStates(result: { content?: unknown; structuredContent?: unknown; isError?: boolean } | null | undefined): Map<string, ItemState> {
  const found = new Map<string, ItemState>()
  if (!result || result.isError) return found
  const walk = (v: unknown, depth = 0) => {
    if (depth > 12) return
    if (Array.isArray(v)) { for (const x of v) walk(x, depth + 1); return }
    if (!isObject(v)) return
    if (typeof v.id === 'string' && HAS_TITLE.test(v.id)) {
      const isHidden = /\/Product\//.test(v.id) ? v.status === 'DRAFT' || v.status === 'ARCHIVED' : v.isPublished === false
      const before = found.get(v.id)
      found.set(v.id, { title: clean(String(v.title ?? '')), isHidden: isHidden && (before?.isHidden ?? true) })
    }
    for (const x of Object.values(v)) walk(x, depth + 1)
  }
  walk(result.structuredContent)
  for (const block of (Array.isArray(result.content) ? result.content : []) as { type?: string; text?: unknown }[]) {
    if (block?.type !== 'text') continue
    const text = String(block.text ?? '')
    const from = text.indexOf('{'), to = text.lastIndexOf('}')
    try { walk(JSON.parse(text.slice(from, to + 1))) } catch { /* not JSON: nothing is known, so the change asks */ }
  }
  return found
}

/** The changes that need a yes once the store has said what is hidden, with the names of what they touch. */
export function visible(changes: Change[], states: Map<string, ItemState>): Change[] {
  return changes
    .filter(c => !(c.hiddenIf && c.ids.length && c.ids.every(id => states.get(id)?.isHidden)))
    .map(c => {
      const titles = c.ids.map(id => states.get(id)?.title ?? '').filter(Boolean)
      if (!titles.length || c.what.includes('"')) return c
      const more = titles.length > 3 ? ` and ${titles.length - 3} more` : ''
      return { ...c, what: `${c.what}: ${titles.slice(0, 3).map(t => `"${t}"`).join(', ')}${more}` }
    })
}

/** The list a person reads: the same change to many items said once. */
export function listed(changes: Change[]): string {
  const counts = new Map<string, number>()
  for (const c of changes) counts.set(c.what, (counts.get(c.what) ?? 0) + 1)
  const all = [...counts].map(([what, n]) => (n > 1 ? `${what} (${n} times)` : what))
  return all.slice(0, 6).join('; ') + (all.length > 6 ? `; and ${all.length - 6} more changes` : '')
}
