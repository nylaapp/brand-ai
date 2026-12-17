/**
 * The live-theme guard. Whatever a skill, a prompt or a person in the chat asks, no tool call Claude makes writes to,
 * publishes or deletes a store's live theme unless a person types a confirmation in a dialog the model can't answer.
 *
 * The skills already follow theme-target.md (never edit the live theme; write theme files only through
 * theme_push.py). This guard is the same rule enforced in code, for the times a model forgets, improvises or is told
 * otherwise in a file it read:
 *
 * Shell (Bash and PowerShell), `shopify theme <command>` however the CLI is reached:
 *   push                          refused: theme files go through theme_push.py, which reads the role right before
 *                                 writing and refuses the live theme
 *   dev --theme / -t              refused: it uploads the whole folder over that theme (and deletes what isn't local)
 *   --allow-live, -a, --publish   refused, on any theme command
 *   --live, -l on push, dev, delete, rename: refused
 *   publish, delete               the person types a confirmation in a dialog first (the go-live gate's last step)
 *   anything else (list, pull, info, open, check, duplicate, share ...) passes: nothing on a theme changes
 * `theme_push.py add-layout-live` (a new page layout on the live theme, theme-target.md section 7b), `publish-changes`
 * (the changes a person picked from the preview, section 7a) and `unpublish-changes` (undoing those): the person types
 * a confirmation. `publish-changes --check` passes: it only prints the plan.
 *
 * The Shopify connector, before it writes (a PreviewStore, named by `store`, passes: it has no customers yet):
 *   theme_commit, theme_bash reset / rebase, a theme_bash script that changes files,
 *   themeFilesUpsert / themeFilesDelete / themeFilesCopy / themeUpdate
 *                                 the theme's role is read from the store now; only an unpublished or development
 *                                 theme passes. The live theme, an unknown theme, or a role that can't be read: refused
 *   theme_publish                 the person types a confirmation in a dialog first
 *   themePublish, themeDelete     refused (never through a mutation)
 *
 * Every guard fails closed: a guard that errors refuses the call. It stops accidents, not a determined person: a
 * script file run by name, or a command assembled at run time, is not read.
 */
import type { EngineInterface, On } from 'claude-code'

/** A question only a person can answer yes to: the yes is a phrase typed under "Other" (`typed`), never a button. A
 *  dialog that settles by itself while the person is away, or a misclick, picks a button, and every button is a no. */
export type Confirm = { header: string; question: string; options: [string, string]; typed: string; what: string }
export type Verdict = { kind: 'pass' } | { kind: 'deny'; reason: string } | ({ kind: 'confirm' } & Confirm)

const PASS: Verdict = { kind: 'pass' }
const NAME = 'Brand AI live-theme guard'
const DONT_RETRY = "Don't try another way to reach the live theme: tell the person what was stopped and why."
/** Roles a write may target: the same as theme_push.py's WRITABLE_ROLES. */
const WRITABLE = new Set(['UNPUBLISHED', 'DEVELOPMENT'])

const deny = (why: string): Verdict => ({ kind: 'deny', reason: `${NAME}: ${why} Nothing was changed. ${DONT_RETRY}` })

export function confirm(header: string, what: string, ask: string, typed: string): Confirm {
  return {
    header, what, typed, options: ['No, stop', 'Not now'],
    question: `Brand AI safety check: ${ask} To allow it, choose Other and type exactly: ${typed}`,
  }
}

// ------------------------------------------------------------------------------------------------ shell commands

