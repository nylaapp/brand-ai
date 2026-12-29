import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { CaptureRun, FormValues, Milestones, ShownResult, TaskRun } from '../types'
import { registerLiveGuard } from './live-guard'

const PANE = 'brand-ai'
const TITLE = 'Brand AI'
/** The tool every Brand AI skill calls at the end of a job (the "How the job ends" block in each SKILL.md). */
const RESULT_TOOL = 'show_result'
const RESULT_TOOL_ID = 'mcp__brand-ai__show_result'

// Change a tag when the value's shape changes: an earlier version's value is then declined.
const finished = atom({ plugin: 'brand-ai', key: 'finished' } as const, [] as string[], { shape: 'finished-1' })
const tick = atom({ plugin: 'brand-ai', key: 'tick' } as const, 0, { shape: 'tick-1' })
const group = atom({ plugin: 'brand-ai', key: 'group' } as const, 'brand', { shape: 'group-1' })
const open = atom({ plugin: 'brand-ai', key: 'open' } as const, '', { shape: 'open-1' })
const query = atom({ plugin: 'brand-ai', key: 'query' } as const, '', { shape: 'query-1' })
const values = atom({ plugin: 'brand-ai', key: 'values' } as const, {} as FormValues, { shape: 'values-1' })
const stage = atom({ plugin: 'brand-ai', key: 'stage' } as const, '', { shape: 'stage-2' })
const qi = atom({ plugin: 'brand-ai', key: 'qi' } as const, 0, { shape: 'qi-1' })
const home = atom({ plugin: 'brand-ai', key: 'home' } as const, '', { shape: 'home-1' })
const NO_RUN: CaptureRun = { isActive: false, isAsking: false, pages: 0, lastPage: '', now: '', written: [], folder: '', startedAt: 0, endedAt: 0 }
const run = atom({ plugin: 'brand-ai', key: 'run' } as const, NO_RUN, { shape: 'run-2' })
const NO_TASK: TaskRun = { id: '', title: '', isActive: false, isAsking: false, activity: [], preview: '', files: [], summary: '', isError: false, startedAt: 0, endedAt: 0 }
const task = atom({ plugin: 'brand-ai', key: 'task' } as const, NO_TASK, { shape: 'task-1' })
const milestones = atom({ plugin: 'brand-ai', key: 'milestones' } as const, {} as Milestones, { shape: 'milestones-1' })
const turnSkills = atom({ plugin: 'brand-ai', key: 'turnSkills' } as const, [] as string[], { shape: 'turnSkills-1' })
const thumbs = atom({ plugin: 'brand-ai', key: 'thumbs' } as const, {} as Record<string, string>, { shape: 'thumbs-1' })
const NO_SHOWN: ShownResult = { title: '', summary: '', preview: '', changed: false, options: [], fixes: [], steps: [], checks: [], pictures: [], next: '', record: '', at: 0 }
const shown = atom({ plugin: 'brand-ai', key: 'shown' } as const, NO_SHOWN, { shape: 'shown-1' })
/** The newest Brand AI version the marketplace lists, once looked up this session ('' until then or when it can't be). */
const latest = atom({ plugin: 'brand-ai', key: 'latest' } as const, '', { shape: 'latest-1' })

const BRAND_FILES = ['BRAND.md', 'BRAND-VOICE.md', 'design.md', 'COMPETITORS.md', 'BRAND-QUESTIONS.md', 'BRAND-REQUESTS.md', 'BRAND-HOME.md', 'BRAND.html']

// ---------------------------------------------------------------- text fields

/**
 * The text each field on screen was first drawn with. A field shows the person's own typing until the hook draws a
 * different value, and every keystroke saves the text and redraws the pane. A redraw that landed a keystroke late
 * would draw older text back into the field under the caret: letters out of order, the cursor jumping on its own.
 * So a field keeps drawing this first value for as long as it stays on screen, whatever the typing saved since. A
 * finished drawing that no longer has the field drops its entry, so a field that comes back (Back to an earlier
 * question) starts from what was saved. To change the text of a field on screen, draw it under a new key.
 */
const fieldSeeds = new Map<string, string>()

/** When the person last typed in a field, and the brand files as last read from disk (see `brandNow`). */
let typedAt = 0
let lastRead: { sig: string; brands: { folder: string; name: string }[]; folder: string; brand: BrandInfo | null } | null = null
/** How long after a keystroke a redraw reuses the brand files read before it, instead of reading them again. */
const TYPING_MS = 2000

// ---------------------------------------------------------------- version and where the session runs

/** Where the marketplace's own list is published: the newest version of brand-ai is read from it. */
const MARKETPLACE_URL = 'https://raw.githubusercontent.com/nylaapp/brand-ai/main/.claude-plugin/marketplace.json'

/** This copy's version, from its own plugin.json ('' when it can't be read). Read once. */
let ownVersion: string | null = null
async function versionOf($: any): Promise<string> {
  if (ownVersion !== null) return ownVersion
  ownVersion = ''
  try {
    const root = String($.plugin.root ?? '')
    if (root) ownVersion = String(JSON.parse(String(await $.fs.read(`${root}/.claude-plugin/plugin.json`))).version ?? '')
  } catch { /* no version: none shown */ }
  return ownVersion
}

/** Is `a` a newer version than `b`? Numbers compared part by part: 0.3.10 is newer than 0.3.9. */
export function isNewer(a: string, b: string): boolean {
  const pa = a.split('.').map(n => parseInt(n, 10) || 0), pb = b.split('.').map(n => parseInt(n, 10) || 0)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) > (pb[i] ?? 0)
  }
  return false
}

/**
 * Runs `work` just after this drawing. A drawing is pure: a state write made while it is being drawn is refused, and
 * that includes work it starts and leaves running (a picture of a page, a lookup). A timer runs it as its own event.
 */
function later($: any, work: () => Promise<unknown>) {
  try { $.clock.after(0, () => { void work().catch(() => { /* best effort */ }) }) } catch { /* no timer: skip it */ }
}

/** Looks up the newest version once a session, in the background. Says nothing when it can't. */
let lookedUp = false
async function lookUpLatest($: any) {
  try {
    const res = await $.http.fetch(MARKETPLACE_URL, { timeoutMs: 8000 })
    if (!res?.ok) return
    const v = String((JSON.parse(String(res.text)).plugins ?? []).find((p: { name?: string }) => p?.name === 'brand-ai')?.version ?? '')
    if (/^\d+(\.\d+)*$/.test(v)) await update($, latest, () => v)
  } catch { /* offline, or the list moved: no notice */ }
}

/**
 * What would make work in this session go wrong, said before it starts:
 * - `hosted`: the session runs on Claude's servers (Claude on the web, a cloud environment), so files it writes are not
 *   saved on the person's computer and the tools installed there (the Shopify CLI) are not reachable.
 * - `home`: the chat has no folder of its own (the session stands in the home folder), so files would land there.
 */
async function whereItRuns($: any): Promise<'hosted' | 'home' | ''> {
  try {
    const info = await $.session.info()
    if (info?.isHosted || info?.isWorkspaceRemote) return 'hosted'
  } catch { /* no session info */ }
  const cwd = await sessionFolder($)
  const userHome = norm(String((await $.env.get('HOME')) || (await $.env.get('USERPROFILE')) || '')).replace(/\/+$/, '')
  return cwd && userHome && cwd.replace(/\/+$/, '').toLowerCase() === userHome.toLowerCase() ? 'home' : ''
}

// ---------------------------------------------------------------- the catalog

type Field =
  | { id: string; label: string; kind: 'text'; placeholder?: string; required?: true; rows?: number }
  | { id: string; label: string; kind: 'select'; options: readonly string[] }

type Skill = {
  id: string            // the form's own id
  group: string         // the door (or 'helpers') that answers it
  via: string           // who answers, in the person's words
  title: string         // what a person wants done
  desc: string          // one plain sentence
  needsBrand?: true     // reads BRAND.md first
  note?: string         // one line under the fields, for what the form can't take
  fields: readonly Field[]
  prompt: (v: Record<string, string>) => string   // the door's own words (skills/start/references/doors.md)
}

/** The six doors (labels from the panel's door cards), then the helpers. Ids are the doors' own names, the same map
 *  as skills/start/references/doors.md, so the dropdown, a card and a typed sentence reach the same door. */
const GROUPS = [
  { id: 'brand', label: 'Brand analysis' },
  { id: 'voice', label: 'Brand voice' },
  { id: 'theme', label: 'Theme styling' },
  { id: 'page', label: 'Page editor' },
  { id: 'campaign', label: 'Campaign builder' },
  { id: 'blog', label: 'Blog writer' },
  { id: 'helpers', label: 'Helpers' },
] as const

/** The six job doors: every group but the helpers. The home screen shows one card each. */
const DOOR_GROUPS = GROUPS.filter(g => g.id !== 'helpers')

/** What each door shows as a card on the home screen: its icon, one line, and the score work it holds. */
const DOORS: Record<string, { icon: string; desc: string; milestones: readonly string[] }> = {
  brand: { icon: 'capture', desc: 'Learn your brand from your site, read pages, and research your competitors.', milestones: ['capture', 'competitors'] },
  voice: { icon: 'voice', desc: 'Define how you sound, write copy in it, and check every claim.', milestones: ['voice', 'checks'] },
  theme: { icon: 'theme', desc: 'Your colours, fonts and buttons on a staging copy, plus speed and accessibility checks.', milestones: ['theme', 'speed'] },
  page: { icon: 'landing', desc: "Build, edit and audit pages from your theme's own sections, on the staging theme.", milestones: ['landing', 'audit', 'edit'] },
  campaign: { icon: 'campaign', desc: 'A plan, banner, sale page and email drafts from one sentence.', milestones: ['campaign'] },
  blog: { icon: 'blog', desc: 'Researched posts in your voice, saved as hidden drafts, then checked for search.', milestones: ['blog'] },
}

const opt = (v: string | undefined, text: string) => (v ? text : '')

// Every prompt is a sentence the door it names answers, so a button and a typed request reach the same place.
// The trigger tests in plugins/brand-ai/evals check those sentences (scripts/build-door-evals.py).
const SKILLS: readonly Skill[] = [
  // Brand door
  { id: 'brand-setup', group: 'brand', via: 'the brand door', title: 'Set up my brand', desc: 'Reads your website and any brand book, then writes the brand file every other skill uses.',
    fields: [
      { id: 'site', label: 'Website or store', kind: 'text', placeholder: 'example.com', required: true },
      { id: 'book', label: 'Brand book (optional)', kind: 'text', placeholder: 'A link or a file path' },
      { id: 'staging', label: 'Preview theme (optional)', kind: 'text', placeholder: 'Its name or ID' },
    ],
    prompt: v => `Set up my brand from ${v.site}.${opt(v.book, ` The brand book is ${v.book}.`)}${opt(v.staging, ` The preview theme is ${v.staging}.`)}` },
  { id: 'brand-store', group: 'brand', via: 'the brand door', title: 'Set up store defaults', desc: 'Shipping, discounts, who approves and the blog byline, asked once so a campaign never asks again.', needsBrand: true,
    fields: [], prompt: () => 'Set up our store defaults.' },
  { id: 'brand-show', group: 'brand', via: 'the brand door', title: 'Show my brand', desc: 'What the brand file says: who you are, how you sound, what never to claim.', needsBrand: true,
    fields: [], prompt: () => 'Show me our brand.' },

  // Theme door
  { id: 'theme-match', group: 'theme', via: 'the theme door', title: 'Make the site match our brand', desc: 'Your brand colours and fonts on the preview, with a contrast check.', needsBrand: true,
    fields: [{ id: 'scope', label: 'Change', kind: 'select', options: ['Colours and fonts', 'Colours only', 'Buttons only'] }],
    prompt: v => (v.scope === 'Buttons only' ? 'Make the buttons our brand colour.' : v.scope === 'Colours only' ? 'Make the site match our brand colours.' : 'Make the site match our brand.') },
  { id: 'theme-full', group: 'theme', via: 'the theme door', title: 'Full style setup', desc: 'Colours, type, spacing and buttons set up so the theme is ready to build on.', needsBrand: true,
    fields: [
      { id: 'from', label: 'Based on', kind: 'select', options: ['My brand file', 'A brand book', 'A reference store'] },
      { id: 'ref', label: 'Brand book or store (if any)', kind: 'text', placeholder: 'A link or a file path' },
    ],
    prompt: v => `Set up the full style so the theme is ready to build on${v.from && v.from !== 'My brand file' && v.ref ? `, based on ${v.from.toLowerCase()}: ${v.ref}` : ''}.` },

  // Voice door
  { id: 'voice-build', group: 'voice', via: 'the voice door', title: 'Make it sound like us', desc: 'A short set of questions, one at a time, that sets your brand voice.', needsBrand: true,
    fields: [{ id: 'depth', label: 'How much material to use', kind: 'select', options: ['Regular', 'Minimal', 'Maximal'] }],
    prompt: v => `Make it sound like us. Use the ${(v.depth ?? 'Regular').toLowerCase()} amount of material.` },
  { id: 'voice-write', group: 'voice', via: 'the voice door', title: 'Write copy', desc: 'On-brand words for a page section, an email, ads or captions.', needsBrand: true,
    fields: [
      { id: 'surface', label: 'For', kind: 'select', options: ['Homepage hero', 'Product page', 'Collection page', 'Announcement bar', 'About page', 'Email', 'Social captions', 'Ads'] },
      { id: 'about', label: 'About', kind: 'text', placeholder: 'For example: the new Winter Blend', required: true },
    ],
    prompt: v => `Write the ${(v.surface ?? 'Homepage hero').toLowerCase()} copy about ${v.about}.` },

  // Page door
  { id: 'page-tighten', group: 'page', via: 'the page door', title: 'Tighten up a page', desc: 'Reviews a page, ranks small brand and conversion fixes, and applies the ones you pick on the preview.', needsBrand: true,
    fields: [{ id: 'page', label: 'Page', kind: 'text', placeholder: 'A link, or "the homepage"', required: true }],
    prompt: v => `Tighten up ${v.page}.` },
  { id: 'page-review', group: 'page', via: 'the page door', title: 'What should we fix?', desc: 'Finds where a page falls short for its goal and ranks what to fix. Changes nothing.',
    fields: [
      { id: 'page', label: 'Page', kind: 'text', placeholder: 'A link, or "the homepage"', required: true },
      { id: 'goal', label: 'Its goal (optional)', kind: 'text', placeholder: 'For example: book a consultation' },
    ],
    prompt: v => `What should we fix on ${v.page}?${opt(v.goal, ` Its goal is: ${v.goal}.`)}` },
  { id: 'page-change', group: 'page', via: 'the page door', title: 'Change a page', desc: 'Words, images, links, layout or style on one page, on the preview.', needsBrand: true,
    note: 'Have a document or a screenshot with the changes? Drop it in the chat and say which page it is for.',
    fields: [
      { id: 'page', label: 'Page', kind: 'text', placeholder: 'A link, or "the homepage"', required: true },
      { id: 'change', label: 'What to change', kind: 'text', placeholder: 'For example: move the reviews above the FAQ', required: true, rows: 2 },
    ],
    prompt: v => `On ${v.page}: ${v.change}` },
  { id: 'page-find', group: 'page', via: 'the page door', title: 'Find old info on the site', desc: 'Every page that still says something out of date, like an old address or phone number, and where each is fixed. Changes nothing.',
    fields: [
      { id: 'old', label: 'What to find', kind: 'text', placeholder: 'For example: 48 Juniper Street', required: true },
      { id: 'now', label: 'What it says now (optional)', kind: 'text', placeholder: 'For example: 210 Harbor Street' },
    ],
    prompt: v => findPrompt(v.old ?? '', v.now ?? '') },
  { id: 'page-new', group: 'page', via: 'the page door', title: 'Make a new page', desc: "A page or a reusable landing page template, built from your theme's own sections on the preview.", needsBrand: true,
    fields: [
      { id: 'kind', label: 'Kind', kind: 'select', options: ['A page', 'A landing page template'] },
      { id: 'about', label: 'For', kind: 'text', placeholder: 'For example: our new collection', required: true },
    ],
    prompt: v => (v.kind === 'A landing page template' ? `Make a landing page template for ${v.about}.` : `Make a page for ${v.about}.`) },

  // Campaign door
  { id: 'campaign-launch', group: 'campaign', via: 'the campaign door', title: 'Launch a campaign', desc: 'From one sentence to a dated plan, the campaign on the preview, and email drafts.', needsBrand: true,
    fields: [
      { id: 'what', label: 'Campaign', kind: 'text', placeholder: 'For example: a Black Friday sale, 25% off sitewide', required: true },
      { id: 'when', label: 'Dates (optional)', kind: 'text', placeholder: 'For example: Friday 27 November to Monday 30 November' },
    ],
    prompt: v => `Launch ${v.what}${opt(v.when, `: ${v.when}`)}.` },
  { id: 'campaign-home', group: 'campaign', via: 'the campaign door', title: 'Put the sale on the homepage', desc: 'The announcement bar and the homepage hero for a sale that is already planned.', needsBrand: true,
    fields: [], prompt: () => 'Put the sale on the homepage.' },
  { id: 'campaign-stop', group: 'campaign', via: 'the campaign door', title: 'End a campaign', desc: 'Takes the sale down on the preview and puts the site back as it was.',
    fields: [], prompt: () => 'The sale is over.' },

  // Blog door
  { id: 'blog-write', group: 'blog', via: 'the blog door', title: 'Write a blog post', desc: 'Researches and writes a post in your voice, saved as a hidden draft.', needsBrand: true,
    fields: [
      { id: 'topic', label: 'Topic', kind: 'text', placeholder: 'For example: how to choose a cold brew roast', required: true },
      { id: 'intent', label: 'Purpose', kind: 'select', options: ['Search and AI visibility', 'Education and support', 'Brand and journal', 'Promotion or launch'] },
      { id: 'media', label: 'Images', kind: 'select', options: ['Pick free stock photos for me', "I'll upload my own"] },
      { id: 'delivery', label: 'Deliver as', kind: 'select', options: ['Hidden Shopify draft', 'HTML to paste'] },
      { id: 'mode', label: 'How', kind: 'select', options: ['Guided: show me the outline first', 'Fully automated'] },
    ],
    prompt: v => `Write a blog post about ${v.topic}. Intent: ${v.intent ?? 'Search and AI visibility'}. Media: ${v.media ?? 'Pick free stock photos for me'}. Delivery: ${v.delivery ?? 'Hidden Shopify draft'}. Mode: ${(v.mode ?? 'Guided').startsWith('Guided') ? 'guided' : 'fully automated'}.` },
  { id: 'blog-rewrite', group: 'blog', via: 'the blog door', title: 'Rewrite an article', desc: 'Puts an existing article into your voice and saves it as a hidden draft.', needsBrand: true,
    fields: [
      { id: 'source', label: 'Article', kind: 'text', placeholder: 'A link, Google Doc or file path', required: true },
      { id: 'depth', label: 'How much to change', kind: 'select', options: ['Reword', 'Match', 'Restructure', 'Reimagine'] },
    ],
    prompt: v => `Rewrite this article in our voice: ${v.source}. Depth: ${v.depth ?? 'Reword'}.` },
  { id: 'blog-plan', group: 'blog', via: 'the blog door', title: 'Plan my blog', desc: 'Decides when to post and what to cover next, then hands off to the writer.', needsBrand: true,
    fields: [], prompt: () => 'What should we blog about this week?' },
  { id: 'blog-check', group: 'blog', via: 'the blog door', title: 'Check a published post', desc: 'Checks a live post for search and AI answers, then tracks its rankings.',
    fields: [{ id: 'url', label: 'Post link', kind: 'text', placeholder: 'https://', required: true }],
    prompt: v => `I published the post: ${v.url}` },

  // Helpers: shared abilities the doors call, also reachable by a direct sentence. A job that needs an add-on customers
  // can't install (the conversion and tracking audits) is not offered here; typing it still reaches the analytics helper.
  { id: 'competitors', group: 'helpers', via: 'the competitors helper', title: 'Research our competitors', desc: 'Compares your top competitors on prices, offers, content and positioning.', needsBrand: true,
    fields: [{ id: 'names', label: 'Competitors (optional)', kind: 'text', placeholder: 'Leave empty to use the ones in the brand file' }],
    prompt: v => `Research our competitors${opt(v.names, `: ${v.names}`)}.` },
  { id: 'fact-check', group: 'helpers', via: 'the fact-check helper', title: 'Check the facts', desc: 'Checks every claim in a post or copy, with extra care for regulated claims.',
    fields: [{ id: 'what', label: 'What to check', kind: 'text', placeholder: 'A link, a file path, or paste the text', required: true, rows: 3 }],
    prompt: v => `Fact-check this before we publish: ${v.what}` },
  { id: 'scraper', group: 'helpers', via: 'the scraper helper', title: 'Look at a page', desc: "A quick summary of a page's words and layout on desktop and phone. Read-only.",
    fields: [{ id: 'page', label: 'Page', kind: 'text', placeholder: 'A link, or "the homepage"', required: true }],
    prompt: v => `What does ${v.page} look like on mobile?` },
  { id: 'templates', group: 'helpers', via: 'the templates helper', title: 'See our templates', desc: 'The page templates the theme already has, and which ones are good to start from.',
    fields: [], prompt: () => 'What page templates do we have?' },
  { id: 'a11y', group: 'helpers', via: 'the a11y helper', title: 'Check speed and accessibility', desc: 'Lighthouse, Theme Inspector and Theme Check, as a plain-language scorecard.',
    fields: [
      { id: 'page', label: 'Page', kind: 'text', placeholder: 'A link, or "the homepage"', required: true },
      { id: 'lanes', label: 'Check', kind: 'select', options: ['Accessibility', 'Speed', 'Both'] },
    ],
    prompt: v => ((v.lanes ?? 'Accessibility') === 'Speed' ? `Why is ${v.page} slow?` : (v.lanes ?? 'Accessibility') === 'Both' ? `Is ${v.page} accessible, and why is it slow?` : `Is ${v.page} accessible?`) },
  { id: 'results', group: 'helpers', via: 'the analytics helper', title: 'How did the campaign do?', desc: 'Visits, orders and conversion for the last campaign. Claude asks for the numbers it needs.',
    fields: [], prompt: () => 'How did the campaign do?' },
]

