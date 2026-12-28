import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Api, type Fetch } from '../scripts/data/api.ts'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const idsOf = (url: string) => new URL(url).searchParams.get('ids')!.split(',').map(Number)

test('retries timeouts and server errors', async () => {
  let calls = 0
  const fetch: Fetch = async () => {
    calls++
    if (calls === 1) throw new Error('timeout')
    return calls === 2 ? json({}, 503) : json(['ok'])
  }
  const api = new Api({ fetch, backoff: 0 })
  assert.deepEqual(await api.get('professions'), ['ok'])
  assert.equal(api.retries, 2)
})

test('gives up with the reason when an endpoint stays down', async () => {
  const api = new Api({ fetch: async () => json({}, 503), backoff: 0 })
  await assert.rejects(api.get('professions'), /professions failed 7 times: HTTP 503/)
})

test('asks for Spanish, in pages of 200, and keeps the order', async () => {
  const urls: string[] = []
  const fetch: Fetch = async (url) => {
    urls.push(url)
    return json(idsOf(url).map((id) => ({ id })).reverse())
  }
  const ids = Array.from({ length: 450 }, (_, i) => i + 1)
  const records = await new Api({ fetch, concurrency: 2 }).many('skills', ids)
  assert.deepEqual(records.map((r) => r.id), ids)
  assert.equal(urls.length, 3)
  assert.ok(urls.every((url) => url.includes('lang=es')))
})

test('asks again for records left out, and reports the ones that never come', async () => {
  let calls = 0
  const fetch: Fetch = async (url) => {
    calls++
    const found = idsOf(url).filter((id) => id !== 3 && (calls > 1 || id !== 2))
    return found.length ? json(found.map((id) => ({ id })), 206) : json({}, 404)
  }
  const api = new Api({ fetch, backoff: 0 })
  assert.deepEqual((await api.many('skills', [1, 2, 3])).map((r) => r.id), [1, 2])
  assert.deepEqual(api.missing, ['skills/3'])
})

test('never has more requests open than allowed', async () => {
  let open = 0
  let most = 0
  const fetch: Fetch = async () => {
    most = Math.max(most, ++open)
    await new Promise((done) => setTimeout(done, 1))
    open--
    return json([])
  }
  const api = new Api({ fetch, concurrency: 3 })
  await Promise.all(Array.from({ length: 20 }, () => api.get('x')))
  assert.equal(most, 3)
})
