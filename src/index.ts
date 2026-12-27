export interface Tool {
  name: string
  description: string
  inputSchema: Record<string, unknown>
  annotations?: {
    readOnlyHint?: boolean
    untrustedContentHint?: boolean
    consequentialHint?: boolean
    debugging?: boolean
  }
  execute: (input: unknown, context: { signal: AbortSignal }) => string | Promise<string>
}

interface ModelContext {
  registerTool(tool: Tool, options: { signal: AbortSignal }): void | Promise<void>
}

export async function registerTool(
  tool: Tool,
  { signal: caller }: { signal?: AbortSignal } = {}
): Promise<(() => void) | undefined> {
  const aborted = () => new DOMException('Registration cancelled', 'AbortError')
  if (caller?.aborted) throw aborted()
  const context = (globalThis.document as { modelContext?: ModelContext } | undefined)?.modelContext
  if (typeof context?.registerTool !== 'function' || typeof AbortController === 'undefined') {
    return undefined
  }

  const controller = new AbortController()
  const signal = caller ? AbortSignal.any([caller, controller.signal]) : controller.signal
  let cancel!: () => void
  const cancelled = new Promise<void>(resolve => {
    cancel = resolve
    signal.addEventListener('abort', cancel)
  })
  try {
    await Promise.race([context.registerTool(tool, { signal }), cancelled])
  } catch (error) {
    if (!signal.aborted) throw error
  } finally {
    signal.removeEventListener('abort', cancel)
  }
  if (signal.aborted) throw aborted()
  return () => controller.abort()
}
