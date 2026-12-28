// Reads and writes the saved data of one language, in public/data/<language>.

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { GearFile, Output, ProfessionFile } from './types.ts'

interface Index {
  /** Day of the last update that changed something, shown on the site. */
  updated: string
  professions: { id: string; name: string; code: number; icon: string; icon_big: string; art: string }[]
}

export async function load(dir: string): Promise<Output | undefined> {
  const read = async <T>(file: string) => JSON.parse(await readFile(join(dir, file), 'utf8')) as T
  let index: Index
  try {
    index = await read<Index>('index.json')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined // First run.
    throw error
  }
  const files = index.professions.map(async ({ id }) => [id, await read<ProfessionFile>(`professions/${id}.json`)] as const)
  return { professions: Object.fromEntries(await Promise.all(files)), gear: await read<GearFile>('gear.json') }
}

/** Writes every file next to its target first, so a crash can't leave half-written data. */
export async function save(dir: string, { professions, gear }: Output, updated: string): Promise<void> {
  const index: Index = {
    updated,
    professions: Object.values(professions).map(({ profession: { id, name, code, icon, icon_big }, specializations }) =>
      // The first elite specialization's painting shows somebody of that profession.
      ({ id, name, code, icon, icon_big, art: String(specializations.find((s) => s.elite)?.background ?? '') })),
  }
  // The index goes last: it is what says that the rest is there.
  const files: [string, object][] = [
    ...Object.entries(professions).map(([id, file]): [string, object] => [`professions/${id}.json`, file]),
    ['gear.json', gear],
    ['index.json', index],
  ]
  for (const [file, content] of files) {
    const path = join(dir, file)
    await mkdir(dirname(path), { recursive: true })
    await writeFile(`${path}.tmp`, toText(content))
  }
  for (const [file] of files) await rename(join(dir, `${file}.tmp`), join(dir, file))
}

/** JSON with one record per line, so that Git shows which skills a patch touched. */
export function toText(content: object): string {
  const fields = Object.entries(content).map(([key, value]) => {
    const text = Array.isArray(value) && typeof value[0] === 'object'
      ? `[\n${value.map((record) => JSON.stringify(record)).join(',\n')}\n]`
      : JSON.stringify(value)
    return `${JSON.stringify(key)}:${text}`
  })
  return `{\n${fields.join(',\n')}\n}\n`
}
