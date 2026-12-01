const DEFAULT_CONFIG_UPLOAD_TTL = 10800
const SHORT_PREFIX = 'short:'
const CONFIG_PREFIX = 'config:'
const CODE_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
}

/**
 * 解析 KV TTL 秒数；未配置或非正数时返回 fallback（KV 最小 TTL 为 60 秒）。
 */
function parseTtl(raw, fallback = 0) {
  if (raw === undefined || raw === null || raw === '') return fallback
  const parsed = Number.parseInt(String(raw), 10)
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback
  return Math.max(60, parsed)
}

function generateId(length = 8) {
  const bytes = new Uint8Array(length)
  crypto.getRandomValues(bytes)
  let id = ''
  for (let i = 0; i < length; i++) {
    id += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length]
  }
  return id
}

function hasKvBinding(env) {
  return Boolean(
    env?.SUB_WEB_KV &&
    typeof env.SUB_WEB_KV.get === 'function' &&
    typeof env.SUB_WEB_KV.put === 'function'
  )
}

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...CORS_HEADERS
    }
  })
}

function decodeLongUrl(encoded) {
  if (typeof encoded !== 'string' || !encoded.trim()) return ''
  try {
    const decoded = atob(encoded.trim())
    const parsed = new URL(decoded)
    if (!['http:', 'https:'].includes(parsed.protocol)) return ''
    return parsed.href
  } catch {
    return ''
  }
}

async function allocateUniqueKey(kv, prefix, length) {
  for (let i = 0; i < 5; i++) {
    const id = generateId(length)
    const existing = await kv.get(prefix + id)
    if (existing === null) return id
  }
  return generateId(length + 4)
}

async function handleShorten(request, env, url) {
  if (!hasKvBinding(env)) {
    return jsonResponse({ Code: 0, ShortUrl: '', Message: '未在后台绑定 KV 命名空间 SUB_WEB_KV' }, 500)
  }

  let formData
  try {
    formData = await request.formData()
  } catch {
    return jsonResponse({ Code: 0, ShortUrl: '', Message: '请求格式错误，需要 FormData' }, 400)
  }

  const longUrl = decodeLongUrl(formData.get('longUrl'))
  if (!longUrl) {
    return jsonResponse({ Code: 0, ShortUrl: '', Message: '无效的订阅长链接' }, 400)
  }

  const code = await allocateUniqueKey(env.SUB_WEB_KV, SHORT_PREFIX, 8)
  const shortUrlTtl = parseTtl(env.SHORT_URL_TTL, 0)
  const putOptions = shortUrlTtl > 0 ? { expirationTtl: shortUrlTtl } : undefined
  await env.SUB_WEB_KV.put(SHORT_PREFIX + code, longUrl, putOptions)

  return jsonResponse({
    Code: 1,
    ShortUrl: `${url.origin}/s/${code}`,
    Message: ''
  })
}

async function handleShortRedirect(env, code) {
  if (!hasKvBinding(env)) {
    return new Response('KV binding SUB_WEB_KV is not configured', { status: 500, headers: CORS_HEADERS })
  }
  if (!code) {
    return new Response('Short URL not found', { status: 404, headers: CORS_HEADERS })
  }

  const longUrl = await env.SUB_WEB_KV.get(SHORT_PREFIX + code)
  if (!longUrl) {
    return new Response('Short URL not found', { status: 404, headers: CORS_HEADERS })
  }

  return new Response(null, {
    status: 302,
    headers: {
      Location: longUrl,
      'Cache-Control': 'no-store',
      ...CORS_HEADERS
    }
  })
}

async function handleUpload(request, env, url) {
  if (!hasKvBinding(env)) {
    return jsonResponse({ code: -1, msg: '未在后台绑定 KV 命名空间 SUB_WEB_KV' }, 500)
  }

  let body
  try {
    body = await request.json()
  } catch {
    return jsonResponse({ code: -1, msg: '请求格式错误，需要 JSON' }, 400)
  }

  const content = body?.content
  if (typeof content !== 'string' || !content.trim()) {
    return jsonResponse({ code: -1, msg: '远程配置内容不能为空' }, 400)
  }

  const id = await allocateUniqueKey(env.SUB_WEB_KV, CONFIG_PREFIX, 10)
  const configUploadTtl = parseTtl(env.CONFIG_UPLOAD_TTL, DEFAULT_CONFIG_UPLOAD_TTL)
  await env.SUB_WEB_KV.put(CONFIG_PREFIX + id, content, { expirationTtl: configUploadTtl })

  return jsonResponse({
    code: 0,
    data: {
      url: `${url.origin}/c/${id}`,
      ttl: configUploadTtl
    },
    msg: 'ok'
  })
}

async function handleGetConfig(env, id) {
  if (!hasKvBinding(env)) {
    return new Response('KV binding SUB_WEB_KV is not configured', { status: 500, headers: CORS_HEADERS })
  }
  if (!id) {
    return new Response('Config not found or expired', { status: 404, headers: CORS_HEADERS })
  }

  const content = await env.SUB_WEB_KV.get(CONFIG_PREFIX + id)
  if (content === null) {
    return new Response('Config not found or expired', { status: 404, headers: CORS_HEADERS })
  }

  return new Response(content, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      ...CORS_HEADERS
    }
  })
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const { pathname } = url
    const isApiRoute =
      pathname === '/api/capabilities' ||
      pathname === '/short' ||
      pathname.startsWith('/s/') ||
      pathname === '/upload' ||
      pathname.startsWith('/c/')

    if (isApiRoute && request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS })
    }

    if (pathname === '/api/capabilities' && request.method === 'GET') {
      const kvBound = hasKvBinding(env)
      return jsonResponse({
        worker: true,
        kvBound,
        shortUrl: kvBound,
        configUpload: kvBound,
        shortUrlTtl: parseTtl(env.SHORT_URL_TTL, 0),
        configUploadTtl: parseTtl(env.CONFIG_UPLOAD_TTL, DEFAULT_CONFIG_UPLOAD_TTL)
      })
    }

    if (pathname === '/short' && request.method === 'POST') {
      return handleShorten(request, env, url)
    }

    if (pathname.startsWith('/s/') && request.method === 'GET') {
      return handleShortRedirect(env, pathname.slice('/s/'.length))
    }

    if (pathname === '/upload' && request.method === 'POST') {
      return handleUpload(request, env, url)
    }

    if (pathname.startsWith('/c/') && request.method === 'GET') {
      return handleGetConfig(env, pathname.slice('/c/'.length))
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request)
    }

    return new Response('Not Found', { status: 404 })
  }
}
