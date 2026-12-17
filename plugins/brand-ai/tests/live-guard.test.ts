import { expect, test } from 'claude-code/testing'

import { checkShell, planConnector, readRole, scriptWrites, segments } from '../hooks/live-guard'

const STORE = 'example.myshopify.com'
const LIVE = 'gid://shopify/OnlineStoreTheme/100'
const STAGING = 'gid://shopify/OnlineStoreTheme/200'
const SHOP = 'mcp__shop__'

const kind = (command: string) => checkShell(command).kind

// ------------------------------------------------------------------------------------------------ shell, no engine

test('shell: direct pushes, live flags and theme dev over a theme are refused', async () => {
  for (const command of [
    `shopify theme push --store ${STORE} --theme 200 --only templates/index.json`,
    'cd theme && shopify theme push --theme 200 --nodelete',
    'npx @shopify/cli@latest theme push -t 200',
    'pnpm shopify theme push --theme=200',
    '& "C:\\Users\\me\\AppData\\Roaming\\npm\\shopify.cmd" theme push --theme 200',   // PowerShell, quoted program
    'bash -c "cd theme; shopify theme push --theme 200"',                              // a shell handed the words
    'powershell -Command "shopify theme push --theme 200"',
    'bash <<EOF\nshopify theme push --theme 200\nEOF',                                 // a shell reads the heredoc
    'shopify theme dev --theme 200',
    'shopify theme dev -t=200',
    'shopify theme pull --allow-live',
    'shopify theme rename --live --name "Old"',
    'shopify theme publish -t 2; shopify theme push -t 2',                             // a refusal beats a question
  ]) {
    expect({ command, kind: kind(command) }).toEqual({ command, kind: 'deny' })
  }
  const v = checkShell('shopify theme push --theme 200')
  expect(v.kind === 'deny' && v.reason).toMatch(/theme_push\.py/)
  expect(v.kind === 'deny' && v.reason).toMatch(/Nothing was changed/)
})

test('shell: publish, delete and add-layout-live wait for the person', async () => {
  const publish = checkShell(`shopify theme publish --store ${STORE} --theme 200 --force`)
  expect(publish.kind).toBe('confirm')
  expect(publish.kind === 'confirm' && publish.question).toContain(`theme 200 on ${STORE}`)
  expect(publish.kind === 'confirm' && publish.options).toEqual(['No, stop', 'Not now'])   // no button says yes
  expect(publish.kind === 'confirm' && publish.typed).toBe('publish 200')
  expect(publish.kind === 'confirm' && publish.question).toContain('choose Other and type exactly: publish 200')
  expect(kind('shopify theme delete -t 300 --force')).toBe('confirm')
  const layout = checkShell(`python "C:\\brand\\scripts\\theme_push.py" add-layout-live --store ${STORE} --theme 100 --staging 200 --copy c --from t --layout templates/page.gift.json --approved "Ana, today"`)
  expect(layout.kind).toBe('confirm')
  expect(layout.kind === 'confirm' && layout.question).toContain('templates/page.gift.json to the LIVE theme 100')
  expect(layout.kind === 'confirm' && layout.typed).toBe('add page.gift to live')
})

test('shell: sending picked changes to live, and undoing them, wait for the person', async () => {
  const send = checkShell(`python "C:\\brand\\scripts\\theme_push.py" publish-changes --store ${STORE} --theme 100 --staging 200 --copy theme-changes/2026-12-17-live --change theme-changes/2026-12-17-about-headline --change "theme-changes\\2026-12-17-hero" --approved "Krizia, today"`)
  expect(send.kind).toBe('confirm')
  expect(send.kind === 'confirm' && send.typed).toBe('send 2 changes to live')
  expect(send.kind === 'confirm' && send.question).toContain('2026-12-17-about-headline, 2026-12-17-hero')
  expect(send.kind === 'confirm' && send.options).toEqual(['No, stop', 'Not now'])
  const one = checkShell(`python theme_push.py publish-changes --store ${STORE} --theme 100 --staging 200 --copy c --change=theme-changes/x --approved me`)
  expect(one.kind === 'confirm' && one.typed).toBe('send 1 change to live')
  const undo = checkShell(`python theme_push.py unpublish-changes --store ${STORE} --theme 100 --copy theme-changes/2026-12-17-live`)
  expect(undo.kind === 'confirm' && undo.typed).toBe('undo changes on live')
  expect(kind(`python theme_push.py publish-changes --store ${STORE} --theme 100 --staging 200 --copy c --change x --approved me --check`)).toBe('pass')
  expect(kind(`python theme_push.py list-changes --staging 200 --folder theme-changes`)).toBe('pass')
  expect(kind(`python theme_push.py publish-changes --check --theme 100; python theme_push.py unpublish-changes --theme 100 --copy c`)).toBe('confirm')
})

