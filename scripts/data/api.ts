// Guild Wars 2 API client: retries failures and notices records the API silently leaves out.

const BASE = 'https://api.guildwars2.com/v2/'
// Pinned so that a new API schema can't change the shape of our data. It must be 2019-12-19 or
// later, the first version with `skills_by_palette`.
const SCHEMA = '2024-07-20T01:00:00.000Z'
const PAGE = 200
const TRIES = 7
const TIMEOUT_MS = 15_000

/** The site's languages, the first one by default. */
export const LANGS = ['es', 'en'] as const
export type Lang = (typeof LANGS)[number]
export type Fetch = (url: string, init?: RequestInit) => Promise<Response>

export interface ApiOptions {
  fetch?: Fetch
  /** First wait between tries, in ms; it doubles each time. */
  backoff?: number
  concurrency?: number
}

export class Api {
  #fetch: Fetch
  #backoff: number
  #free: number
  #waiting: (() => void)[] = []
  calls = 0
  retries = 0
  /** Records asked for by ID that the API never returned, such as "items/123". */
  missing: string[] = []

  constructor({ fetch = globalThis.fetch, backoff = 500, concurrency = 14 }: ApiOptions = {}) {
    this.#fetch = fetch
    this.#backoff = backoff
    this.#free = concurrency
  }

  async get<T>(path: string, lang: Lang = 'es'): Promise<T> {
    const url = `${BASE}${path}${path.includes('?') ? '&' : '?'}v=${SCHEMA}&lang=${lang}`
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.#limited(async () => {
          this.calls++
          const response = await this.#fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) })
          // 404 means that none of the IDs exist, which `many` reports as missing.
          if (response.status === 404 && path.includes('ids=')) return [] as T
          if (!response.ok) throw new Error(`HTTP ${response.status}`)
          return (await response.json()) as T
        })
      } catch (error) {
        if (attempt >= TRIES) {
          throw new Error(`${path.slice(0, 60)} failed ${TRIES} times: ${(error as Error).message}`)
        }
        this.retries++
        await new Promise((done) => setTimeout(done, this.#backoff * 2 ** (attempt - 1)))
      }
    }
  }

  /** Every record of an endpoint, or those with the given IDs, in ID order. */
  async many<T extends { id: number | string }>(
    endpoint: string,
    ids?: (number | string)[],
    lang: Lang = 'es',
  ): Promise<T[]> {
    const wanted = [...new Set(ids ?? (await this.get<(number | string)[]>(endpoint)))]
    const found = new Map((await this.#pages<T>(endpoint, wanted, lang)).map((r) => [r.id, r]))
    const absent = wanted.filter((id) => !found.has(id))
    if (absent.length) {
      for (const record of await this.#pages<T>(endpoint, absent, lang)) found.set(record.id, record)
      this.missing.push(...absent.filter((id) => !found.has(id)).map((id) => `${endpoint}/${id}`))
    }
    return wanted.flatMap((id) => found.get(id) ?? [])
  }

  async #pages<T>(endpoint: string, ids: (number | string)[], lang: Lang): Promise<T[]> {
    const pages: Promise<T[]>[] = []
    for (let i = 0; i < ids.length; i += PAGE) {
      pages.push(this.get<T[]>(`${endpoint}?ids=${ids.slice(i, i + PAGE).join(',')}`, lang))
    }
    return (await Promise.all(pages)).flat()
  }

  async #limited<T>(task: () => Promise<T>): Promise<T> {
    if (this.#free > 0) this.#free--
    else await new Promise<void>((go) => this.#waiting.push(go))
    try {
      return await task()
    } finally {
      const next = this.#waiting.shift()
      if (next) next()
      else this.#free++
    }
  }
}
