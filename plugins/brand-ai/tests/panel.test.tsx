import { expect, test } from 'claude-code/testing'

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
const AYA = `${CENTRAL}/aya`
const BRAND = '---\nbrand: AYA Medical Spa\nsite: https://ayaskin.com\nstatus: draft\ncaptured: 2026-11-09\n---\n\n# AYA Medical Spa brand file\n'
const DESIGN = '| Name | Hex |\n|---|---|\n| Charcoal | #252525 | x |\n| Cream | #F0EADE | x |\n\n| Family | Job |\n|---|---|\n| Saans | Headings |\n'
const VOICE = '## In three words\nBold, sophisticated, welcoming\n'
const ayaDisk = { [`${AYA}/BRAND.md`]: BRAND, [`${AYA}/design.md`]: DESIGN, [`${AYA}/BRAND-VOICE.md`]: VOICE }
const PREVIEW = 'https://ayaskin.com/?preview_theme_id=189704732896'
/** A guides address, given as BRAND_AI_GUIDES_URL: the panel ships with none until the guides are published. */
const GUIDES = 'https://help.nyla.app/brand-ai'

/** A path as the fake disk keys it. On Windows the engine hands fs hooks `C:\Users\test\...` for `/Users/test/...`. */
const key = (p: string) => p.replace(/\\/g, '/').replace(/^[A-Za-z]:(?=\/)/, '')

/** The plugin's store across sessions: every write bumps the version, and a write made with an old version is refused. */
type FakeStore = { data: Record<string, unknown>; version: number }

/** A computer whose files are `disk` (absolute paths), with the central brands folder listing `dirs`. */
function computer(on: any, disk: Record<string, string>, dirs: string[] = [], saved?: Record<string, string[]>, store: FakeStore = { data: { milestones: saved }, version: 1 }, guides: string = GUIDES) {
  const env: Record<string, string> = { HOME: '/Users/test', PWD: '/work', BRAND_AI_GUIDES_URL: guides }
  on('env.get', (_: unknown, e: { name: string }) => ({ value: env[e.name] || undefined }))
  on('fs.read', (_: unknown, e: { path: string }) => (key(e.path) in disk ? { value: disk[key(e.path)] } : { deny: 'ENOENT: ' + e.path }))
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

/** AYA was captured through Brand AI in an earlier session: its milestone is saved. */
function capturedBefore(on: any) {
  const sent = computer(on, ayaDisk, ['aya'], { [AYA]: ['capture'] })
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
  await ui.input({ key: 'q-site', text: 'ayaskin.com', kind: 'submit' })
  expect((await alts(ui))[1]).toBe('Brand capture, question 2 of 7: Do you have a brand book?')
  for (let i = 0; i < 2; i++) await ui.press({ key: 'q-skip' })
  await ui.input({ key: 'q-competitors', text: 'SkinSpirit, Ever/Body', kind: 'submit' })
  await ui.input({ key: 'q-inspirations', text: '', kind: 'submit' })
  await ui.input({ key: 'q-approvers', text: '', kind: 'submit' })
  expect((await ui.find({ type: 'Input', key: 'q-never' }))?.props.submitLabel).toBe('Start brand capture')
  await ui.input({ key: 'q-never', text: 'cure', kind: 'submit' })   // typed and sent in one go: the answer still counts
  expect(sent.length).toBe(1)
  expect(sent[0]).toContain('Set up my brand from ayaskin.com.')
  expect(sent[0]).toContain('- Top 3 competitors: SkinSpirit, Ever/Body')
  expect(sent[0]).toContain('- Brand book: none')
  expect(sent[0]).toContain('- Never say or claim: cure')
  expect((await alts(ui))[1]).toBe('Brand capture: 0 pages read, 0 files written')
  await ui.unmount()
})

