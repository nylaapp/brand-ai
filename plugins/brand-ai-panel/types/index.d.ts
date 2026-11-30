declare module 'claude-code' {
  interface PluginState {
    'brand-ai-panel': {
      /** Skills that finished in this session, by short name. */
      finished: Shaped<string[]>
      /** Bumped when a brand file is written, so the panel reads the files again. */
      tick: Shaped<number>
      /** All skills: the category tab shown. */
      group: Shaped<string>
      /** All skills: the skill whose form is open, or ''. */
      open: Shaped<string>
      /** All skills: what the search box holds. */
      query: Shaped<string>
      /** Form values: form id, then field id, then the value. */
      values: Shaped<FormValues>
      /** The screen: '', welcome, q, capturing, result, presets, task, done, skills. */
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
      /** What the message box holds. */
      draft: Shaped<string>
    }
  }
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
