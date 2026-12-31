// The skills that the API gives with other fields in one language than in the other.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { settle, settleProfession } from '../scripts/data/settle.ts'
import type { ApiProfession, ApiSkill } from '../scripts/data/types.ts'

const skill = (fields: object) => ({ id: 1, name: 'x', ...fields }) as unknown as ApiSkill
const settled = (es: object, en: object, old?: object) => settle({ es: [skill(es)], en: [skill(en)] }, old ? [skill(old)] : [])

test('both languages end up with the same skill, each with its own texts', () => {
  const { skills, lines } = settled({ name: 'Impacto terrenal', specialization: 55 }, { name: 'Worldly Impact' })
  assert.deepEqual([skills.es[0], skills.en[0]], [skill({ name: 'Impacto terrenal', specialization: 55 }), skill({ name: 'Worldly Impact', specialization: 55 })])
  assert.equal(lines.length, 1)
  assert.match(lines[0], /Worldly Impact, specialization/)
  assert.deepEqual(settled({ name: 'a', slot: 'Heal' }, { name: 'b', slot: 'Heal' }).lines, [])
})

test('of two answers, the one that was saved stays', () => {
  const [weapon, key] = [{ type: 'Weapon', slot: 'Weapon_1', weapon_type: 'Nothing' }, { type: 'Profession', slot: 'Profession_2', weapon_type: 'None' }]
  assert.deepEqual(settled(key, weapon, weapon).skills.es[0], skill(weapon))
  assert.deepEqual(settled(key, weapon, key).skills.en[0], skill(key))
  // The three fields always come from the same one.
  assert.deepEqual(settled(key, weapon, { ...weapon, weapon_type: 'LargeBundle' }).skills.en[0], skill(key))
  // What both say is a real change.
  assert.deepEqual(settled({ slot: 'Heal' }, { slot: 'Heal' }, { slot: 'Elite' }).skills.es[0], skill({ slot: 'Heal' }))
})

test('the same list in another order is no change', () => {
  const { skills, lines } = settled({ transform_skills: [1, 2, 3] }, { transform_skills: [3, 1, 2] }, { transform_skills: [2, 3, 1] })
  assert.deepEqual([(skills.es[0] as never as { transform_skills: number[] }).transform_skills, lines], [[2, 3, 1], []])
})

test('a skill that one language leaves out of the profession stays in both, in its place', () => {
  const list = (...ids: number[]) => ({ skills: ids.map((id) => ({ id, slot: 'Utility', type: 'Utility' })) }) as unknown as ApiProfession
  const kinds = [1, 2, 3, 4, 5].map((id) => ({ id, type: id === 5 ? 'Weapon' : 'Utility' })) as unknown as ApiSkill[]
  const { es, en } = settleProfession({ es: list(2, 3, 5), en: list(1, 2, 4, 3) }, kinds)
  assert.deepEqual([es.skills.map((s) => s.id), en.skills.map((s) => s.id)], [[1, 2, 4, 3], [1, 2, 4, 3]])
})

test('the saved skills are the same in both languages', async () => {
  const names = ['Elementalist', 'Engineer', 'Guardian', 'Mesmer', 'Necromancer', 'Ranger', 'Revenant', 'Thief', 'Warrior']
  const read = async (lang: string) => (await Promise.all(names.map(async (name) =>
    JSON.parse(await readFile(new URL(`../public/data/${lang}/professions/${name}.json`, import.meta.url), 'utf8')).skills as ApiSkill[]))).flat()
  assert.deepEqual(settle({ es: await read('es'), en: await read('en') }).lines, [])
  for (const name of names) {
    const [es, en] = await Promise.all(['es', 'en'].map(async (lang) =>
      JSON.parse(await readFile(new URL(`../public/data/${lang}/professions/${name}.json`, import.meta.url), 'utf8')).profession.skills))
    assert.deepEqual(es, en, name)
  }
})
