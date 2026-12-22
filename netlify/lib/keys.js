const KINDS = [
  [/^sk-ant-/, 'claude'],
  [/^(AIza|AQ\.)/, 'gemini'],
  [/^gsk_/, 'groq'],
  [/^sk-/, 'openai'],
  [/^sk_/, 'speechify'],
]

export const parseKeys = (raw = '') =>
  [...new Set(raw.split(/[\s,;]+/).filter(Boolean))].flatMap(key => {
    const kind = KINDS.find(([re]) => re.test(key))?.[1]
    return kind ? [{ key, kind }] : []
  })

export class ApiError extends Error {
  constructor(status, retryAfter, detail = '') {
    super(`upstream ${status} ${detail}`.trim())
    this.status = status
    this.retryAfter = Number(retryAfter) || 0
  }
}

const restFor = ({ status, retryAfter }) =>
  1000 * (retryAfter || (status === 429 ? 60 : [404, 415].includes(status) ? 1 : [401, 402, 403].includes(status) ? 1800 : 20))

export const keyRing = (keys, { now = Date.now, budget = 45_000, sticky = true } = {}) => {
  // shortcut: position lives in one warm instance, move to Netlify Blobs if traffic spans many
  let at = 0
  const resting = new Map()
  const health = new Map()
  return async task => {
    const started = now()
    const order = keys.map((_, i) => keys[(at + i) % keys.length])
    const ready = order.filter(({ key, id = key }) => (resting.get(id) ?? 0) <= started)
    let failure = new ApiError(503)
    for (const entry of ready.length ? ready : order) {
      if (now() - started > budget) break
      try {
        const result = await task(entry)
        if (sticky) at = keys.indexOf(entry)
        resting.delete(entry.id ?? entry.key)
        return result
      } catch (error) {
        failure = error
        health.set(entry.id ?? entry.key, error.status ?? error.name)
        resting.set(entry.id ?? entry.key, now() + restFor(error))
        console.warn(`${entry.kind} ${entry.model ?? 'chat'} #${keys.indexOf(entry) + 1} skipped: ${error.message}`)
      }
    }
    failure.tried = keys.map(({ key, id = key, kind, model = kind }) => `${model} ${health.get(id) ?? 'untried'}`)
    throw failure
  }
}

export const send = async (url, headers, body, timeout) => {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeout),
  })
  if (!res.ok) {
    const [{ error } = {}] = [await res.json().catch(() => ({}))].flat()
    throw new ApiError(res.status, res.headers.get('retry-after'), String(error?.message ?? '').slice(0, 160))
  }
  return res
}

export const post = async (...request) => (await send(...request)).json()

export const sameSite = req => {
  const origin = req.headers.get('origin')
  return !origin || new URL(origin).host === (req.headers.get('x-forwarded-host') ?? new URL(req.url).host)
}

export const fail = (status, error, tried) => Response.json({ error, tried }, { status })
