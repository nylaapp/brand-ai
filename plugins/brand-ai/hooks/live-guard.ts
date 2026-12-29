/**
 * The live-theme guard. Whatever a skill, a prompt or a person in the chat asks, no tool call Claude makes writes to,
 * publishes or deletes a store's live theme unless a person types a confirmation in a dialog the model can't answer.
 *
 * The skills already follow theme-target.md (never edit the live theme; write theme files only through
 * theme_push.py). This guard is the same rule enforced in code, for the times a model forgets, improvises or is told
 * otherwise in a file it read:
 *
 * Shell (Bash, PowerShell, Monitor and the app's terminal panel), `shopify theme <command>` however the CLI is reached,
 * read the way the shell reads it (lines joined with \ or `, comments, quotes, `$(...)`, `bash -c "..."`):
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
 * The same writes reached another way: `shopify store execute` (or `app execute`) and calls to the store's Admin API
 * that change a theme are refused; one whose change is in a file, so it can't be read here, waits for the person. The
 * commands above run from Python, Node or another program's inline code are refused.
 *
 * The Shopify connector, before it writes (a PreviewStore, named by `store`, passes: it has no customers yet):
 *   theme_commit, theme_bash reset / rebase, a theme_bash script that changes files,
 *   themeFilesUpsert / themeFilesDelete / themeFilesCopy / themeUpdate
 *                                 the theme's role is read from the store now; only an unpublished or development
 *                                 theme passes. The live theme, an unknown theme, or a role that can't be read: refused
 *   theme_publish                 the person types a confirmation in a dialog first
 *   themePublish, themeDelete     refused (never through a mutation)
 *
 * Store content (content-guard.ts), through the connector's graphql_mutation, `shopify store execute` or the Admin API: a
 * change customers can see at once, or one that deletes something, waits for the person's typed yes; a hidden draft
 * passes. The connector is asked whether a post, page or product is hidden now; a shell command can't ask, so it waits.
 *
 * Every guard fails closed: a guard that errors refuses the call. It stops accidents, not a determined person: a
 * script file run by name, a command assembled at run time, or a click in the store's admin in a browser is not read.
 */
import type { EngineInterface, On } from 'claude-code'
import { type Change, MOST_ITEMS, STATE_QUERY, changesIn, listed, readStates, restChange, visible } from './content-guard'

/** A question only a person can answer yes to: the yes is a phrase typed under "Other" (`typed`), never a button. A
 *  dialog that settles by itself while the person is away, or a misclick, picks a button, and every button is a no. */
export type Confirm = { header: string; question: string; options: [string, string]; typed: string; what: string; changes?: Change[] }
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

/** The question for changes to the store's content: what they are, in the person's words. */
export function confirmContent(changes: Change[], store: string): Confirm {
  const deletes = changes.some(c => c.deletes), what = listed(changes)
  return {
    ...confirm(deletes ? 'Delete' : 'Live store', `${what} on ${store}`,
      `Claude wants to make ${changes.length === 1 ? 'this change' : 'these changes'} on ${store}: ${what}. ${deletes ? "What is deleted can't be brought back." : 'Customers may see it at once.'}`,
      deletes ? DELETE_FROM_THE_STORE : CHANGE_THE_STORE),
    changes,
  }
}
const CHANGE_THE_STORE = 'change the store'
const DELETE_FROM_THE_STORE = 'delete from the store'
const content = (changes: Change[], store: string): Verdict => (changes.length ? { kind: 'confirm', ...confirmContent(changes, store) } : PASS)

// ------------------------------------------------------------------------------------------------ shell commands

