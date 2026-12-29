/**
 * Tests for the store-content guard: what a customer would see, or lose, waits for the person's typed yes; a hidden
 * draft doesn't. Nothing here reaches a real store.
 */
import { expect, test } from 'claude-code/testing'
import { changesIn, listed, readStates, visible } from '../hooks/content-guard'
import { checkShell } from '../hooks/live-guard'

const SHOP = 'mcp__shop__'
const gid = (type: string, n: number) => `gid://shopify/${type}/${n}`
const ARTICLE = `mutation Post($article: ArticleCreateInput!) { articleCreate(article: $article) { article { id } userErrors { message } } }`

/** What a request comes to before the store is asked: nothing to ask, only if hidden, or ask. */
function comes(query: string, variables: unknown = {}): string {
  const changes = changesIn(query, variables)
  return !changes.length ? 'pass' : changes.every(c => c.hiddenIf) ? 'if hidden' : 'ask'
}

test('content: hidden drafts and uploads need no yes', async () => {
  const passes: [string, unknown?][] = [
    [ARTICLE, { article: { title: 'Gifts', isPublished: false, body: '<p>{"isPublished": true}</p>' } }],
    ['mutation { pageCreate(page: {title: "FAQ", isPublished: false, publishDate: null}) { page { id } } }'],
    ['mutation { one: articleCreate(article: {isPublished: false}) { article { id } } two: fileCreate(files: [{originalSource: "https://x.test/a.webp", alt: "A"}]) { files { id } } }'],
    ['mutation M($input: [StagedUploadInput!]!) { stagedUploadsCreate(input: $input) { stagedTargets { url } } }', { input: [] }],
    ['mutation { productCreate(product: {title: "Mug"}) { product { id } } }'],
    ['mutation { collectionCreate(input: {title: "Mugs"}) { collection { id } } }'],
    ['mutation { bulkOperationRunQuery(query: """{ products { edges { node { id } } } }""") { bulkOperation { id } } }'],
    ['query { articles(first: 5) { nodes { id } } }'],
    ['# mutation { menuDelete }\n{ shop { name } }'],
    ['mutation P($hidden: Boolean = false) { pageCreate(page: {title: "A", isPublished: $hidden}) { page { id } } }'],
  ]
  for (const [query, variables] of passes) expect({ query, is: comes(query, variables) }).toEqual({ query, is: 'pass' })
})

test('content: what customers see, a delete, or what can\'t be read, asks', async () => {
  const asks: [string, unknown?][] = [
    [ARTICLE, { article: { title: 'Gifts', isPublished: true } }],
    [ARTICLE, { article: { title: 'Gifts' } }],                                                   // visible unless told otherwise
    [ARTICLE, { article: { title: 'Gifts', isPublished: false, publishDate: '2027-01-02T09:00:00Z' } }],   // goes live by itself
    [ARTICLE, {}],                                                                                // the variable never came
    [ARTICLE, '{not json'],
    [`mutation { articleUpdate(id: "${gid('Article', 1)}", article: {isPublished: true}) { article { id } } }`],
    [`mutation U($a: ArticleUpdateInput!) { articleUpdate(id: "${gid('Article', 1)}", article: $a) { article { id } } }`, {}],
    [`mutation { productUpdate(product: {id: "${gid('Product', 1)}", status: ACTIVE}) { product { id } } }`],
    [`mutation { productUpdate(identifier: {id: "${gid('Product', 1)}"}, product: {status: ACTIVE}) { product { id } } }`],
    ['mutation { menuUpdate(id: "gid://shopify/Menu/1", title: "Main", items: []) { menu { id } } }'],
    ['mutation { discountCodeBasicCreate(basicCodeDiscount: {title: "Winter", code: "WINTER"}) { userErrors { message } } }'],
    [`mutation { publishablePublish(id: "${gid('Product', 1)}", input: []) { userErrors { message } } }`],
    [`mutation { pageDelete(id: "${gid('Page', 1)}") { deletedPageId } }`],
    ['mutation { fileCreate(files: [{originalSource: "https://x.test/a.webp", duplicateResolutionMode: REPLACE}]) { files { id } } }'],
    ['mutation { somethingShopifyAddsLater(id: 1) { ok } }'],
    ['mutation { ...Sneaky } fragment Sneaky on Mutation { menuDelete(id: "1") { deletedMenuId } }'],
    ['mutation { pageCreate(page: {title: "A", isPublished: false}) { page { id } } menuDelete(id: "1") { deletedMenuId } }'],
    ['mutation { pageCreate(page: {title: "'],
    ['mutation A { stagedUploadsCreate(input: []) { ok } } mutation B { menuDelete(id: "1") { ok } }'],
  ]
  for (const [query, variables] of asks) expect({ query, is: comes(query, variables) }).toEqual({ query, is: 'ask' })
  expect(changesIn(asks[12]![0], {})[0]?.deletes).toBe(true)
})

