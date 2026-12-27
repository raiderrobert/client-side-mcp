import { test } from 'node:test'
import assert from 'node:assert/strict'
import { labelTool } from '../example/label.js'

test('rejects invalid labels before editing', async () => {
  const field = { value: 'Basil' }
  const tool = labelTool(field)
  for (const input of [null, {}, { text: 3 }, { text: ' ' }, { text: 'a'.repeat(61) }, { text: 'Mint', extra: true }]) {
    await assert.rejects(tool.execute(input))
    assert.equal(field.value, 'Basil')
  }
  await tool.execute({ text: ' Mint ' })
  assert.equal(field.value, 'Mint')
})
