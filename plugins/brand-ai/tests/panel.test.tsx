import { expect, mock, test } from 'claude-code/testing'

const PANE = {
  plugin: 'brand-ai',
  component: 'Pane',
  requestId: 'brand-ai',
  props: {
    title: 'Brand AI',
    isFocused: false,
    bodyColumns: 48,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 120 },
    view: {},
  },
} as const

const CENTRAL = '/Users/test/.brand-ai/brands'
const ACME = `${CENTRAL}/acme`
const BRAND = '---\nbrand: Acme Medical Spa\nsite: https://acme.example\nstatus: draft\ncaptured: 2026-11-09\n---\n\n# Acme Medical Spa brand file\n'
const DESIGN = '| Name | Hex |\n|---|---|\n| Charcoal | #1F2A30 | x |\n| Cream | #F3EEE2 | x |\n\n| Family | Job |\n|---|---|\n| Inter | Headings |\n'
const VOICE = '## In three words\nCalm, precise, friendly\n'
const acmeDisk = { [`${ACME}/BRAND.md`]: BRAND, [`${ACME}/design.md`]: DESIGN, [`${ACME}/BRAND-VOICE.md`]: VOICE }
const PREVIEW = 'https://acme.example/?preview_theme_id=140000000001'
/** A guides address, given as BRAND_AI_GUIDES_URL in place of the one the panel ships with. */
const GUIDES = 'https://help.nyla.app/brand-ai'

/** A path as the fake disk keys it. On Windows the engine hands fs hooks `C:\Users\test\...` for `/Users/test/...`. */
const key = (p: string) => p.replace(/\\/g, '/').replace(/^[A-Za-z]:(?=\/)/, '')

/** The plugin's store across sessions: every write bumps the version, and a write made with an old version is refused. */
type FakeStore = { data: Record<string, unknown>; version: number }

/** Files read from the fake disk so far, across the test. */
let diskReads = 0

/** A computer whose files are `disk` (absolute paths), with the central brands folder listing `dirs`. */
function computer(on: any, disk: Record<string, string>, dirs: string[] = [], saved?: Record<string, string[]>, store: FakeStore = { data: { milestones: saved }, version: 1 }, guides: string = GUIDES) {
  const env: Record<string, string> = { HOME: '/Users/test', PWD: '/work', BRAND_AI_GUIDES_URL: guides }
  on('env.get', (_: unknown, e: { name: string }) => ({ value: env[e.name] || undefined }))
  on('fs.read', (_: unknown, e: { path: string }) => (diskReads++, /\/\.claude-plugin\/plugin\.json$/.test(key(e.path)) ? { value: '{"name":"brand-ai","version":"0.3.9"}' } : key(e.path) in disk ? { value: disk[key(e.path)] } : { deny: 'ENOENT: ' + e.path }))
  on('fs.stat', (_: unknown, e: { path: string }) => (key(e.path) in disk ? { value: { kind: 'file', size: 10, mtimeMs: Date.UTC(2026, 10, 9), isLink: false } } : { deny: 'ENOENT: ' + e.path }))
  on('fs.list', (_: unknown, e: { path: string }) => (key(e.path) === CENTRAL ? { value: dirs.map(name => ({ name, kind: 'dir', size: 0, mtimeMs: 0, isLink: false })) } : { deny: 'ENOENT: ' + e.path }))
  on('fs.exists', () => ({ value: false }))
  on('ui.toast', () => ({ value: undefined }))
  on('store.get', (_: unknown, e: { key: string; isVersioned?: true }) => ({ value: store.data[e.key], ...(e.isVersioned ? { version: store.version } : {}) }))
  on('store.set', (_: unknown, e: { key: string; value: unknown; ifVersion?: number }) => {
    if (e.ifVersion !== undefined && e.ifVersion !== store.version) return { value: { isSet: false, version: store.version } }
    store.data[e.key] = e.value
    store.version++
    return { value: e.ifVersion !== undefined ? { isSet: true, version: store.version } : undefined }
  })
  const sent: string[] = []
  on('prompt.submit', (_: unknown, e: { text: string }) => { sent.push(e.text); return { text: e.text } })
  return sent
}

/** Acme was captured through Brand AI in an earlier session: its milestone is saved. */
function capturedBefore(on: any) {
  const sent = computer(on, acmeDisk, ['acme'], { [ACME]: ['capture'] })
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: undefined }) as any)
  return sent
}
/** Starts the session, which loads the saved milestones. Call after every on(). */
const begin = ($: any) => $.session.start({ cwd: '/work', surface: 'desktop', isInteractive: true })

const alts = async (ui: any) => (await ui.findAll({ type: 'Svg' })).map((n: any) => n.props.alt as string)

test('a first visit opens on the welcome, at 0%', async ($, on) => {
  computer(on, {})
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const a = await alts(ui)
  expect(a[0]).toBe('Alpinist. Your ascent to effortless e-commerce. 0%')
  expect(a[1]).toMatch(/^Welcome to Brand AI/)
  expect((await ui.find({ type: 'Button', key: 'w-go' }))?.props.label).toBe('Get started')
  expect(await ui.find({ type: 'Input', key: 'ask-input' })).toBeFalsy()
  await ui.unmount()
})

test('the questions lead to a brand capture with every answer', async ($, on) => {
  const sent = computer(on, {})
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'w-go' })
  expect((await alts(ui))[1]).toBe("Brand capture, question 1 of 7: What's your brand's website?")
  expect(await ui.find({ type: 'Button', key: 'q-next' })).toBeFalsy()   // one Next: the answer field's own button
  expect((await ui.find({ type: 'Input', key: 'q-site' }))?.props.submitLabel).toBe('Next')
  expect((await ui.findAll({ type: 'Button' })).filter((b: any) => /next/i.test(String(b.props.label ?? ''))).length).toBe(0)
  await ui.input({ key: 'q-site', text: '', kind: 'submit' })      // no site yet: stays
  expect((await alts(ui))[1]).toMatch(/question 1 of 7/)
  await ui.input({ key: 'q-site', text: 'acme.example', kind: 'submit' })
  expect((await alts(ui))[1]).toBe('Brand capture, question 2 of 7: Do you have a brand book?')
  for (let i = 0; i < 2; i++) await ui.press({ key: 'q-skip' })
  await ui.input({ key: 'q-competitors', text: 'SkinSpirit, Ever/Body', kind: 'submit' })
  await ui.input({ key: 'q-inspirations', text: '', kind: 'submit' })
  await ui.input({ key: 'q-approvers', text: '', kind: 'submit' })
  expect((await ui.find({ type: 'Input', key: 'q-never' }))?.props.submitLabel).toBe('Start brand capture')
  await ui.input({ key: 'q-never', text: 'cure', kind: 'submit' })   // typed and sent in one go: the answer still counts
  expect(sent.length).toBe(1)
  expect(sent[0]).toContain('Set up my brand from acme.example.')
  expect(sent[0]).toContain('- Top 3 competitors: SkinSpirit, Ever/Body')
  expect(sent[0]).toContain('- Brand book: none')
  expect(sent[0]).toContain('- Never say or claim: cure')
  expect((await alts(ui))[1]).toBe('Brand capture: 0 pages read, 0 files written')
  await ui.unmount()
})

test('the setup says what it is doing and counts pages however Claude reads them', async ($, on) => {
  computer(on, {})
  const scan = 'Saved scan.json  (61 requests, 48.2s)\n  products: 40 found, 40 analysed (products.json)\n  evidence: 14 pages saved in /tmp/evidence'
  let out = 'ok'
  on('tool.call', () => ({ result: { stdout: out } }))
  await $.tool.call({ tool: 'Skill', skill: 'brand-ai:brand-capture' })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const said = async () => (await alts(ui))[1]
  await $.tool.call({ tool: 'PowerShell', command: 'python "C:/x/scripts/scrape_site.py" https://acme.example --out s.json', description: 'Run the scan' })
  expect(await said()).toBe('Brand capture: 0 pages read, 0 files written. Scanning your website, about a minute')   // no count yet: it runs in the background
  out = scan
  await $.tool.call({ tool: 'Bash', command: 'cat scan.log', description: 'Read the scan output' })
  expect(await said()).toBe('Brand capture: 14 pages read, 0 files written')
  await $.tool.call({ tool: 'Bash', command: 'python3 scrape_site.py https://acme.example --extra-url https://acme.example/faq', description: 'Scan again' })
  expect(await said()).toBe('Brand capture: 14 pages read, 0 files written')   // a second scan reads them all again: not added up
  out = 'ok'
  await $.tool.call({ tool: 'mcp__Claude_Browser__navigate', url: 'https://acme.example/about' } as any)
  await $.tool.call({ tool: 'mcp__Claude_Browser__navigate', url: 'back' } as any)
  await $.tool.call({ tool: 'mcp__Claude_Browser__browser_batch', actions: [{ name: 'navigate', input: { url: 'acme.example/a' } }, { name: 'computer', input: {} }, { name: 'navigate', input: { url: 'acme.example/b' } }] } as any)
  await $.tool.call({ tool: 'Bash', command: 'python3 site_read.py https://acme.example/c', description: 'Read a page' })
  expect(await said()).toBe('Brand capture: 18 pages read, 0 files written')
  await $.tool.call({ tool: 'PowerShell', command: 'Get-ChildItem', description: 'List the theme files' })
  expect(await said()).toBe('Brand capture: 18 pages read, 0 files written. List the theme files')
  await ui.unmount()
})

