const KINDS = [
  [/^sk-ant-/, 'claude'],
  [/^(AIza|AQ\.)/, 'gemini'],
  [/^sk-/, 'openai'],
]

export const parseKeys = (raw = '') =>
  [...new Set(raw.split(/[\s,;]+/).filter(Boolean))].flatMap(key => {
    const kind = KINDS.find(([re]) => re.test(key))?.[1]
    return kind ? [{ key, kind }] : []
  })

export class ApiError extends Error {
  constructor(status, retryAfter) {
    super(`upstream ${status}`)
    this.status = status
    this.retryAfter = Number(retryAfter) || 0
  }
}

const restFor = ({ status, retryAfter }) =>
  1000 * (retryAfter || (status === 429 ? 60 : [401, 402, 403].includes(status) ? 1800 : 20))

export const keyRing = (keys, { now = Date.now, budget = 45_000 } = {}) => {
  // shortcut: position lives in one warm instance, move to Netlify Blobs if traffic spans many
  let at = 0
  const resting = new Map()
  return async task => {
    const started = now()
    const order = keys.map((_, i) => keys[(at + i) % keys.length])
    const ready = order.filter(({ key }) => (resting.get(key) ?? 0) <= started)
    let failure = new ApiError(503)
    for (const entry of ready.length ? ready : order) {
      if (now() - started > budget) break
      try {
        const result = await task(entry)
        at = keys.indexOf(entry)
        resting.delete(entry.key)
        return result
      } catch (error) {
        failure = error
        resting.set(entry.key, now() + restFor(error))
        console.warn(`${entry.kind} key #${keys.indexOf(entry) + 1} skipped: ${error.message}`)
      }
    }
    throw failure
  }
}

export const post = async (url, headers, body, timeout) => {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeout),
  })
  if (!res.ok) throw new ApiError(res.status, res.headers.get('retry-after'))
  return res.json()
}

export const sameSite = req => {
  const origin = req.headers.get('origin')
  return !origin || new URL(origin).host === (req.headers.get('x-forwarded-host') ?? new URL(req.url).host)
}

export const fail = (status, error) => Response.json({ error }, { status })
