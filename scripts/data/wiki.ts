// Reads pages of the game's wikis, and the templates in their text.

import type { Fetch, Lang } from './api.ts'

const SITES: Record<Lang, string> = { en: 'https://wiki.guildwars2.com/api.php', es: 'https://wiki-es.guildwars2.com/api.php' }
/** What the wiki's API gives in one request. */
const PAGE = 50
/** Pages asked for by name: with more, the address gets too long. */
const NAMES = 20
const TRIES = 7
const TIMEOUT_MS = 30_000

export interface Page { title: string; text: string }

interface Answer {
  error?: { info: string }
  continue?: Record<string, string>
  query?: { pages?: { title: string; revisions?: { slots: { main: { content: string } } }[] }[] }
}

export class Wiki {
  #fetch: Fetch
  #backoff: number
  #site: string
  calls = 0
  retries = 0

  constructor({ fetch = globalThis.fetch, backoff = 1000, lang = 'en' }: { fetch?: Fetch; backoff?: number; lang?: Lang } = {}) {
    this.#fetch = fetch
    this.#backoff = backoff
    this.#site = SITES[lang]
  }

  /** The text of every page in a category, one request after another. */
  async category(name: string): Promise<Page[]> {
    const pages: Page[] = []
    let next: Record<string, string> | undefined = {}
    while (next) {
      const answer: Answer = await this.#get({ generator: 'categorymembers', gcmtitle: `Category:${name}`, gcmlimit: String(PAGE), ...next })
      // A page without its text comes again, with it, in a later answer.
      for (const { title, revisions } of answer.query?.pages ?? []) {
        if (revisions) pages.push({ title, text: revisions[0].slots.main.content })
      }
      next = answer.continue
    }
    return pages
  }

  /** The text of the pages with these names. The ones that don't exist are left out. */
  async named(names: string[]): Promise<Page[]> {
    const pages: Page[] = []
    for (let i = 0; i < names.length; i += NAMES) {
      const answer = await this.#get({ titles: names.slice(i, i + NAMES).join('|'), redirects: '1' })
      for (const { title, revisions } of answer.query?.pages ?? []) {
        if (revisions) pages.push({ title, text: revisions[0].slots.main.content })
      }
    }
    return pages
  }

  async #get(query: Record<string, string>): Promise<Answer> {
    const url = `${this.#site}?${new URLSearchParams({
      action: 'query', format: 'json', formatversion: '2', prop: 'revisions', rvprop: 'content', rvslots: 'main', ...query,
    })}`
    for (let attempt = 1; ; attempt++) {
      try {
        this.calls++
        const response = await this.#fetch(url, {
          signal: AbortSignal.timeout(TIMEOUT_MS), headers: { 'User-Agent': 'TyriaBuilds data script' },
        })
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        // Under load it answers with a web page, which fails here.
        const answer = (await response.json()) as Answer
        if (answer.error) throw new Error(answer.error.info)
        return answer
      } catch (error) {
        if (attempt >= TRIES) throw new Error(`The wiki failed ${TRIES} times: ${(error as Error).message}`)
        this.retries++
        await new Promise((done) => setTimeout(done, this.#backoff * 2 ** (attempt - 1)))
      }
    }
  }
}

/** `{{name|first|key=value}}`: unnamed parameters go under "1", "2"… */
export interface Template {
  name: string
  params: Record<string, string>
}

/** The templates of a text, without the ones inside others. */
export function templates(source: string): Template[] {
  const text = source.replace(/<!--[\s\S]*?-->/g, '')
  const found: Template[] = []
  let depth = 0
  let start = 0
  for (let i = 0; i < text.length - 1; i++) {
    const pair = text.slice(i, i + 2)
    if (pair === '{{') {
      if (!depth++) start = i + 2
      i++
    } else if (pair === '}}' && depth) {
      if (!--depth) found.push(readTemplate(text.slice(start, i)))
      i++
    }
  }
  return found
}

function readTemplate(body: string): Template {
  const parts = ['']
  let depth = 0
  for (let i = 0; i < body.length; i++) {
    const pair = body.slice(i, i + 2)
    if (['{{', '[[', '}}', ']]'].includes(pair)) {
      depth += pair === '{{' || pair === '[[' ? 1 : -1
      parts[parts.length - 1] += pair
      i++
    } else if (body[i] === '|' && !depth) parts.push('')
    else parts[parts.length - 1] += body[i]
  }
  const params: Record<string, string> = {}
  let unnamed = 0
  for (const part of parts.slice(1)) {
    const named = /^\s*([\w -]+?)\s*=([\s\S]*)$/.exec(part)
    if (named) params[named[1].toLowerCase()] = named[2].trim()
    else params[++unnamed] = part.trim()
  }
  return { name: parts[0].trim().toLowerCase(), params }
}