test('a job shows what Claude does in PowerShell, a browser and the store, not only in Bash', async ($, on) => {
  capturedBefore(on)
  resultEngine(on)
  mock.clock(on)
  on('tool.call', () => ({ result: { stdout: 'ok' } }))
  await begin($)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await $.command.run({ command: 'brand-ai', args: 'Tighten up the homepage' } as any)
  const last = async () => (await alts(ui)).find((x: string) => x.startsWith('Working on'))
  await $.tool.call({ tool: 'PowerShell', command: 'python theme_push.py', description: 'Send the change to the preview' })
  expect(await last()).toBe('Working on Tighten up the homepage: Send the change to the preview')
  await $.tool.call({ tool: 'mcp__Claude_Browser__navigate', url: 'https://acme.example/' } as any)
  expect(await last()).toBe('Working on Tighten up the homepage: Reading acme.example')
  await $.tool.call({ tool: 'mcp__shop__graphql_query', query: '{ shop { name } }' } as any)
  expect(await last()).toBe('Working on Tighten up the homepage: Reading your store')
  await ui.unmount()
})

test('a capture that finishes shows the result and the files', async ($, on) => {
  computer(on, acmeDisk)
  on('tool.call', () => ({ result: { stdout: 'ok' } }))
  on('turn.complete', (_: unknown, e: { answer: string }) => ({ text: e.answer }))
  await $.tool.call({ tool: 'Skill', skill: 'brand-ai:brand-capture' })
  await $.tool.call({ tool: 'WebFetch', url: 'https://acme.example/', prompt: 'read' })
  await $.tool.call({ tool: 'Write', file_path: `${ACME}/BRAND.md`, content: BRAND })
  await $.turn.complete({ reason: 'answer', answer: 'Your brand files are saved.', durationMs: 1, isAborted: false, turnId: 't1' })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const a = await alts(ui)
  expect(a[0]).toBe('Alpinist. Your ascent to effortless e-commerce. 20%')
  expect(a[1]).toMatch(/^Acme Medical Spa: colours #1F2A30, #F3EEE2/)
  expect(a[2]).toBe('Files created: BRAND.md, BRAND-VOICE.md, design.md')
  expect((await ui.find({ type: 'Button', key: 'to-presets' }))?.props.label).toBe('Continue: choose what to do next')
  await ui.unmount()
})

test('a preset runs, shows its work, then the preview link and what is next', async ($, on) => {
  const sent = capturedBefore(on)
  on('tool.call', (_: unknown, e: { tool: string }) => ({ result: { stdout: e.tool === 'Bash' ? `View your theme: ${PREVIEW}` : 'ok' } }))
  on('turn.complete', (_: unknown, e: { answer: string }) => ({ text: e.answer }))
  await begin($)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })

  // presets: the landing page is worth the most, so it is recommended and open
  const rec = (await alts(ui)).filter((x: string) => x.includes('Recommended'))
  expect(rec[0]).toMatch(/^Page editor\./)   // the door that holds the most unfinished work
  expect(rec[1]).toBe("Build an on-brand landing page. A new page from your theme's own sections, in your voice, on the preview. Recommended.")
  expect(await ui.find({ type: 'Button', key: 'go-landing' })).toBeFalsy()   // one Run: the field's own button
  expect((await ui.find({ type: 'Input', key: 'pf-landing' }))?.props.submitLabel).toBe('Run')
  await ui.input({ key: 'pf-landing', text: '', kind: 'submit' })
  expect(sent).toEqual([])                                        // needs what the page is for
  await ui.input({ key: 'pf-landing', text: 'the winter gift guide', kind: 'submit' })   // typed and sent in one go
  expect(sent).toEqual(['Make a page for the winter gift guide. When it is done, give me the preview link.'])

  // working
  await $.tool.call({ tool: 'Bash', command: 'python scripts/theme_push.py push --store example.myshopify.com --theme 200 --copy theme-changes/2026-12-17-landing --from theme --only templates/page.landing.json', description: 'Pushing the page to the staging theme' })
  expect((await alts(ui))[1]).toBe('Working on Build an on-brand landing page: Pushing the page to the staging theme')

  // done
  await $.turn.complete({ reason: 'answer', answer: `The landing page is on the staging theme: ${PREVIEW}`, durationMs: 1, isAborted: false, turnId: 't2' })
  const a = await alts(ui)
  expect(a[0]).toBe('Alpinist. Your ascent to effortless e-commerce. 38%')
  expect(a[1]).toBe(`Ready: Build an on-brand landing page, preview ${PREVIEW}`)
  expect((await ui.find({ type: 'Button', key: 'open-preview' }))?.props.label).toBe('Open the preview')
  expect((await ui.find({ type: 'Text', text: /What's next/ }))?.text).toBe("What's next?")
  await ui.unmount()
})

test('Open the preview opens the link', async ($, on) => {
  capturedBefore(on)
  const ran: string[][] = []
  on('session.info', () => ({ value: { platform: 'macos', transcriptPath: '' } }))
  on('process.run', (_: unknown, e: { argv: readonly string[] }) => { ran.push([...e.argv]); return { value: { exitCode: 0, stdout: '', stderr: '' } } as any })
  on('tool.call', () => ({ result: { stdout: 'ok' } }))
  on('turn.complete', (_: unknown, e: { answer: string }) => ({ text: e.answer }))
  await begin($)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Button', key: 'sel-theme' }))?.props.label).toBe('Run this')
  await ui.press({ key: 'sel-theme' })                           // no field: Run this runs it
  await $.turn.complete({ reason: 'answer', answer: `Done: ${PREVIEW}`, durationMs: 1, isAborted: false, turnId: 't3' })
  await ui.press({ key: 'open-preview' })
  expect(ran.filter(a => a[0] === 'open')).toEqual([['open', PREVIEW]])
  await ui.unmount()
})

test('the home shows the shop name and address, with no brand picker, and Start new', async ($, on) => {
  capturedBefore(on)
  await begin($)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const svgs = await ui.findAll({ type: 'Svg' })
  const strip = svgs.map((n: any) => n.props).find((x: any) => String(x.alt).startsWith('Your brand'))?.source as string
  expect(strip).toContain('Acme Medical Spa')
  expect(strip).toContain('>acme.example<')
  expect(strip).not.toContain('height="10" rx="3"')
  expect(await ui.find({ type: 'Select', key: 'brand-pick' })).toBeFalsy()
  expect(await ui.find({ type: 'Button', key: 'see-brand' })).toBeTruthy()
  expect((await ui.find({ type: 'Button', key: 'new-brand' }))?.props.label).toBe('Start new')
  await ui.press({ key: 'new-brand' })                            // a new capture starts at question 1
  expect((await alts(ui))[1]).toBe("Brand capture, question 1 of 7: What's your brand's website?")
  await ui.unmount()
})

test('the terminal draws the same flow without pictures', async ($, on) => {
  computer(on, {})
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /Welcome to Brand AI/ }))?.text).toBe('Welcome to Brand AI')
  await ui.unmount()
})