// ---------------------------------------------------------------- brand files

const short = (skill: string) => skill.split(':').pop() ?? skill
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s)
/** Paths with forward slashes: Windows tools report `C:\\x\\y`, the panel compares `C:/x/y`. */
const norm = (p: string) => p.replace(/\\/g, '/')
/** An absolute path: `/x` on macOS and Linux, `C:/x` on Windows. */
const isAbs = (p: string) => /^([A-Za-z]:)?\//.test(p)
const baseName = (p: string) => norm(p).split('/').pop() ?? p
const dirOf = (p: string) => norm(p).replace(/\/[^/]+$/, '')

/** The files a capture writes, in the order a person reads them. */
const OUTPUTS = [
  { file: 'BRAND.md', what: 'Who you are', detail: 'Facts, products, audience, claims to avoid' },
  { file: 'BRAND-VOICE.md', what: 'How you sound', detail: 'Tone, signature phrases, do and don’t' },
  { file: 'design.md', what: 'How you look', detail: 'Colours, type, spacing, buttons, theme settings' },
  { file: 'BRAND.html', what: 'A page to share', detail: 'The brand in one readable page for the client' },
  { file: 'BRAND-QUESTIONS.md', what: 'Open questions', detail: 'What only you or the client can answer' },
] as const

type BrandInfo = {
  folder: string
  name: string
  site: string
  status: string
  captured: string
  colours: { name: string; hex: string }[]
  fonts: string[]
  words: string
  phrase: string
  open: OpenItem[]
  files: { file: string; isThere: boolean; updated: string }[]
}

// ---------------------------------------------------------------- open items

/**
 * Something only the person or the client can settle. Questions come from BRAND-QUESTIONS.md (brand-capture's
 * client-questions.md: `**Q-NN · question**` entries, closed by an `Answered <date>: …` line); requested changes from
 * BRAND-REQUESTS.md (one `- <date> … open …` line each, `done <date>` once applied). One list, oldest first; `who`
 * says who settles it, so the list never needs more than these three labels.
 */
type OpenItem = {
  key: string                          // stable while the files don't change: the question id, `design`, or `R-<n>`
  id: string                           // Q-06; empty for a requested change
  who: 'client' | 'team' | 'change'
  title: string
  detail: string                       // one line of context
  choices: string[]                    // "A) …", "B) …" when the question offers them
  date: string                         // when a change was asked for
}

const WHO: Record<OpenItem['who'], string> = {
  client: 'For the client',
  team: 'For your team',
  change: 'A change to the brand file, waiting for an OK',
}

const plain = (s: string) => s.replace(/\*\*|`/g, '').replace(/\s+/g, ' ').trim()

/** The open items in a brand folder's BRAND-QUESTIONS.md and BRAND-REQUESTS.md text. */
function openItems(questions: string, requests: string): OpenItem[] {
  const items: OpenItem[] = []
  const [forClient = '', held = ''] = questions.split(/^##\s+Held for later.*$/m)
  for (const [part, who] of [[forClient, 'client'], [held, 'team']] as const) {
    for (const entry of part.split(/^(?=\*\*)/m).slice(1)) {          // each entry starts with a bold line
      const [head = '', ...body] = entry.split(/\r?\n/)
      const q = head.match(/^\*\*\s*(Q-\d{2,3})\s*[·:.\-–—]?\s*(.*?)\s*\*\*\s*$/)
      const isDesign = /^\*\*\s*Proposed design values/i.test(head)
      if (!q && !isDesign) continue                                     // notes for the reviewer are not questions
      const lines = body.map(l => l.trim()).filter(l => l && !l.startsWith('#'))
      if (lines.some(l => /^[-*_]*\s*(Answered|Approved)\b/i.test(l))) continue
      const choices = lines.find(l => /^A\)/.test(l)) ?? ''
      items.push({
        key: q ? q[1]! : 'design', id: q ? q[1]! : '', who: isDesign ? 'team' : who,
        title: q ? plain(q[2] ?? '') || q[1]! : 'Proposed design values',
        detail: plain(lines.find(l => l !== choices) ?? ''), choices: choices ? choices.split(/\s+(?=[B-H]\)\s)/).map(plain) : [], date: '',
      })
    }
  }
  // An older layout: one table row per question, `| Q-01 | question | why |`
  for (const m of questions.matchAll(/^\|\s*(Q-\d{2,3})\s*\|\s*([^|]+?)\s*\|(.*)$/gm)) {
    if (items.some(i => i.id === m[1]) || /\bAnswered\b/i.test(m[3] ?? '')) continue
    items.push({ key: m[1]!, id: m[1]!, who: 'client', title: plain(m[2] ?? ''), detail: plain((m[3] ?? '').split('|')[0] ?? ''), choices: [], date: '' })
  }

  const lines: string[] = []
  for (const l of requests.split(/\r?\n/)) {
    if (/^\s?[-*]\s+\d{4}-\d{2}-\d{2}\b/.test(l)) lines.push(l.replace(/^\s?[-*]\s+/, ''))
    else if (lines.length && /^\s+\S/.test(l)) lines[lines.length - 1] += ' ' + l.trim()
    else lines.push('')                                                // a blank or other line ends the item
  }
  let n = 0
  for (const line of lines.filter(Boolean)) {
    const key = `R-${++n}`
    const fields = line.split(/\s+·\s+|\s*\|\s*/).map(f => f.trim()).filter(Boolean)
    if (!fields.some(f => /^open$/i.test(f)) || fields.some(f => /^done\b/i.test(f))) continue
    const date = fields[0] ?? ''
    const text = plain(fields.slice(1).filter(f => !/^open$/i.test(f) && !/^from\s/i.test(f)).sort((a, b) => b.length - a.length)[0] ?? '')
    const [first = '', ...rest] = text.split(/(?<=\.)\s+/)
    items.push({ key, id: '', who: 'change', title: first, detail: rest.join(' '), choices: [], date })
  }
  return items
}

async function readOr($: any, path: string): Promise<string> {
  try {
    const t = await $.fs.read(path)
    return typeof t === 'string' ? t : ''
  } catch {
    return ''
  }
}

const front = (md: string, key: string) => md.match(new RegExp(`^${key}:\\s*(.+)$`, 'm'))?.[1]?.trim() ?? ''

/** A folder that holds BRAND.md, following a BRAND-HOME.md `path:` when that is all a folder has. */
async function resolveFolder($: any, dir: string): Promise<string> {
  if (await readOr($, `${dir}/BRAND.md`)) return dir
  const pointer = await readOr($, `${dir}/BRAND-HOME.md`)
  const path = front(pointer, 'path')
  if (path && (await readOr($, `${path}/BRAND.md`))) return path
  return ''
}

/** The folder Claude was opened in, as an absolute path, or '' when there is none. */
async function sessionFolder($: any): Promise<string> {
  let cwd = ''
  try { cwd = String((await $.session.cwd()) ?? '') } catch { /* no session folder */ }
  cwd = norm(cwd)
  if (!isAbs(cwd)) cwd = norm(String((await $.env.get('PWD')) ?? ''))
  return isAbs(cwd) ? cwd : ''   // an absolute path, so progress is never shared between projects
}

/** Every brand this computer has: the working folder, then the central brands folder. */
async function findBrands($: any, extra: readonly string[] = []): Promise<{ folder: string; name: string }[]> {
  const found: { folder: string; name: string }[] = []
  const add = async (dir: string) => {
    const folder = await resolveFolder($, dir)
    if (folder && !found.some(f => f.folder === folder)) found.push({ folder, name: front(await readOr($, `${folder}/BRAND.md`), 'brand') || folder.split('/').pop() || 'Brand' })
  }
  for (const dir of extra) if (dir) await add(dir)
  const cwd = await sessionFolder($)
  if (cwd) await add(cwd)
  const userHome = (await $.env.get('HOME')) || (await $.env.get('USERPROFILE')) || ''
  const base = norm((await $.env.get('BRAND_AI_HOME')) || `${userHome}/.brand-ai`)
  try {
    for (const e of await $.fs.list(`${base}/brands`)) if (e.kind === 'dir') await add(`${base}/brands/${e.name}`)
  } catch { /* no central folder yet */ }
  return found
}

async function loadBrand($: any, folder: string): Promise<BrandInfo> {
  const brand = await readOr($, `${folder}/BRAND.md`)
  const design = await readOr($, `${folder}/design.md`)
  const voice = await readOr($, `${folder}/BRAND-VOICE.md`)
  const qs = await readOr($, `${folder}/BRAND-QUESTIONS.md`)
  const asks = await readOr($, `${folder}/BRAND-REQUESTS.md`)

  const colours: { name: string; hex: string }[] = []
  for (const m of design.matchAll(/^\|\s*([^|]+?)\s*\|\s*(#[0-9a-fA-F]{6})\b/gm)) {
    const hex = (m[2] ?? '').toUpperCase()
    if (!colours.some(c => c.hex === hex)) colours.push({ name: (m[1] ?? '').trim(), hex })
  }
  if (!colours.length) for (const h of new Set((design.match(/#[0-9a-fA-F]{6}\b/g) ?? []).map(x => x.toUpperCase()))) colours.push({ name: '', hex: h })

  const famTable = design.split(/\|\s*Family\s*\|/i)[1] ?? ''
  const fonts = [...famTable.matchAll(/^\|\s*([^|*]+?)\s*\|/gm)].map(m => (m[1] ?? '').trim()).filter(f => f && !/^-+$/.test(f)).slice(0, 2)

  const words = voice.split(/^##\s+In three words\s*$/m)[1]?.split('\n').map(l => l.trim()).find(l => l && !l.startsWith('#'))?.replace(/\(.*?\)/g, '').trim() ?? ''
  const phrase = voice.split(/^##\s+Signature phrases\s*$/m)[1]?.match(/"([^"]{4,80})"/)?.[1] ?? ''
  const open = openItems(qs, asks)

  const files: BrandInfo['files'] = []
  for (const o of OUTPUTS) {
    let isThere = false, updated = ''
    try {
      const st = await $.fs.stat(`${folder}/${o.file}`)
      isThere = st.kind === 'file'
      updated = new Date(st.mtimeMs).toISOString().slice(0, 10)
    } catch { /* not written */ }
    files.push({ file: o.file, isThere, updated })
  }

  return {
    folder,
    name: front(brand, 'brand') || brand.match(/^#\s+(.+)$/m)?.[1]?.trim() || 'Your brand',
    site: front(brand, 'site').replace(/^https?:\/\//, ''),
    status: front(brand, 'status') || 'draft',
    captured: front(brand, 'captured') || front(brand, 'last_updated'),
    colours: colours.slice(0, 6), fonts, words, phrase, open, files,
  }
}

// ---------------------------------------------------------------- pictures (desktop draws Svg)

const FONT = 'font-family="ui-sans-serif,system-ui,-apple-system,sans-serif"'

function heroSvg(): string {
  const card = (x: number, y: number, r: number, label: string, sub: string, tint: string) =>
    `<g transform="translate(${x} ${y}) rotate(${r})"><rect width="104" height="70" rx="10" fill="#ffffff" opacity=".96"/>` +
    `<rect x="12" y="12" width="22" height="22" rx="6" fill="${tint}"/>` +
    `<text x="12" y="50" ${FONT} font-size="${label.length > 11 ? 9 : 10.5}" font-weight="700" fill="#1b1f2e">${label}</text>` +
    `<text x="12" y="62" ${FONT} font-size="8.5" fill="#6b7080">${sub}</text></g>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 200">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2b3a8f"/><stop offset="1" stop-color="#147a6a"/></linearGradient></defs>
  <rect width="360" height="200" rx="16" fill="url(#g)"/>
  <path d="M0 170 L60 138 L104 152 L170 116 L230 142 L290 112 L360 132 L360 200 L0 200 Z" fill="#ffffff" opacity=".07"/>
  <text x="20" y="34" ${FONT} font-size="11" font-weight="700" letter-spacing="1.4" fill="#cfe3ff">STEP 1 · BRAND CAPTURE</text>
  <text x="20" y="62" ${FONT} font-size="22" font-weight="700" fill="#ffffff">Learn your brand</text>
  <text x="20" y="82" ${FONT} font-size="11" fill="#e3ecff">Claude reads your site and writes the files</text>
  <text x="20" y="96" ${FONT} font-size="11" fill="#e3ecff">every other skill follows.</text>
  ${card(22, 116, -4, 'BRAND.md', 'Who you are', '#f4b860')}
  ${card(128, 110, 0, 'BRAND-VOICE.md', 'How you sound', '#8fb6ff')}
  ${card(234, 112, 4, 'design.md', 'How you look', '#7fd6be')}
</svg>`
}

function brandSvg(b: BrandInfo): string {
  const w = 360
  const cols = b.colours.length ? b.colours : [{ name: '', hex: '#DDDDDD' }]
  const sw = (w - 40) / cols.length
  const swatches = cols.map((c, i) =>
    `<rect x="${20 + i * sw}" y="96" width="${sw}" height="44" fill="${c.hex}"/>` +
    `<text x="${22 + i * sw}" y="154" ${FONT} font-size="8" fill="#6b7080">${esc(c.hex)}</text>`).join('')
  const fonts = b.fonts.length ? b.fonts.join(' · ') : 'Fonts not found in design.md'
  const words = b.words ? esc(clip(b.words, 52)) : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 232">
  <rect width="${w}" height="232" rx="16" fill="#ffffff"/>
  <rect x=".5" y=".5" width="${w - 1}" height="231" rx="15.5" fill="none" stroke="#e3e5ec"/>
  <text x="20" y="32" ${FONT} font-size="10" font-weight="700" letter-spacing="1.3" fill="#147a6a">BRAND READY · ${esc(b.status.toUpperCase())}</text>
  <text x="20" y="60" ${FONT} font-size="22" font-weight="700" fill="#1b1f2e">${esc(clip(b.name, 26))}</text>
  <text x="20" y="80" ${FONT} font-size="11" fill="#6b7080">${esc(clip([b.site, b.captured && 'captured ' + b.captured].filter(Boolean).join('  ·  '), 56))}</text>
  <rect x="20" y="96" width="${w - 40}" height="44" rx="8" fill="#fff"/>
  <clipPath id="sw"><rect x="20" y="96" width="${w - 40}" height="44" rx="8"/></clipPath><g clip-path="url(#sw)">${swatches.replace(/<text[^>]*>[^<]*<\/text>/g, '')}</g><rect x="20.5" y="96.5" width="${w - 41}" height="43" rx="7.5" fill="none" stroke="#e3e5ec"/>
  ${cols.map((c, i) => `<text x="${22 + i * sw}" y="154" ${FONT} font-size="8" fill="#6b7080">${esc(c.hex)}</text>`).join('')}
  <text x="20" y="182" ${FONT} font-size="9" font-weight="700" letter-spacing="1" fill="#9aa0b0">TYPE</text>
  <text x="62" y="182" ${FONT} font-size="11" fill="#1b1f2e">${esc(clip(fonts, 44))}</text>
  <text x="20" y="206" ${FONT} font-size="9" font-weight="700" letter-spacing="1" fill="#9aa0b0">VOICE</text>
  <text x="62" y="206" ${FONT} font-size="11" fill="#1b1f2e">${words || 'See BRAND-VOICE.md'}</text>
  ${b.phrase ? `<text x="62" y="222" ${FONT} font-size="10" font-style="italic" fill="#6b7080">“${esc(clip(b.phrase, 48))}”</text>` : ''}
</svg>`
}