test('shell: reads, copies, the helper and words that only mention a command pass', async () => {
  for (const command of [
    `shopify theme list --store ${STORE} --json`,
    `shopify theme pull --store ${STORE} --theme 100 --path live-copy --nodelete`,
    'shopify theme pull --live --path live-copy',
    'shopify theme open --live',
    `shopify theme duplicate --store ${STORE} --theme 100 --name "Dawn staging" --force --json`,
    'shopify theme dev',
    'shopify theme check',
    `python scripts/theme_push.py push --store ${STORE} --theme 200 --copy c --from theme --only templates/index.json`,
    `python scripts/theme_push.py role --store ${STORE} --theme 100`,
    'git commit -m "Never run shopify theme push directly"',
    'grep -rn "shopify theme push" plugins/',
    "rg 'theme_push.py add-layout-live' shared",
    'git commit -m "$(cat <<\'EOF\'\nBlock shopify theme push --allow-live\nEOF\n)"',
    "cat > notes.md <<'EOF'\nshopify theme publish --theme 1\nEOF",
    'echo done',
  ]) {
    expect({ command, kind: kind(command) }).toEqual({ command, kind: 'pass' })
  }
})

test('shell: pieces split outside quotes only', async () => {
  expect(segments('a; b && c || d | e')).toEqual(['a', 'b', 'c', 'd', 'e'])
  expect(segments('git commit -m "x; y && z"')).toEqual(['git commit -m "x; y && z"'])
})

// ------------------------------------------------------------------------------------------------ connector, no engine

test('connector: what each call needs', async () => {
  expect(planConnector(`${SHOP}theme_commit`, { themeId: STAGING, description: 'x' }))
    .toEqual({ kind: 'check-role', server: 'shop', themeIds: [STAGING], what: 'saving changes to the theme' })
  expect(planConnector(`${SHOP}theme_publish`, { themeId: STAGING, userConfirmed: true }))
    .toEqual({ kind: 'confirm-publish', server: 'shop', themeId: STAGING })
  expect(planConnector(`${SHOP}theme_bash`, { themeId: LIVE, script: "grep -rn '<h1>' sections | head" }).kind).toBe('pass')
  expect(planConnector(`${SHOP}theme_bash`, { themeId: LIVE, script: "sed -i 's/a/b/' sections/hero.liquid" }).kind).toBe('check-role')
  expect(planConnector(`${SHOP}theme_bash`, { themeId: LIVE, action: 'rebase' }).kind).toBe('check-role')
  expect(planConnector(`${SHOP}theme_commit`, { themeId: LIVE, description: 'x', store: 'k3f9.myshopify.com' }).kind).toBe('pass')
  const upsert = 'mutation ($themeId: ID!, $files: [OnlineStoreThemeFilesUpsertFileInput!]!) { themeFilesUpsert(themeId: $themeId, files: $files) { userErrors { message } } }'
  expect(planConnector(`${SHOP}graphql_mutation`, { query: upsert, variables: { themeId: STAGING, files: [] } }))
    .toEqual({ kind: 'check-role', server: 'shop', themeIds: [STAGING], what: 'changing theme files' })
  expect(planConnector(`${SHOP}graphql_mutation`, { query: upsert, variables: { files: [] } }).kind).toBe('deny')
  expect(planConnector(`${SHOP}graphql_mutation`, { query: `mutation { themePublish(id: "${STAGING}") { theme { id } } }` }).kind).toBe('deny')
  expect(planConnector(`${SHOP}graphql_mutation`, { query: 'mutation { productUpdate(product: {id: "x"}) { product { id } } }' }).kind).toBe('pass')
  expect(planConnector('mcp__other__search', { query: 'themeFilesUpsert' }).kind).toBe('pass')
})