test('content: a change to an item passes only while every item it touches is hidden', async () => {
  const update = `mutation { articleUpdate(id: "${gid('Article', 1)}", article: {summary: "New"}) { article { id } } }`
  const seo = 'mutation M($m: [MetafieldsSetInput!]!) { metafieldsSet(metafields: $m) { userErrors { message } } }'
  const two = { m: [{ ownerId: gid('Article', 1), key: 'title_tag' }, { ownerId: gid('Product', 2), key: 'title_tag' }] }
  expect(comes(update)).toBe('if hidden')
  expect(comes(seo, two)).toBe('if hidden')
  expect(comes(seo, { m: [{ ownerId: gid('Shop', 1) }] })).toBe('ask')
  const states = (...nodes: unknown[]) => readStates({ content: [{ type: 'text', text: 'Result:\n' + JSON.stringify({ data: { nodes } }) }] })
  const hidden = { id: gid('Article', 1), title: 'Gifts', isPublished: false }, draft = { id: gid('Product', 2), title: 'Mug', status: 'DRAFT' }
  expect(visible(changesIn(update, {}), states(hidden))).toEqual([])
  expect(visible(changesIn(seo, two), states(hidden, draft))).toEqual([])
  expect(visible(changesIn(seo, two), states(hidden, { ...draft, status: 'UNLISTED' })).length).toBe(1)
  expect(visible(changesIn(seo, two), states(hidden)).length).toBe(1)          // one item the store didn't answer about
  expect(visible(changesIn(update, {}), readStates({ isError: true, content: [] })).length).toBe(1)
  expect(listed(visible(changesIn(update, {}), states({ ...hidden, isPublished: true })))).toBe('change a blog post: "Gifts"')
})

test('content: the same rule for the Shopify CLI and the Admin API', async () => {
  const cli = 'shopify store execute --store acme-test.myshopify.com --allow-mutations'
  const api = 'https://acme-test.myshopify.com/admin/api/2026-10'
  const is = (command: string) => { const v = checkShell(command); return v.kind === 'confirm' ? v.typed : v.kind }
  expect(is(`${cli} --query 'mutation { pageCreate(page: {title: "A", isPublished: false}) { page { id } } }'`)).toBe('pass')
  expect(is(`${cli} -q "mutation { pageCreate(page: {title: \\"A\\", isPublished: false}) { page { id } } }"`)).toBe('pass')
  expect(is(`${cli} --query 'mutation P($p: PageCreateInput!) { pageCreate(page: $p) { page { id } } }' --variables '{"p": {"title": "A", "isPublished": false}}'`)).toBe('pass')
  expect(is(`${cli} --query 'mutation P($p: PageCreateInput!) { pageCreate(page: $p) { page { id } } }' --variable-file p.json`)).toBe('change the store')
  expect(is(`${cli} --query 'mutation { menuUpdate(id: "1", title: "Main", items: []) { menu { id } } }'`)).toBe('change the store')
  expect(is(`${cli} --query 'mutation { pageDelete(id: "1") { deletedPageId } }'`)).toBe('delete from the store')
  expect(is(`${cli} --query 'mutation { productUpdate(product: {id: "${gid('Product', 1)}", title: "B"}) { product { id } } }'`)).toBe('change the store')   // a shell can't ask if it is hidden
  expect(is(`${cli} --query 'query { shop { name } }'`)).toBe('pass')
  expect(is(`${cli} --query 'mutation { pageDelete(id: "1") { ok } }' && ${cli} --query 'mutation { menuDelete(id: "1") { ok } }'`)).toBe('delete from the store')
  expect(is(`${cli} --query 'mutation { menuDelete(id: "1") { ok } }' && shopify theme publish --theme 200`)).toBe('deny')   // two different yeses
  expect(is(`curl ${api}/products.json`)).toBe('pass')
  expect(is(`curl -X DELETE ${api}/pages/12.json`)).toBe('delete from the store')
  expect(is(`curl -X PUT ${api}/products/12.json -d '{"product": {"title": "B"}}'`)).toBe('change the store')
  expect(is(`curl -X POST ${api}/blogs/3/articles.json -d '{"article": {"title": "B", "published": false}}'`)).toBe('pass')
  expect(is(`curl -X POST ${api}/blogs/3/articles.json -d '{"article": {"title": "B"}}'`)).toBe('change the store')
  expect(is(`curl ${api}/graphql.json -d '{"query": "{ shop { name } }"}'`)).toBe('pass')
  expect(is(`curl ${api}/graphql.json -d '{"query": "mutation { menuDelete(id: 1) { ok } }"}'`)).toBe('delete from the store')
  expect(is(`python -c "import requests; requests.delete('${api}/pages/12.json')"`)).toBe('delete from the store')
})

