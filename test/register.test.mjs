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