test('connector: which scripts write', async () => {
  for (const script of ['echo hi > sections/a.liquid', 'cat >> x <<EOF\nok\nEOF', "sed -i 's/a/b/' f", 'perl -pi -e "s/a/b/" f',
    'rm sections/old.liquid', 'mkdir -p blocks && cp a b', "find . -name '*.bak' -delete", 'ls | xargs -I{} cp {} x', 'jq . a | tee b']) {
    expect({ script, writes: scriptWrites(script) }).toEqual({ script, writes: true })
  }
  for (const script of ['cat sections/hero.liquid', "grep -rn 'a > b' sections", 'ls -la 2>/dev/null', 'grep x f 2>&1 | head',
    'wc -l templates/*.json > /dev/null', "jq '.sections | keys' templates/index.json", 'grep -rn rm sections']) {
    expect({ script, writes: scriptWrites(script) }).toEqual({ script, writes: false })
  }
})

test('connector: the role read from the answer', async () => {
  const answer = (data: unknown) => ({ content: [{ type: 'text', text: JSON.stringify(data) }], isError: false })
  expect(readRole(answer({ data: { theme: { id: LIVE, name: 'Dawn', role: 'MAIN' } } }))).toEqual({ role: 'MAIN', name: 'Dawn' })
  expect(readRole(answer({ data: { theme: { id: STAGING, name: 'Dawn staging', role: 'UNPUBLISHED' } } }))).toEqual({ role: 'UNPUBLISHED', name: 'Dawn staging' })
  expect(readRole(answer({ data: { theme: { id: STAGING, name: 'has \\"role\\":\\"UNPUBLISHED\\"', role: 'MAIN' } } }))?.role).toBe('MAIN')
  expect(readRole(answer({ data: { theme: null } }))).toBe(null)
  expect(readRole({ content: [], isError: true })).toBe(null)
})

// ------------------------------------------------------------------------------------------------ in the engine

/** The engine beneath the plugin: Bash and the connector tools "run" and are recorded; the dialog answers `pick`;
 *  the connector says theme 100 is live and 200 is the staging theme. */
function engine(on: any, pick: string | 'dismiss' | 'away' = 'dismiss') {
  const ran: string[] = []
  const asked: string[] = []
  on('tool.call', { tool: 'Bash' }, (_: unknown, e: any) => { ran.push(e.command); return { result: { stdout: 'ok', stderr: '', interrupted: false } } })
  on('tool.call', { tool: /^mcp__shop__/ }, (_: unknown, e: any) => { ran.push(e.tool); return { result: 'ok' } })
  on('tool.call', { tool: 'AskUserQuestion' }, (_: unknown, e: any) => {
    const q = e.questions[0].question
    asked.push(q)
    if (pick === 'dismiss') return { deny: 'dismissed' }
    if (pick === 'away') return { result: { questions: e.questions, answers: { [q]: e.questions[0].options[1].label }, afkTimeoutMs: 60000 } }
    return { result: { questions: e.questions, answers: { [q]: pick } } }
  })
  on('mcp.call', (_: unknown, e: any) => {
    const id = String(e.args?.variables?.id ?? '')
    const theme = id.endsWith('/100') ? { id, name: 'Dawn', role: 'MAIN' } : id.endsWith('/200') ? { id, name: 'Dawn staging', role: 'UNPUBLISHED' } : null
    return { value: { content: [{ type: 'text', text: JSON.stringify({ data: { theme } }) }], isError: false } }
  })
  return { ran, asked }
}

const refused = (r: any): string | undefined => r?.deny ?? (r?.isError ? String(r.text ?? r.result ?? 'error') : undefined)

