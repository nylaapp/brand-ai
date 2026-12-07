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

/** A path as the fake disk keys it. On Windows the engine hands fs hooks `C:\Users\test\...` for `/Users/test/...`. */
const key = (p: string) => p.replace(/\\/g, '/').replace(/^[A-Za-z]:(?=\/)/, '')

/** A computer whose files are `disk` (absolute paths), with the central brands folder listing `dirs`. */
function computer(on: any, disk: Record<string, string>, dirs: string[] = [], saved?: Record<string, string[]>) {
  on('env.get', (_: unknown, e: { name: string }) => ({ value: e.name === 'HOME' ? '/Users/test' : e.name === 'PWD' ? '/work' : undefined }))
  on('fs.read', (_: unknown, e: { path: string }) => (key(e.path) in disk ? { value: disk[key(e.path)] } : { deny: 'ENOENT: ' + e.path }))
  on('fs.stat', (_: unknown, e: { path: string }) => (key(e.path) in disk ? { value: { kind: 'file', size: 10, mtimeMs: Date.UTC(2026, 10, 9), isLink: false } } : { deny: 'ENOENT: ' + e.path }))
  on('fs.list', (_: unknown, e: { path: string }) => (key(e.path) === CENTRAL ? { value: dirs.map(name => ({ name, kind: 'dir', size: 0, mtimeMs: 0, isLink: false })) } : { deny: 'ENOENT: ' + e.path }))
  on('fs.exists', () => ({ value: false }))
  on('ui.toast', () => ({ value: undefined }))
  on('store.get', (_: unknown, e: { key: string }) => ({ value: e.key === 'milestones' ? saved : undefined }))
  on('store.set', () => ({ value: undefined }))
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
  await ui.press({ key: 'q-next' })                               // no site yet: stays
  expect((await alts(ui))[1]).toMatch(/question 1 of 7/)
  await ui.input({ key: 'q-site', text: 'ayaskin.com', kind: 'change' })
  await ui.press({ key: 'q-next' })
  expect((await alts(ui))[1]).toBe('Brand capture, question 2 of 7: Do you have a brand book?')
  for (let i = 0; i < 2; i++) await ui.press({ key: 'q-skip' })
  await ui.input({ key: 'q-competitors', text: 'SkinSpirit, Ever/Body', kind: 'change' })
  for (let i = 0; i < 3; i++) await ui.press({ key: 'q-next' })
  expect((await ui.find({ type: 'Button', key: 'q-next' }))?.props.label).toBe('Start brand capture')
  await ui.press({ key: 'q-next' })
  expect(sent.length).toBe(1)
  expect(sent[0]).toContain('Set up my brand from ayaskin.com.')
  expect(sent[0]).toContain('- Top 3 competitors: SkinSpirit, Ever/Body')
  expect(sent[0]).toContain('- Brand book: none')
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
  expect((await ui.find({ type: 'Button', key: 'go-landing' }))?.props.label).toBe('Run')
  expect((await ui.find({ type: 'Input', key: 'pf-landing' }))?.props.submitLabel).toBe('run')
  await ui.press({ key: 'go-landing' })
  expect(sent).toEqual([])                                        // needs what the page is for
  await ui.input({ key: 'pf-landing', text: 'the winter gift guide', kind: 'change' })
  await ui.press({ key: 'go-landing' })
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
  await ui.input({ key: 'q-site', text: 'ayaskin.com', kind: 'change' })
  await ui.press({ key: 'q-next' })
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
  const tabs = (await ui.findAll({ type: 'Button' })).filter((b: any) => String(b.props.key ?? '').startsWith('tab-'))
  expect(tabs.find((b: any) => b.props.variant === 'primary')?.props.label).toBe('Campaign builder')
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
  await ui.input({ key: 'pf-landing', text: 'the winter gift guide', kind: 'change' })
  await ui.press({ key: 'go-landing' })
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

test("All doors and helpers lists the doors as tabs, and each form sends its door's own words", async ($, on) => {
  const sent = capturedBefore(on)
  on('tool.call', () => ({ result: { stdout: 'ok' } }))
  await begin($)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Button', key: 'all-skills' }))?.props.label).toBe('All doors and helpers')
  await ui.press({ key: 'all-skills' })
  const tabs = (await ui.findAll({ type: 'Button' })).filter((b: any) => String(b.props.key ?? '').startsWith('tab-'))
  expect(tabs.map((b: any) => b.props.label)).toEqual([...['Brand analysis', 'Brand voice', 'Theme styling', 'Page editor', 'Campaign builder', 'Blog writer'], 'Helpers'])
  expect(tabs.find((b: any) => b.props.variant === 'primary')?.props.label).toBe('Brand analysis')   // opens on the brand door
  await ui.press({ key: 'tab-page' })
  await ui.press({ key: 'open-page-tighten' })
  expect((await ui.find({ type: 'Text', text: /Answered by/ }))?.text).toBe('Answered by the page door.')
  await ui.input({ key: 'page-tighten.page', text: 'the homepage', kind: 'change' })
  await ui.press({ key: 'run-page-tighten' })
  expect(sent).toEqual(['Tighten up the homepage.'])
  await ui.unmount()
})