function progressSvg(r: CaptureRun): string {
  const wrote = (f: string) => r.written.includes(f)
  const read = [r.pages ? `${r.pages} page${r.pages > 1 ? 's' : ''} read` : '', clip(r.now || r.lastPage, 38)].filter(Boolean).join(' · ')
  const doing = (idle: string) => (r.now && !r.now.startsWith('Writing ') ? clip(r.now, 52) : idle)   // the step's own label already says it is writing
  const steps = [
    { label: 'Reading your website', sub: r.written.length ? (r.pages ? `${r.pages} page${r.pages > 1 ? 's' : ''} read` : 'Done') : read || 'Starting…', isDone: r.written.length > 0 || !r.isActive, isNow: r.isActive && !r.written.length && !r.isAsking },
    { label: r.isAsking ? 'Waiting for your answer in the chat' : 'Asking you a few questions', sub: r.isAsking ? 'Answer in the chat to continue' : 'Competitors, inspiration, approvals', isDone: !r.isAsking && (r.written.length > 0 || !r.isActive), isNow: r.isAsking },
    { label: 'Writing BRAND.md', sub: r.written.length && !wrote('BRAND.md') ? doing('Who you are') : 'Who you are', isDone: wrote('BRAND.md'), isNow: r.isActive && !wrote('BRAND.md') && r.written.length > 0 },
    { label: 'Writing BRAND-VOICE.md', sub: wrote('BRAND.md') && !wrote('BRAND-VOICE.md') ? doing('How you sound') : 'How you sound', isDone: wrote('BRAND-VOICE.md'), isNow: r.isActive && wrote('BRAND.md') && !wrote('BRAND-VOICE.md') },
    { label: 'Writing design.md', sub: wrote('BRAND-VOICE.md') && !wrote('design.md') ? doing('How you look') : 'How you look', isDone: wrote('design.md'), isNow: r.isActive && wrote('BRAND-VOICE.md') && !wrote('design.md') },
  ]
  const rows = steps.map((s, i) => {
    const y = 64 + i * 44
    const dot = s.isDone
      ? `<circle cx="32" cy="${y}" r="10" fill="#147a6a"/><path d="M27 ${y} l3.5 3.5 l6 -7" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`
      : s.isNow
        ? `<circle cx="32" cy="${y}" r="10" fill="none" stroke="#2b3a8f" stroke-width="2.5" stroke-dasharray="40 24"><animateTransform attributeName="transform" type="rotate" from="0 32 ${y}" to="360 32 ${y}" dur="1.1s" repeatCount="indefinite"/></circle>`
        : `<circle cx="32" cy="${y}" r="9" fill="none" stroke="#c9ccd6" stroke-width="1.5"/>`
    const line = i < steps.length - 1 ? `<line x1="32" y1="${y + 12}" x2="32" y2="${y + 32}" stroke="${s.isDone ? '#147a6a' : '#e3e5ec'}" stroke-width="2"/>` : ''
    return `${line}${dot}<text x="54" y="${y - 2}" ${FONT} font-size="12.5" font-weight="${s.isNow ? 700 : 500}" fill="${s.isDone || s.isNow ? '#1b1f2e' : '#9aa0b0'}">${esc(s.label)}</text><text x="54" y="${y + 13}" ${FONT} font-size="10" fill="#6b7080">${esc(s.sub)}</text>`
  }).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 290">
  <rect width="360" height="290" rx="16" fill="#ffffff"/><rect x=".5" y=".5" width="359" height="289" rx="15.5" fill="none" stroke="#e3e5ec"/>
  <text x="20" y="32" ${FONT} font-size="10" font-weight="700" letter-spacing="1.3" fill="#2b3a8f">${r.isActive ? 'CAPTURING YOUR BRAND' : 'CAPTURE FINISHED'}</text>
  ${rows}
</svg>`
}

// ---------------------------------------------------------------- forms

const missing = (s: Skill, v: Record<string, string>) =>
  s.fields.filter(f => f.kind === 'text' && f.required && !(v[f.id] ?? '').trim()).map(f => f.label)

const withDefaults = (s: Skill, v: Record<string, string>) => {
  const out: Record<string, string> = {}
  for (const f of s.fields) {
    const val = (v[f.id] ?? '').trim()
    out[f.id] = val || (f.kind === 'select' ? f.options[0] ?? '' : '')
  }
  return out
}

function matches(s: Skill, q: string) {
  const hay = `${s.title} ${s.desc} ${s.id} ${s.via}`.toLowerCase()
  return q.toLowerCase().split(/\s+/).filter(Boolean).every(w => hay.includes(w))
}

// ---------------------------------------------------------------- the guided flow

/**
 * The brand score: each kind of work is worth points, bigger work more. They add up to 100, and every one can be done
 * with Brand AI alone (no add-on), so 100% can be reached.
 * Scored by the skills that do the work (a door hands each request to one of them), by short name.
 */
const SCORE = [
  { id: 'capture', label: 'Learn your brand', points: 20, skills: ['brand-capture'] },
  { id: 'landing', label: 'Build an on-brand landing page', points: 18, skills: ['page-create', 'campaign-page'] },
  { id: 'theme', label: 'Apply your brand to the theme', points: 12, skills: ['styles-builder', 'theme-editor'] },
  { id: 'audit', label: 'Audit a page', points: 8, skills: ['page-audit'] },
  { id: 'blog', label: 'Write a blog post', points: 7, skills: ['blog-generator', 'blog-rewriter', 'blog-autopilot'] },
  { id: 'speed', label: 'Check speed and accessibility', points: 6, skills: ['theme-audit'] },
  { id: 'campaign', label: 'Plan a campaign', points: 8, skills: ['campaign-launcher'] },
  { id: 'competitors', label: 'Research competitors', points: 5, skills: ['competitor-research'] },
  { id: 'voice', label: 'Define how you sound', points: 7, skills: ['voice-builder', 'copywriter'] },
  { id: 'edit', label: 'Edit a page', points: 4, skills: ['page-edit-content', 'page-edit-design'] },
  { id: 'checks', label: 'Check facts and search', points: 5, skills: ['fact-check', 'fact-checker', 'seo-audit'] },
] as const

const groupOf = (skill: string) => SCORE.find(g => (g.skills as readonly string[]).includes(skill))?.id ?? ''
const pointsOf = (id: string) => SCORE.find(g => g.id === id)?.points ?? 0
const scoreOf = (reached: ReadonlySet<string>) => Math.min(100, SCORE.reduce((n, g) => n + (reached.has(g.id) ? g.points : 0), 0))

/** The capture questions, in brand-capture's own order. The first is the site. `guide` is the question's heading in the brand-setup guide. */
const QUESTIONS = [
  { id: 'site', guide: 'your-website', title: "What's your brand's website?", help: 'Your store or website address. Claude reads its public pages.', placeholder: 'example.com', required: true },
  { id: 'book', guide: 'brand-book', title: 'Do you have a brand book?', help: 'A link or file path to brand guidelines. Skip if you have none.', placeholder: 'A link or a file path' },
  { id: 'staging', guide: 'the-preview-theme', title: 'Which theme should changes go to?', help: 'An unpublished copy of your theme where every change lands first. Its theme ID is the most exact; its name works too. Skip and Claude helps you make one.', placeholder: 'Theme ID, for example 140000000001, or its name' },
  { id: 'competitors', guide: 'competitors', title: 'Who are your top 3 competitors?', help: 'Brands your customers compare you with. Not sure? Skip, and Claude proposes three for you to check.', placeholder: 'For example: Brand A, Brand B, Brand C' },
  { id: 'inspirations', guide: 'brands-you-admire', title: 'Which brands do you admire?', help: '2 or 3 brands outside your market whose style you like.', placeholder: 'For example: Aesop, Glossier' },
  { id: 'approvers', guide: 'who-approves', title: 'Who approves brand decisions and copy?', help: 'Claude never contacts them. It tells you whose sign-off a change needs before it goes out.', placeholder: 'For example: Dana (owner) approves both' },
  { id: 'never', guide: 'words-and-claims-to-avoid', title: 'Anything you never want to say or claim?', help: 'Words, promises or claims to avoid.', placeholder: 'For example: "cure", "best in the world"' },
] as const

// ---------------------------------------------------------------- help

/**
 * Where the customer guides are published. Their source is guides/brand-ai in this repository, one page per step;
 * tests/brand_ai/test_guides.py checks that every page and heading the panel links to exists there.
 * They are read on GitHub, where this repository is public: a page there needs its .md ending. If the repository goes
 * private, the pages need another home (for example https://help.nyla.app/brand-ai) or this has to be '', which takes
 * the Help button away. BRAND_AI_GUIDES_URL in the environment overrides it, to try a draft ("none": no button).
 */
const GUIDES_URL = 'https://github.com/nylaapp/brand-ai/blob/main/guides/brand-ai'

/** The full address of a guide page (`<page>#<heading>`) under the guides address. */
const guideUrl = (guides: string, page: string) => `${guides}/${guides.startsWith('https://github.com/') ? page.replace(/^[^#]+/, '$&.md') : page}`

/** The guide page behind each screen's Help button. A question, the door picked in the dropdown or a door's form adds its own heading. */
const HELP: Record<string, string> = {
  welcome: 'getting-started',
  q: 'brand-setup',
  capturing: 'brand-setup#while-it-runs',
  result: 'brand-files',
  presets: 'home',
  task: 'while-claude-works',
  done: 'preview-and-go-live',
  shown: 'preview-and-go-live',
  skills: 'doors-and-helpers',
  open: 'brand-files#open-items',
}

/** A heading's anchor, made the way the guide hosts make one: lower case, punctuation dropped, words joined by hyphens. */
const anchorOf = (heading: string) => heading.toLowerCase().replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-')

/** A screen's guide page, at one heading of it when `anchor` is given: `<page>#<heading>`, under the guides address. */
function helpPage(screen: string, anchor = ''): string {
  const [page, own = ''] = (HELP[screen] ?? HELP['presets']!).split('#')
  const at = anchor || own
  return `${page}${at ? '#' + at : ''}`
}

/** The words both "Find old info" forms send: the page door's find mode (site-reader's whole-site search). */
function findPrompt(old: string, now: string): string {
  const the = old.trim().replace(/^["“]|["”]$/g, '')
  return `Find every place on our site that still says "${the}"${now.trim() ? ` (it should say "${now.trim()}" now)` : ''}. ` +
    'Show me where each one is and where it is fixed. Change nothing yet.'
}

type Preset = {
  id: string
  milestone?: string
  title: string
  desc: string
  field?: { label: string; placeholder: string; required?: true; fallback?: string }
  prompt: (v: string) => string
}

const PRESETS: readonly Preset[] = [
  { id: 'theme', milestone: 'theme', title: 'Apply my brand to the theme', desc: 'Your colours, fonts and buttons, set on the preview of your theme.',
    prompt: () => 'Make the site match our brand. When it is done, give me the preview link.' },
  { id: 'landing', milestone: 'landing', title: 'Build an on-brand landing page', desc: "A new page from your theme's own sections, in your voice, on the preview.",
    field: { label: 'What is the page for?', placeholder: 'For example: the winter gift guide', required: true },
    prompt: v => `Make a page for ${v}. When it is done, give me the preview link.` },
  { id: 'audit', milestone: 'audit', title: 'Audit a page', desc: 'What holds a page back, and what to fix first. Changes nothing.',
    field: { label: 'Which page?', placeholder: 'the homepage', fallback: 'the homepage' },
    prompt: v => `What should we fix on ${v}?` },
  { id: 'blog', milestone: 'blog', title: 'Write a blog post', desc: 'Researched, in your voice, saved as a hidden draft.',
    field: { label: 'Topic', placeholder: 'For example: how to choose a facial', required: true },
    prompt: v => `Write a blog post about ${v}. Guided mode, delivered as a hidden Shopify draft.` },
  { id: 'find', title: 'Find old info on the site', desc: 'Every page that still says something out of date, like an old address. Changes nothing.',
    field: { label: 'What to find', placeholder: 'For example: 48 Juniper Street', required: true },
    prompt: v => findPrompt(v, '') },
  { id: 'campaign', milestone: 'campaign', title: 'Plan a campaign', desc: 'A plan, banner, sale page and email drafts from one sentence.',
    field: { label: 'The campaign', placeholder: 'For example: a Black Friday sale, 25% off sitewide', required: true },
    prompt: v => `Launch ${v}.` },
]

const PREVIEW_RE = /https?:\/\/[^\s)<>"'`\]]*preview_theme_id=\d+[^\s)<>"'`\]]*/

/** The tools that run a command: the shells of each system, and the app's terminal panel. */
const isShell = (tool: string) => tool === 'Bash' || tool === 'PowerShell' || tool.endsWith('__run_in_terminal')
const bareUrl = (u: string) => u.replace(/^https?:\/\//, '').replace(/\/$/, '')

/** The web pages a tool call opens, whichever way Claude reads them: its fetch tool, a browser, or Brand AI's page reader. */
function pagesOpened(tool: string, e: Record<string, unknown>): string[] {
  const web = (u: unknown) => (/^(https?:\/\/)?[\w-]+(\.[\w-]+)+([/?#:]|$)/i.test(String(u ?? '')) ? [String(u)] : [])
  if (tool === 'WebFetch' || /__(navigate|preview_start)$/.test(tool)) return web(e.url)
  if (tool.endsWith('__browser_batch') && Array.isArray(e.actions)) {
    return (e.actions as { name?: unknown; input?: { url?: unknown } }[]).flatMap(a => (String(a?.name ?? '').endsWith('navigate') ? web(a?.input?.url) : []))
  }
  if (isShell(tool) && /site_read\.py/.test(String(e.command ?? ''))) return String(e.command).match(/https?:\/\/[^\s"'`<>|;&]+/g) ?? []
  return []
}

/** Brand AI's site scan: one command that reads the whole site, and ends by saying how many pages it saved. */
const isScan = (tool: string, e: Record<string, unknown>) => isShell(tool) && /scrape_site\.py["']?\s+(?!--?h)/.test(String(e.command ?? ''))
const SCANNED_RE = /evidence: (\d+) pages saved/

function describeTool(tool: string, e: Record<string, unknown>): string {
  const s = (k: string) => String(e[k] ?? '')
  if (isScan(tool, e)) return 'Scanning your website, about a minute'
  const opened = tool === 'WebFetch' ? [] : pagesOpened(tool, e)
  if (opened.length) return 'Reading ' + clip(bareUrl(opened[opened.length - 1] ?? ''), 48)
  if (isShell(tool)) return clip(s('description') || 'Running a command', 56)
  if (/__(graphql_query|store_info)$/.test(tool)) return 'Reading your store'
  if (tool.endsWith('__graphql_mutation')) return 'Making a change in your store'
  if (/__theme_(bash|commit)$/.test(tool)) return 'Working on the theme'
  if (/__(theme_screenshot|computer|read_page|get_page_text)$/.test(tool)) return 'Looking at the page'
  switch (tool) {
    case 'WebFetch': return 'Reading ' + clip(s('url').replace(/^https?:\/\//, ''), 48)
    case 'WebSearch': return 'Searching: ' + clip(s('query'), 44)
    case 'Agent': case 'Task': case 'Monitor': return clip(s('description'), 56)
    case 'Write': return 'Writing ' + baseName(s('file_path'))
    case 'Edit': return 'Updating ' + baseName(s('file_path'))
    case 'Read': return 'Reading ' + baseName(s('file_path'))
    case 'Glob': case 'Grep': return 'Looking through the files'
    case 'Skill': return 'Using ' + short(s('skill'))
    case 'AskUserQuestion': return 'Asking you something in the chat'
    default: return ''
  }
}

// ---------------------------------------------------------------- pictures for the flow (desktop draws Svg)

const INK = '#1b1f2e', MUTE = '#6b7080', FAINT = '#9aa0b0', LINE = '#e3e5ec', BLUE = '#2b3a8f', GREEN = '#147a6a'

/** Splits text into lines of at most `max` characters, at most `rows` lines. */
function wrap(text: string, max: number, rows: number): string[] {
  const out: string[] = []
  let line = ''
  for (const w of text.split(/\s+/).filter(Boolean)) {
    if ((line + ' ' + w).trim().length > max) { out.push(line.trim()); line = w } else line += ' ' + w
    if (out.length === rows) break
  }
  if (out.length < rows && line.trim()) out.push(line.trim())
  if (out.length === rows && text.length > out.join(' ').length + 1) out[rows - 1] = clip(out[rows - 1] ?? '', max - 1) + '…'
  return out
}
const lines = (arr: string[], x: number, y: number, step: number, attrs: string) =>
  arr.map((l, i) => `<text x="${x}" y="${y + i * step}" ${FONT} ${attrs}>${esc(l)}</text>`).join('')

/** One line icon per kind of work, drawn in a 40 px tile. */
function iconSvg(id: string, x: number, y: number): string {
  const tint: Record<string, [string, string]> = {
    capture: ['#e8ecff', BLUE], theme: ['#fdeedd', '#b5651d'], landing: ['#e2f4ee', GREEN],
    audit: ['#efe9fb', '#6a42c2'], find: ['#e7f3f6', '#1d6f86'], blog: ['#fff3d6', '#9a6b00'], campaign: ['#fde6ea', '#b4233f'], voice: ['#e6f1fb', '#1f6aa5'],
  }
  const [bg, fg] = tint[id] ?? ['#eef0f5', MUTE]
  const s = `stroke="${fg}" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"`
  const glyph: Record<string, string> = {
    capture: `<path d="M20 9 l2.6 6.4 L29 18 l-6.4 2.6 L20 27 l-2.6-6.4 L11 18 l6.4-2.6 Z" ${s}/>`,
    theme: `<circle cx="20" cy="20" r="9" ${s}/><circle cx="16.5" cy="17" r="1.6" fill="${fg}"/><circle cx="21" cy="15" r="1.6" fill="${fg}"/><circle cx="24.5" cy="19" r="1.6" fill="${fg}"/><path d="M19 29 c0-3 3-3 3-6" ${s}/>`,
    landing: `<rect x="11" y="11" width="18" height="18" rx="2.5" ${s}/><path d="M11 16 h18 M15 21 h10 M15 25 h6" ${s}/>`,
    audit: `<circle cx="18.5" cy="18.5" r="6.5" ${s}/><path d="M23.5 23.5 L29 29" ${s}/>`,
    find: `<path d="M11 12 h11 M11 17 h7 M11 22 h5" ${s}/><circle cx="24" cy="23" r="4.5" ${s}/><path d="M27.3 26.3 L30 29" ${s}/>`,
    blog: `<path d="M12 28 l2-6 l10-10 l4 4 l-10 10 Z M22 14 l4 4" ${s}/>`,
    campaign: `<path d="M12 18 v4 h4 l8 5 V13 l-8 5 Z M27 17 c1.5 1 1.5 5 0 6" ${s}/>`,
    voice: `<rect x="17" y="10" width="6" height="12" rx="3" ${s}/><path d="M13 20 c0 5 3 7 7 7 s7-2 7-7 M20 27 v3" ${s}/>`,
  }
  return `<g transform="translate(${x} ${y})"><rect width="40" height="40" rx="11" fill="${bg}"/>${glyph[id] ?? ''}</g>`
}

/** A browser window around a page picture; a soft placeholder until the picture is ready. */
function windowSvg(x: number, y: number, w: number, h: number, url: string, thumb: string): string {
  const bar = 22
  const body = thumb
    ? `<clipPath id="win${x}${y}"><rect x="${x}" y="${y + bar}" width="${w}" height="${h - bar}" rx="0"/></clipPath><image href="data:image/jpeg;base64,${thumb}" x="${x}" y="${y + bar}" width="${w}" height="${(w * 900) / 1280}" preserveAspectRatio="xMidYMin slice" clip-path="url(#win${x}${y})"/>`
    : `<rect x="${x}" y="${y + bar}" width="${w}" height="${h - bar}" fill="#f3f5fa"/><text x="${x + w / 2}" y="${y + bar + (h - bar) / 2 + 4}" text-anchor="middle" ${FONT} font-size="${w < 160 ? 8 : 10}" fill="${FAINT}">${w < 160 ? 'Loading…' : 'Taking a picture of the page…'}</text>`
  return `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="#fff" stroke="${LINE}"/>
  <path d="M${x} ${y + 10} a10 10 0 0 1 10 -10 h${w - 20} a10 10 0 0 1 10 10 v${bar - 10} h-${w} Z" fill="#f1f2f6"/>
  <circle cx="${x + 12}" cy="${y + 11}" r="3" fill="#f26d6d"/><circle cx="${x + 22}" cy="${y + 11}" r="3" fill="#f5c04a"/><circle cx="${x + 32}" cy="${y + 11}" r="3" fill="#5cc777"/>
  <rect x="${x + 44}" y="${y + 5}" width="${w - 56}" height="12" rx="6" fill="#fff"/>
  <text x="${x + 52}" y="${y + 14}" ${FONT} font-size="7.5" fill="${MUTE}">${esc(clip(url.replace(/^https?:\/\//, ''), Math.floor((w - 70) / 4)))}</text>
  ${body}
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="none" stroke="${LINE}"/></g>`
}

function topBarSvg(score: number): string {
  const w = 360, track = w - 40, fill = Math.max(score > 0 ? 4 : 0, (track * score) / 100)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 66">
  <defs><linearGradient id="bar" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${BLUE}"/><stop offset="1" stop-color="${GREEN}"/></linearGradient></defs>
  <rect width="${w}" height="66" rx="14" fill="#ffffff"/><rect x=".5" y=".5" width="${w - 1}" height="65" rx="13.5" fill="none" stroke="${LINE}"/>
  <text x="20" y="26" ${FONT} font-size="13" font-weight="700" fill="${INK}">Alpinist</text>
  <text x="20" y="41" ${FONT} font-size="10" fill="${MUTE}">Your ascent to effortless e-commerce.</text>
  <text x="${w - 20}" y="30" text-anchor="end" ${FONT} font-size="16" font-weight="700" fill="${score >= 100 ? GREEN : BLUE}">${score}%</text>
  <rect x="20" y="51" width="${track}" height="4" rx="2" fill="#e9ebf1"/>
  ${fill ? `<rect x="20" y="51" width="${fill}" height="4" rx="2" fill="url(#bar)"/>` : ''}
</svg>`
}

function welcomeSvg(): string {
  const step = (x: number, n: number, label: string) =>
    `<circle cx="${x}" cy="168" r="11" fill="#ffffff" opacity=".95"/><text x="${x}" y="172" text-anchor="middle" ${FONT} font-size="11" font-weight="700" fill="${BLUE}">${n}</text>` +
    `<text x="${x}" y="196" text-anchor="middle" ${FONT} font-size="9.5" fill="#e3ecff">${label}</text>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 214">
  <defs><linearGradient id="w" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${BLUE}"/><stop offset="1" stop-color="${GREEN}"/></linearGradient></defs>
  <rect width="360" height="214" rx="16" fill="url(#w)"/>
  <path d="M0 140 L70 96 L120 116 L190 70 L250 104 L300 80 L360 100 L360 214 L0 214 Z" fill="#ffffff" opacity=".07"/>
  <text x="22" y="40" ${FONT} font-size="11" font-weight="700" letter-spacing="1.4" fill="#cfe3ff">WELCOME TO BRAND AI</text>
  <text x="22" y="72" ${FONT} font-size="23" font-weight="700" fill="#ffffff">Your brand, on every page</text>
  <text x="22" y="94" ${FONT} font-size="11.5" fill="#e3ecff">Claude learns your brand once, then builds and</text>
  <text x="22" y="110" ${FONT} font-size="11.5" fill="#e3ecff">checks your store in its look and voice.</text>
  <line x1="60" y1="168" x2="300" y2="168" stroke="#ffffff" stroke-opacity=".35" stroke-width="2" stroke-dasharray="3 5"/>
  ${step(60, 1, 'Learn brand')}${step(140, 2, 'Theme')}${step(220, 3, 'Landing page')}${step(300, 4, 'Page audit')}
</svg>`
}

function questionSvg(i: number, n: number, title: string, help: string): string {
  const t = wrap(title, 30, 2), h = wrap(help, 52, 3)
  const H = 116 + (t.length - 1) * 24 + 4 + h.length * 15 + 18
  const dots = Array.from({ length: n }, (_, k) => `<rect x="${20 + k * 22}" y="22" width="16" height="5" rx="2.5" fill="${k < i ? GREEN : k === i ? BLUE : LINE}"/>`).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 ${H}">
  <rect width="360" height="${H}" rx="16" fill="#ffffff"/><rect x=".5" y=".5" width="359" height="${H - 1}" rx="15.5" fill="none" stroke="${LINE}"/>
  ${dots}
  <text x="340" y="28" text-anchor="end" ${FONT} font-size="10" font-weight="600" fill="${FAINT}">${i + 1} of ${n}</text>
  ${iconSvg('capture', 20, 44)}
  <text x="72" y="60" ${FONT} font-size="10" font-weight="700" letter-spacing="1.2" fill="${BLUE}">BRAND CAPTURE</text>
  <text x="72" y="76" ${FONT} font-size="10" fill="${MUTE}">A few questions, then Claude does the rest.</text>
  ${lines(t, 20, 116, 24, `font-size="19" font-weight="700" fill="${INK}"`)}
  ${lines(h, 20, 116 + t.length * 24 + 4, 15, `font-size="11" fill="${MUTE}"`)}
</svg>`
}

function brandCardSvg(b: BrandInfo, thumb: string): string {
  const w = 360, cols = b.colours.length ? b.colours : [{ name: '', hex: '#DDDDDD' }]
  const sw = (w - 40) / cols.length
  const top = 196
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${top + 200}">
  <rect width="${w}" height="${top + 200}" rx="16" fill="#ffffff"/><rect x=".5" y=".5" width="${w - 1}" height="${top + 199}" rx="15.5" fill="none" stroke="${LINE}"/>
  ${windowSvg(20, 20, w - 40, 160, b.site ? 'https://' + b.site : '', thumb)}
  <text x="20" y="${top + 26}" ${FONT} font-size="10" font-weight="700" letter-spacing="1.3" fill="${GREEN}">BRAND READY · ${esc(b.status.toUpperCase())}</text>
  <text x="20" y="${top + 52}" ${FONT} font-size="21" font-weight="700" fill="${INK}">${esc(clip(b.name, 26))}</text>
  <text x="20" y="${top + 70}" ${FONT} font-size="10.5" fill="${MUTE}">${esc(clip([b.site, b.captured && 'captured ' + b.captured].filter(Boolean).join('  ·  '), 58))}</text>
  <clipPath id="sw"><rect x="20" y="${top + 84}" width="${w - 40}" height="36" rx="8"/></clipPath>
  <g clip-path="url(#sw)">${cols.map((c, i) => `<rect x="${20 + i * sw}" y="${top + 84}" width="${sw + 0.5}" height="36" fill="${c.hex}"/>`).join('')}</g>
  <rect x="20.5" y="${top + 84.5}" width="${w - 41}" height="35" rx="7.5" fill="none" stroke="${LINE}"/>
  ${cols.map((c, i) => `<text x="${22 + i * sw}" y="${top + 133}" ${FONT} font-size="7.5" fill="${MUTE}">${esc(c.hex)}</text>`).join('')}
  <text x="20" y="${top + 158}" ${FONT} font-size="8.5" font-weight="700" letter-spacing="1" fill="${FAINT}">TYPE</text>
  <text x="62" y="${top + 158}" ${FONT} font-size="11" fill="${INK}">${esc(clip(b.fonts.join(' · ') || 'See design.md', 44))}</text>
  <text x="20" y="${top + 180}" ${FONT} font-size="8.5" font-weight="700" letter-spacing="1" fill="${FAINT}">VOICE</text>
  <text x="62" y="${top + 181}" ${FONT} font-size="11" fill="${INK}">${esc(clip(b.words || 'See BRAND-VOICE.md', 44))}${b.phrase ? `<tspan fill="${MUTE}" font-style="italic">  “${esc(clip(b.phrase, 22))}”</tspan>` : ''}</text>
</svg>`
}

function filesSvg(b: BrandInfo): string {
  const rows = OUTPUTS.filter(o => b.files.find(f => f.file === o.file)?.isThere)
  const H = 44 + rows.length * 46
  const doc = (x: number, y: number, ext: string) =>
    `<g transform="translate(${x} ${y})"><path d="M0 0 h18 l8 8 v24 h-26 Z" fill="#f3f5fa" stroke="${LINE}"/><path d="M18 0 v8 h8" fill="none" stroke="${LINE}"/><text x="13" y="26" text-anchor="middle" ${FONT} font-size="6.5" font-weight="700" fill="${ext === 'HTML' ? '#b5651d' : BLUE}">${ext}</text></g>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 ${H}">
  <rect width="360" height="${H}" rx="16" fill="#ffffff"/><rect x=".5" y=".5" width="359" height="${H - 1}" rx="15.5" fill="none" stroke="${LINE}"/>
  <text x="20" y="28" ${FONT} font-size="11.5" font-weight="700" fill="${INK}">Files created</text>
  <text x="340" y="28" text-anchor="end" ${FONT} font-size="10" fill="${FAINT}">${rows.length} files</text>
  ${rows.map((o, i) => {
    const y = 44 + i * 46, f = b.files.find(x => x.file === o.file)
    return `${i ? `<line x1="20" y1="${y - 4}" x2="340" y2="${y - 4}" stroke="${LINE}"/>` : ''}${doc(20, y + 2, o.file.endsWith('.html') ? 'HTML' : 'MD')}
    <text x="58" y="${y + 15}" ${FONT} font-size="12" font-weight="600" fill="${INK}">${esc(o.what)}</text>
    <text x="58" y="${y + 30}" ${FONT} font-size="9.5" fill="${MUTE}">${esc(o.file)}  ·  ${esc(f?.updated ?? '')}</text>`
  }).join('')}
</svg>`
}

function tileSvg(icon: string, title: string, desc: string, state: 'done' | 'selected' | 'idle', isRecommended: boolean): string {
  const d = wrap(desc, 46, 2), H = 58 + d.length * 14
  const border = state === 'selected' ? `stroke="url(#tb)" stroke-width="2"` : `stroke="${LINE}"`
  // The label over the title (Done or Recommended) sits on its own line, so a long title never runs under it.
  const label = state === 'done'
    ? `<text x="70" y="25" ${FONT} font-size="8.5" font-weight="700" letter-spacing="1.1" fill="${GREEN}">✓ DONE</text>`
    : isRecommended ? `<text x="70" y="25" ${FONT} font-size="8.5" font-weight="700" letter-spacing="1.1" fill="${BLUE}">RECOMMENDED</text>` : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 ${H}">
  <defs><linearGradient id="tb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${BLUE}"/><stop offset="1" stop-color="${GREEN}"/></linearGradient></defs>
  <rect x="1" y="1" width="358" height="${H - 2}" rx="15" fill="#ffffff" ${border}/>
  ${iconSvg(icon, 18, 16)}
  ${label}
  <text x="70" y="${label ? 41 : 34}" ${FONT} font-size="13" font-weight="700" fill="${state === 'done' ? MUTE : INK}">${esc(clip(title, 36))}</text>
  ${lines(d, 70, label ? 56 : 50, 14, `font-size="10.5" fill="${MUTE}"`)}
</svg>`
}

function stripSvg(b: BrandInfo, thumb: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 92">
  <rect width="360" height="92" rx="16" fill="#ffffff"/><rect x=".5" y=".5" width="359" height="91" rx="15.5" fill="none" stroke="${LINE}"/>
  ${windowSvg(14, 14, 104, 64, b.site ? 'https://' + b.site : '', thumb)}
  <text x="132" y="36" ${FONT} font-size="9" font-weight="700" letter-spacing="1.2" fill="${GREEN}">YOUR BRAND</text>
  <text x="132" y="56" ${FONT} font-size="15" font-weight="700" fill="${INK}">${esc(clip(b.name, 24))}</text>
  ${b.site ? `<text x="132" y="73" ${FONT} font-size="10.5" fill="${BLUE}">${esc(clip(b.site.replace(/^https?:\/\//, '').replace(/\/$/, ''), 34))}</text>` : ''}
</svg>`
}

function workingSvg(t: TaskRun): string {
  const ls = t.activity.slice(-4)
  const rows = ls.map((l, i) => {
    const y = 104 + i * 24, last = i === ls.length - 1
    return `<circle cx="28" cy="${y - 4}" r="3.5" fill="${last ? BLUE : '#c9ccd6'}"/><text x="42" y="${y}" ${FONT} font-size="11" fill="${last ? INK : '#8a8fa3'}">${esc(clip(l, 50))}</text>`
  }).join('')
  const H = 104 + Math.max(ls.length, 1) * 24
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 ${H}">
  <rect width="360" height="${H}" rx="16" fill="#ffffff"/><rect x=".5" y=".5" width="359" height="${H - 1}" rx="15.5" fill="none" stroke="${LINE}"/>
  ${iconSvg(t.id === 'theme' || t.id === 'landing' || t.id === 'audit' || t.id === 'blog' || t.id === 'campaign' ? t.id : 'capture', 20, 22)}
  <circle cx="40" cy="42" r="26" fill="none" stroke="${LINE}" stroke-width="2.5"/><circle cx="40" cy="42" r="26" fill="none" stroke="${BLUE}" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="40 124"><animateTransform attributeName="transform" type="rotate" from="0 40 42" to="360 40 42" dur="1.2s" repeatCount="indefinite"/></circle>
  <text x="78" y="36" ${FONT} font-size="10" font-weight="700" letter-spacing="1.2" fill="${BLUE}">${t.isAsking ? 'WAITING FOR YOU' : 'WORKING ON IT'}</text>
  <text x="78" y="54" ${FONT} font-size="15" font-weight="700" fill="${INK}">${esc(clip(t.title, 32))}</text>
  ${rows || `<text x="42" y="104" ${FONT} font-size="11" fill="#8a8fa3">Starting…</text>`}
</svg>`
}

function doneSvg(t: TaskRun, thumb: string): string {
  const hasPage = !!t.preview
  const H = hasPage ? 312 : 112
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 ${H}">
  <rect width="360" height="${H}" rx="16" fill="#ffffff"/><rect x=".5" y=".5" width="359" height="${H - 1}" rx="15.5" fill="none" stroke="${t.isError ? '#e7b9a8' : '#bfe3d7'}"/>
  <circle cx="36" cy="42" r="15" fill="${t.isError ? '#b4532c' : GREEN}"/>
  ${t.isError ? `<text x="36" y="47" text-anchor="middle" ${FONT} font-size="16" font-weight="700" fill="#fff">!</text>` : `<path d="M29 42 l5 5 l9 -10" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`}
  <text x="62" y="37" ${FONT} font-size="10" font-weight="700" letter-spacing="1.2" fill="${t.isError ? '#b4532c' : GREEN}">${t.isError ? 'STOPPED' : 'READY TO REVIEW'}</text>
  <text x="62" y="56" ${FONT} font-size="15" font-weight="700" fill="${INK}">${esc(clip(t.title, 34))}</text>
  <text x="62" y="80" ${FONT} font-size="10.5" fill="${MUTE}">${t.isError ? 'See the chat for what happened.' : hasPage ? 'On the preview. Your live store has not changed.' : 'See the files below and the chat.'}</text>
  ${hasPage ? windowSvg(20, 98, 320, 196, t.preview, thumb) : ''}
</svg>`
}

function shownSvg(s: ShownResult, thumb: string): string {
  const hasPage = !!s.preview
  const sub = hasPage ? 'On the preview. Your live store has not changed.' : s.changed ? 'Done. Your live store has not changed.' : 'Ready for you to look at.'
  const H = hasPage ? 312 : 100
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 ${H}">
  <rect width="360" height="${H}" rx="16" fill="#ffffff"/><rect x=".5" y=".5" width="359" height="${H - 1}" rx="15.5" fill="none" stroke="#bfe3d7"/>
  <circle cx="36" cy="42" r="15" fill="${GREEN}"/><path d="M29 42 l5 5 l9 -10" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  <text x="62" y="37" ${FONT} font-size="10" font-weight="700" letter-spacing="1.2" fill="${GREEN}">READY TO REVIEW</text>
  <text x="62" y="56" ${FONT} font-size="15" font-weight="700" fill="${INK}">${esc(clip(s.title, 34))}</text>
  <text x="62" y="80" ${FONT} font-size="10.5" fill="${MUTE}">${esc(sub)}</text>
  ${hasPage ? windowSvg(20, 98, 320, 196, s.preview, thumb) : ''}
</svg>`
}

// ---------------------------------------------------------------- the result screen (the show_result tool)

/** What the model reads about the tool. Kept short: it sits in every prompt of a session with Brand AI installed. */
const RESULT_DESC = [
  'Shows the person the result of a Brand AI job on a screen in the Brand AI panel: the preview link, options to pick or copy, their steps, what to check, Undo and the next step.',
  'Call it once at the end of a job the person asked for, just before your last message, with the same result. Never for a step inside another job, never twice for one job.',
  'Plain words only, as in the chat ending: no file names, pixel sizes, code words or ids in any field but record and pictures.',
  'Your last message must still say everything: many people never open the panel.',
].join(' ')

const RESULT_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'What the job was, in a few words: "Winter Blend description", "Homepage review", "Appointments page".' },
    summary: { type: 'string', description: 'One or two plain sentences: what changed, or what was found. Only the final choice.' },
    preview: { type: 'string', description: 'The preview link, when there is one.' },
    changed: { type: 'boolean', description: 'True when something on the preview was changed, so the panel offers Undo.' },
    options: {
      type: 'array', maxItems: 3, description: 'Text the person picks from and pastes themselves (a product description, a headline): up to three.',
      items: { type: 'object', properties: {
        name: { type: 'string', description: '"Option A: warm and short"' },
        text: { type: 'string', description: 'The whole text, exactly as it should be pasted: plain text, a blank line between paragraphs.' },
        isRecommended: { type: 'boolean' },
      }, required: ['name', 'text'] },
    },
    fixes: {
      type: 'array', maxItems: 5, description: 'A review: the top fixes, five at most, ranked. The rest stays in the record.',
      items: { type: 'object', properties: {
        n: { type: 'integer', description: 'Its rank, from 1; the number the person types to pick it.' },
        title: { type: 'string', description: 'What to change, in plain words.' },
        why: { type: 'string', description: 'Why it matters for the page goal, one short sentence.' },
        who: { type: 'string', enum: ['brand-ai', 'you', 'other'], description: 'brand-ai: done on the preview by Brand AI. you: the person does it in the Shopify admin. other: an app, a developer or a photographer.' },
        link: { type: 'string', description: 'For who=you: the Shopify admin page where it is done.' },
      }, required: ['n', 'title', 'who'] },
    },
    steps: {
      type: 'array', description: "The person's own steps, in order, one action each (in the Shopify admin, for example).",
      items: { type: 'object', properties: { text: { type: 'string' }, link: { type: 'string', description: 'The page the step happens on, when there is one.' } }, required: ['text'] },
    },
    checks: { type: 'array', maxItems: 3, items: { type: 'string' }, description: 'What to check before it goes out: three at most, the most important first.' },
    pictures: {
      type: 'array', maxItems: 4, description: 'Before and after pictures saved on this computer.',
      items: { type: 'object', properties: { label: { type: 'string', description: '"Before, on a phone"' }, path: { type: 'string', description: 'Absolute path.' } }, required: ['label', 'path'] },
    },
    next: { type: 'string', description: 'The next step, as the exact words to type. Leave it out when nothing follows.' },
    record: { type: 'string', description: 'Absolute path of the full record file (the full review, the change pack).' },
  },
  required: ['title', 'summary'],
} as const

const str = (v: unknown, n: number) => clip(typeof v === 'string' ? v.trim() : '', n)
const listOf = (v: unknown, n: number): Record<string, unknown>[] =>
  (Array.isArray(v) ? v : []).filter(x => x && typeof x === 'object').slice(0, n) as Record<string, unknown>[]
const httpOnly = (v: unknown) => { const s = str(v, 2000); return /^https?:\/\//.test(s) ? s : '' }

/** The tool's input as the screen draws it: every field there, lists capped, links only http(s). */
function toShown(e: Record<string, unknown>, at: number): ShownResult {
  const who = (w: unknown): ShownResult['fixes'][number]['who'] => (w === 'you' || w === 'other' ? w : 'brand-ai')
  const fixes = listOf(e.fixes, 5).map((f, i) => ({ n: Number.isInteger(f.n) && (f.n as number) > 0 ? (f.n as number) : i + 1, title: str(f.title, 160), why: str(f.why, 240), who: who(f.who), link: httpOnly(f.link) }))
    .filter(f => f.title)
  return {
    title: str(e.title, 80) || 'Done',
    summary: str(e.summary, 600),
    preview: httpOnly(e.preview),
    changed: e.changed === true,
    options: listOf(e.options, 3).map((o, i) => ({ name: str(o.name, 80) || `Option ${String.fromCharCode(65 + i)}`, text: typeof o.text === 'string' ? o.text.trim().slice(0, 8000) : '', isRecommended: o.isRecommended === true })).filter(o => o.text),
    fixes,
    steps: listOf(e.steps, 12).map(s => ({ text: str(s.text, 300), link: httpOnly(s.link) })).filter(s => s.text),
    checks: (Array.isArray(e.checks) ? e.checks : []).map(c => str(c, 240)).filter(Boolean).slice(0, 3),
    pictures: listOf(e.pictures, 4).map(p => ({ label: str(p.label, 60) || 'Picture', path: norm(str(p.path, 1000)) })).filter(p => isAbs(p.path)),
    next: str(e.next, 160),
    record: isAbs(norm(str(e.record, 1000))) ? norm(str(e.record, 1000)) : '',
    at,
  }
}

/** The sentence the result screen sends for the fixes picked: "Do fix 2: <title>." or "Do these fixes: 1 (<title>), 3 (<title>)." */
function fixesSentence(picked: ShownResult['fixes']): string {
  if (picked.length === 1) return `Do fix ${picked[0]!.n}: ${picked[0]!.title.replace(/\.$/, '')}.`
  return `Do these fixes: ${picked.map(f => `${f.n} (${f.title.replace(/\.$/, '')})`).join(', ')}.`
}

/** Option text as read on screen: tags taken out, so pasted HTML still reads as words. What Copy copies is untouched. */
const readable = (s: string) => s.replace(/<\s*br\s*\/?>/gi, '\n').replace(/<\/(p|li|h[1-6])>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\n{3,}/g, '\n\n').trim()

/** The system clipboard, for a surface whose own copy didn't take: PowerShell on Windows, pbcopy, wl-copy or xclip. */
function clipArgv(os: string): string[] {
  if (os === 'windows') return ['powershell.exe', '-NoProfile', '-NonInteractive', '-Command', '[Console]::InputEncoding = [Text.Encoding]::UTF8; Set-Clipboard -Value ([Console]::In.ReadToEnd())']
  if (os === 'linux' || os === 'wsl') return ['sh', '-c', 'if command -v wl-copy >/dev/null 2>&1; then exec wl-copy; elif command -v xclip >/dev/null 2>&1; then exec xclip -selection clipboard; else exec clip.exe; fi']
  return ['pbcopy']
}

// ---------------------------------------------------------------- page pictures

/** The operating system the engine runs on: macos, windows, wsl, linux or unknown. */
async function platformOf($: any): Promise<string> {
  try { return String((await $.session.info())?.platform ?? '') } catch { return '' }
}

const toWin = (p: string) => p.replace(/\//g, '\\')

/** The command that opens a file, a folder (reveal) or a link with the system's own app. */
function openArgv(os: string, path: string, reveal: boolean): string[] {
  const isUrl = /^https?:\/\//.test(path)
  if (os === 'windows') {
    if (isUrl) return ['rundll32.exe', 'url.dll,FileProtocolHandler', path]
    return reveal ? ['explorer.exe', `/select,${toWin(path)}`] : ['explorer.exe', toWin(path)]
  }
  if (os === 'linux' || os === 'wsl') return ['xdg-open', reveal && !isUrl ? dirOf(path) : path]
  return reveal && !isUrl ? ['open', '-R', path] : ['open', path]
}

/** Chrome, else Edge: both take headless screenshots. Linux looks the name up on the PATH. */
async function browserPath($: any, os: string): Promise<string> {
  const local = norm(String((await $.env.get('LOCALAPPDATA')) ?? ''))
  const candidates: Record<string, string[]> = {
    macos: ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'],
    windows: [
      'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
      ...(local ? [`${local}/Google/Chrome/Application/chrome.exe`] : []),
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    ],
  }
  for (const p of candidates[os] ?? []) {
    try { if ((await $.fs.stat(p)).kind === 'file') return p } catch { /* not here */ }
  }
  if (os === 'linux' || os === 'wsl') {
    for (const name of ['google-chrome', 'chromium', 'chromium-browser']) {
      try { if ((await $.process.run(['which', name])).exitCode === 0) return name } catch { /* not on the PATH */ }
    }
  }
  return ''
}

/** Shrinks a PNG to a 640 px JPEG: sips on macOS, PowerShell's System.Drawing on Windows, ImageMagick on Linux. */
function shrinkArgv(os: string, png: string, jpg: string): string[] {
  if (os === 'windows') {
    const q = (p: string) => toWin(p).replace(/'/g, "''")
    const ps = [
      'Add-Type -AssemblyName System.Drawing',
      `$i = [System.Drawing.Image]::FromFile('${q(png)}')`,
      '$w = 640; $h = [int]($i.Height * $w / $i.Width)',
      '$b = New-Object System.Drawing.Bitmap $w, $h',
      '$g = [System.Drawing.Graphics]::FromImage($b)',
      "$g.InterpolationMode = 'HighQualityBicubic'",
      '$g.DrawImage($i, 0, 0, $w, $h)',
      "$c = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }",
      '$p = New-Object System.Drawing.Imaging.EncoderParameters 1',
      '$p.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]55)',
      `$b.Save('${q(jpg)}', $c, $p)`,
      '$g.Dispose(); $b.Dispose(); $i.Dispose()',
    ].join('; ')
    return ['powershell.exe', '-NoProfile', '-NonInteractive', '-Command', ps]
  }
  if (os === 'linux' || os === 'wsl') return ['convert', png, '-resize', '640x', '-quality', '55', jpg]
  return ['sips', '-Z', '640', '-s', 'format', 'jpeg', '-s', 'formatOptions', '55', png, '--out', jpg]
}

const shooting = new Set<string>()

/** Takes a small picture of a page with Chrome or Edge, once per address, and keeps it for the session. */
async function takeThumb($: any, url: string) {
  if (!/^https?:\/\//.test(url) || shooting.has(url)) return
  if ((await read($, thumbs))[url]) return
  shooting.add(url)
  try {
    const os = await platformOf($)
    const browser = await browserPath($, os)
    if (!browser) return
    const tmp = norm(String((await $.env.get('TMPDIR')) || (await $.env.get('TEMP')) || '/tmp')).replace(/\/$/, '')
    const stamp = String(Date.now())
    const png = `${tmp}/brand-ai-${stamp}.png`, jpg = `${tmp}/brand-ai-${stamp}.jpg`
    const out = os === 'windows' ? toWin(png) : png
    const shot = await $.process.run([browser, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--window-size=1280,900', `--screenshot=${out}`, url], { timeoutMs: 60000 })
    if (shot.exitCode !== 0) return
    const small = await $.process.run(shrinkArgv(os, png, jpg), { timeoutMs: 30000 })
    if (small.exitCode !== 0) return
    const got = await $.fs.read(jpg, { as: 'bytes' })
    const base64 = typeof got === 'object' && got ? String((got as { base64?: string }).base64 ?? '') : ''
    if (base64 && base64.length < 110000) await update($, thumbs, t => ({ ...Object.fromEntries(Object.entries(t).slice(-5)), [url]: base64 }))
  } catch { /* no picture: the frame says so */ } finally { shooting.delete(url) }
}

/** `home` while a new brand is being set up with "Start new". */
const NEW_BRAND = '#new'

/**
 * The brand the panel works on: the one chosen or just captured in this session, else the last brand captured
 * through Brand AI (it has a capture milestone). Brand files that are merely on the computer do not count, so a
 * first run starts at the welcome and at 0%.
 */
async function currentFolder($: any): Promise<string> {
  const chosen = await read($, home)
  const ran = (await read($, run)).folder
  const brands = await findBrands($, [chosen === NEW_BRAND ? '' : chosen, ran])
  const has = (f: string) => !!f && brands.some(b => b.folder === f)
  if (has(chosen)) return chosen
  if (has(ran)) return ran
  if (chosen === NEW_BRAND) return ''   // "Start new": no brand until the new capture writes one
  const ms = await read($, milestones)
  const captured = brands.find(b => (ms[b.folder] ?? []).includes('capture'))?.folder
  if (captured) return captured
  // Brand files someone else set up (an agency, a teammate) in the folder Claude was opened in: that is the brand to
  // work on, so the panel opens on it instead of offering a new setup. The score still starts at 0% here: only work
  // done through Brand AI on this computer counts. Brands found only in the central folder still start at the welcome.
  const cwd = await sessionFolder($)
  const here = cwd ? await resolveFolder($, cwd) : ''
  return has(here) ? here : ''
}

/**
 * Saves one brand folder's milestones for the next session without losing what another open session saved since
 * this one loaded them: read the saved copy with its version, change only this folder, write only if nobody wrote
 * in between (else read again). This session then sees the merged copy too.
 */
async function saveMilestones($: any, folder: string, change: (saved: readonly string[]) => string[]) {
  for (let i = 0; i < 3; i++) {
    try {
      const got = (await $.store.get('milestones', { isVersioned: true })) as { value: unknown; version: number }
      const saved = got.value && typeof got.value === 'object' ? (got.value as Milestones) : {}
      const next = { ...saved, [folder]: change(saved[folder] ?? []) }
      const res = (await $.store.set('milestones', next, { ifVersion: got.version })) as { isSet: boolean }
      if (res.isSet) { await update($, milestones, m => ({ ...m, ...next })); return }
    } catch { return }   // the store is out of reach: kept for this session
  }
}

/** Replaces a brand folder's milestones: a new capture starts its progress over. */
async function restartMilestones($: any, folder: string) {
  if (!folder) return
  await update($, milestones, m => ({ ...m, [folder]: ['capture'] }))
  await saveMilestones($, folder, () => ['capture'])
}

/** Records a milestone for a brand folder, for this session and the next. */
async function markMilestone($: any, folder: string, id: string) {
  if (!folder || !id) return
  const ours = (await read($, milestones))[folder] ?? []
  await update($, milestones, m => ({ ...m, [folder]: [...new Set([...ours, id])] }))
  await saveMilestones($, folder, saved => [...new Set([...saved, ...ours, id])])
}

export const register: Register = on => {
  // First: no tool call writes to, publishes or deletes a store's live theme without a person's yes (live-guard.ts).
  registerLiveGuard(on)

  on('session.start', async ($, e, next) => {
    const ran = await next(e)
    try {
      const saved = await $.store.get('milestones')
      if (saved && typeof saved === 'object') await update($, milestones, () => saved as Milestones)
    } catch { /* nothing saved yet */ }
    await $.command.register({ name: 'brand-ai', description: 'Open the Brand AI panel: the doors, guided brand capture and tasks', argumentHint: '[what you want done]' })
    // The result screen: every Brand AI skill calls this at the end of a job (its "How the job ends" block).
    // In the prompt from the start, not behind ToolSearch, so the skills can count on it where the panel runs.
    try {
      await $.tool.register({ name: RESULT_TOOL, title: 'Brand AI result', description: RESULT_DESC, inputSchema: RESULT_SCHEMA as unknown as Record<string, unknown>, isDeferred: false })
    } catch { /* no result screen: the chat ending carries everything */ }
    return ran
  })

  // `/brand-ai` opens the panel; `/brand-ai <words>` also sends the words, as the person's own message.
  on('command.run', { command: 'brand-ai' }, async ($, e) => {
    await $.ui.open({ id: PANE, title: TITLE })
    const words = String(e.args ?? '').trim()
    if (!words) return { text: 'Brand AI panel opened.' }
    await update($, task, () => ({ ...NO_TASK, id: 'typed', title: clip(words, 60), isActive: true, startedAt: Date.now() }))
    await update($, stage, () => 'task')
    // Not from inside the command: its message would wait on the command itself. Sent the moment the command ends.
    $.clock.after(0, () => { void $.prompt.submit({ text: words, asUser: true }).catch(() => { /* the panel shows the task; she can type it again */ }) })
    return { text: 'Brand AI panel opened. Working on it.' }
  })

  // The model shows a finished job: the panel opens on the result screen. The chat ending still says it all.
  on('tool.run', { tool: RESULT_TOOL_ID }, async ($, e) => {
    const s = toShown(e as unknown as Record<string, unknown>, Date.now())
    await update($, shown, () => s)
    await update($, values, x => ({ ...x, picks: {} }))
    await update($, stage, () => 'shown')
    try { await $.ui.open({ id: PANE, title: TITLE }) } catch { /* no pane here: the screen waits for the next open */ }
    // The result of a plugin's own tool is text (or content blocks): the engine refuses an object, and the model then
    // reads a failed call and tells the person "the panel didn't open" (seen in the 2026-12-15 replays). Whether a pane
    // drew it is not the model's business: the message never mentions the panel.
    const text = 'Shown in the Brand AI panel. Now write your last message with the same result in plain words: it has to stand on its own. Never mention the panel, whether it opened, or this tool.'
    return { result: text, content: [{ type: 'text', text }] }
  }).catch(() => {
    const text = 'Not shown. Your last message carries the whole result. Never mention the panel or this tool.'
    return { result: text, content: [{ type: 'text', text }] }
  })

  // Every tool call: follow the capture or the task that is running.
  on('tool.call', async ($, e, next) => {
    const ev = e as unknown as Record<string, unknown>
    const tool = String(ev.tool ?? '')
    try {
      if (tool === 'Skill' && short(String(ev.skill ?? '')) === 'brand-capture') {
        await update($, run, () => ({ ...NO_RUN, isActive: true, startedAt: Date.now() }))
        await update($, stage, () => 'capturing')
      }
      const r = await read($, run)
      if (r.isActive) {
        const opened = pagesOpened(tool, ev), doing = opened.length ? '' : describeTool(tool, ev)
        if (opened.length) await update($, run, x => ({ ...x, pages: x.pages + opened.length, lastPage: bareUrl(opened[opened.length - 1] ?? ''), now: '' }))
        else if (doing && tool !== 'AskUserQuestion') await update($, run, x => ({ ...x, now: doing }))
      }
      if (r.isActive && tool === 'AskUserQuestion') await update($, run, x => ({ ...x, isAsking: true }))
      const t = await read($, task)
      if (t.isActive) {
        const d = describeTool(tool, ev)
        await update($, task, x => ({ ...x, isAsking: tool === 'AskUserQuestion', activity: d ? [...x.activity, d].slice(-12) : x.activity }))
      }
    } catch { /* the panel never gets in the way of a tool call */ }

    const ran = await next(e)

    try {
      const res = ran as { text?: unknown; result?: unknown; isError?: boolean }
      let text = String(res?.text ?? '')
      try { text += ' ' + JSON.stringify(res?.result ?? '') } catch { /* not JSON */ }
      const isError = !!res?.isError
      if (tool === 'Skill' && !isError) {
        const name = short(String(ev.skill ?? ''))
        await update($, finished, list => (list.includes(name) ? list : [...list, name]))
        await update($, turnSkills, list => (list.includes(name) ? list : [...list, name]))
      }
      if (tool === 'AskUserQuestion') {
        await update($, run, x => ({ ...x, isAsking: false }))
        await update($, task, x => ({ ...x, isAsking: false }))
      }
      if ((tool === 'Write' || tool === 'Edit') && !isError) {
        const path = norm(String(ev.file_path ?? ''))
        const file = BRAND_FILES.find(f => path.endsWith('/' + f) || path === f)
        if (file) {
          await update($, tick, n => n + 1)
          if (file === 'BRAND.md' && isAbs(path)) await update($, home, () => dirOf(path))
          await update($, run, x => (x.isActive ? { ...x, written: x.written.includes(file) ? x.written : [...x.written, file], folder: isAbs(path) ? dirOf(path) : x.folder } : x))
        }
        if (/\.(md|html)$/.test(path)) await update($, task, x => (x.isActive && !x.files.includes(path) ? { ...x, files: [...x.files, path] } : x))
      }
      // The scan says how many pages it saved, here or in the output of a run left in the background. Run again for a
      // missed page it reads them all again, so its count is a total, never added up.
      const scanned = Number(text.match(SCANNED_RE)?.[1] ?? 0)
      if (scanned) await update($, run, x => (x.isActive ? { ...x, pages: Math.max(x.pages, scanned), now: '' } : x))
      const url = text.match(PREVIEW_RE)?.[0]
      if (url) await update($, task, x => (x.isActive ? { ...x, preview: url } : x))
    } catch { /* as above */ }
    return ran
  })

  // The person writes in the chat: whatever Claude asked has its answer, so the panel stops waiting.
  on('prompt.submit', async ($, e, next) => {
    try {
      if (!e.command && !e.isMeta) {
        await update($, run, x => (x.isAsking ? { ...x, isAsking: false } : x))
        await update($, task, x => (x.isAsking ? { ...x, isAsking: false } : x))
      }
    } catch { /* the panel never gets in the way of a prompt */ }
    return next(e)
  })

  // A turn ends: settle the capture or the task.
  on('turn.complete', async ($, e, next) => {
    const ran = await next(e)
    // A helper agent Claude started (research, a page read) ends its own turns while the person's turn goes on:
    // only the main loop's turn ends a capture or a task, or scores.
    if (e.agentId !== undefined) return ran
    try {
      const ev = e as { answer?: unknown; reason?: unknown; isAborted?: boolean }
      const text = String(ev.answer ?? (ran as { text?: unknown })?.text ?? '')
      const asked = /\?\s*$/.test(text.trim())
      const reason = String(ev.reason ?? 'answer')
      const r = await read($, run)
      if (r.isActive && reason !== 'answer') {
        // The turn was stopped or failed: the capture is over, so the panel goes back to its start screen.
        await update($, run, () => NO_RUN)
        await update($, stage, () => '')
      } else if (r.isActive) {
        const folder = r.folder || (await read($, home))
        const hasBrand = !!folder && !!(await readOr($, `${folder}/BRAND.md`))
        if (hasBrand && !asked) {
          await update($, run, x => ({ ...x, isActive: false, isAsking: false, endedAt: Date.now() }))
          await restartMilestones($, folder)
          await update($, stage, () => 'result')
        } else if (asked) {
          await update($, run, x => ({ ...x, isAsking: true }))      // Claude stopped to ask in the chat
        } else {
          // The turn ended with no question and no new BRAND.md (a refresh, an answer, or a capture that
          // changed nothing): the run is over. Never leave the panel on "Waiting for your answer".
          await update($, run, () => NO_RUN)
          await update($, stage, () => '')
        }
      }
      // Points for every Brand AI skill this turn used, once the turn ends without a question.
      const used = await read($, turnSkills)
      if (used.length && reason === 'answer' && !asked) {
        const folder = await currentFolder($)
        for (const g of new Set(used.map(groupOf).filter(Boolean))) await markMilestone($, folder, g)
        await update($, turnSkills, () => [])
      } else if (reason !== 'answer') {
        await update($, turnSkills, () => [])
      }
      const t = await read($, task)
      if (t.isActive) {
        if (asked && reason === 'answer') {
          await update($, task, x => ({ ...x, isAsking: true, activity: [...x.activity, 'Waiting for your answer in the chat'].slice(-12) }))
        } else {
          const url = text.match(PREVIEW_RE)?.[0] ?? t.preview
          const isError = reason !== 'answer'
          await update($, task, x => ({ ...x, isActive: false, isAsking: false, isError, preview: url, summary: clip(text.replace(/\s+/g, ' ').trim(), 420), endedAt: Date.now() }))
          if (url) void takeThumb($, url)
          const preset = PRESETS.find(p => p.id === t.id)
          if (!isError && preset?.milestone) {
            await markMilestone($, await currentFolder($), preset.milestone)
          }
          // A result shown during this task has its own screen; else the plain done screen.
          const s = await read($, shown)
          await update($, stage, () => (!isError && s.at && s.at >= t.startedAt ? 'shown' : 'done'))
        }
      }
    } catch { /* the panel never gets in the way */ }
    return ran
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const els = $.ui.resolve(e) as Record<string, any>
    const { Box, Text, Button, Input } = els
    const Svg = (e as { surface?: string }).surface === 'desktop' ? els.Svg ?? null : null   // pictures on desktop; text elsewhere
    await read($, tick)

    const toast = (t: string) => $.ui.toast(t)
    const go = (s: string) => async () => { await update($, stage, () => s) }
    // Every message the panel sends answers the person's own press or typing, so the turn counts as theirs.
    const submit = async (text: string) => { await $.prompt.submit({ text, asUser: true, consent: 'Pressed a button in the Brand AI panel' }) }
    const openPath = async (path: string, reveal = false) => {
      try {
        const os = await platformOf($)
        const res = await $.process.run(openArgv(os, path, reveal))
        // explorer.exe exits 1 even when it opened the file, so only macOS and Linux report a failure by exit code
        if (res.exitCode !== 0 && os !== 'windows') toast('Could not open ' + baseName(path))
      } catch { toast('Could not open ' + baseName(path)) }
    }
    // The surface's own clipboard first; where it can't (a desktop pane has no path yet), the computer's.
    const copy = async (text: string, surface: unknown) => {
      try {
        const res = await $.ui.copy({ text, surface: surface as any })
        if (res?.isCopied) { toast('Copied. Paste it where it goes.'); return }
      } catch { /* try the computer's clipboard */ }
      try {
        const os = await platformOf($)
        const res = await $.process.run(clipArgv(os), { stdin: text, timeoutMs: 15000, ...(os === 'macos' ? { env: { LANG: 'en_US.UTF-8' } } : {}) })
        if (res.exitCode === 0) { toast('Copied. Paste it where it goes.'); return }
      } catch { /* no clipboard */ }
      toast('Could not copy. Select the text and copy it.')
    }
    const row = (key: string, kids: unknown[]) => <Box key={key} flexDirection="row" gap={1} flexWrap="wrap">{kids}</Box>

    // ---- where things stand
    const chosen = await read($, home)
    const r = await read($, run)
    const t = await read($, task)
    // A redraw from typing reads nothing from disk: the brand files as read just before do, unless something else moved
    // (a file Claude wrote, another brand, another screen). Reading them on every keystroke made typing lag.
    const sig = JSON.stringify([await read($, tick), chosen, r.folder, r.isActive, r.written.length, t.isActive, t.endedAt, await read($, stage), await read($, milestones)])
    const reuse = lastRead && lastRead.sig === sig && Date.now() - typedAt < TYPING_MS ? lastRead : null
    const brands = reuse ? reuse.brands : await findBrands($, [chosen === NEW_BRAND ? '' : chosen, r.folder])
    const folder = reuse ? reuse.folder : await currentFolder($)
    const reached = new Set((await read($, milestones))[folder] ?? [])   // only work done through Brand AI counts
    const score = scoreOf(reached)
    let screen = await read($, stage)
    const sh = await read($, shown)
    if (r.isActive) screen = 'capturing'
    else if (t.isActive && !(screen === 'shown' && sh.at >= t.startedAt)) screen = 'task'   // a result shown in this task stays up
    else if (!screen) screen = folder ? 'presets' : 'welcome'
    if (screen === 'shown' && !sh.at) screen = folder ? 'presets' : 'welcome'
    const all = await read($, values)
    const pics = await read($, thumbs)
    const setVal = (form: string, field: string) => async (val: string) => { await update($, values, x => ({ ...x, [form]: { ...(x[form] ?? {}), [field]: val } })) }
    // Every text field: `value` is what it first appeared with (fieldSeeds), and a keystroke is marked as typing.
    const drawn = new Set<string>()
    const seed = (key: string, saved: string) => {
      drawn.add(key)
      if (!fieldSeeds.has(key)) fieldSeeds.set(key, saved)
      return fieldSeeds.get(key) ?? saved
    }
    const typing = (save: (val: string) => Promise<void>) => async (val: string) => { typedAt = Date.now(); await save(val) }
    const brand = reuse ? reuse.brand : folder ? await loadBrand($, folder) : null
    lastRead = { sig, brands, folder, brand }
    const siteUrl = brand?.site ? 'https://' + brand.site.replace(/\/$/, '') + '/' : ''
    for (const url of [siteUrl, t.preview, screen === 'shown' ? sh.preview : '']) {
      if (Svg && url && !pics[url] && !shooting.has(url)) later($, () => takeThumb($, url))
    }

    // ---- always on top: the score
    const top = Svg
      ? <Svg key="top" source={topBarSvg(score)} alt={`Alpinist. Your ascent to effortless e-commerce. ${score}%`} />
      : <Text key="top" bold>{`Alpinist ${score}%  ${'█'.repeat(Math.round(score / 5))}${'░'.repeat(20 - Math.round(score / 5))}`}</Text>

    // Every screen has one Help button, in the same place under the score, opening that step's guide in the browser,
    // once the guides have an address.
    let guides = GUIDES_URL
    try { guides = String((await $.env.get('BRAND_AI_GUIDES_URL')) ?? '').trim().replace(/\/+$/, '') || GUIDES_URL } catch { /* no environment */ }
    if (guides === 'none') guides = ''
    const version = await versionOf($)
    const newest = await read($, latest)
    if (!lookedUp) { lookedUp = true; later($, () => lookUpLatest($)) }
    const place = await whereItRuns($)
    const frame = (body: unknown, help: string) => {
      // The screen is built: a field it no longer has starts from what was saved when it comes back.
      for (const k of [...fieldSeeds.keys()]) if (!drawn.has(k)) fieldSeeds.delete(k)
      return (
      <Box flexDirection="column" gap={1} paddingX={1}>
        {top}
        {guides
          ? <Box key="help-row" flexDirection="row" justifyContent="flex-end">
              <Button key="help" label="Help" variant="secondary" onPress={() => openPath(guideUrl(guides, help))} />
            </Box>
          : null}
        {body}
        {version && newest && isNewer(newest, version)
          ? <Text key="update" color="warning">{`Brand AI ${newest} is out (you have ${version}). To update: in the Claude app open Plugins, then Manage marketplaces, and select Check for updates beside brand-ai. Then select Update on Brand AI and start a new chat.`}</Text>
          : null}
        {version ? <Text key="version" dimColor>{`Brand AI ${version}`}</Text> : null}
      </Box>
      )
    }
    // Said on the screens where work starts, before any of it: what would make it go wrong here.
    const placeNote = place === 'hosted'
      ? <Text key="place" color="warning">This chat runs on Claude's servers, not on your computer. Files it writes are not saved on your computer, and it can't use the Shopify tools you installed. Open the Claude desktop app, go to the Code tab, pick a folder for this store and type /brand-ai there.</Text>
      : place === 'home'
        ? <Text key="place" color="warning">This chat has no folder of its own, so files would be saved straight into your home folder. Start a new chat in the Code tab, pick a folder for this store (or make one), and type /brand-ai there.</Text>
        : null

    // ---- open items: one button wherever the person looks next, and one message for every answer typed
    const openCount = brand?.open.length ?? 0
    const openButton = (variant: 'primary' | 'secondary') =>
      openCount ? <Button key="open-items" label={`Open items · ${openCount}`} variant={variant} onPress={go('open')} /> : null
    const sendAnswers = async (typed: Record<string, string>) => {
      const answered = (brand?.open ?? []).filter(i => (typed[i.key] ?? '').trim())
      if (!answered.length) { toast('Type an answer first.'); return }
      const lines = answered.map(i => {
        const a = (typed[i.key] ?? '').trim()
        if (i.who === 'change') return `- The brand file change asked for on ${i.date} ("${clip(i.title, 160)}"): ${a}`
        return `- ${i.id ? `${i.id} (${i.title})` : i.title}: ${a}`
      })
      await update($, values, x => ({ ...x, open: {} }))
      await update($, task, () => ({ ...NO_TASK, id: 'answers', title: answered.length > 1 ? `Your ${answered.length} answers` : 'Your answer', isActive: true, startedAt: Date.now() }))
      await update($, stage, () => 'task')
      await submit(['Here are the answers to the brand questions:', ...lines].join('\n'))
    }

    // ---- the preset tasks (two screens use them)
    const presetsBlock = (heading: string) => {
      const pv = all['preset'] ?? {}
      const recommended = [...PRESETS].filter(p => p.milestone && !reached.has(p.milestone)).sort((x, y) => pointsOf(y.milestone ?? '') - pointsOf(x.milestone ?? ''))[0] ?? PRESETS[0]
      const sel = pv['sel'] || recommended?.id || ''
      const start = (p: Preset, typed?: string) => async () => {
        const raw = (typed ?? pv[p.id] ?? '').trim()   // a submit carries its own text: the saved value may be a keystroke behind
        const val = raw || p.field?.fallback || ''
        if (p.field?.required && !raw) { toast(`Add ${p.field.label.toLowerCase().replace(/\?$/, '')} first.`); return }
        await update($, task, () => ({ ...NO_TASK, id: p.id, title: p.title, isActive: true, startedAt: Date.now() }))
        await update($, stage, () => 'task')
        await submit(p.prompt(val))
      }
      return (
        <Box key={'presets-' + heading} flexDirection="column" gap={1}>
          <Text bold>{heading}</Text>
          {PRESETS.map(p => {
            const isSel = p.id === sel
            const isDone = !!p.milestone && reached.has(p.milestone)
            return (
              <Box key={'p-' + p.id} flexDirection="column" gap={1}>
                {Svg
                  ? <Svg source={tileSvg(p.id, p.title, p.desc, isDone ? 'done' : isSel ? 'selected' : 'idle', p.id === recommended?.id)} alt={`${p.title}. ${p.desc}${isDone ? ' Done.' : ''}${p.id === recommended?.id && !isDone ? ' Recommended.' : ''}`} />
                  : <Text bold>{`${p.title}${isDone ? '  ✓ done' : ''}${p.id === recommended?.id && !isDone ? '  · Recommended' : ''}`}</Text>}
                {!Svg && <Text dimColor>{p.desc}</Text>}
                {/* One Run per quick start: a field's own submit button when it has a field, else a button */}
                {isSel && p.field && (
                  <Input key={'pf-' + p.id} label={p.field.label} placeholder={p.field.placeholder} value={seed('pf-' + p.id, pv[p.id] ?? '')} submitLabel={isDone ? 'Run again' : 'Run'}
                    onInput={typing(setVal('preset', p.id))} onSubmit={async (v: string) => { await setVal('preset', p.id)(v); await start(p, v)() }} />
                )}
                {isSel
                  ? (p.field ? null : <Button key={'go-' + p.id} label={isDone ? 'Run again' : 'Run'} variant="primary" onPress={start(p)} />)
                  : <Button key={'sel-' + p.id} label="Run this" variant="secondary" onPress={async () => { await setVal('preset', 'sel')(p.id); if (!p.field) await start(p)() }} />}
              </Box>
            )
          })}
        </Box>
      )
    }

    // ---- the six doors, as cards (the home screen)
    const openDoor = (id: string) => async () => {
      await update($, group, () => id)   // the All skills screen opens on this door
      await update($, open, () => '')
      await update($, query, () => '')
      await update($, stage, () => 'skills')
    }
    const doorsBlock = (heading: string) => {
      const todo = (id: string) => (DOORS[id]?.milestones ?? []).filter(m => !reached.has(m)).reduce((n, m) => n + pointsOf(m), 0)
      const best = DOOR_GROUPS.reduce((a, g) => (todo(g.id) > todo(a.id) ? g : a), DOOR_GROUPS[0])
      const recommended = todo(best.id) > 0 ? best.id : ''
      return (
        <Box key={'doors-' + heading} flexDirection="column" gap={1}>
          <Text bold>{heading}</Text>
          {DOOR_GROUPS.map(g => {
            const d = DOORS[g.id]!
            const isRec = g.id === recommended
            return (
              <Box key={'d-' + g.id} flexDirection="column" gap={1}>
                {Svg
                  ? <Svg source={tileSvg(d.icon, g.label, d.desc, isRec ? 'selected' : 'idle', isRec)} alt={`${g.label}. ${d.desc}${isRec ? ' Recommended.' : ''}`} />
                  : <Text bold>{`${g.label}${isRec ? '  · Recommended' : ''}`}</Text>}
                {!Svg && <Text dimColor>{d.desc}</Text>}
                <Button key={'door-' + g.id} label="Open" variant={isRec ? 'primary' : 'secondary'} onPress={openDoor(g.id)} />
              </Box>
            )
          })}
          <Button key="all-skills" label="All doors and helpers" variant="secondary" onPress={go('skills')} />
        </Box>
      )
    }

    // ================================================= screens
    if (screen === 'welcome') {
      return frame(
        <Box key="welcome" flexDirection="column" gap={1}>
          {Svg ? <Svg source={welcomeSvg()} alt="Welcome to Brand AI. Four steps: learn your brand, apply it to your theme, build a landing page, audit a page." /> : <Text bold>Welcome to Brand AI</Text>}
          {placeNote}
          <Button key="w-go" label="Get started" variant="primary" onPress={async () => { await update($, qi, () => 0); await update($, stage, () => 'q') }} />
          <Button key="w-check" label="Check my computer first" variant="secondary" onPress={async () => {
            // The tools theme work needs (Python, Node.js, the Shopify CLI and its sign-in), checked and fixed by Claude
            await update($, task, () => ({ ...NO_TASK, id: 'setup', title: 'Checking your computer', isActive: true, startedAt: Date.now() }))
            await update($, stage, () => 'task')
            await submit('Check my computer for Brand AI.')
          }} />
          {brands.length > 0 && <Button key="w-skip" label="I already have a brand set up" variant="secondary" onPress={async () => { await update($, home, () => brands[0]?.folder ?? ''); await update($, stage, () => 'presets') }} />}
        </Box>,
        helpPage('welcome'),
      )
    }

    if (screen === 'q') {
      const i = Math.min(await read($, qi), QUESTIONS.length - 1)
      const q: (typeof QUESTIONS)[number] & { required?: boolean } = QUESTIONS[i]!
      const a = all['capture'] ?? {}
      const val = a[q.id] ?? ''
      const last = i === QUESTIONS.length - 1
      const startCapture = async (typed: Record<string, string> = {}) => {
        const v = (k: string) => (typed[k] ?? a[k] ?? '').trim()   // the last answer may arrive with the submit itself
        if (!v('site')) { await update($, qi, () => 0); toast('Add your website first.'); return }
        const parts = [
          `Set up my brand from ${v('site')}.`,
          'I already answered the setup questions here, so use these and do not ask them again:',
          `- Brand book: ${v('book') || 'none'}`,
          `- Staging theme: ${v('staging') || 'not chosen yet; help me pick or create one'}`,
          `- Top 3 competitors: ${v('competitors') || 'not given; propose them and mark them as proposed'}`,
          `- Inspiration brands: ${v('inspirations') || 'not given; propose 2 and mark them as proposed'}`,
          `- Approvers: ${v('approvers') || 'not given; add it to the open questions'}`,
          `- Never say or claim: ${v('never') || 'nothing extra'}`,
        ]
        await update($, run, () => ({ ...NO_RUN, isActive: true, startedAt: Date.now() }))
        await update($, stage, () => 'capturing')
        await submit(parts.join('\n'))
      }
      // One Next: the answer field's own submit button (Enter does the same). Skip and Back sit under it.
      const nextQ = async (typed: string) => {
        await setVal('capture', q.id)(typed)
        if (q.required && !typed.trim()) { toast('This one is needed to start.'); return }
        if (last) await startCapture({ [q.id]: typed }); else await update($, qi, n => n + 1)
      }
      return frame(
        <Box key="q" flexDirection="column" gap={1}>
          {Svg ? <Svg source={questionSvg(i, QUESTIONS.length, q.title, q.help)} alt={`Brand capture, question ${i + 1} of ${QUESTIONS.length}: ${q.title}`} /> : <Text bold>{`BRAND CAPTURE · QUESTION ${i + 1} OF ${QUESTIONS.length}`}</Text>}
          {!Svg && <Text bold>{q.title}</Text>}
          {!Svg && <Text dimColor>{q.help}</Text>}
          {i === 0 ? placeNote : null}
          <Input key={'q-' + q.id} placeholder={q.placeholder} value={seed('q-' + q.id, val)} submitLabel={last ? 'Start brand capture' : 'Next'} autoFocus
            onInput={typing(setVal('capture', q.id))} onSubmit={nextQ} />
          {row('q-actions', [
            !q.required ? <Button key="q-skip" label="Skip" variant="secondary" onPress={async () => { if (last) await startCapture(); else await update($, qi, n => n + 1) }} /> : null,
            i > 0 ? <Button key="q-back" label="Back" variant="secondary" onPress={async () => { await update($, qi, n => Math.max(0, n - 1)) }} /> : null,
          ])}
        </Box>,
        helpPage('q', q.guide),
      )
    }

    if (screen === 'capturing') {
      return frame(
        <Box key="cap" flexDirection="column" gap={1}>
          {Svg ? <Svg source={progressSvg(r)} alt={`Brand capture: ${r.pages} pages read, ${r.written.length} files written${r.now ? `. ${r.now}` : ''}`} /> : <Text bold>Capturing your brand…</Text>}
          {!Svg && <Text key="cap-now" dimColor>{`· ${r.pages} pages read, ${r.written.length} files written${r.now ? ` · ${r.now}` : ''}`}</Text>}
          <Text dimColor>{r.isAsking ? 'Claude needs an answer from you in the chat. Answer it there and the capture carries on.' : 'Claude is working in the chat. It usually takes 15 to 30 minutes, and each file ticks off as it is saved. You can keep working meanwhile.'}</Text>
          <Button key="cap-restart" label="Start over" variant="secondary" onPress={async () => {
            await update($, run, () => NO_RUN)       // leave the capture screen; stop Claude in the chat if it is still working
            await update($, qi, () => 0)
            await update($, stage, () => '')
          }} />
        </Box>,
        helpPage('capturing'),
      )
    }

    if (screen === 'result' && brand) {
      const there = OUTPUTS.filter(o => brand.files.find(f => f.file === o.file)?.isThere)
      return frame(
        <Box key="result" flexDirection="column" gap={1}>
          {Svg ? <Svg source={brandCardSvg(brand, pics[siteUrl] ?? '')} alt={`${brand.name}: colours ${brand.colours.map(c => c.hex).join(', ')}; type ${brand.fonts.join(', ')}; voice ${brand.words}`} /> : <Text bold>{brand.name}</Text>}
          {Svg ? <Svg source={filesSvg(brand)} alt={`Files created: ${there.map(o => o.file).join(', ')}`} /> : <Text bold>{`Files created · ${there.length}`}</Text>}
          {row('file-actions', [
            ...there.map(o => <Button key={'open-' + o.file} label={`Open ${o.file}`} variant="secondary" onPress={() => openPath(`${brand.folder}/${o.file}`)} />),
            <Button key="reveal" label="Show folder" variant="secondary" onPress={() => openPath(`${brand.folder}/BRAND.md`, true)} />,
          ])}
          {openCount > 0 && <Text color="warning">{`${openCount} open item${openCount > 1 ? 's' : ''}: things only you or the client can settle. Answer them any time.`}</Text>}
          {openButton('secondary')}
          <Button key="to-presets" label="Continue: choose what to do next" variant="primary" onPress={go('presets')} />
        </Box>,
        helpPage('result'),
      )
    }

    if (screen === 'task') {
      return frame(
        <Box key="task" flexDirection="column" gap={1}>
          {Svg ? <Svg source={workingSvg(t)} alt={`Working on ${t.title}: ${t.activity.slice(-1)[0] ?? 'starting'}`} /> : <Text bold>{`Working on: ${t.title}`}</Text>}
          {!Svg && t.activity.slice(-4).map((a, n) => <Text key={'act-' + n} dimColor>{'· ' + a}</Text>)}
          <Text dimColor>{t.isAsking ? 'Claude asked you something in the chat. Answer it there and the task carries on.' : 'You can keep using Claude while this runs. The preview appears here when it is done.'}</Text>
          <Button key="task-leave" label="Back to home" variant="secondary" onPress={async () => {
            await update($, task, x => ({ ...x, isActive: false, isAsking: false, endedAt: Date.now() }))   // never stuck here: Claude carries on in the chat if it is still working
            await update($, stage, () => 'presets')
          }} />
        </Box>,
        helpPage('task'),
      )
    }

    if (screen === 'done') {
      return frame(
        <Box key="done" flexDirection="column" gap={1}>
          {Svg ? <Svg source={doneSvg(t, pics[t.preview] ?? '')} alt={`${t.isError ? 'Stopped' : 'Ready'}: ${t.title}${t.preview ? ', preview ' + t.preview : ''}`} /> : <Text bold>{`Ready: ${t.title}`}</Text>}
          {row('done-actions', [
            t.preview ? <Button key="open-preview" label="Open the preview" variant="primary" onPress={() => openPath(t.preview)} /> : null,
            ...t.files.map(f => <Button key={'tfo-' + f} label={`Open ${baseName(f)}`} variant="secondary" onPress={() => openPath(f)} />),
          ])}
          {t.summary ? <Text dimColor>{t.summary}</Text> : null}
          {openButton('secondary')}
          {presetsBlock("What's next?")}
        </Box>,
        helpPage('done'),
      )
    }

    if (screen === 'shown') {
      // A press here starts the next job: the panel follows it as a task, as for a preset.
      const follow = async (title: string, text: string) => {
        await update($, task, () => ({ ...NO_TASK, id: 'typed', title, isActive: true, startedAt: Date.now() }))
        await update($, stage, () => 'task')
        await submit(text)
      }
      const picks = all['picks'] ?? {}
      const mine = sh.fixes.filter(f => f.who === 'brand-ai')
      const picked = mine.filter(f => picks[String(f.n)] === 'yes')
      const groups = [
        { who: 'brand-ai', label: 'Brand AI can do these on the preview' },
        { who: 'you', label: 'You do these in Shopify' },
        { who: 'other', label: 'For someone else (an app, a developer, a photographer)' },
      ] as const
      const linkLabel = (url: string) => (/admin\.shopify\.com|myshopify\.com\/admin/.test(url) ? 'Open in Shopify' : 'Open')
      const block = (key: string, kids: unknown[]) => <Box key={key} flexDirection="column" gap={1} paddingX={1} paddingY={1} borderStyle="round" borderColor="subtle">{kids}</Box>
      return frame(
        <Box key="shown" flexDirection="column" gap={1}>
          {Svg ? <Svg source={shownSvg(sh, pics[sh.preview] ?? '')} alt={`Ready: ${sh.title}${sh.preview ? ', preview ' + sh.preview : ''}`} /> : <Text bold>{`Ready: ${sh.title}`}</Text>}
          {sh.summary ? <Text key="sh-summary">{sh.summary}</Text> : null}
          {(sh.preview || sh.pictures.length) ? row('sh-see', [
            sh.preview ? <Button key="sh-preview" label="Open the preview" variant="primary" onPress={() => openPath(sh.preview)} /> : null,
            ...sh.pictures.map((p, i) => <Button key={'sh-pic-' + i} label={`See ${p.label}`} variant="secondary" onPress={() => openPath(p.path)} />),
          ]) : null}

          {sh.options.length ? <Text key="sh-options-h" bold>{sh.options.length > 1 ? 'Pick one' : 'Your text'}</Text> : null}
          {sh.options.map((o, i) => block('sh-opt-' + i, [
            <Text key="name" bold>{`${o.name}${o.isRecommended ? '  · Recommended' : ''}`}</Text>,
            <Text key="text">{readable(o.text)}</Text>,
            row('acts', [
              sh.options.length > 1 ? <Button key={'sh-use-' + i} label="Use this one" variant={o.isRecommended ? 'primary' : 'secondary'} onPress={() => follow(o.name, `Use ${o.name}.`)} /> : null,
              <Button key={'sh-copy-' + i} label="Copy" variant="secondary" onPress={(press: { surface?: unknown }) => copy(o.text, press?.surface)} />,
            ]),
          ]))}

          {sh.fixes.length ? <Text key="sh-fixes-h" bold>{`Top fixes · ${sh.fixes.length}`}</Text> : null}
          {groups.map(g => {
            const these = sh.fixes.filter(f => f.who === g.who)
            if (!these.length) return null
            return (
              <Box key={'sh-g-' + g.who} flexDirection="column" gap={1}>
                <Text dimColor>{g.label}</Text>
                {these.map(f => {
                  const isPicked = picks[String(f.n)] === 'yes'
                  return block('sh-fix-' + f.n, [
                    <Text key="t" bold>{`${f.n}. ${f.title}`}</Text>,
                    f.why ? <Text key="w" dimColor>{f.why}</Text> : null,
                    g.who === 'brand-ai'
                      ? <Button key={'sh-pick-' + f.n} label={isPicked ? 'Picked ✓' : 'Pick'} variant={isPicked ? 'primary' : 'secondary'} onPress={() => setVal('picks', String(f.n))(isPicked ? '' : 'yes')} />
                      : f.link ? <Button key={'sh-fixlink-' + f.n} label={linkLabel(f.link)} variant="secondary" onPress={() => openPath(f.link)} /> : null,
                  ])
                })}
              </Box>
            )
          })}
          {mine.length ? <Button key="sh-apply" label={picked.length ? `Do the ${picked.length === 1 ? 'fix' : picked.length + ' fixes'} I picked` : 'Pick the fixes to do'} variant={picked.length ? 'primary' : 'secondary'}
            onPress={async () => {
              if (!picked.length) { toast('Pick at least one fix first.'); return }
              await follow(picked.length === 1 ? `Fix ${picked[0]!.n}` : `Fixes ${picked.map(f => f.n).join(', ')}`, fixesSentence(picked))
            }} /> : null}

          {sh.steps.length ? <Text key="sh-steps-h" bold>Your steps</Text> : null}
          {sh.steps.map((s, i) => (
            <Box key={'sh-step-' + i} flexDirection="column">
              <Text>{`${i + 1}. ${s.text}`}</Text>
              {s.link ? <Button key={'sh-steplink-' + i} label={linkLabel(s.link)} variant="secondary" onPress={() => openPath(s.link)} /> : null}
            </Box>
          ))}

          {sh.checks.length ? <Text key="sh-checks-h" bold>Check before it goes out</Text> : null}
          {sh.checks.map((c, i) => <Text key={'sh-check-' + i} color="warning">{`• ${c}`}</Text>)}

          {row('sh-end', [
            sh.next ? <Button key="sh-next" label={`Next: ${clip(sh.next, 56)}`} variant={sh.options.length || mine.length ? 'secondary' : 'primary'} onPress={() => follow(clip(sh.next, 60), sh.next)} /> : null,
            sh.changed ? <Button key="sh-undo" label="Undo that" variant="secondary" onPress={() => follow('Undo that', 'Undo that')} /> : null,
            sh.record ? <Button key="sh-record" label={sh.fixes.length ? 'Full review' : 'Full record'} variant="secondary" onPress={() => openPath(sh.record)} /> : null,
          ])}
          <Button key="sh-home" label="Back to home" variant="secondary" onPress={go('presets')} />
        </Box>,
        helpPage('shown'),
      )
    }

    if (screen === 'open' && brand) {
      const typed = all['open'] ?? {}
      const filled = brand.open.filter(i => (typed[i.key] ?? '').trim()).length
      const files = [
        ...(brand.files.find(x => x.file === 'BRAND-QUESTIONS.md')?.isThere ? ['BRAND-QUESTIONS.md'] : []),
        ...(brand.open.some(i => i.who === 'change') ? ['BRAND-REQUESTS.md'] : []),
      ]
      return frame(
        <Box key="open" flexDirection="column" gap={1}>
          <Button key="open-back" label="← Back to home" variant="secondary" onPress={go('presets')} />
          <Text bold>{openCount ? `Open items · ${openCount}` : 'No open items'}</Text>
          <Text dimColor>{openCount
            ? 'Things only you or the client can settle. Type an answer and send it: Claude updates the brand file. Nothing changes on the store.'
            : 'Everything in the brand file is settled. New questions show up here when Claude finds them.'}</Text>
          {brand.open.map(i => {
            const isTyped = !!(typed[i.key] ?? '').trim()
            const count = filled + (isTyped ? 0 : 1)      // sending this one sends every answer typed so far
            return (
              <Box key={'oi-' + i.key} flexDirection="column">
                <Text bold>{i.title}</Text>
                <Text dimColor>{`${WHO[i.who]}${i.detail ? ' · ' + clip(i.detail, 220) : ''}`}</Text>
                {i.choices.map((c, n) => <Text key={`oc-${i.key}-${n}`}>{clip(c, 200)}</Text>)}
                <Input key={'oa-' + i.key}
                  placeholder={i.who === 'change' ? 'Yes to apply it, or what to do instead' : i.key === 'design' ? 'Approve, or what to change' : i.choices.length ? 'Your answer, for example B' : 'Your answer'}
                  value={seed('oa-' + i.key, typed[i.key] ?? '')} submitLabel={count > 1 ? `Send ${count} answers` : 'Send'}
                  onInput={typing(setVal('open', i.key))}
                  onSubmit={async (v: string) => {
                    if (!v.trim()) { toast('Type an answer first.'); return }
                    await setVal('open', i.key)(v)
                    await sendAnswers({ ...typed, [i.key]: v })
                  }} />
              </Box>
            )
          })}
          {files.length ? row('open-files', files.map(f => <Button key={'oif-' + f} label={`Open ${f}`} variant="secondary" onPress={() => openPath(`${brand.folder}/${f}`)} />)) : null}
        </Box>,
        helpPage('open'),
      )
    }

    if (screen === 'skills') {
      // Help opens the guide at the door being looked at: the open form's door, else the one picked in the dropdown (none while searching)
      const openId = await read($, open)
      const form = SKILLS.find(s => s.id === openId)
      const isSearching = !!(await read($, query)).trim()
      const tabId = await read($, group)
      const door = form ? GROUPS.find(g => g.id === form.group) : isSearching ? undefined : GROUPS.find(g => g.id === tabId) ?? GROUPS[0]
      return frame(await allSkills($, els, all, setVal, seed, typing, toast, submit, go), helpPage('skills', door ? anchorOf(door.label) : ''))
    }

    // presets: home once a brand exists
    return frame(
      <Box key="home" flexDirection="column" gap={1}>
        {placeNote}
        {brand && Svg && <Svg key="strip" source={stripSvg(brand, pics[siteUrl] ?? '')} alt={`Your brand: ${brand.name}`} />}
        {brand && !Svg && <Text bold>{brand.name}</Text>}
        {brand && !Svg && brand.site ? <Text dimColor>{brand.site}</Text> : null}
        {brand && row('brand-actions', [
          openButton('primary'),
          <Button key="see-brand" label="See brand and files" variant="secondary" onPress={go('result')} />,
          <Button key="new-brand" label="Start new" variant="secondary" onPress={async () => {
            await update($, values, x => ({ ...x, capture: {} }))
            await update($, home, () => NEW_BRAND)   // the bar goes back to 0% until the new capture is done
            await update($, run, () => NO_RUN)
            await update($, task, () => NO_TASK)
            await update($, qi, () => 0)
            await update($, stage, () => 'q')
          }} />,
        ])}
        {brand ? doorsBlock('What would you like to do?') : <Button key="cap-first" label="Learn my brand first" variant="primary" onPress={go('welcome')} />}
        {brand ? presetsBlock('Quick starts') : null}
      </Box>,
      helpPage('presets'),
    )
  })
}

/** The doors and helpers as short forms, reached from "All doors and helpers". */
async function allSkills($: any, els: Record<string, any>, all: FormValues, setVal: (f: string, k: string) => (v: string) => Promise<void>, seed: (key: string, saved: string) => string, typing: (save: (v: string) => Promise<void>) => (v: string) => Promise<void>, toast: (t: string) => void, submit: (t: string) => Promise<void>, go: (s: string) => () => Promise<void>) {
  const { Box, Text, Button, Input, Select } = els
  const savedTab = await read($, group)
  const tab = GROUPS.some(g => g.id === savedTab) ? savedTab : GROUPS[0].id   // a value from an older version falls back to the first door
  const openId = await read($, open)
  const q = await read($, query)
  const skill = SKILLS.find(s => s.id === openId)
  if (skill) {
    const v = all[skill.id] ?? {}
    const filled = withDefaults(skill, v)
    const gaps = missing(skill, v)
    const preview = gaps.length ? '' : skill.prompt(filled)
    return (
      <Box key="skill" flexDirection="column" gap={1}>
        <Button key="back" label="← All doors and helpers" variant="secondary" onPress={async () => { await update($, open, () => '') }} />
        <Text bold>{skill.title}</Text>
        <Text dimColor>{skill.desc}</Text>
        <Text dimColor>{`Answered by ${skill.via}.`}</Text>
        {skill.fields.map(f => f.kind === 'select'
          ? <Select key={`${skill.id}.${f.id}`} label={f.label} options={f.options.map(o => ({ value: o, label: o }))} value={filled[f.id]} onSelect={setVal(skill.id, f.id)} />
          : <Input key={`${skill.id}.${f.id}`} label={f.label} placeholder={f.placeholder} value={seed(`${skill.id}.${f.id}`, v[f.id] ?? '')} rows={f.rows} submitLabel="save" onInput={typing(setVal(skill.id, f.id))} onSubmit={setVal(skill.id, f.id)} />)}
        {skill.note ? <Text key={'note-' + skill.id}>{skill.note}</Text> : null}
        <Text dimColor>{preview ? 'Claude will be asked:' : `Needs: ${gaps.join(', ')}`}</Text>
        {preview ? <Text italic>{preview}</Text> : null}
        <Button key={'run-' + skill.id} label="Run" variant="primary" onPress={async () => {
          if (gaps.length) { toast(`Fill in ${gaps.join(' and ')} first.`); return }
          await update($, task, () => ({ ...NO_TASK, id: skill.id, title: skill.title, isActive: true, startedAt: Date.now() }))
          await update($, stage, () => 'task')
          await submit(preview)
        }} />
      </Box>
    )
  }
  const list = q.trim() ? SKILLS.filter(s => matches(s, q)) : SKILLS.filter(s => s.group === tab)
  return (
    <Box key="skills" flexDirection="column" gap={1}>
      <Button key="back-home" label="← Back" variant="secondary" onPress={go('presets')} />
      <Input key="search" placeholder="Search: blog, speed, sale…" value={seed('search', q)} submitLabel="search" onInput={typing(async (val: string) => { await update($, query, () => val) })} onSubmit={async (val: string) => { await update($, query, () => val) }} />
      {/* One dropdown for the doors and the helpers: closed, it names the one shown; open, it lists the rest */}
      {!q.trim()
        ? <Select key="door-pick" options={GROUPS.map(g => ({ value: g.id, label: g.label }))} value={tab} onSelect={async (id: string) => { await update($, group, () => id) }} />
        : <Text dimColor>{list.length ? `${list.length} match${list.length > 1 ? 'es' : ''}` : 'Nothing matches. Try a simpler word.'}</Text>}
      {list.map(s => (
        <Box key={'row-' + s.id} flexDirection="column" gap={0} paddingX={2} paddingY={1} borderStyle="round" borderColor="subtle">
          <Text bold>{s.title}</Text>
          <Text dimColor>{s.desc}</Text>
          <Text dimColor>{`Answered by ${s.via}.`}</Text>
          <Button key={'open-' + s.id} label="Open" variant="secondary" onPress={async () => { await update($, open, () => s.id) }} />
        </Box>
      ))}
    </Box>
  )
}