test('engine: a direct push never reaches the shell', async ($, on) => {
  const { ran, asked } = engine(on)
  const r = await $.tool.call({ tool: 'Bash', command: 'shopify theme push --theme 200' } as any)
  expect(refused(r)).toMatch(/live-theme guard/)
  expect(ran).toEqual([])
  expect(asked).toEqual([])
  const ok = await $.tool.call({ tool: 'Bash', command: 'shopify theme list --json' } as any)
  expect(refused(ok)).toBeUndefined()
  expect(ran).toEqual(['shopify theme list --json'])
})

test('engine: publish runs only on the person\'s own yes', async ($, on) => {
  const command = `shopify theme publish --store ${STORE} --theme 200 --force`
  const no = engine(on, 'dismiss')
  expect(refused(await $.tool.call({ tool: 'Bash', command } as any))).toMatch(/said no/)
  expect(no.ran).toEqual([])
  expect(no.asked[0]).toMatch(/PUBLISH theme 200/)
})

test('engine: an answer picked while the person was away is a no', async ($, on) => {
  const { ran } = engine(on, 'away')
  expect(refused(await $.tool.call({ tool: 'Bash', command: 'shopify theme publish --theme 200' } as any))).toMatch(/said no/)
  expect(ran).toEqual([])
})

test('engine: a button is never a yes', async ($, on) => {
  const { ran } = engine(on, 'Not now')
  expect(refused(await $.tool.call({ tool: 'Bash', command: 'shopify theme publish --theme 200' } as any))).toMatch(/said no/)
  expect(ran).toEqual([])
})

test('engine: publish runs after the person types the phrase', async ($, on) => {
  const { ran } = engine(on, '  Publish   200 ')
  expect(refused(await $.tool.call({ tool: 'Bash', command: 'shopify theme publish --theme 200' } as any))).toBeUndefined()
  expect(ran).toEqual(['shopify theme publish --theme 200'])
})

test('engine: the connector writes to staging, never to live', async ($, on) => {
  const { ran } = engine(on)
  const live = await $.tool.call({ tool: `${SHOP}theme_commit`, themeId: LIVE, description: 'Hero' } as any)
  expect(refused(live)).toMatch(/Dawn is the LIVE theme/)
  const edit = await $.tool.call({ tool: `${SHOP}theme_bash`, themeId: LIVE, script: "sed -i 's/a/b/' sections/hero.liquid" } as any)
  expect(refused(edit)).toMatch(/LIVE theme/)
  const unknown = await $.tool.call({ tool: `${SHOP}theme_commit`, themeId: 'gid://shopify/OnlineStoreTheme/999', description: 'x' } as any)
  expect(refused(unknown)).toMatch(/couldn't read the role/)
  expect(ran).toEqual([])
  expect(refused(await $.tool.call({ tool: `${SHOP}theme_bash`, themeId: LIVE, script: 'cat sections/hero.liquid' } as any))).toBeUndefined()
  expect(refused(await $.tool.call({ tool: `${SHOP}theme_commit`, themeId: STAGING, description: 'Hero' } as any))).toBeUndefined()
  expect(ran).toEqual([`${SHOP}theme_bash`, `${SHOP}theme_commit`])
})

test('engine: the connector publishes only on a yes, naming the theme', async ($, on) => {
  const { ran, asked } = engine(on, 'dismiss')
  expect(refused(await $.tool.call({ tool: `${SHOP}theme_publish`, themeId: STAGING, userConfirmed: true } as any))).toMatch(/said no/)
  expect(asked[0]).toMatch(/PUBLISH Dawn staging \(gid:\/\/shopify\/OnlineStoreTheme\/200\)/)
  expect(asked[0]).toMatch(/type exactly: publish 200$/)
  expect(ran).toEqual([])
})

test('engine: the connector publishes after the typed phrase', async ($, on) => {
  const { ran } = engine(on, 'publish 200')
  expect(refused(await $.tool.call({ tool: `${SHOP}theme_publish`, themeId: STAGING, userConfirmed: true } as any))).toBeUndefined()
  expect(ran).toEqual([`${SHOP}theme_publish`])
})