test('using more Brand AI skills raises the score, once per kind of work', async ($, on) => {
  capturedBefore(on)
  on('tool.call', () => ({ result: { stdout: 'ok' } }))
  on('turn.complete', (_: unknown, e: { answer: string }) => ({ text: e.answer }))
  await begin($)
  await $.tool.call({ tool: 'Skill', skill: 'brand-ai:blog-generator' })
  await $.tool.call({ tool: 'Skill', skill: 'brand-ai:fact-checker' })
  await $.turn.complete({ reason: 'answer', answer: 'The draft is saved, hidden.', durationMs: 1, isAborted: false, turnId: 't4' })
  await $.tool.call({ tool: 'Skill', skill: 'brand-ai:blog-generator' })
  await $.turn.complete({ reason: 'answer', answer: 'Another draft.', durationMs: 1, isAborted: false, turnId: 't5' })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await alts(ui))[0]).toBe('Alpinist. Your ascent to effortless e-commerce. 32%')   // 20 + 7 + 5
  await ui.unmount()
})

test('the bar reaches 100% with Brand AI alone, and the panel offers no job that needs an add-on', async ($, on) => {
  const sent = capturedBefore(on)
  on('tool.call', () => ({ result: { stdout: 'ok' } }))
  on('turn.complete', (_: unknown, e: { answer: string }) => ({ text: e.answer }))
  await begin($)
  const work = ['page-create', 'styles-builder', 'page-audit', 'blog-generator', 'theme-audit', 'campaign-launcher', 'competitor-research', 'voice-builder', 'page-edit-content', 'fact-checker']
  for (const skill of work) await $.tool.call({ tool: 'Skill', skill: `brand-ai:${skill}` })
  await $.turn.complete({ reason: 'answer', answer: 'All done.', durationMs: 1, isAborted: false, turnId: 't-all' })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await alts(ui))[0]).toBe('Alpinist. Your ascent to effortless e-commerce. 100%')
  await ui.press({ key: 'all-skills' })
  await ui.select({ key: 'door-pick', value: 'helpers' })
  const keys = (await ui.findAll({ type: 'Button' })).map((x: any) => String(x.props.key ?? ''))
  expect(keys).toContain('open-a11y')
  expect(keys).not.toContain('open-cro')
  expect(keys).not.toContain('open-tracking')
  expect(sent).toEqual([])
  await ui.unmount()
})

test('a turn that ends on a question scores nothing yet', async ($, on) => {
  capturedBefore(on)
  on('tool.call', () => ({ result: { stdout: 'ok' } }))
  on('turn.complete', (_: unknown, e: { answer: string }) => ({ text: e.answer }))
  await begin($)
  await $.tool.call({ tool: 'Skill', skill: 'brand-ai:theme-audit' })
  await $.turn.complete({ reason: 'answer', answer: 'Which page should I audit?', durationMs: 1, isAborted: false, turnId: 't6' })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await alts(ui))[0]).toBe('Alpinist. Your ascent to effortless e-commerce. 20%')
  await ui.unmount()
})

test('brand files on the computer that were never captured here start at the welcome and 0%', async ($, on) => {
  computer(on, acmeDisk, ['acme'])
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  let a = await alts(ui)
  expect(a[0]).toBe('Alpinist. Your ascent to effortless e-commerce. 0%')
  expect(a[1]).toMatch(/^Welcome to Brand AI/)
  await ui.press({ key: 'w-skip' })                               // use the brand that is there; still 0% until work is done
  a = await alts(ui)
  expect(a[0]).toBe('Alpinist. Your ascent to effortless e-commerce. 0%')
  expect(a[1]).toBe('Your brand: Acme Medical Spa')
  await ui.unmount()
})

test('brand files someone else set up in the folder Claude opened in open on that brand, and work there counts', async ($, on) => {
  computer(on, { '/work/BRAND.md': BRAND, '/work/design.md': DESIGN, '/work/BRAND-VOICE.md': VOICE })
  on('tool.call', () => ({ result: { stdout: 'ok' } }))
  on('turn.complete', (_: unknown, e: { answer: string }) => ({ text: e.answer }))
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  let a = await alts(ui)
  expect(a[0]).toBe('Alpinist. Your ascent to effortless e-commerce. 0%')   // no setup was done through Brand AI here
  expect(a[1]).toBe('Your brand: Acme Medical Spa')                           // the home, not the welcome
  expect(await ui.find({ type: 'Button', key: 'w-go' })).toBeFalsy()
  expect(await ui.find({ type: 'Button', key: 'see-brand' })).toBeTruthy()
  await $.tool.call({ tool: 'Skill', skill: 'brand-ai:blog-generator' })
  await $.turn.complete({ reason: 'answer', answer: 'The draft is saved, hidden.', durationMs: 1, isAborted: false, turnId: 't9' })
  a = await alts(ui)
  expect(a[0]).toMatch(/ [1-9]\d*%$/)
  await ui.unmount()
})

test('Start new puts the bar back to 0%, and the new capture starts its progress over', async ($, on) => {
  const sent = computer(on, acmeDisk, ['acme'], { [ACME]: ['capture', 'landing'] })
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: undefined }) as any)
  on('tool.call', () => ({ result: { stdout: 'ok' } }))
  on('turn.complete', (_: unknown, e: { answer: string }) => ({ text: e.answer }))
  await begin($)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await alts(ui))[0]).toBe('Alpinist. Your ascent to effortless e-commerce. 38%')
  await ui.press({ key: 'new-brand' })
  let a = await alts(ui)
  expect(a[0]).toBe('Alpinist. Your ascent to effortless e-commerce. 0%')
  expect(a[1]).toBe("Brand capture, question 1 of 7: What's your brand's website?")
  await ui.input({ key: 'q-site', text: 'acme.example', kind: 'submit' })
  for (let i = 0; i < 6; i++) await ui.press({ key: 'q-skip' })
  expect(sent.length).toBe(1)
  expect((await alts(ui))[0]).toBe('Alpinist. Your ascent to effortless e-commerce. 0%')
  await $.tool.call({ tool: 'Write', file_path: `${ACME}/BRAND.md`, content: BRAND })
  await $.turn.complete({ reason: 'answer', answer: 'Your brand files are saved.', durationMs: 1, isAborted: false, turnId: 't7' })
  a = await alts(ui)
  expect(a[0]).toBe('Alpinist. Your ascent to effortless e-commerce. 20%')   // the landing page from before no longer counts
  await ui.unmount()
})

test('a capture that is stopped ends, so the panel is not stuck on the capturing screen', async ($, on) => {
  computer(on, acmeDisk)
  on('tool.call', () => ({ result: { stdout: 'ok' } }))
  on('turn.complete', (_: unknown, e: { answer: string }) => ({ text: e.answer }))
  await $.tool.call({ tool: 'Skill', skill: 'brand-capture:brand-capture' })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await alts(ui)).some(x => /^Brand capture:/.test(x))).toBe(true)
  await $.turn.complete({ reason: 'aborted', answer: '', durationMs: 1, isAborted: true, turnId: 't8' })
  const a = await alts(ui)
  expect(a.some(x => /^Brand capture:/.test(x))).toBe(false)
  expect(a[0]).toBe('Alpinist. Your ascent to effortless e-commerce. 0%')
  await ui.unmount()
})

test('a capture turn that ends with no question and no new brand file does not wait for an answer', async ($, on) => {
  computer(on, {})
  on('tool.call', () => ({ result: { stdout: 'ok' } }))
  on('turn.complete', (_: unknown, e: { answer: string }) => ({ text: e.answer }))
  await $.tool.call({ tool: 'Skill', skill: 'brand-capture:brand-capture' })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await $.turn.complete({ reason: 'answer', answer: 'Refresh done. Nothing in BRAND.md changed.', durationMs: 1, isAborted: false, turnId: 't9' })
  const a = await alts(ui)
  expect(a.some(x => /Waiting for your answer/.test(x))).toBe(false)
  expect(a.some(x => /^Brand capture:/.test(x))).toBe(false)
  await ui.unmount()
})

test('Start over on the capturing screen leaves it', async ($, on) => {
  computer(on, {})
  on('tool.call', () => ({ result: { stdout: 'ok' } }))
  await $.tool.call({ tool: 'Skill', skill: 'brand-capture:brand-capture' })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Button', key: 'cap-restart' }))?.props.label).toBe('Start over')
  await ui.press({ key: 'cap-restart' })
  const a = await alts(ui)
  expect(a.some(x => /^Brand capture:/.test(x))).toBe(false)
  expect(a[1]).toMatch(/^Welcome to Brand AI/)
  await ui.unmount()
})

