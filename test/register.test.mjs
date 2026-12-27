import { test, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { registerTool } from '../src/index.ts'

const tool = {
  name: 'preview',
  description: 'Preview a label',
  inputSchema: { type: 'object' },
  execute: async () => 'Ready'
}

afterEach(() => { delete globalThis.document })

test('never submits a tool with an already aborted signal', async () => {
  let calls = 0
  globalThis.document = { modelContext: { registerTool() { calls++ } } }
  await assert.rejects(registerTool(tool, { signal: AbortSignal.abort('gone') }), { name: 'AbortError' })
  assert.equal(calls, 0)
})

test('abort releases the name immediately without waiting for the browser', async () => {
  const tools = new Set()
  const pending = Promise.withResolvers()
  let first = true
  globalThis.document = { modelContext: {
    registerTool({ name }, { signal }) {
      if (tools.has(name)) throw new Error('duplicate')
      tools.add(name)
      signal.addEventListener('abort', () => tools.delete(name))
      if (first) {
        first = false
        return pending.promise
      }
    }
  }}
  const view = new AbortController()
  const registration = registerTool(tool, { signal: view.signal })
  assert.ok(tools.has(tool.name))
  view.abort('unmount')
  const next = new AbortController()
  const replacement = registerTool(tool, { signal: next.signal })
  await assert.rejects(registration, { name: 'AbortError' })
  const remove = await replacement
  pending.resolve()
  assert.ok(tools.has(tool.name))
  next.abort()
  assert.equal(tools.size, 0)
  remove()
})

test('normalizes a browser rejection with a custom abort reason', async () => {
  globalThis.document = { modelContext: {
    registerTool() {
      return Promise.reject('gone')
    }
  }}
  const view = new AbortController()
  const registration = registerTool(tool, { signal: view.signal })
  view.abort('gone')
  await assert.rejects(registration, { name: 'AbortError' })
})

test('cleanup can run before the caller aborts', async () => {
  let observed
  globalThis.document = { modelContext: {
    registerTool(_, { signal }) { observed = signal }
  }}
  const view = new AbortController()
  const remove = await registerTool(tool, { signal: view.signal })
  remove()
  assert.ok(observed.aborted)
  assert.equal(view.signal.aborted, false)
  view.abort()
})

test('skips missing and incomplete implementations', async () => {
  for (const value of [undefined, {}, { modelContext: {} }]) {
    globalThis.document = value
    assert.equal(await registerTool(tool), undefined)
  }
})

test('isolates registrations, including after a name is reused', async () => {
  const tools = new Map()
  globalThis.document = { modelContext: {
    async registerTool(definition, { signal }) {
      if (tools.has(definition.name)) throw new Error('duplicate')
      tools.set(definition.name, definition)
      signal.addEventListener('abort', () => tools.delete(definition.name))
    }
  }}
  const remove = await registerTool(tool)
  const other = await registerTool({ ...tool, name: 'other' })
  await assert.rejects(registerTool(tool), /duplicate/)
  assert.equal(await tools.get('preview').execute({}), 'Ready')
  remove()
  assert.deepEqual([...tools.keys()], ['other'])
  const replacement = await registerTool(tool)
  remove()
  assert.equal(tools.size, 2)
  replacement()
  other()
  assert.equal(tools.size, 0)
})
