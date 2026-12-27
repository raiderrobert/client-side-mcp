export interface Tool {
  name: string
  description: string
  inputSchema: Record<string, unknown>
  execute: (input: unknown) => string | Promise<string>
}

interface ModelContext {
  registerTool(tool: Tool, options: { signal: AbortSignal }): void | Promise<void>
}

export async function registerTool(tool: Tool): Promise<(() => void) | undefined> {
  const context = (globalThis.document as { modelContext?: ModelContext } | undefined)?.modelContext
  if (typeof context?.registerTool !== 'function' || typeof AbortController === 'undefined') {
    return undefined
  }

  const controller = new AbortController()
  await context.registerTool(tool, { signal: controller.signal })
  return () => controller.abort()
}