test('the home shows the six doors, and each opens All doors and helpers on its own door', async ($, on) => {
  capturedBefore(on)
  await begin($)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const doors = (await ui.findAll({ type: 'Button' })).filter((b: any) => String(b.props.key ?? '').startsWith('door-'))
  expect(doors.map((b: any) => b.props.key)).toEqual(['door-brand', 'door-voice', 'door-theme', 'door-page', 'door-campaign', 'door-blog'])
  const cards = (await alts(ui)).filter(x => /^(Brand analysis|Brand voice|Theme styling|Page editor|Campaign builder|Blog writer)\./.test(x))
  expect(cards.length).toBe(6)   // each door is a card with its own title and line, like the other tiles
  await ui.press({ key: 'door-campaign' })
  const pick = await ui.find({ type: 'Select', key: 'door-pick' })
  expect((pick?.props.options as { value: string; label?: string }[]).find((o: any) => o.value === pick?.props.value)?.label).toBe('Campaign builder')   // what the closed dropdown shows
  await ui.unmount()
})

test('on Windows, Open the preview uses the default browser, files open in their app, and backslash paths count', async ($, on) => {
  const sent = computer(on, acmeDisk, ['acme'], { [ACME]: ['capture'] })
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: undefined }) as any)
  on('session.info', () => ({ value: { platform: 'windows', transcriptPath: '' } }))
  const ran: string[][] = []
  on('process.run', (_: unknown, e: { argv: readonly string[] }) => { ran.push([...e.argv]); return { value: { exitCode: 1, stdout: '', stderr: '' } } as any })
  on('tool.call', () => ({ result: { stdout: 'ok' } }))
  on('turn.complete', (_: unknown, e: { answer: string }) => ({ text: e.answer }))
  await begin($)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'sel-theme' })
  expect(sent).toEqual(['Make the site match our brand. When it is done, give me the preview link.'])
  await $.tool.call({ tool: 'Write', file_path: 'C:\\work\\notes\\theme-report.md', content: 'x' })
  await $.turn.complete({ reason: 'answer', answer: `Done: ${PREVIEW}`, durationMs: 1, isAborted: false, turnId: 't9' })
  await ui.press({ key: 'open-preview' })
  expect(ran.filter(a => a[0] === 'rundll32.exe')).toEqual([['rundll32.exe', 'url.dll,FileProtocolHandler', PREVIEW]])
  expect((await ui.find({ type: 'Button', key: 'tfo-C:/work/notes/theme-report.md' }))?.props.label).toBe('Open theme-report.md')
  await ui.press({ key: 'tfo-C:/work/notes/theme-report.md' })
  expect(ran.filter(a => a[0] === 'explorer.exe')).toEqual([['explorer.exe', 'C:\\work\\notes\\theme-report.md']])
  await ui.unmount()
})

test('answering in the chat ends the wait, and the task screen always has a way back', async ($, on) => {
  capturedBefore(on)
  on('tool.call', () => ({ result: { stdout: 'ok' } }))
  on('turn.complete', (_: unknown, e: { answer: string }) => ({ text: e.answer }))
  await begin($)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.input({ key: 'pf-landing', text: 'the winter gift guide', kind: 'submit' })
  await $.turn.complete({ reason: 'answer', answer: 'Which collection should the page lead with?', durationMs: 1, isAborted: false, turnId: 't1' })
  expect((await ui.find({ type: 'Text', text: /asked you something/ }))).toBeTruthy()
  await $.prompt.submit({ text: 'The winter collection.' })
  expect((await ui.find({ type: 'Text', text: /asked you something/ }))).toBeFalsy()
  await $.turn.complete({ reason: 'answer', answer: 'Which colour should the button be?', durationMs: 1, isAborted: false, turnId: 't2' })
  expect((await ui.find({ type: 'Button', key: 'task-leave' }))?.props.label).toBe('Back to home')
  await ui.press({ key: 'task-leave' })
  expect((await ui.find({ type: 'Text', text: /asked you something/ }))).toBeFalsy()
  expect(await ui.find({ type: 'Button', key: 'door-brand' })).toBeTruthy()
  await ui.unmount()
})

test('a capture that waited for an answer stops waiting once the person answers in the chat', async ($, on) => {
  computer(on, {})
  on('tool.call', () => ({ result: { stdout: 'ok' } }))
  on('turn.complete', (_: unknown, e: { answer: string }) => ({ text: e.answer }))
  await $.tool.call({ tool: 'Skill', skill: 'brand-capture:brand-capture' })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await $.turn.complete({ reason: 'answer', answer: 'Which theme should be your staging theme?', durationMs: 1, isAborted: false, turnId: 't1' })
  expect((await alts(ui)).some((x: string) => /Waiting for your answer/.test(x) || x.startsWith('Brand capture:'))).toBe(true)
  expect((await ui.find({ type: 'Text', text: /needs an answer from you/ }))).toBeTruthy()
  await $.prompt.submit({ text: 'Not now.' })
  expect((await ui.find({ type: 'Text', text: /needs an answer from you/ }))).toBeFalsy()
  await ui.unmount()
})

test("All doors and helpers picks a door from one dropdown, and each form sends its door's own words", async ($, on) => {
  const sent = capturedBefore(on)
  on('tool.call', () => ({ result: { stdout: 'ok' } }))
  await begin($)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Button', key: 'all-skills' }))?.props.label).toBe('All doors and helpers')
  await ui.press({ key: 'all-skills' })
  expect((await ui.findAll({ type: 'Button' })).some((b: any) => String(b.props.key ?? '').startsWith('tab-'))).toBe(false)   // no row of pills
  const pick = await ui.find({ type: 'Select', key: 'door-pick' })
  expect((pick?.props.options as { value: string; label?: string }[]).map((o: any) => o.label)).toEqual([...['Brand analysis', 'Brand voice', 'Theme styling', 'Page editor', 'Campaign builder', 'Blog writer'], 'Helpers'])
  expect(pick?.props.value).toBe('brand')   // opens on the brand door
  await ui.select({ key: 'door-pick', value: 'page' })
  expect((await ui.find({ type: 'Select', key: 'door-pick' }))?.props.value).toBe('page')
  await ui.press({ key: 'open-page-tighten' })
  expect((await ui.find({ type: 'Text', text: /Answered by/ }))?.text).toBe('Answered by the page door.')
  await ui.input({ key: 'page-tighten.page', text: 'the homepage', kind: 'change' })
  await ui.press({ key: 'run-page-tighten' })
  expect(sent).toEqual(['Tighten up the homepage.'])
  await ui.unmount()
})

/** A Windows computer that records what it opens. */
function windowsOpener(on: any) {
  on('session.info', () => ({ value: { platform: 'windows', transcriptPath: '' } }))
  const ran: string[][] = []
  on('process.run', (_: unknown, e: { argv: readonly string[] }) => { ran.push([...e.argv]); return { value: { exitCode: 1, stdout: '', stderr: '' } } as any })
  return async (ui: any) => {
    expect((await ui.find({ type: 'Button', key: 'help' }))?.props.label).toBe('Help')
    ran.length = 0
    await ui.press({ key: 'help' })
    const urls = ran.filter(a => a[0] === 'rundll32.exe').map(a => a[2])
    expect(urls.length).toBe(1)
    return urls[0]
  }
}


test('every step of the setup has one Help button that opens its own guide', async ($, on) => {
  computer(on, {})
  const help = windowsOpener(on)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await help(ui)).toBe(`${GUIDES}/getting-started`)
  await ui.press({ key: 'w-go' })
  expect((await ui.findAll({ type: 'Button' })).filter((b: any) => b.props.label === 'Help').length).toBe(1)
  expect(await help(ui)).toBe(`${GUIDES}/brand-setup#your-website`)
  await ui.input({ key: 'q-site', text: 'acme.example', kind: 'submit' })
  expect(await help(ui)).toBe(`${GUIDES}/brand-setup#brand-book`)
  await ui.press({ key: 'q-skip' })
  expect(await help(ui)).toBe(`${GUIDES}/brand-setup#the-preview-theme`)
  for (let i = 0; i < 5; i++) await ui.press({ key: 'q-skip' })
  expect((await alts(ui))[1]).toMatch(/^Brand capture:/)
  expect(await help(ui)).toBe(`${GUIDES}/brand-setup#while-it-runs`)
  await ui.unmount()
})