/** What may stand right before a program's name. */
const BEFORE = String.raw`(?:^|[\s"'\`&|;(){}=\\/])`
/** Options between a program and its subcommand (`shopify --no-color theme push`). */
const OPTIONS = String.raw`(?:\s+--?[\w-]+(?:=\S+)?)*`
/** The Shopify CLI however it is reached (shopify, shopify.cmd, a full path, npx/pnpm/yarn, @shopify/cli). */
const SHOPIFY = String.raw`${BEFORE}(?:shopify(?:\.cmd|\.exe|\.ps1)?|@shopify\/cli(?:@[\w.^~-]+)?)["']?${OPTIONS}\s+["']?`
const SHOPIFY_THEME = new RegExp(String.raw`${SHOPIFY}theme(?:["']?\s+["']?|:)([a-z][a-z-]*)`, 'gi')
const SHOPIFY_EXECUTE = new RegExp(String.raw`${SHOPIFY}(?:store|app)(?:["']?\s+["']?|:)(?:bulk(?:["']?\s+["']?|:))?execute\b`, 'gi')
const ADD_LAYOUT_LIVE = /theme_push\.py["']?\s+["']?add-layout-live\b/gi
const LIVE_CHANGES = /theme_push\.py["']?\s+["']?(publish-changes|unpublish-changes)\b/gi
/** The CLI also takes its flags from the environment. */
const LIVE_ENV = /\bSHOPIFY_FLAG_(?:ALLOW_LIVE|LIVE|PUBLISH)\b/gi
/** A program that runs the text it is given as a command: what it is handed in quotes or a heredoc runs too. */
const RUNNER = new RegExp(String.raw`${BEFORE}(bash|sh|zsh|dash|ksh|fish|pwsh|powershell|cmd|wsl|ssh|eval|iex|invoke-expression|start-process|watch|parallel|osascript)(?:\.exe)?(?=[\s"']|$)`, 'i')
/** Programs that only read or print the words they are given. */
const TEXT_ONLY = /^\s*(?:git|gh|grep|rg|echo|printf|sed|awk|write-output|write-host|select-string)\b/i
const POWERSHELLS = /^(?:pwsh|powershell|cmd|iex|invoke-expression|start-process)$/i
/** A program that runs the text it is given as code. */
const INTERPRETER = new RegExp(String.raw`${BEFORE}(?:python[\d.]*|py|node|deno|bun|ruby|perl|php)(?:\.exe)?(?=[\s"']|$)`, 'i')
const HTTP_CLIENT = new RegExp(String.raw`${BEFORE}(?:curl|wget|https?|xh|iwr|irm|invoke-restmethod|invoke-webrequest)(?:\.exe)?(?=\s)`, 'gi')
/** Admin API mutations that write to, publish or delete a theme. */
const THEME_MUTATION = /\btheme(?:Publish|Delete|Create|Update|FilesUpsert|FilesDelete|FilesCopy)\b/
const NEVER_FLAGS = new Set(['--allow-live', '-a', '--publish'])
const LIVE_FLAGS = new Set(['--live', '-l'])
const LIVE_FLAG_COMMANDS = new Set(['push', 'dev', 'delete', 'rename'])

export type Shell = 'bash' | 'powershell'
/** One command of a command line: its text (joined over continued lines, comments gone) and its quoted strings, each
 *  as [opening quote, closing quote]. */
type Piece = { text: string; quoted: [number, number][]; isPiped: boolean }

const escapeOf = (shell: Shell) => (shell === 'bash' ? '\\' : '`')
/** The length of the line break at `at`, or 0. */
const breakAt = (s: string, at: number) => (s[at] === '\n' ? 1 : s[at] === '\r' && s[at + 1] === '\n' ? 2 : 0)

/** How many characters the reader may look at for one command. A tangle past it (thousands of quotes that never close)
 *  is refused instead of holding the session up. */
const MOST_STEPS = 3_000_000
const TANGLED = 'tangled'
let steps = 0
const step = (n = 1) => { if ((steps += n) > MOST_STEPS) throw new Error(TANGLED) }

/** Where the quote opened at `open` closes, or -1. A `$(...)` inside double quotes has quotes of its own. */
function closingQuote(s: string, open: number, shell: Shell): number {
  const q = s[open]
  const escapes = q === '"' || (shell === 'bash' && s[open - 1] === '$')   // '...' has no escapes; $'...' does
  for (let k = open + 1; k < s.length; k++) {
    step()
    const c = s[k]
    if (escapes && c === escapeOf(shell)) { k++; continue }
    if (q === '"' && c === '$' && s[k + 1] === '(') {
      const end = closingParen(s, k + 1, shell)
      if (end > 0) k = end
      continue
    }
    if (c !== q) continue
    if (shell === 'powershell' && s[k + 1] === q) { k++; continue }        // '' and "" stand for the quote itself
    return k
  }
  return -1
}

/** Where the parenthesis opened at `open` closes, or -1. */
function closingParen(s: string, open: number, shell: Shell): number {
  let depth = 0
  for (let k = open; k < s.length; k++) {
    step()
    const c = s[k]
    if (c === escapeOf(shell)) { k++; continue }
    if (c === '"' || c === "'") {
      const end = closingQuote(s, k, shell)
      if (end > 0) k = end
    } else if (c === '(') depth++
    else if (c === ')' && --depth === 0) return k
  }
  return -1
}

/** The commands inside a double-quoted string: `$(...)`, and `...` in bash. They run. */
function substitutions(text: string, shell: Shell): string[] {
  const out: string[] = []
  for (let k = 0; k < text.length; k++) {
    if (text[k] === escapeOf(shell)) { k++; continue }
    if (text[k] === '$' && text[k + 1] === '(') {
      const end = closingParen(text, k + 1, shell)
      out.push(text.slice(k + 2, end > 0 ? end : undefined))
      if (end < 0) break
      k = end
    } else if (shell === 'bash' && text[k] === '`') {
      const end = text.indexOf('`', k + 1)
      out.push(text.slice(k + 1, end > 0 ? end : undefined))
      if (end < 0) break
      k = end
    }
  }
  return out
}

/** A heredoc's body is text (a commit message, a file being written) and is dropped, unless the line hands it to a
 *  shell (`bash <<EOF`, `cat <<EOF | sh`), where it runs, or to an interpreter, where it is code. */
function withoutHeredocs(command: string, code: string[]): string {
  const lines = command.split(/\r?\n/)
  const kept: string[] = []
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? ''
    kept.push(line)
    const h = /(?<!<)<<-?\s*\\?(['"]?)([A-Za-z_][\w-]*)\1/.exec(line)
    if (!h) continue
    let j = i + 1
    while (j < lines.length && (lines[j] ?? '').trim() !== h[2]) j++
    if (j >= lines.length) continue                    // never closed: not a heredoc (`1 << n`), so nothing is dropped
    const body = lines.slice(i + 1, j)
    const around = line.slice(0, h.index) + ' ' + line.slice(h.index + h[0].length)
    if (RUNNER.test(around)) kept.push(...body)
    else if (INTERPRETER.test(around)) code.push(body.join('\n'))
    i = j
  }
  return kept.join('\n')
}

/**
 * The commands of a command line, as the shell would run them: split at line breaks, `;`, `&`, `&&`, `||` and `|`
 * outside quotes; a line ending in \ (bash) or ` (PowerShell) goes on; comments dropped. Then the commands inside them:
 * `$(...)` in double quotes, and the strings a shell is handed (`bash -c "..."`, `echo "..." | sh`). `code` collects
 * what an interpreter is handed. A quote that never closes is an ordinary character, so nothing hides behind it.
 */
function pieces(command: string, shell: Shell, code: string[], depth = 0): Piece[] {
  if (depth > 6) return [{ text: command, quoted: [], isPiped: false }]
  const src = shell === 'bash' ? withoutHeredocs(command, code) : command
  const out: Piece[] = []
  const inner: [string, Shell][] = []
  let text = ''
  let quoted: [number, number][] = []
  const end = (isPiped = false) => {
    if (text.trim()) out.push({ text, quoted, isPiped })
    text = ''
    quoted = []
  }
  for (let k = 0; k < src.length;) {
    const c = src[k] ?? ''
    if (c === escapeOf(shell)) {
      const br = breakAt(src, k + 1)
      if (br) { k += 1 + br; if (shell === 'powershell') text += ' '; continue }
      text += c + (src[k + 1] ?? '')
      k += 2
    } else if (shell === 'powershell' && c === '<' && src[k + 1] === '#') {
      const close = src.indexOf('#>', k)
      k = close < 0 ? k + 2 : close + 2
    } else if (c === '#' && (k === 0 || /[\s;|&(]/.test(src[k - 1] ?? ''))) {
      while (k < src.length && !breakAt(src, k)) k++
    } else if (c === '"' || c === "'") {
      const here = shell === 'powershell' && src[k - 1] === '@' && breakAt(src, k + 1) > 0   // @' ... '@
      const at = here ? src.indexOf('\n' + c + '@', k) : -1
      const close = here ? (at < 0 ? -1 : at + 1) : closingQuote(src, k, shell)
      if (close < 0) { text += c; k++; continue }
      const body = src.slice(k + 1, close)
      if (c === '"') for (const run of substitutions(body, shell)) inner.push([run, shell])
      const from = text.length
      text += c + body + c
      quoted.push([from, text.length - 1])
      k = close + 1
    } else if (breakAt(src, k)) {
      end()
      k += breakAt(src, k)
    } else if (c === ';') {
      end()
      k++
    } else if (c === '|') {
      const isOr = src[k + 1] === '|'
      end(!isOr)
      k += isOr ? 2 : 1
    } else if (c === '&' && src[k + 1] !== '>' && src[k - 1] !== '>' && src[k - 1] !== '<') {   // not 2>&1, &>
      end()
      k += src[k + 1] === '&' ? 2 : 1
    } else {
      text += c
      k++
    }
  }
  end()
  out.forEach((p, i) => {
    const next = p.isPiped ? out[i + 1]?.text.trim() ?? '' : ''
    // `Start-Process shopify -ArgumentList 'theme','push'`: the same command, its words listed
    if (/\b(?:start-process|saps)\b/i.test(p.text)) inner.push([p.text.replace(/\b(?:start-process|saps)\b|-(?:ArgumentList|Args|FilePath)\b|["',@()]/gi, ' '), shell])
    const handsOver = RUNNER.test(p.text) || RUNNER.test(next) || INTERPRETER.test(p.text) || INTERPRETER.test(next)
    for (const [open, close] of handsOver ? p.quoted : []) {
      step(open >> 3)
      const words = p.text.slice(0, open)
      // what stands before the string, without the other strings in it (a quoted program path at the start stays)
      const before = TEXT_ONLY.test(words) ? '' : words.replace(/(\S\s*)(?:"[^"]*"|'[^']*')/g, '$1 ')
      const raw = p.text.slice(open + 1, close)
      const body = p.text[open] === '"' ? (shell === 'bash' ? raw.replace(/\\(["\\$`])/g, '$1') : raw.replace(/""|`"/g, '"')) : raw
      const runner = RUNNER.exec(before) ?? RUNNER.exec(next)
      if (runner) inner.push([body, POWERSHELLS.test(runner[1] ?? '') ? 'powershell' : 'bash'])
      if ((INTERPRETER.test(before) && /\s(?:-\w*[cer]|--eval|--print|eval)[\s=]*$/i.test(before)) || INTERPRETER.test(next)) code.push(body)
    }
  })
  return [...out, ...inner.flatMap(([run, sh]) => pieces(run, sh, code, depth + 1))]
}

/** The commands of a command line, as text. */
export function segments(command: string, shell: Shell = 'bash'): string[] {
  return pieces(command, shell, []).map(p => p.text.trim())
}

/** The matches of `pattern` in a piece that would run. Words wholly inside quotes are text (`git commit -m "..."`,
 *  `grep "..."`); the strings that do run are pieces of their own. A quoted program path (`"C:\...\shopify.cmd" theme
 *  push`) runs: the match goes past its closing quote. */
function running(piece: Piece, pattern: RegExp): RegExpExecArray[] {
  const found: RegExpExecArray[] = []
  pattern.lastIndex = 0
  for (let m = pattern.exec(piece.text); m; m = pattern.exec(piece.text)) {
    const start = m.index + (/^[\s"'`&|;(){}=\\/]/.test(m[0]) ? 1 : 0)
    const end = m.index + m[0].length
    if (!piece.quoted.some(([open, close]) => open <= start && start <= close && close >= end)) found.push(m)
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
  if (used.has('--help')) return PASS   // prints the command's help, does nothing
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

const CANT_READ = (what: string, store: string): Verdict => ({ kind: 'confirm', ...confirm('Live store', `${what} on ${store}`,
  `Claude wants to send a change to ${store} that this check can't read, because it isn't written in the command itself. It could change what customers see.`,
  CHANGE_THE_STORE) })
const NOT_THIS_WAY = (how: string): Verdict =>
  deny(`${how} would change a theme without the checks. Theme files go through theme_push.py; publishing goes through the go-live gate (theme-target.md section 7).`)

/** `shopify store execute` and `shopify app execute`: GraphQL straight to the store. Queries pass. */
function execute(text: string): Verdict {
  const args = tokens(text)
  if (THEME_MUTATION.test(text)) return NOT_THIS_WAY('This `shopify ... execute` command')
  const store = flag(args, '--store', '-s') ?? 'the store'
  const canWrite = /--allow-mutations\b|\bSHOPIFY_FLAG_ALLOW_MUTATIONS\b|\bapp(?:\s+|:)(?:bulk\s+)?execute\b/.test(text)
  if (!canWrite) return PASS   // the CLI itself refuses a change without that flag
  if (/\bmutation\b/.test(text)) return content(changesIn(quotedAfter(text, '--query|-q') ?? 'mutation', quotedAfter(text, '--variables|-v') ?? {}), store)
  return !/\bquery\b\s*[\w({]|["']\s*\{/.test(text) ? CANT_READ('running a change from a file', store) : PASS
}

/** The quoted text after an option, as the program gets it. */
function quotedAfter(text: string, options: string): string | undefined {
  const m = new RegExp(String.raw`(?:^|\s)(?:${options})[=\s]+(?:'([^']*)'|"((?:[^"\\\x60]|[\\\x60][\s\S])*)")`).exec(text)
  return m ? m[1] ?? (m[2] ?? '').replace(/[\\`](["\\$`])/g, '$1') : undefined
}

/** A call to the store's Admin API with curl and the like. */
function adminApi(text: string): Verdict {
  if (!/\/admin\/(?:api\/|themes)/i.test(text)) return PASS
  if (THEME_MUTATION.test(text)) return NOT_THIS_WAY('This call to the store')
  const store = /https?:\/\/([\w.-]+)/i.exec(text)?.[1] ?? 'the store'
  const isWrite = /\b(?:PUT|POST|DELETE|PATCH)\b/i.test(text) || /\s(?:-d|--data[\w-]*|--json|-T|--upload-file|-F|--form|-Body|-InFile)\b/i.test(text)
  if (isWrite && /\/themes\b/i.test(text)) return NOT_THIS_WAY('This call to the store')
  if (/\/graphql\.json/i.test(text) && /(?:-d|--data[\w-]*|--json|-T|--upload-file)[\s=]*["']?@|-InFile\b|\$\(|-Body\s+\$/i.test(text)) {
    return CANT_READ('sending a request from a file', store)
  }
  if (/\/graphql\.json/i.test(text)) {
    if (!/\bmutation\b/.test(text)) return PASS
    let body: { query?: unknown; variables?: unknown } = {}
    try { body = JSON.parse(quotedAfter(text, '-d|--data[\\w-]*|--json|-Body') ?? '') as typeof body } catch { /* not readable here: it asks */ }
    return content(changesIn(String(body?.query ?? 'mutation'), body?.variables), store)
  }
  if (!isWrite || /\s(?:-G|--get)\b/.test(text)) return PASS
  const method = (/\b(PUT|DELETE|PATCH)\b/i.exec(text)?.[1] ?? 'POST').toUpperCase()
  return content(restChange(method, /\/admin\/api\/[\w-]+\/([^\s"'`?]+)/i.exec(text)?.[1] ?? '', text), store)
}

/** Inline Python, Node and the like: a theme command it starts, or a theme change it sends, is refused. */
function checkCode(code: string): Verdict {
  const argv = /["'`](?:[^"'`\s]*[\\/])?(?:shopify(?:\.cmd|\.exe)?|@shopify\/cli[^"'`]*)["'`]\s*,\s*\[?\s*["'`]theme["'`]\s*,\s*["'`](push|publish|delete|dev|rename)["'`]/i.exec(code)
    ?? /theme_push\.py["'`]\s*,\s*["'`](add-layout-live|publish-changes|unpublish-changes)["'`]/i.exec(code)
  const starts = [...code.matchAll(/\b(?:system|popen|run|call|check_call|check_output|getoutput|exec\w*|spawn\w*)\s*\(\s*[rfbu]{0,2}(["'`])([^\n]*?)\1/gi)]
  const started = starts.map(m => readShell(m[2] ?? '', 'bash')).filter(v => v.kind !== 'pass')
  const isContent = (v: Verdict) => v.kind === 'confirm' && (!!v.changes || v.typed === CHANGE_THE_STORE)
  if (!argv && started.length && started.every(isContent)) return merged(started)
  if (argv || started.length) {
    return deny(`This code runs a theme command (${argv?.[1] ?? 'shopify theme'}) from inside another program, where the check can't follow it. Run that command on its own.`)
  }
  const api = adminApi(code)
  return api.kind === 'pass' || (api.kind === 'confirm' && api.changes) ? api : NOT_THIS_WAY('This code')
}

/** What a shell command does to a live theme. A refusal anywhere wins; then the first thing to confirm. */
export function checkShell(command: string, shell: Shell = 'bash'): Verdict {
  // None of the names every rule below needs: nothing to read. (A name may be split over two lines.)
  if (!/shopify|theme_push|\/admin\//i.test(command.replace(/[\\`]\r?\n/g, ''))) return PASS
  steps = 0
  try {
    return readShell(command, shell)
  } catch (error) {
    if (!(error instanceof Error && error.message === TANGLED)) throw error
    return deny('This command has too many open quotes or parentheses to read, and it names the store or its theme tools. Write it in a simpler way.')
  }
}

/** What a person is asked for a whole command. Several content changes make one question. A yes covers only what its
 *  question names, so a command that needs two different ones is split. */
function merged(asked: Verdict[]): Verdict {
  const all = asked.filter((v): v is Extract<Verdict, { kind: 'confirm' }> => v.kind === 'confirm')
  const changes = all.flatMap(v => v.changes ?? [])
  if (!changes.length) return all[0] ?? PASS
  if (all.some(v => !v.changes)) return deny('This command makes changes that each need their own yes. Run them one at a time.')
  const stores = [...new Set(all.map(v => v.what.split(' on ').pop() ?? 'the store'))]
  return content(changes, stores.join(' and '))
}

function readShell(command: string, shell: Shell): Verdict {
  const code: string[] = []
  const all = pieces(command, shell, code)
  const found = [...all.flatMap(piece => [
    ...running(piece, SHOPIFY_THEME).map(m => shopifyTheme(piece.text, m)),
    ...running(piece, ADD_LAYOUT_LIVE).map(m => addLayoutLive(piece.text, m)),
    ...running(piece, LIVE_CHANGES).map(m => liveChanges(piece.text, m)),
    ...running(piece, SHOPIFY_EXECUTE).map(() => execute(piece.text)),
    ...running(piece, HTTP_CLIENT).slice(0, 1).map(() => adminApi(piece.text)),
    ...running(piece, LIVE_ENV).map(() => deny('SHOPIFY_FLAG_ALLOW_LIVE, SHOPIFY_FLAG_LIVE and SHOPIFY_FLAG_PUBLISH make the Shopify CLI write to the live theme, and they are never set here (theme-target.md section 1).')),
  ]), ...code.map(checkCode)]
  return found.find(v => v.kind === 'deny') ?? merged(found)
}

/** The tools that run a command line: Bash, PowerShell, Monitor (Bash) and the app's terminal panel. */
export const SHELL_TOOL = /^(?:Bash|PowerShell|Monitor)$|__run_in_terminal$/

/** What a tool's command does. The terminal panel is PowerShell on Windows and zsh or bash elsewhere: read as both. */
export function checkTool(tool: string, command: string): Verdict {
  if (tool === 'PowerShell') return checkShell(command, 'powershell')
  const bash = checkShell(command)
  if (tool === 'Bash' || tool === 'Monitor' || bash.kind === 'deny') return bash
  const powershell = checkShell(command, 'powershell')
  return powershell.kind === 'pass' ? bash : powershell.kind === 'deny' || bash.kind === 'pass' ? powershell : bash
}

// ------------------------------------------------------------------------------------------------ the Shopify connector

const CONNECTOR_TOOL = /^mcp__(.+)__(theme_bash|theme_commit|theme_publish|graphql_mutation|publish-digital-product|import_mock_shop)$/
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
  if (name !== 'graphql_mutation') return PASS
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

/** The changes to the store's content in a Shopify connector call that may need a person's yes. */
export function planContent(tool: string, input: Record<string, unknown>): Change[] {
  const name = CONNECTOR_TOOL.exec(tool)?.[2]
  if (typeof input.store === 'string' && input.store.trim()) return []   // a PreviewStore: password-locked, no customers
  if (name === 'graphql_mutation') return changesIn(String(input.query ?? ''), input.variables)
  if (name === 'publish-digital-product') return [{ what: 'put a digital product on sale', deletes: false, ids: [String(input.productId ?? '')], hiddenIf: false }]
  if (name === 'import_mock_shop') return [{ what: 'add and publish sample products', deletes: false, ids: [], hiddenIf: false }]
  return []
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
const SAID_NO_TO_CHANGE = (what: string) =>
  `Brand AI store guard: the person said no to this in the safety check (or it couldn't be asked), so it did not run: ${what}. Nothing was changed. Don't try another way to make the change: tell the person what was stopped. A new post or page saved hidden (isPublished: false) needs no yes.`

/** The items these changes touch, as the store has them now. Nothing known when it can't be asked. */
async function statesOf($: Engine, server: string, changes: Change[]) {
  const ids = [...new Set(changes.flatMap(c => c.ids))]
  if (!ids.length || ids.length > MOST_ITEMS) return readStates(null)
  try {
    return readStates((await $.mcp.call(server, 'graphql_query', { query: STATE_QUERY, variables: { ids } })) as never)
  } catch {
    return readStates(null)
  }
}

async function roleOf($: Engine, server: string, id: string) {
  try {
    const r = await $.mcp.call(server, 'graphql_query', { query: 'query BrandAiThemeRole($id: ID!) { theme(id: $id) { id name role } }', variables: { id } })
    return readRole(r as never)
  } catch {
    return null
  }
}

export function registerLiveGuard(on: On) {
  on('tool.call', { tool: SHELL_TOOL }, async ($, e, next) => {
    const v = checkTool(String(e.tool), String((e as unknown as { command?: unknown }).command ?? ''))
    if (v.kind === 'deny') return { deny: v.reason }
    if (v.kind === 'confirm' && !(await personSaysYes($, v))) return { deny: v.changes ? SAID_NO_TO_CHANGE(v.what) : SAID_NO(v.what) }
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
    const changes = planContent(String(e.tool), e as unknown as Record<string, unknown>)
    if (changes.length) {
      const shown = visible(changes, await statesOf($, CONNECTOR_TOOL.exec(String(e.tool))?.[1] ?? '', changes))
      const c = confirmContent(shown, 'your store')
      if (shown.length && !(await personSaysYes($, c))) return { deny: SAID_NO_TO_CHANGE(c.what) }
    }
    return next(e)
  }).catch(($, e, next) => (next.called ? next(e) : { deny: `${NAME}: the check failed, so nothing was written. Try again.` }))
}
