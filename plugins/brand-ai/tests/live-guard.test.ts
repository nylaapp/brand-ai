import { expect, test } from 'claude-code/testing'

import { checkShell, checkTool, planConnector, readRole, scriptWrites, segments } from '../hooks/live-guard'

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

test('shell: a command that goes on over several lines is read whole', async () => {
  for (const command of [
    'shopify theme \\\n  push --theme 100',
    'shopify \\\r\n  theme push --theme 100',
    'shopify theme dev \\\n  --theme 100',
    'shopify theme rename \\\n  --live --name x',
    'shopify --no-color theme push --theme 100',
    'shopify theme:push --theme 100',
  ]) {
    expect({ command, kind: kind(command) }).toEqual({ command, kind: 'deny' })
  }
  for (const command of ['shopify theme `\n  push --theme 100', 'shopify theme dev `\r\n  --theme 100']) {
    expect({ command, kind: checkShell(command, 'powershell').kind }).toEqual({ command, kind: 'deny' })
  }
  const send = checkShell(`python theme_push.py \\\n  publish-changes --store ${STORE} --theme 100 \\\n  --staging 200 --copy c \\\n  --change theme-changes/one \\\n  --change theme-changes/two --approved me`)
  expect(send.kind === 'confirm' && send.typed).toBe('send 2 changes to live')
  expect(send.kind === 'confirm' && send.question).toContain(`LIVE theme 100 on ${STORE}: one, two`)
  expect(kind('python theme_push.py publish-changes --theme 100 \\\n  --change x --approved me \\\n  --check')).toBe('pass')
})

test('shell: an apostrophe or a comment never hides the command after it', async () => {
  for (const command of [
    "# don't touch live\nshopify theme push --theme 100",
    "echo It\\'s ready; shopify theme push --theme 100",
    "echo it's\nshopify theme push --theme 100",
    'echo "a \\" b"; shopify theme push --theme 100',
    'echo 1 # note\nshopify theme push --theme 100',
    "echo $((1 << n))\nshopify theme push --theme 100",
  ]) {
    expect({ command, kind: kind(command) }).toEqual({ command, kind: 'deny' })
  }
  expect(checkShell("# don't\nshopify theme push --theme 100", 'powershell').kind).toBe('deny')
  expect(checkShell("Write-Output 'it''s ready'; shopify theme push --theme 100", 'powershell').kind).toBe('deny')
  expect(checkShell('$p = "C:\\brand\\"; shopify theme push --theme 100', 'powershell').kind).toBe('deny')
  expect(kind('# shopify theme push --theme 100\necho done')).toBe('pass')   // only a comment
})

test('shell: a command inside another one is read too', async () => {
  for (const command of [
    'echo "$(shopify theme push --theme 100)"',
    'x="$(cd theme && shopify theme push --theme 100)"',
    'echo "`shopify theme push --theme 100`"',
    'echo "shopify theme push --theme 100" | bash',
    'bash -c "bash -c \'shopify theme push --theme 100\'"',
    'python -c "import subprocess; subprocess.run([\'shopify\', \'theme\', \'push\', \'--theme\', \'100\'])"',
    "python - <<'EOF'\nimport os\nos.system('shopify theme push --theme 100')\nEOF",
    'node -e "require(\'child_process\').execSync(\'shopify theme publish --theme 100\')"',
    'SHOPIFY_FLAG_ALLOW_LIVE=1 python deploy.py',
  ]) {
    expect({ command, kind: kind(command) }).toEqual({ command, kind: 'deny' })
  }
  expect(checkShell("Start-Process shopify -ArgumentList 'theme','push','--theme','100'", 'powershell').kind).toBe('deny')
  expect(checkShell('Start-Process -FilePath "shopify" -ArgumentList "theme push --theme 100"', 'powershell').kind).toBe('deny')
})

test('shell: a theme change sent straight to the store is refused, a hidden one waits for the person', async () => {
  const api = `https://${STORE}/admin/api/2026-10`
  for (const command of [
    `shopify store execute -s ${STORE} --allow-mutations -q 'mutation { themePublish(id: "gid://shopify/OnlineStoreTheme/200") { theme { id } } }'`,
    `shopify store execute -s ${STORE} --allow-mutations -q 'mutation { themeFilesUpsert(themeId: "x", files: []) { userErrors { message } } }'`,
    `curl -X POST ${api}/graphql.json -d '{"query":"mutation { themeFilesUpsert }"}'`,
    `curl -X PUT ${api}/themes/100/assets.json -d @asset.json`,
    `python -c "import requests; requests.put('${api}/themes/100/assets.json', json={})"`,
  ]) {
    expect({ command, kind: kind(command) }).toEqual({ command, kind: 'deny' })
  }
  expect(checkShell(`Invoke-RestMethod -Method Put -Uri ${api}/themes/100.json -Body $b`, 'powershell').kind).toBe('deny')
  const hidden = checkShell(`shopify store execute --store ${STORE} --allow-mutations --query-file change.graphql`)
  expect(hidden.kind === 'confirm' && hidden.typed).toBe('change the store')
  expect(hidden.kind === 'confirm' && hidden.question).toContain(STORE)
  expect(kind(`curl ${api}/graphql.json -d @change.json`)).toBe('confirm')
  expect(kind(`python -c "import os; os.system('shopify store execute --store ${STORE} --allow-mutations --query-file x.graphql')"`)).toBe('confirm')
})