test('Help on the home, a task, the result and the doors opens the guide for that screen and door', async ($, on) => {
  capturedBefore(on)
  on('tool.call', () => ({ result: { stdout: 'ok' } }))
  on('turn.complete', (_: unknown, e: { answer: string }) => ({ text: e.answer }))
  const help = windowsOpener(on)
  await begin($)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await help(ui)).toBe(`${GUIDES}/home`)
  await ui.press({ key: 'see-brand' })
  expect(await help(ui)).toBe(`${GUIDES}/brand-files`)
  await ui.press({ key: 'to-presets' })
  await ui.press({ key: 'door-campaign' })
  expect(await help(ui)).toBe(`${GUIDES}/doors-and-helpers#campaign-builder`)
  await ui.select({ key: 'door-pick', value: 'helpers' })
  expect(await help(ui)).toBe(`${GUIDES}/doors-and-helpers#helpers`)
  await ui.select({ key: 'door-pick', value: 'page' })
  await ui.press({ key: 'open-page-tighten' })
  expect(await help(ui)).toBe(`${GUIDES}/doors-and-helpers#page-editor`)
  await ui.input({ key: 'page-tighten.page', text: 'the homepage', kind: 'change' })
  await ui.press({ key: 'run-page-tighten' })
  expect(await help(ui)).toBe(`${GUIDES}/while-claude-works`)
  await $.turn.complete({ reason: 'answer', answer: `Done: ${PREVIEW}`, durationMs: 1, isAborted: false, turnId: 't3' })
  expect(await help(ui)).toBe(`${GUIDES}/preview-and-go-live`)
  await ui.unmount()
})

test('a helper agent that finishes during brand setup does not end it, and the setup still counts', async ($, on) => {
  const disk: Record<string, string> = {}
  computer(on, disk)
  on('tool.call', () => ({ result: { stdout: 'ok' } }))
  on('turn.complete', (_: unknown, e: { answer: string }) => ({ text: e.answer }))
  await $.tool.call({ tool: 'Skill', skill: 'brand-ai:brand-capture' })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  // Claude sends a helper agent to research the brands; it reports back before any brand file exists
  await $.turn.complete({ reason: 'answer', answer: 'Research on five brands, done.', durationMs: 1, isAborted: false, turnId: 'h1', agentId: 'helper-1' })
  expect((await alts(ui)).some((x: string) => /^Brand capture:/.test(x))).toBe(true)
  Object.assign(disk, acmeDisk)
  await $.tool.call({ tool: 'Write', file_path: `${ACME}/BRAND.md`, content: BRAND })
  await $.turn.complete({ reason: 'answer', answer: 'Your brand files are saved.', durationMs: 1, isAborted: false, turnId: 't1' })
  const a = await alts(ui)
  expect(a[0]).toBe('Alpinist. Your ascent to effortless e-commerce. 20%')
  expect(a[1]).toMatch(/^Acme Medical Spa:/)
  await ui.unmount()
})

test('progress another session saved meanwhile is kept, not overwritten', async ($, on) => {
  const store: FakeStore = { data: { milestones: { [ACME]: ['capture'] } }, version: 1 }
  computer(on, acmeDisk, ['acme'], undefined, store)
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: undefined }) as any)
  on('tool.call', () => ({ result: { stdout: 'ok' } }))
  on('turn.complete', (_: unknown, e: { answer: string }) => ({ text: e.answer }))
  await begin($)
  store.data = { milestones: { [ACME]: ['capture', 'blog'] } }   // another session wrote a blog post for the same brand
  store.version++
  await $.tool.call({ tool: 'Skill', skill: 'brand-ai:page-audit' })
  await $.turn.complete({ reason: 'answer', answer: 'Here is what to fix first.', durationMs: 1, isAborted: false, turnId: 't1' })
  expect([...((store.data.milestones as Record<string, string[]>)[ACME] ?? [])].sort()).toEqual(['audit', 'blog', 'capture'])
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await alts(ui))[0]).toBe('Alpinist. Your ascent to effortless e-commerce. 35%')   // 20 + 7 + 8
  await ui.unmount()
})

test('Help opens the guides on GitHub, by file name, unless another address is given', async ($, on) => {
  computer(on, {}, [], undefined, undefined, '')
  const help = windowsOpener(on)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await help(ui)).toBe('https://github.com/nylaapp/brand-ai/blob/main/guides/brand-ai/getting-started.md')
  await ui.press({ key: 'w-go' })
  expect(await help(ui)).toBe('https://github.com/nylaapp/brand-ai/blob/main/guides/brand-ai/brand-setup.md#your-website')
  await ui.unmount()
})

test('with no guides address there is no Help button, and nothing else moves', async ($, on) => {
  computer(on, {}, [], undefined, undefined, 'none')
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Button', key: 'help' })).toBeFalsy()
  expect((await alts(ui))[1]).toMatch(/^Welcome to Brand AI/)
  await ui.press({ key: 'w-go' })
  expect(await ui.find({ type: 'Button', key: 'help' })).toBeFalsy()
  expect((await ui.find({ type: 'Input', key: 'q-site' }))?.props.submitLabel).toBe('Next')
  await ui.unmount()
})

// ---- open items: what only the person or the client can settle, from BRAND-QUESTIONS.md and BRAND-REQUESTS.md
const QUESTIONS_MD = `# Acme Medical Spa: brand file questions (2026-11-09)

## Questions for Acme Medical Spa

We've drafted your brand file. These points only you can settle.

**Q-01 · Which name should copy use by default?**
Pages use both "Acme Medical Spa" and "Acme Skin".
A) Acme Medical Spa  B) Acme Skin  C) Other: ____

**Q-02 · How many years in business?**
The site says "over 25 years"; a 2018 post says 15.
A) Over 25 years  B) Other: ____
Answered 2026-11-10: A (from the owner)

## Held for later (not sent to the client)

For whoever reviews BRAND.md.

**Q-03 · Founding year**
No founding year found. Needed only for anniversary copy.

**Q-04 · Search Console property**
Not found.
Answered 2026-11-10: none yet (from the owner)

**Proposed design values (for the designer or approver, not the client)**
In design.md: focus ring, disabled opacity, caption style.

**Other notes for the reviewer**
- Only two competitors were named.
`
const REQUESTS_MD = `# Acme Medical Spa: brand file requests

- 2026-11-10 · open · from competitor-research (client refresh) · BRAND.md Competitors table: the Overlap column still
  lists Beverly Hills. Suggested: drop it.
- 2026-11-10 · done 2026-11-11 · from copywriter · Terminology: always write "medspa" as one word.
- 2026-11-11 | voice-builder | Claim limits | Never say "pain-free" | said by the owner | open
`
const QUESTIONS_DONE = QUESTIONS_MD.replace(/^(\*\*Q-0[13][^\n]*\n[^\n]*\n(?:A\)[^\n]*\n)?)/gm, '$1Answered 2026-11-12: settled\n')
  .replace('In design.md:', 'Approved 2026-11-12.\nIn design.md:')

function withOpenItems(on: any, questions = QUESTIONS_MD, requests = REQUESTS_MD) {
  const sent = computer(on, { ...acmeDisk, [`${ACME}/BRAND-QUESTIONS.md`]: questions, [`${ACME}/BRAND-REQUESTS.md`]: requests }, ['acme'], { [ACME]: ['capture'] })
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: undefined }) as any)
  return sent
}
const texts = async (ui: any) => (await ui.findAll({ type: 'Text' })).map((n: any) => String(n.text ?? ''))