test('a capture that finishes shows the result and the files', async ($, on) => {
  computer(on, ayaDisk)
  on('tool.call', () => ({ result: { stdout: 'ok' } }))
  on('turn.complete', (_: unknown, e: { answer: string }) => ({ text: e.answer }))
  await $.tool.call({ tool: 'Skill', skill: 'brand-ai:brand-capture' })
  await $.tool.call({ tool: 'WebFetch', url: 'https://ayaskin.com/', prompt: 'read' })
  await $.tool.call({ tool: 'Write', file_path: `${AYA}/BRAND.md`, content: BRAND })
  await $.turn.complete({ reason: 'answer', answer: 'Your brand files are saved.', durationMs: 1, isAborted: false, turnId: 't1' })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const a = await alts(ui)
  expect(a[0]).toBe('Alpinist. Your ascent to effortless e-commerce. 20%')
  expect(a[1]).toMatch(/^AYA Medical Spa: colours #252525, #F0EADE/)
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
  await $.tool.call({ tool: 'Bash', command: 'shopify theme push', description: 'Pushing the page to the staging theme' })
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
  expect(strip).toContain('AYA Medical Spa')
  expect(strip).toContain('>ayaskin.com<')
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
  expect((await alts(ui))[0]).toBe('Alpinist. Your ascent to effortless e-commerce. 30%')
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
  computer(on, ayaDisk, ['aya'])
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  let a = await alts(ui)
  expect(a[0]).toBe('Alpinist. Your ascent to effortless e-commerce. 0%')
  expect(a[1]).toMatch(/^Welcome to Brand AI/)
  await ui.press({ key: 'w-skip' })                               // use the brand that is there; still 0% until work is done
  a = await alts(ui)
  expect(a[0]).toBe('Alpinist. Your ascent to effortless e-commerce. 0%')
  expect(a[1]).toBe('Your brand: AYA Medical Spa')
  await ui.unmount()
})

test('brand files someone else set up in the folder Claude opened in open on that brand, and work there counts', async ($, on) => {
  computer(on, { '/work/BRAND.md': BRAND, '/work/design.md': DESIGN, '/work/BRAND-VOICE.md': VOICE })
  on('tool.call', () => ({ result: { stdout: 'ok' } }))
  on('turn.complete', (_: unknown, e: { answer: string }) => ({ text: e.answer }))
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  let a = await alts(ui)
  expect(a[0]).toBe('Alpinist. Your ascent to effortless e-commerce. 0%')   // no setup was done through Brand AI here
  expect(a[1]).toBe('Your brand: AYA Medical Spa')                           // the home, not the welcome
  expect(await ui.find({ type: 'Button', key: 'w-go' })).toBeFalsy()
  expect(await ui.find({ type: 'Button', key: 'see-brand' })).toBeTruthy()
  await $.tool.call({ tool: 'Skill', skill: 'brand-ai:blog-generator' })
  await $.turn.complete({ reason: 'answer', answer: 'The draft is saved, hidden.', durationMs: 1, isAborted: false, turnId: 't9' })
  a = await alts(ui)
  expect(a[0]).toMatch(/ [1-9]\d*%$/)
  await ui.unmount()
})

test('Start new puts the bar back to 0%, and the new capture starts its progress over', async ($, on) => {
  const sent = computer(on, ayaDisk, ['aya'], { [AYA]: ['capture', 'landing'] })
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
  await ui.input({ key: 'q-site', text: 'ayaskin.com', kind: 'submit' })
  for (let i = 0; i < 6; i++) await ui.press({ key: 'q-skip' })
  expect(sent.length).toBe(1)
  expect((await alts(ui))[0]).toBe('Alpinist. Your ascent to effortless e-commerce. 0%')
  await $.tool.call({ tool: 'Write', file_path: `${AYA}/BRAND.md`, content: BRAND })
  await $.turn.complete({ reason: 'answer', answer: 'Your brand files are saved.', durationMs: 1, isAborted: false, turnId: 't7' })
  a = await alts(ui)
  expect(a[0]).toBe('Alpinist. Your ascent to effortless e-commerce. 20%')   // the landing page from before no longer counts
  await ui.unmount()
})

test('a capture that is stopped ends, so the panel is not stuck on the capturing screen', async ($, on) => {
  computer(on, ayaDisk)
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
  const sent = computer(on, ayaDisk, ['aya'], { [AYA]: ['capture'] })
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
  await ui.input({ key: 'q-site', text: 'ayaskin.com', kind: 'submit' })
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
  Object.assign(disk, ayaDisk)
  await $.tool.call({ tool: 'Write', file_path: `${AYA}/BRAND.md`, content: BRAND })
  await $.turn.complete({ reason: 'answer', answer: 'Your brand files are saved.', durationMs: 1, isAborted: false, turnId: 't1' })
  const a = await alts(ui)
  expect(a[0]).toBe('Alpinist. Your ascent to effortless e-commerce. 20%')
  expect(a[1]).toMatch(/^AYA Medical Spa:/)
  await ui.unmount()
})

test('progress another session saved meanwhile is kept, not overwritten', async ($, on) => {
  const store: FakeStore = { data: { milestones: { [AYA]: ['capture'] } }, version: 1 }
  computer(on, ayaDisk, ['aya'], undefined, store)
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: undefined }) as any)
  on('tool.call', () => ({ result: { stdout: 'ok' } }))
  on('turn.complete', (_: unknown, e: { answer: string }) => ({ text: e.answer }))
  await begin($)
  store.data = { milestones: { [AYA]: ['capture', 'blog'] } }   // another session wrote a blog post for the same brand
  store.version++
  await $.tool.call({ tool: 'Skill', skill: 'brand-ai:page-audit' })
  await $.turn.complete({ reason: 'answer', answer: 'Here is what to fix first.', durationMs: 1, isAborted: false, turnId: 't1' })
  expect([...((store.data.milestones as Record<string, string[]>)[AYA] ?? [])].sort()).toEqual(['audit', 'blog', 'capture'])
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await alts(ui))[0]).toBe('Alpinist. Your ascent to effortless e-commerce. 35%')   // 20 + 7 + 8
  await ui.unmount()
})

