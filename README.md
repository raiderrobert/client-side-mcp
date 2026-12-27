# client-side-mcp

Register a tool on an open page with Chrome’s experimental [WebMCP imperative API](https://developer.chrome.com/docs/ai/webmcp/imperative-api). No backend, framework or runtime dependencies. This doesn’t start an MCP server or connect a chatbot to your browser.

## Use it in a TypeScript app

Replace FULL_COMMIT_SHA with the 40-character commit you reviewed. Download the file next to the module that imports it:

```sh
curl -fsSL https://raw.githubusercontent.com/raiderrobert/client-side-mcp/FULL_COMMIT_SHA/src/index.ts -o webmcp.ts
```

For a page with `<input id="plant-label">` and `<output id="tool-status"></output>`:

```ts
import { registerTool } from './webmcp'

const field = document.querySelector<HTMLInputElement>('#plant-label')!
const status = document.querySelector<HTMLOutputElement>('#tool-status')!
const view = new AbortController()
const registration = registerTool({
  name: 'prefill_label',
  description: 'Prefill the editable plant name without saving it.',
  inputSchema: {
    type: 'object',
    properties: { text: { type: 'string', minLength: 1, maxLength: 60 } },
    required: ['text'],
    additionalProperties: false
  },
  execute(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input) ||
        Object.keys(input).length !== 1 || !('text' in input) ||
        typeof input.text !== 'string' || !input.text.trim() ||
        input.text.length > 60 || /[\r\n]/.test(input.text)) {
      throw new TypeError('Expected one plant name of 1–60 characters.')
    }
    field.value = input.text.trim()
    return 'Plant name entered for review.'
  }
}, { signal: view.signal })

registration.then(remove => {
  status.value = remove ? 'WebMCP is ready.' : 'WebMCP is unavailable.'
}).catch(error => {
  if (error.name !== 'AbortError') console.error(error)
})

function unmount() {
  view.abort()
}
```

Pass `{ signal }` and abort it on unmount to remove just this tool, even while registration is pending. A pending registration rejects with `AbortError`. You can also omit the signal and call the returned `remove?.()` after registration. Other errors, including duplicate names, reject the promise.

Your app defines the schema, validates the input and decides what to change. Treat agent input as untrusted. Keep consequential actions separate from prefill and ask the user to confirm them.

## Try the example

Use Node 24, pnpm and Python 3:

```sh
pnpm install
pnpm test
pnpm build
python3 -m http.server 8080 --bind 127.0.0.1
```

Open [the plant label](http://127.0.0.1:8080/example/). Type a name or ask a WebMCP-capable browser agent to “Use prefill_label to enter Mint.” Nothing is saved.

[Chrome’s WebMCP guide](https://developer.chrome.com/docs/ai/webmcp) describes the origin trial and local testing flag. Use HTTPS or localhost. For local testing, enable `chrome://flags/#enable-webmcp-testing` and relaunch Chrome. This helper follows Chrome’s current `document.modelContext` API; the [WebMCP draft](https://github.com/webmachinelearning/webmcp/pull/416) has moved registration to `window.toolManager`. If registration resolves to `undefined`, show users that WebMCP is unavailable and keep manual input working. Browser support alone doesn’t mean your agent can call page tools.

In Chrome 155+ with WebMCP enabled, try this in the page’s DevTools console without an AI model:

```js
const tools = await document.modelContext.getTools()
const tool = tools.find(t => t.name === 'prefill_label')
await document.modelContext.executeTool(tool, { text: 'Mint' })
```

The field should read “Mint” and still accept edits.