test('Open items on the home lists only what is still open, and who settles each one', async ($, on) => {
  withOpenItems(on)
  await begin($)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const btn = await ui.find({ type: 'Button', key: 'open-items' })
  expect(btn?.props.label).toBe('Open items · 5')
  expect(btn?.props.variant).toBe('primary')

  await ui.press({ key: 'open-items' })
  const t = await texts(ui)
  expect(t).toContain('Open items · 5')
  for (const title of ['Which name should copy use by default?', 'Founding year', 'Proposed design values',
    'BRAND.md Competitors table: the Overlap column still lists Beverly Hills.', 'Never say "pain-free"']) expect(t).toContain(title)
  for (const closed of ['How many years in business?', 'Search Console property', 'Other notes for the reviewer']) expect(t).not.toContain(closed)
  expect(t.join('\n')).not.toContain('medspa')                                      // a change already applied
  expect(t).toContain('For the client · Pages use both "Acme Medical Spa" and "Acme Skin".')
  expect(t).toContain('For your team · No founding year found. Needed only for anniversary copy.')
  expect(t).toContain('A change to the brand file, waiting for an OK · Suggested: drop it.')
  for (const choice of ['A) Acme Medical Spa', 'B) Acme Skin', 'C) Other: ____']) expect(t).toContain(choice)   // one line each
  expect((await ui.find({ type: 'Input', key: 'oa-Q-01' }))?.props.placeholder).toBe('Your answer, for example B')
  expect((await ui.find({ type: 'Input', key: 'oa-Q-03' }))?.props.placeholder).toBe('Your answer')
  expect((await ui.find({ type: 'Input', key: 'oa-R-1' }))?.props.placeholder).toBe('Yes to apply it, or what to do instead')
  expect((await ui.find({ type: 'Input', key: 'oa-design' }))?.props.placeholder).toBe('Approve, or what to change')
  expect((await ui.find({ type: 'Input', key: 'oa-Q-01' }))?.props.submitLabel).toBe('Send')
  expect(await ui.find({ type: 'Button', key: 'oif-BRAND-QUESTIONS.md' })).toBeTruthy()
  expect(await ui.find({ type: 'Button', key: 'oif-BRAND-REQUESTS.md' })).toBeTruthy()

  await ui.press({ key: 'open-back' })
  expect(await ui.find({ type: 'Button', key: 'see-brand' })).toBeTruthy()
  await ui.press({ key: 'see-brand' })                                              // the brand and files screen offers it too
  expect((await ui.find({ type: 'Button', key: 'open-items' }))?.props.label).toBe('Open items · 5')
  expect(await ui.find({ type: 'Text', text: /^5 open items: things only you or the client can settle/ })).toBeTruthy()
  await ui.unmount()
})

test('answers typed on several open items go to Claude in one message, then the panel shows the work', async ($, on) => {
  const sent = withOpenItems(on)
  on('turn.complete', (_: unknown, e: { answer: string }) => ({ text: e.answer }))
  await begin($)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'open-items' })
  await ui.input({ key: 'oa-Q-03', text: '   ', kind: 'submit' })                      // nothing typed: nothing sent
  expect(sent.length).toBe(0)
  await ui.input({ key: 'oa-Q-01', text: 'B', kind: 'change' })
  expect((await ui.find({ type: 'Input', key: 'oa-Q-01' }))?.props.submitLabel).toBe('Send')
  expect((await ui.find({ type: 'Input', key: 'oa-R-1' }))?.props.submitLabel).toBe('Send 2 answers')
  await ui.input({ key: 'oa-R-1', text: 'yes, apply it', kind: 'submit' })
  expect(sent).toEqual([[
    'Here are the answers to the brand questions:',
    '- Q-01 (Which name should copy use by default?): B',
    '- The brand file change asked for on 2026-11-10 ("BRAND.md Competitors table: the Overlap column still lists Beverly Hills."): yes, apply it',
  ].join('\n')])
  expect((await alts(ui))[1]).toMatch(/^Working on Your 2 answers/)

  await $.turn.complete({ reason: 'answer', answer: 'The brand file is updated.', durationMs: 1, isAborted: false, turnId: 't1' })
  expect((await ui.find({ type: 'Button', key: 'open-items' }))?.props.label).toBe('Open items · 5')   // the done screen leads back
  await ui.press({ key: 'open-items' })
  expect((await ui.find({ type: 'Input', key: 'oa-Q-01' }))?.props.value).toBe('')                    // sent answers are cleared
  await ui.unmount()
})

test('with nothing open there is no Open items button', async ($, on) => {
  withOpenItems(on, QUESTIONS_DONE, REQUESTS_MD.replace(/\bopen\b/g, 'done 2026-11-12'))
  await begin($)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Button', key: 'see-brand' })).toBeTruthy()
  expect(await ui.find({ type: 'Button', key: 'open-items' })).toBeFalsy()
  await ui.press({ key: 'see-brand' })
  expect(await ui.find({ type: 'Button', key: 'open-items' })).toBeFalsy()
  expect(await ui.find({ type: 'Text', text: /open item/ })).toBeFalsy()
  await ui.unmount()
})

// ---------------------------------------------------------------- the result screen and /brand-ai <words>

const RESULT = 'mcp__brand-ai__show_result'
const RECORD = `${ACME}/theme-changes/2026-12-14-hero/change-pack.md`

/** The engine's own answers the result screen needs: the pane opens, the tool is registered. */
function resultEngine(on: any) {
  const opened: string[] = []
  on('ui.open', (_: unknown, e: { id: string }) => { opened.push(e.id); return { value: { isPlaced: true } } })
  const tools: string[] = []
  on('tool.register', (_: unknown, e: { name: string }) => { tools.push(e.name); return { value: { tool: `mcp__brand-ai__${e.name}` } } as any })
  return { opened, tools }
}


test('/brand-ai with words opens the panel and sends the words as her own message; bare /brand-ai only opens it', async ($, on) => {
  const sent = capturedBefore(on)
  const { opened } = resultEngine(on)
  const clock = mock.clock(on)
  await begin($)
  const bare = await $.command.run({ command: 'brand-ai', args: '' } as any)
  expect(bare.text).toBe('Brand AI panel opened.')
  expect(sent).toEqual([])
  const typed = await $.command.run({ command: 'brand-ai', args: '  Make the Winter Blend description sound like us  ' } as any)
  expect(typed.text).toBe('Brand AI panel opened. Working on it.')
  expect(opened).toEqual(['brand-ai', 'brand-ai'])
  expect(sent).toEqual([])                                   // not while the command runs: it would wait on itself
  await clock.advance(1)
  expect(sent).toEqual(['Make the Winter Blend description sound like us'])
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await alts(ui))[1]).toBe('Working on Make the Winter Blend description sound like us: starting')
  await ui.unmount()
})

test('the panel registers the result tool in the prompt, not behind a search', async ($, on) => {
  capturedBefore(on)
  const specs: any[] = []
  on('tool.register', (_: unknown, e: any) => { specs.push(e); return { value: { tool: `mcp__brand-ai__${e.name}` } } as any })
  await begin($)
  expect(specs.map(s => s.name)).toEqual(['show_result'])
  expect(specs[0].isDeferred).toBe(false)
  expect(specs[0].inputSchema.required).toEqual(['title', 'summary'])
  expect(specs[0].description).toContain('Your last message must still say everything')
})

test('copy options show as cards: Use this one sends her pick, Copy puts the text on the clipboard', async ($, on) => {
  const sent = capturedBefore(on)
  const { opened } = resultEngine(on)
  const copied: { text: string; surface?: string }[] = []
  on('ui.copy', (_: unknown, e: { text: string; surface?: string }) => { copied.push(e); return { value: { isCopied: true } } })
  await begin($)
  const answer = await $.tool.call({
    tool: RESULT, title: 'Winter Blend description', summary: 'Three descriptions in your voice. B is the closest to your other coffees.',
    options: [
      { name: 'Option A: short', text: '<p>Dark, sweet, slow.</p>' },
      { name: 'Option B: story', text: 'Roasted in small batches.\n\nShipped the day it is roasted.', isRecommended: true },
      { name: 'Option C: plain', text: 'A winter coffee.' },
      { name: 'Option D: one too many', text: 'never shown' },
    ],
    steps: [{ text: 'In Shopify, open Products, then Winter Blend.', link: 'https://admin.shopify.com/store/acme/products/1' }, { text: 'Paste it in Description and select Save.' }],
    checks: ['The "shipped the day it is roasted" line: is it true for every order?'],
    next: 'Tighten up the Winter Blend page', record: RECORD,
  } as any)
  expect(opened).toEqual(['brand-ai'])
  // The engine accepts a plugin tool's result only as text or content blocks; an object is refused (2026-12-15 replays).
  expect(typeof (answer as any).result).toBe('string')
  expect((answer as any).result).toContain('Shown in the Brand AI panel')
  expect((answer as any).result).toContain('Never mention the panel')
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await alts(ui))[1]).toBe('Ready: Winter Blend description')
  const t = await texts(ui)
  expect(t).toContain('Pick one')
  expect(t).toContain('Option B: story  · Recommended')
  expect(t).toContain('Dark, sweet, slow.')                         // tags taken out on screen
  expect(t.some((x: string) => x.includes('never shown'))).toBe(false)   // three options at most
  expect(t).toContain('1. In Shopify, open Products, then Winter Blend.')
  expect(t).toContain('• The "shipped the day it is roasted" line: is it true for every order?')
  expect(t.some((x: string) => /\.md\b|theme-changes/.test(x))).toBe(false)   // no file names on the screen
  expect((await ui.find({ type: 'Button', key: 'sh-steplink-0' }))?.props.label).toBe('Open in Shopify')
  expect(await ui.find({ type: 'Button', key: 'sh-undo' })).toBeFalsy()     // nothing on the preview changed
  expect((await ui.find({ type: 'Button', key: 'sh-record' }))?.props.label).toBe('Full record')

  await ui.press({ key: 'sh-copy-0' })
  expect(copied.map(c => c.text)).toEqual(['<p>Dark, sweet, slow.</p>'])   // Copy copies the text as given
  expect(copied[0]?.surface).toBe('desktop')
  await ui.press({ key: 'sh-use-1' })
  expect(sent).toEqual(['Use Option B: story.'])
  expect((await alts(ui))[1]).toBe('Working on Option B: story: starting')
  await ui.unmount()
})