/** The engine beneath the plugin: connector calls "run" and are recorded; the dialog answers `pick`; the store says
 *  post 1 is hidden and post 2 is live. */
function engine(on: any, pick = 'No, stop') {
  const ran: string[] = [], asked: string[] = []
  on('tool.call', { tool: /^mcp__shop__/ }, (_: unknown, e: any) => { ran.push(e.tool.slice(SHOP.length)); return { result: 'ok' } })
  on('tool.call', { tool: 'AskUserQuestion' }, (_: unknown, e: any) => {
    const q = e.questions[0].question
    asked.push(q)
    return { result: { questions: e.questions, answers: { [q]: pick } } }
  })
  on('mcp.call', (_: unknown, e: any) => {
    const nodes = (e.args?.variables?.ids ?? []).map((id: string) => ({ id, title: id.endsWith('/1') ? 'Draft' : 'Our story', isPublished: !id.endsWith('/1') }))
    return { value: { content: [{ type: 'text', text: JSON.stringify({ data: { nodes } }) }], isError: false } }
  })
  return { ran, asked }
}
const refused = (r: any): string | undefined => r?.deny ?? (r?.isError ? String(r.text ?? r.result ?? 'error') : undefined)
const update = (n: number) => ({ tool: `${SHOP}graphql_mutation`, query: 'mutation U($id: ID!, $article: ArticleUpdateInput!) { articleUpdate(id: $id, article: $article) { article { id } } }', variables: { id: gid('Article', n), article: { summary: 'New' } } })

test('engine: a hidden post is edited with no question; a live one waits, by name', async ($, on) => {
  const { ran, asked } = engine(on)
  expect(refused(await $.tool.call(update(1) as any))).toBeUndefined()
  expect(asked).toEqual([])
  expect(ran).toEqual(['graphql_mutation'])
  expect(refused(await $.tool.call(update(2) as any))).toMatch(/store guard: the person said no.*"Our story"/)
  expect(ran).toEqual(['graphql_mutation'])
  expect(asked[0]).toMatch(/change a blog post: "Our story".*type exactly: change the store$/)
})

test('engine: a typed yes lets a visible change through, and a delete has its own words', async ($, on) => {
  const { ran, asked } = engine(on, 'Change the store')
  expect(refused(await $.tool.call(update(2) as any))).toBeUndefined()
  expect(ran).toEqual(['graphql_mutation'])
  const gone = { tool: `${SHOP}graphql_mutation`, query: `mutation { articleDelete(id: "${gid('Article', 1)}") { deletedArticleId } }` }
  expect(refused(await $.tool.call(gone as any))).toMatch(/said no/)      // a delete needs its own phrase, hidden or not
  expect(asked[1]).toMatch(/delete article: "Draft".*can't be brought back.*type exactly: delete from the store$/)
  expect(refused(await $.tool.call({ tool: `${SHOP}publish-digital-product`, productId: gid('Product', 2) } as any))).toBeUndefined()
  expect(asked.length).toBe(3)
  const preview = { ...gone, store: 'k3f9.myshopify.com' }
  expect(refused(await $.tool.call(preview as any))).toBeUndefined()       // a preview store has no customers
  expect(asked.length).toBe(3)
})