test('shell: ordinary work is left alone', async () => {
  for (const command of [
    `shopify store execute -s ${STORE} -q '{ themes(first: 5) { nodes { id role } } }'`,
    `shopify store execute -s ${STORE} --query-file report.graphql`,
    `curl https://${STORE}/products.json?limit=250`,
    `curl ${'https://' + STORE}/admin/api/2026-10/themes.json`,
    "git commit -m \"Don't run shopify theme push\"",
    'git commit -m "Fix bash quoting" -m "Block shopify theme push"',
    'git log --grep "bash" --grep "shopify theme push"',
    'python -c "print(1)" && node --version',
    'shopify theme push --help 2>&1 | grep nodelete',
    'python -m unittest discover -s tests/theme_push 2>&1 | tail -3',
    "for f in *.json; do python -c \"import json,sys; json.load(open(sys.argv[1]))\" \"$f\"; done",
    'echo "$(date) $(git status --short | wc -l)"',
  ]) {
    expect({ command, kind: kind(command) }).toEqual({ command, kind: 'pass' })
  }
  for (const command of ["Get-ChildItem | Where-Object { $_.Name -like '*.json' }", '$msg = @"\nshopify theme push\n"@\ngit commit -m $msg', "git commit -m @'\nIt's about shopify theme push\n'@"]) {
    expect({ command, kind: checkShell(command, 'powershell').kind }).toEqual({ command, kind: 'pass' })
  }
})

test('shell: a tangle of open quotes is answered at once', async () => {
  const started = Date.now()
  expect(kind('echo "' + '$('.repeat(20000) + '" shopify')).toBe('deny')
  expect(kind('echo "' + '$('.repeat(20000) + '"')).toBe('pass')   // nothing about a store in it
  expect(kind("a'b\"".repeat(20000) + '\nshopify theme list')).toBe('pass')
  expect(kind('bash ' + "a'b\"".repeat(20000) + '\nshopify theme list')).toBe('deny')
  expect(kind('shop\\\nify theme push --theme 100')).toBe('deny')
  expect(Date.now() - started).toBeLessThan(5000)
})

test('shell: every tool that runs a command line is read in its own shell', async () => {
  const split = 'shopify theme `\n push --theme 100'
  expect(checkTool('PowerShell', split).kind).toBe('deny')
  expect(checkTool('Monitor', 'while true; do shopify theme push --theme 100; done').kind).toBe('deny')
  expect(checkTool('mcp__terminal__run_in_terminal', 'shopify theme push --theme 100').kind).toBe('deny')
  expect(checkTool('mcp__terminal__run_in_terminal', 'shopify theme publish --theme 200').kind).toBe('confirm')
  expect(checkTool('mcp__terminal__run_in_terminal', 'npm run dev').kind).toBe('pass')
  // read as PowerShell and as bash: a backslash before a closing quote ends the string in one and not in the other
  expect(checkTool('mcp__terminal__run_in_terminal', 'cd "C:\\brand\\"; shopify theme push --theme 100').kind).toBe('deny')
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

test('engine: the terminal panel, Monitor and PowerShell are guarded too', async ($, on) => {
  engine(on)
  const ran: string[] = []
  on('tool.call', { tool: /^(?:PowerShell|Monitor)$|^mcp__terminal__/ }, (_: unknown, e: any) => { ran.push(e.tool); return { result: 'ok' } })
  for (const tool of ['PowerShell', 'Monitor', 'mcp__terminal__run_in_terminal']) {
    expect(refused(await $.tool.call({ tool, command: 'shopify theme push --theme 100', description: 'x', timeout_ms: 1000 } as any))).toMatch(/live-theme guard/)
  }
  expect(ran).toEqual([])
  expect(refused(await $.tool.call({ tool: 'mcp__terminal__run_in_terminal', command: 'npm run dev' } as any))).toBeUndefined()
  expect(ran).toEqual(['mcp__terminal__run_in_terminal'])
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