test("where the pane's own copy can't, Copy uses the computer's clipboard", async ($, on) => {
  capturedBefore(on)
  resultEngine(on)
  on('ui.copy', () => ({ value: { isCopied: false, reason: 'no-clipboard' } }))
  on('session.info', () => ({ value: { platform: 'windows', transcriptPath: '' } }))
  const ran: { argv: string[]; stdin?: string }[] = []
  on('process.run', (_: unknown, e: { argv: readonly string[]; init?: { stdin?: string } }) => { ran.push({ argv: [...e.argv], stdin: e.init?.stdin }); return { value: { exitCode: 0, stdout: '', stderr: '' } } as any })
  await begin($)
  await $.tool.call({ tool: RESULT, title: 'Headline', summary: 'One headline.', options: [{ name: 'Your headline', text: 'Coffee for slow mornings — café' }] } as any)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Button', key: 'sh-use-0' })).toBeFalsy()   // one text: nothing to pick
  await ui.press({ key: 'sh-copy-0' })
  const clip = ran.find(r => r.argv[0] === 'powershell.exe')
  expect(clip?.stdin).toBe('Coffee for slow mornings — café')
  expect(clip?.argv.join(' ')).toContain('Set-Clipboard')
  await ui.unmount()
})

test('a review shows five fixes at most, grouped by who does each, and sends only the ones she picks', async ($, on) => {
  const sent = capturedBefore(on)
  resultEngine(on)
  on('session.info', () => ({ value: { platform: 'macos', transcriptPath: '' } }))
  const ran: string[][] = []
  on('process.run', (_: unknown, e: { argv: readonly string[] }) => { ran.push([...e.argv]); return { value: { exitCode: 0, stdout: '', stderr: '' } } as any })
  await begin($)
  await $.tool.call({
    tool: RESULT, title: 'Homepage review', summary: 'The homepage reads well. Five things would help people book.',
    fixes: [
      { n: 1, title: 'Say where the beans come from', why: 'Buyers ask before they spend this much.', who: 'brand-ai' },
      { n: 2, title: 'Add the roast date to product photos', why: 'Most buyers look for it first.', who: 'you', link: 'https://admin.shopify.com/store/acme/products' },
      { n: 3, title: 'Move the reviews above the footer', who: 'brand-ai' },
      { n: 4, title: 'Fix the booking app on phones', who: 'other' },
      { n: 5, title: 'Shorten the hero text', who: 'brand-ai' },
      { n: 6, title: 'A sixth fix', who: 'brand-ai' },
    ],
    record: RECORD, next: 'Do fixes 1 and 3',
  } as any)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const t = await texts(ui)
  expect(t).toContain('Top fixes · 5')
  expect(t.filter((x: string) => /^(Brand AI can do|You do these|For someone else)/.test(x))).toEqual([
    'Brand AI can do these on the preview', 'You do these in Shopify', 'For someone else (an app, a developer, a photographer)',
  ])
  expect(t.some((x: string) => x.includes('A sixth fix'))).toBe(false)
  expect(await ui.find({ type: 'Button', key: 'sh-pick-2' })).toBeFalsy()          // hers to do: no pick, a link
  expect((await ui.find({ type: 'Button', key: 'sh-fixlink-2' }))?.props.label).toBe('Open in Shopify')
  expect((await ui.find({ type: 'Button', key: 'sh-record' }))?.props.label).toBe('Full review')

  await ui.press({ key: 'sh-apply' })
  expect(sent).toEqual([])                                                          // nothing picked yet
  await ui.press({ key: 'sh-pick-1' })
  await ui.press({ key: 'sh-pick-5' })
  await ui.press({ key: 'sh-pick-5' })                                              // picked, then unpicked
  await ui.press({ key: 'sh-pick-3' })
  expect((await ui.find({ type: 'Button', key: 'sh-pick-1' }))?.props.label).toBe('Picked ✓')
  expect((await ui.find({ type: 'Button', key: 'sh-apply' }))?.props.label).toBe('Do the 2 fixes I picked')
  await ui.press({ key: 'sh-fixlink-2' })
  await ui.press({ key: 'sh-record' })
  expect(ran.filter(a => a[0] === 'open')).toEqual([['open', 'https://admin.shopify.com/store/acme/products'], ['open', RECORD]])
  await ui.press({ key: 'sh-apply' })
  expect(sent).toEqual(['Do these fixes: 1 (Say where the beans come from), 3 (Move the reviews above the footer).'])
  await ui.unmount()
})

test('a change shows the preview, Undo and the next step, and a task that shows a result ends on it', async ($, on) => {
  const sent = capturedBefore(on)
  resultEngine(on)
  on('tool.call', (_: unknown, e: { tool: string }) => ({ result: { stdout: 'ok' } }))
  on('turn.complete', (_: unknown, e: { answer: string }) => ({ text: e.answer }))
  await begin($)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'sel-theme' })                                  // a preset runs
  await $.tool.call({ tool: RESULT, title: 'Brand colours on the site', summary: 'Your colours and fonts are on the preview.', preview: PREVIEW, changed: true,
    pictures: [{ label: 'before and after on a phone', path: `${ACME}/theme-changes/2026-12-14-colours/after-mobile.png` }], next: 'Tighten up the homepage' } as any)
  expect((await alts(ui))[1]).toBe(`Ready: Brand colours on the site, preview ${PREVIEW}`)   // up as soon as it is shown
  await $.turn.complete({ reason: 'answer', answer: `Your colours are on the preview: ${PREVIEW}. To undo, type: Undo that`, durationMs: 1, isAborted: false, turnId: 't9' })
  expect((await alts(ui))[1]).toBe(`Ready: Brand colours on the site, preview ${PREVIEW}`)   // not the plain done screen
  expect((await ui.find({ type: 'Button', key: 'sh-preview' }))?.props.label).toBe('Open the preview')
  expect((await ui.find({ type: 'Button', key: 'sh-pic-0' }))?.props.label).toBe('See before and after on a phone')
  expect((await ui.find({ type: 'Button', key: 'sh-next' }))?.props.label).toBe('Next: Tighten up the homepage')
  await ui.press({ key: 'sh-undo' })
  expect(sent.slice(-1)).toEqual(['Undo that'])
  expect((await alts(ui))[1]).toBe('Working on Undo that: starting')
  await ui.unmount()
})

test('the result screen draws on the terminal too, with no pictures', async ($, on) => {
  capturedBefore(on)
  resultEngine(on)
  await begin($)
  await $.tool.call({ tool: RESULT, title: 'Homepage headline', summary: 'The new headline is on the preview.', preview: PREVIEW, changed: true } as any)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Svg' })).toBeFalsy()
  expect(await texts(ui)).toContain('Ready: Homepage headline')
  expect((await ui.find({ type: 'Button', key: 'sh-undo' }))?.props.label).toBe('Undo that')
  await ui.unmount()
})

test('Change a page says where a document or a screenshot goes', async ($, on) => {
  capturedBefore(on)
  await begin($)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'all-skills' })
  await ui.select({ key: 'door-pick', value: 'page' })
  await ui.press({ key: 'open-page-change' })
  expect(await texts(ui)).toContain('Have a document or a screenshot with the changes? Drop it in the chat and say which page it is for.')
  await ui.unmount()
})