test('with no guides address there is no Help button, and nothing else moves', async ($, on) => {
  computer(on, {}, [], undefined, undefined, '')
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Button', key: 'help' })).toBeFalsy()
  expect((await alts(ui))[1]).toMatch(/^Welcome to Brand AI/)
  await ui.press({ key: 'w-go' })
  expect(await ui.find({ type: 'Button', key: 'help' })).toBeFalsy()
  expect((await ui.find({ type: 'Input', key: 'q-site' }))?.props.submitLabel).toBe('Next')
  await ui.unmount()
})

// ---- open items: what only the person or the client can settle, from BRAND-QUESTIONS.md and BRAND-REQUESTS.md
const QUESTIONS_MD = `# AYA Medical Spa: brand file questions (2026-11-09)

## Questions for AYA Medical Spa

We've drafted your brand file. These points only you can settle.

**Q-01 · Which name should copy use by default?**
Pages use both "AYA Medical Spa" and "AYA Skin".
A) AYA Medical Spa  B) AYA Skin  C) Other: ____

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
const REQUESTS_MD = `# AYA Medical Spa: brand file requests

- 2026-11-10 · open · from competitor-research (client refresh) · BRAND.md Competitors table: the Overlap column still
  lists Beverly Hills. Suggested: drop it.
- 2026-11-10 · done 2026-11-11 · from copywriter · Terminology: always write "medspa" as one word.
- 2026-11-11 | voice-builder | Claim limits | Never say "pain-free" | said by the owner | open
`
const QUESTIONS_DONE = QUESTIONS_MD.replace(/^(\*\*Q-0[13][^\n]*\n[^\n]*\n(?:A\)[^\n]*\n)?)/gm, '$1Answered 2026-11-12: settled\n')
  .replace('In design.md:', 'Approved 2026-11-12.\nIn design.md:')

function withOpenItems(on: any, questions = QUESTIONS_MD, requests = REQUESTS_MD) {
  const sent = computer(on, { ...ayaDisk, [`${AYA}/BRAND-QUESTIONS.md`]: questions, [`${AYA}/BRAND-REQUESTS.md`]: requests }, ['aya'], { [AYA]: ['capture'] })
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
  expect(t).toContain('For the client · Pages use both "AYA Medical Spa" and "AYA Skin".')
  expect(t).toContain('For your team · No founding year found. Needed only for anniversary copy.')
  expect(t).toContain('A change to the brand file, waiting for an OK · Suggested: drop it.')
  for (const choice of ['A) AYA Medical Spa', 'B) AYA Skin', 'C) Other: ____']) expect(t).toContain(choice)   // one line each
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
