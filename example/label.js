export function labelTool(field) {
  return {
    name: 'prefill_label',
    description: 'Prefill the editable plant name without saving it.',
    inputSchema: {
      type: 'object',
      properties: { text: { type: 'string', minLength: 1, maxLength: 60 } },
      required: ['text'],
      additionalProperties: false
    },
    async execute(input) {
      if (!input || typeof input !== 'object' || Array.isArray(input) ||
          Object.keys(input).length !== 1 || !Object.hasOwn(input, 'text') ||
          typeof input.text !== 'string' || !input.text.trim() ||
          input.text.length > 60 || /[\r\n]/.test(input.text)) {
        throw new TypeError('Expected one plant name of 1–60 characters.')
      }
      field.value = input.text.trim()
      return 'Plant name entered for review.'
    }
  }
}