test('typing in a field never draws older text back under the cursor', async ($, on) => {
  computer(on, {})
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'w-go' })
  const drawn = async () => (await ui.find({ type: 'Input', key: 'q-site' }))?.props.value
  // Each keystroke saves and redraws; the field keeps the text it appeared with, so the typing is never replaced
  for (const text of ['a', 'ac', 'acm', 'acme', 'acme.example']) {
    await ui.input({ key: 'q-site', text, kind: 'change' })
    expect(await drawn()).toBe('')
  }
  await ui.input({ key: 'q-site', text: 'acme.example', kind: 'submit' })
  expect((await alts(ui))[1]).toMatch(/question 2 of 7/)
  await ui.press({ key: 'q-back' })                                      // back again: the field starts from what was typed
  expect(await drawn()).toBe('acme.example')
  await ui.input({ key: 'q-site', text: 'acme.exampl', kind: 'change' })  // deleting a letter: still not drawn back
  expect(await drawn()).toBe('acme.example')
  await ui.unmount()
})

test('the search and the door forms keep the typing too, and still update as she types', async ($, on) => {
  const sent = capturedBefore(on)
  on('tool.call', () => ({ result: { stdout: 'ok' } }))
  await begin($)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'all-skills' })
  await ui.input({ key: 'search', text: 'blo', kind: 'change' })
  await ui.input({ key: 'search', text: 'blog', kind: 'change' })
  expect((await ui.find({ type: 'Input', key: 'search' }))?.props.value).toBe('')
  expect((await ui.find({ type: 'Text', text: /match/ }))?.text).toMatch(/^\d+ match(es)?$/)   // the list follows the typing
  await ui.input({ key: 'search', text: '', kind: 'change' })
  await ui.select({ key: 'door-pick', value: 'page' })
  await ui.press({ key: 'open-page-tighten' })
  await ui.input({ key: 'page-tighten.page', text: 'the home', kind: 'change' })
  await ui.input({ key: 'page-tighten.page', text: 'the homepage', kind: 'change' })
  expect((await ui.find({ type: 'Input', key: 'page-tighten.page' }))?.props.value).toBe('')
  expect(await ui.find({ type: 'Text', text: 'Tighten up the homepage.' })).toBeTruthy()   // the preview follows the typing
  await ui.press({ key: 'run-page-tighten' })
  expect(sent).toEqual(['Tighten up the homepage.'])
  await ui.unmount()
})

test('typing reads no files: a keystroke redraws from the brand files read just before', async ($, on) => {
  capturedBefore(on)
  await begin($)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Input', key: 'pf-landing' })).toBeTruthy()
  const before = diskReads
  for (const text of ['t', 'th', 'the', 'the w', 'the winter']) await ui.input({ key: 'pf-landing', text, kind: 'change' })
  expect(diskReads).toBe(before)
  expect((await ui.find({ type: 'Input', key: 'pf-landing' }))?.props.value).toBe('')
  await ui.unmount()
})

test('a long question help is shown whole on its card', async ($, on) => {
  computer(on, {})
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'w-go' })
  await ui.input({ key: 'q-site', text: 'acme.example', kind: 'submit' })
  await ui.press({ key: 'q-skip' })
  const card = (await ui.findAll({ type: 'Svg' })).map((n: any) => n.props).find((p: any) => String(p.alt).includes('question 3 of 7'))
  expect(card?.source).toContain('make one.')
  expect(card?.source).not.toContain('…')
  await ui.unmount()
})

test('on a narrow terminal the questions draw as text with their help, and typing is kept there too', async ($, on) => {
  computer(on, {})
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal', props: { ...PANE.props, bodyColumns: 28 } })
  await ui.press({ key: 'w-go' })
  expect((await ui.find({ type: 'Text', text: /^BRAND CAPTURE/ }))?.text).toBe('BRAND CAPTURE · QUESTION 1 OF 7')
  expect((await ui.find({ type: 'Text', text: /Claude reads its public pages/ }))?.text).toBe('Your store or website address. Claude reads its public pages.')
  await ui.input({ key: 'q-site', text: 'acme', kind: 'change' })
  expect((await ui.find({ type: 'Input', key: 'q-site' }))?.props.value).toBe('')
  await ui.unmount()
})

test('a chat on Claude\'s servers says so before the setup starts', async ($, on) => {
  computer(on, {})
  on('session.info', () => ({ value: { platform: 'linux', transcriptPath: '', isHosted: true } }))
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /Claude's servers/ }))?.text).toMatch(/^This chat runs on Claude's servers, not on your computer\./)
  await ui.press({ key: 'w-go' })
  expect((await ui.find({ type: 'Text', text: /Claude's servers/ }))?.text).toMatch(/Open the Claude desktop app, go to the Code tab/)
  await ui.unmount()
})

test('a chat with no folder of its own says files would land in the home folder', async ($, on) => {
  computer(on, {})
  on('session.info', () => ({ value: { platform: 'macos', transcriptPath: '' } }))
  on('session.cwd', () => ({ value: '/Users/test' }))
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /no folder of its own/ }))?.text).toMatch(/^This chat has no folder of its own/)
  await ui.unmount()
})

test('a chat in a folder on this computer shows no warning', async ($, on) => {
  computer(on, {})
  on('session.info', () => ({ value: { platform: 'macos', transcriptPath: '' } }))
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /Claude's servers|no folder of its own/ })).toBeFalsy()
  await ui.unmount()
})

test('Check my computer first hands the tool check to Claude and follows it', async ($, on) => {
  const sent = computer(on, {})
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Button', key: 'w-check' }))?.props.label).toBe('Check my computer first')
  await ui.press({ key: 'w-check' })
  expect(sent).toEqual(['Check my computer for Brand AI.'])
  expect((await alts(ui))[1]).toMatch(/^Working on Checking your computer/)
  await ui.unmount()
})

test('the panel shows its version, and says when a newer one is out and how to get it', async ($, on) => {
  computer(on, {})
  const clock = mock.clock(on)
  let asked = 0
  on('http.fetch', () => { asked++; return { value: { status: 200, ok: true, headers: {}, text: '{"plugins":[{"name":"brand-ai","version":"0.3.10"}]}' } } as any })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await clock.advance(1)                                            // the lookup runs just after the first drawing
  await ui.press({ key: 'w-go' })
  expect(await ui.find({ type: 'Text', text: 'Brand AI 0.3.9' })).toBeTruthy()
  expect((await ui.find({ type: 'Text', text: /is out/ }))?.text).toMatch(/^Brand AI 0\.3\.10 is out \(you have 0\.3\.9\)\. To update:/)
  expect(asked).toBe(1)                                             // looked up once a session
  await ui.unmount()
})

test('the picture of the brand\'s site is taken after the home is drawn, not while it is drawn', async ($, on) => {
  computer(on, { ...acmeDisk, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome': 'app' }, ['acme'], { [ACME]: ['capture'] })
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: undefined }) as any)
  on('session.info', () => ({ value: { platform: 'macos', transcriptPath: '' } }))
  const ran: string[][] = []
  on('process.run', (_: unknown, e: { argv: readonly string[] }) => { ran.push([...e.argv]); return { value: { exitCode: 1, stdout: '', stderr: '' } } as any })
  const clock = mock.clock(on)
  await begin($)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(ran.length).toBe(0)                                        // nothing runs inside the drawing
  await clock.advance(1)
  expect(ran.some(a => a.some(x => x.startsWith('--screenshot=')) && a.includes('https://acme.example/'))).toBe(true)
  await ui.unmount()
})

test('Find old info on the site runs from a quick start and from the page door, and changes nothing', async ($, on) => {
  const sent = capturedBefore(on)
  await begin($)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await alts(ui)).some((x: string) => x.startsWith('Find old info on the site.'))).toBe(true)
  await ui.press({ key: 'sel-find' })
  await ui.input({ key: 'pf-find', text: '', kind: 'submit' })
  expect(sent).toEqual([])                                           // needs what to find
  await ui.input({ key: 'pf-find', text: '"48 Juniper Street"', kind: 'submit' })
  expect(sent).toEqual(['Find every place on our site that still says "48 Juniper Street". Show me where each one is and where it is fixed. Change nothing yet.'])
  await ui.press({ key: 'task-leave' })
  await ui.press({ key: 'all-skills' })
  await ui.select({ key: 'door-pick', value: 'page' })
  await ui.press({ key: 'open-page-find' })
  await ui.input({ key: 'page-find.old', text: '48 Juniper', kind: 'change' })
  await ui.input({ key: 'page-find.now', text: '210 Harbor', kind: 'change' })
  await ui.press({ key: 'run-page-find' })
  expect(sent[1]).toBe('Find every place on our site that still says "48 Juniper" (it should say "210 Harbor" now). Show me where each one is and where it is fixed. Change nothing yet.')
  await ui.unmount()
})
