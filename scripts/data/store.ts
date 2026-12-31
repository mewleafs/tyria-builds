// Reads and writes the saved data of one language, in public/data/<language>.

import { copyFile, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { ModesFile, PvpFile } from '../../src/modes.ts'
import type { NeedsFile } from '../../src/expansions.ts'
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
  for (const [file] of files) await put(join(dir, file))
}

/** What the other modes change, and which expansions things ask for. The same in every language. */
export interface Competitive { modes: ModesFile; pvp: PvpFile; needs: NeedsFile }

export async function loadCompetitive(dir: string): Promise<Competitive | undefined> {
  const read = async <T>(file: string) => JSON.parse(await readFile(join(dir, file), 'utf8')) as T
  try {
    return { modes: await read<ModesFile>('modes.json'), pvp: await read<PvpFile>('pvp.json'), needs: await read<NeedsFile>('needs.json') }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined // First run.
    throw error
  }
}

export async function saveCompetitive(dir: string, { modes, pvp, needs }: Competitive): Promise<void> {
  const byId = (records: object) => `{\n${Object.entries(records).map(([id, r]) => `${JSON.stringify(id)}:${JSON.stringify(r)}`).join(',\n')}\n}`
  const { skills, traits, relics, protos, partial } = modes
  const text = `{\n"skills":${byId(skills)},\n"traits":${byId(traits)},\n"relics":${byId(relics)},\n"protos":${byId(protos)},\n"partial":${JSON.stringify(partial)}\n}\n`
  const files = [['modes.json', text], ['pvp.json', toText(pvp)], ['needs.json', toText(needs)]]
  for (const [file, content] of files) await writeFile(join(dir, `${file}.tmp`), content)
  for (const [file] of files) await put(join(dir, file))
}

/**
 * Windows doesn't let a file be replaced while a program has it open, and the dev server keeps one open after a page
 * load that was cut short. It does let its content be changed.
 */
async function put(path: string): Promise<void> {
  try {
    await rename(`${path}.tmp`, path)
  } catch (error) {
    if (!['EPERM', 'EBUSY', 'EACCES'].includes((error as NodeJS.ErrnoException).code ?? '')) throw error
    await copyFile(`${path}.tmp`, path)
    await rm(`${path}.tmp`)
  }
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
