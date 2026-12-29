declare module 'claude-code' {
  interface PluginState {
    'brand-ai': {
      /** Skills that finished in this session, by short name. */
      finished: Shaped<string[]>
      /** Bumped when a brand file is written, so the panel reads the files again. */
      tick: Shaped<number>
      /** Doors and helpers: the door tab shown. */
      group: Shaped<string>
      /** Doors and helpers: the form that is open, or ''. */
      open: Shaped<string>
      /** Doors and helpers: what the search box holds. */
      query: Shaped<string>
      /** Form values: form id, then field id, then the value. */
      values: Shaped<FormValues>
      /** The screen: '', welcome, q, capturing, result, presets, task, done, shown, open, skills. */
      stage: Shaped<string>
      /** Which capture question is shown, from 0. */
      qi: Shaped<number>
      /** The brand folder chosen, absolute; '' picks the first found. */
      home: Shaped<string>
      /** A brand capture in progress in this session. */
      run: Shaped<CaptureRun>
      /** The preset task running or last finished. */
      task: Shaped<TaskRun>
      /** Milestones reached, by brand folder (mirrors $.store). */
      milestones: Shaped<Milestones>
      /** Brand AI skills used in the turn now running, scored when it ends. */
      turnSkills: Shaped<string[]>
      /** Small page pictures (JPEG, base64) by page address. */
      thumbs: Shaped<Record<string, string>>
      /** The newest Brand AI version the marketplace lists, looked up once a session; empty until then. */
      latest: Shaped<string>
      /** The last result a Brand AI skill showed with the show_result tool. */
      shown: Shaped<ShownResult>
    }
  }
}

/** What a finished job hands the person: the result screen draws it (the show_result tool's input). */
export type ShownResult = {
  title: string
  summary: string
  preview: string
  changed: boolean
  options: { name: string; text: string; isRecommended: boolean }[]
  fixes: { n: number; title: string; why: string; who: 'brand-ai' | 'you' | 'other'; link: string }[]
  steps: { text: string; link: string }[]
  checks: string[]
  pictures: { label: string; path: string }[]
  next: string
  record: string
  /** When it was shown (ms); 0 for none. */
  at: number
}

/** Form values: form id, then field id, then the value. */
export type FormValues = Record<string, Record<string, string>>

/** Score groups reached, by brand folder (capture, landing, theme, audit, blog...). */
export type Milestones = Record<string, string[]>

/** What the panel follows while brand-capture runs. */
export type CaptureRun = {
  isActive: boolean
  isAsking: boolean
  pages: number
  lastPage: string
  /** What Claude is doing right now, in plain words, when it isn't reading a page. */
  now: string
  written: string[]
  folder: string
  startedAt: number
  endedAt: number
}

/** A preset task: what it is, what it is doing, and what it left. */
export type TaskRun = {
  id: string
  title: string
  isActive: boolean
  isAsking: boolean
  activity: string[]
  preview: string
  files: string[]
  summary: string
  isError: boolean
  startedAt: number
  endedAt: number
}