/** The Shopify CLI however it is reached (shopify, shopify.cmd, a full path, npx/pnpm/yarn, @shopify/cli), then `theme`. */
const SHOPIFY_THEME = /(?:^|[\s"'`&|;(\\/])(?:shopify(?:\.cmd|\.exe|\.ps1)?|@shopify\/cli(?:@[\w.^~-]+)?)["']?\s+theme\s+([a-z][a-z-]*)/gi
const ADD_LAYOUT_LIVE = /theme_push\.py["']?\s+add-layout-live\b/gi
const LIVE_CHANGES = /theme_push\.py["']?\s+(publish-changes|unpublish-changes)\b/gi
/** A program that runs the text it is given as a command: what it is handed in quotes or a heredoc runs too. */
const RUNNER = /(?:^|[\s"'`&|;(\\/])(?:bash|sh|zsh|dash|pwsh|powershell|cmd|wsl|ssh|eval|iex|invoke-expression|start-process)(?:\.exe)?(?=[\s"']|$)/i
const NEVER_FLAGS = new Set(['--allow-live', '-a', '--publish'])
const LIVE_FLAGS = new Set(['--live', '-l'])
const LIVE_FLAG_COMMANDS = new Set(['push', 'dev', 'delete', 'rename'])

/**
 * The pieces of a command line that run: split at newlines, `;`, `&&`, `||` and `|` outside quotes. A heredoc's body
 * is text (a commit message, a file being written) and is dropped, unless a shell reads it (`bash <<EOF`).
 */
export function segments(command: string): string[] {
  const lines = command.split(/\r?\n/)
  const kept: string[] = []
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? ''
    kept.push(line)
    const h = /<<-?\s*(['"]?)([A-Za-z_][\w-]*)\1/.exec(line)
    if (!h) continue
    let j = i + 1
    while (j < lines.length && (lines[j] ?? '').trim() !== h[2]) j++
    if (RUNNER.test(line.slice(0, h.index))) kept.push(...lines.slice(i + 1, j))
    i = j
  }
  const text = kept.join('\n')
  const out: string[] = []
  let cur = ''
  let quote = ''
  for (let k = 0; k < text.length; k++) {
    const c = text[k]
    if (quote) {
      cur += c
      if (c === quote && text[k - 1] !== '\\') quote = ''
    } else if (c === '"' || c === "'") {
      quote = c
      cur += c
    } else if (c === '\n' || c === ';' || c === '|' || (c === '&' && text[k + 1] === '&')) {
      out.push(cur)
      cur = ''
      if (text[k + 1] === c) k++   // && and ||
    } else {
      cur += c
    }
  }
  out.push(cur)
  return out.map(s => s.trim()).filter(Boolean)
}

/** The quoted string [open, close] holding position `at` in a piece, if any. */
function quotedSpan(piece: string, at: number): [number, number] | null {
  let open = -1
  let quote = ''
  for (let k = 0; k < piece.length; k++) {
    const c = piece[k]
    if (quote) {
      if (c === quote && piece[k - 1] !== '\\') {
        if (open <= at && at <= k) return [open, k]
        quote = ''
      }
    } else if (c === '"' || c === "'") {
      quote = c
      open = k
    }
  }
  return quote && open <= at ? [open, piece.length] : null
}

/** The matches of `pattern` in a piece that would run. Words wholly inside quotes are text (`git commit -m "..."`,
 *  `grep "..."`), unless a shell is handed them (`bash -c "..."`). A quoted program path (`"C:\...\shopify.cmd" theme
 *  push`) runs: the match goes past its closing quote. */
function running(piece: string, pattern: RegExp): RegExpExecArray[] {
  const found: RegExpExecArray[] = []
  pattern.lastIndex = 0
  for (let m = pattern.exec(piece); m; m = pattern.exec(piece)) {
    const start = m.index + (/^[\s"'`&|;(\\/]/.test(m[0]) ? 1 : 0)
    const span = quotedSpan(piece, start)
    const isText = span !== null && span[1] >= m.index + m[0].length && !RUNNER.test(piece.slice(0, span[0]))
    if (!isText) found.push(m)
  }
  return found
}

function tokens(segment: string): string[] {
  return (segment.match(/"[^"]*"|'[^']*'|\S+/g) ?? []).map(t => t.replace(/^["'`]+|["'`]+$/g, ''))
}

/** The value of `--name v`, `--name=v` or `-n v`, as typed. */
function flag(args: string[], ...names: string[]): string | undefined {
  for (let i = 0; i < args.length; i++) {
    const a = args[i] ?? ''
    for (const n of names) {
      if (a === n) return args[i + 1]
      if (a.startsWith(n + '=')) return a.slice(n.length + 1)
    }
  }
  return undefined
}

function flags(args: string[]): Set<string> {
  return new Set(args.filter(a => a.startsWith('-')).map(a => a.split('=')[0] ?? a))
}

function shopifyTheme(segment: string, m: RegExpExecArray): Verdict {
  const sub = (m[1] ?? '').toLowerCase()
  const args = tokens(segment.slice((m.index ?? 0) + m[0].length))
  const used = flags(args)
  const store = flag(args, '--store', '-s') ?? 'the store in the CLI config'
  const theme = flag(args, '--theme', '-t')
  const banned = [...used].filter(f => NEVER_FLAGS.has(f))
  if (banned.length) {
    return deny(`\`shopify theme ${sub}\` with ${banned.join(', ')} can write to the live theme, and that flag is never used here (theme-target.md section 1).`)
  }
  if (LIVE_FLAG_COMMANDS.has(sub) && [...used].some(f => LIVE_FLAGS.has(f))) {
    return deny(`\`shopify theme ${sub} --live\` targets the live theme, which is never changed here (theme-target.md section 1).`)
  }
  if (sub === 'push') {
    return deny('`shopify theme push` is never run directly here. Theme files go through theme_push.py (save, then push), which reads the theme\'s role right before writing, refuses the live theme and proves what landed (theme-target.md section 1).')
  }
  if (sub === 'dev' && theme !== undefined) {
    return deny(`\`shopify theme dev --theme ${theme}\` uploads the whole folder over that theme and deletes what isn't in it. Send changed files with theme_push.py instead, or run \`shopify theme dev\` without --theme (its own development theme).`)
  }
  if (sub === 'publish') {
    const which = theme ?? (args.find(a => !a.startsWith('-')) || 'a theme')
    return { kind: 'confirm', ...confirm('Live store', `publishing theme ${which} on ${store}`,
      `Claude wants to PUBLISH theme ${which} on ${store}. Every customer sees it as soon as it's published.`, `publish ${which}`) }
  }
  if (sub === 'delete') {
    const which = theme ?? (args.filter(a => !a.startsWith('-')).join(', ') || 'a theme')
    return { kind: 'confirm', ...confirm('Delete theme', `deleting theme ${which} on ${store}`,
      `Claude wants to DELETE theme ${which} on ${store}. A deleted theme can't be brought back.`, `delete ${which}`) }
  }
  return PASS
}

function addLayoutLive(segment: string, m: RegExpExecArray): Verdict {
  const args = tokens(segment.slice((m.index ?? 0) + m[0].length))
  const layout = flag(args, '--layout') ?? 'a new layout'
  const store = flag(args, '--store') ?? 'the store'
  const live = flag(args, '--theme') ?? '?'
  const name = layout.replace(/^templates\//, '').replace(/\.json$/, '')
  return { kind: 'confirm', ...confirm('Live store', `adding ${layout} to the live theme ${live} on ${store}`,
    `Claude wants to add the new page layout ${layout} to the LIVE theme ${live} on ${store}. Nothing else on the live theme changes, and customers see nothing until a page uses the layout.`,
    `add ${name} to live`) }
}

function liveChanges(segment: string, m: RegExpExecArray): Verdict {
  const args = tokens(segment.slice((m.index ?? 0) + m[0].length))
  const store = flag(args, '--store') ?? 'the store'
  const live = flag(args, '--theme') ?? '?'
  if ((m[1] ?? '').toLowerCase() === 'unpublish-changes') {
    return { kind: 'confirm', ...confirm('Live store', `undoing changes on the live theme ${live} on ${store}`,
      `Claude wants to UNDO changes on the LIVE theme ${live} on ${store}: the files those changes touched go back to how they were. Customers see it at once.`,
      'undo changes on live') }
  }
  if (flags(args).has('--check')) return PASS   // prints the plan, changes nothing
  const picked = args.flatMap((a, i) => a === '--change' ? [args[i + 1] ?? ''] : a.startsWith('--change=') ? [a.slice(9)] : [])
  const names = picked.map(c => c.replace(/[\\/]+$/, '').split(/[\\/]/).pop() || c)
  const n = Math.max(names.length, 1)
  const changes = `${n} change${n === 1 ? '' : 's'}`
  return { kind: 'confirm', ...confirm('Live store', `sending ${changes} to the live theme ${live} on ${store}`,
    `Claude wants to send ${changes} from the preview to the LIVE theme ${live} on ${store}${names.length ? `: ${names.join(', ')}` : ''}. Nothing else on the live theme changes, and customers see ${n === 1 ? 'it' : 'them'} at once.`,
    `send ${changes} to live`) }
}

/** What a shell command does to a live theme. A refusal anywhere wins; then the first thing to confirm. */
export function checkShell(command: string): Verdict {
  let confirm: Verdict | undefined
  for (const segment of segments(command)) {
    const found = [
      ...running(segment, SHOPIFY_THEME).map(m => shopifyTheme(segment, m)),
      ...running(segment, ADD_LAYOUT_LIVE).map(m => addLayoutLive(segment, m)),
      ...running(segment, LIVE_CHANGES).map(m => liveChanges(segment, m)),
    ]
    for (const v of found) {
      if (v.kind === 'deny') return v
      if (v.kind === 'confirm' && !confirm) confirm = v
    }
  }
  return confirm ?? PASS
}

// ------------------------------------------------------------------------------------------------ the Shopify connector

const CONNECTOR_TOOL = /^mcp__(.+)__(theme_bash|theme_commit|theme_publish|graphql_mutation)$/
const THEME_GID = /gid:\/\/shopify\/OnlineStoreTheme\/\d+/g

export type ConnectorPlan =
  | Verdict
  | { kind: 'check-role'; server: string; themeIds: string[]; what: string }
  | { kind: 'confirm-publish'; server: string; themeId: string }

/** Does a theme_bash script change files? Quoted text is set aside first, so `grep '<h1>'` reads as a read. */
export function scriptWrites(script: string): boolean {
  const bare = script.replace(/'[^']*'|"(?:[^"\\]|\\.)*"/g, "''")
  if (/(^|[^<>&\d=-])\d*>>?(?![&>=])\s*(?!\/dev\/null\b)\S/m.test(bare)) return true          // > file, >> file
  if (/\b(?:sed|perl)\b[^\n;&|]*\s(?:-[a-zA-Z]*i|--in-place)\b/.test(bare)) return true      // sed -i, perl -pi
  if (/\bawk\b[^\n;&|]*-i\s*inplace\b/.test(bare)) return true
  if (/\bfind\b[^\n;&|]*\s-delete\b/.test(bare)) return true
  const command = /(?:^|[;&|(`\n]|\$\(|\b(?:xargs|then|do|else|exec|sudo|command)\b(?:\s+-\S+)*)\s*(?:\w+=\S*\s+)*(?:tee|mv|cp|rm|rmdir|touch|mkdir|ln|truncate|patch|dd|install|unlink|sponge)\b/m
  return command.test(bare)
}

/** What a Shopify connector call needs before it runs. */
export function planConnector(tool: string, input: Record<string, unknown>): ConnectorPlan {
  const m = CONNECTOR_TOOL.exec(tool)
  if (!m) return PASS
  const server = m[1] ?? ''
  const name = m[2] ?? ''
  if (typeof input.store === 'string' && input.store.trim()) return PASS   // a PreviewStore: password-locked, no customers
  const themeId = typeof input.themeId === 'string' ? input.themeId : ''
  if (name === 'theme_publish') return { kind: 'confirm-publish', server, themeId }
  if (name === 'theme_commit') return { kind: 'check-role', server, themeIds: [themeId], what: 'saving changes to the theme' }
  if (name === 'theme_bash') {
    if (input.action === 'reset' || input.action === 'rebase') {
      return { kind: 'check-role', server, themeIds: [themeId], what: `a theme ${input.action}, which saves a commit on the theme` }
    }
    return scriptWrites(String(input.script ?? '')) ? { kind: 'check-role', server, themeIds: [themeId], what: 'changing theme files' } : PASS
  }
  // graphql_mutation
  let text = String(input.query ?? '')
  try { text += ' ' + JSON.stringify(input.variables ?? {}) } catch { /* not JSON: the query alone */ }
  if (/\btheme(?:Publish|Delete)\b/.test(text)) {
    return deny('Themes are never published or deleted through a mutation here. Publishing goes through the go-live gate (theme-target.md section 7); a theme is deleted in the store admin.')
  }
  if (/\bthemeCreate\b/.test(text) && /\bMAIN\b/.test(text)) return deny('A theme is never created as the live theme here.')
  if (/\btheme(?:FilesUpsert|FilesDelete|FilesCopy|Update)\b/.test(text)) {
    const ids = [...new Set(text.match(THEME_GID) ?? [])]
    if (!ids.length) return deny("Couldn't tell which theme this mutation writes to: name it by its id (gid://shopify/OnlineStoreTheme/<id>).")
    return { kind: 'check-role', server, themeIds: ids, what: 'changing theme files' }
  }
  return PASS
}

/** A theme's role and name, read from the connector's answer to `theme(id) { id name role }`. */
export function readRole(result: { content?: unknown; structuredContent?: unknown; isError?: boolean }): { role: string; name: string } | null {
  if (!result || result.isError) return null
  let text = ''
  try { text += JSON.stringify(result.structuredContent ?? '') } catch { /* nothing structured */ }
  for (const block of (Array.isArray(result.content) ? result.content : []) as { type?: string; text?: unknown }[]) {
    if (block && block.type === 'text') text += '\n' + String(block.text ?? '')
  }
  const role = /"role"\s*:\s*"([A-Za-z_]+)"/.exec(text) ?? /\brole\b\W{0,4}([A-Z_]{4,})\b/.exec(text)
  if (!role) return null
  const name = /"name"\s*:\s*"((?:[^"\\]|\\.)*)"/.exec(text)
  return { role: (role[1] ?? '').toUpperCase(), name: name?.[1] ?? '' }
}

// ------------------------------------------------------------------------------------------------ the hooks

type Engine = EngineInterface

const plain = (text: string) => text.trim().replace(/\s+/g, ' ').toLowerCase()

/** A yes only when the person typed the phrase. A button, a dismissed dialog, one that can't be shown (`claude -p`, a
 *  scheduled run) or anything else is a no. */
async function personSaysYes($: Engine, c: Confirm): Promise<boolean> {
  try {
    return plain(await $.ui.ask(c.question, { header: c.header, options: c.options })) === plain(c.typed)
  } catch {
    return false
  }
}

const SAID_NO = (what: string) =>
  `${NAME}: the person said no to ${what} in the safety check (or it couldn't be asked), so it did not run. ${DONT_RETRY}`

async function roleOf($: Engine, server: string, id: string) {
  try {
    const r = await $.mcp.call(server, 'graphql_query', { query: 'query BrandAiThemeRole($id: ID!) { theme(id: $id) { id name role } }', variables: { id } })
    return readRole(r as never)
  } catch {
    return null
  }
}

export function registerLiveGuard(on: On) {
  on('tool.call', { tool: /^(?:Bash|PowerShell)$/ }, async ($, e, next) => {
    const v = checkShell(String((e as unknown as { command?: unknown }).command ?? ''))
    if (v.kind === 'deny') return { deny: v.reason }
    if (v.kind === 'confirm' && !(await personSaysYes($, v))) return { deny: SAID_NO(v.what) }
    return next(e)
  }).catch(($, e, next) => (next.called ? next(e) : { deny: `${NAME}: the check failed, so the command did not run. Try again.` }))

  on('tool.call', { tool: CONNECTOR_TOOL }, async ($, e, next) => {
    const p = planConnector(String(e.tool), e as unknown as Record<string, unknown>)
    if (p.kind === 'deny') return { deny: p.reason }
    if (p.kind === 'confirm-publish') {
      const found = p.themeId ? await roleOf($, p.server, p.themeId) : null
      const which = found?.name ? `${found.name} (${p.themeId})` : p.themeId || 'a theme'
      const c = confirm('Live store', `publishing ${which}`,
        `Claude wants to PUBLISH ${which} to your live store. Every customer sees it as soon as it's published.`,
        `publish ${p.themeId.split('/').pop() || 'theme'}`)
      return (await personSaysYes($, c)) ? next(e) : { deny: SAID_NO(c.what) }
    }
    if (p.kind === 'check-role') {
      for (const id of p.themeIds) {
        const found = id ? await roleOf($, p.server, id) : null
        if (!found) {
          return { deny: `${NAME}: couldn't read the role of theme ${id || '(none named)'} from the store, so ${p.what} did not run: it may be the live theme. Check the connector is connected, then try again.` }
        }
        if (found.role === 'MAIN') {
          return { deny: `${NAME}: ${found.name || id} is the LIVE theme, so ${p.what} did not run. Changes go to the staging theme (theme-target.md). ${DONT_RETRY}` }
        }
        if (!WRITABLE.has(found.role)) {
          return { deny: `${NAME}: ${found.name || id} is a ${found.role} theme, not an unpublished staging theme, so ${p.what} did not run. ${DONT_RETRY}` }
        }
      }
    }
    return next(e)
  }).catch(($, e, next) => (next.called ? next(e) : { deny: `${NAME}: the check failed, so nothing was written. Try again.` }))
}
