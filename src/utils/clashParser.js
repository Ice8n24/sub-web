function stripYamlComment(line) {
  let quote = null
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (quote) {
      if (ch === quote && line[i - 1] !== '\\') quote = null
      continue
    }
    if (ch === '\'' || ch === '"') {
      quote = ch
    } else if (ch === '#' && (i === 0 || /\s/.test(line[i - 1]))) {
      return line.slice(0, i)
    }
  }
  return line
}

function splitTopLevel(text, delimiter = ',') {
  const parts = []
  let current = ''
  let quote = null
  let depth = 0
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quote) {
      current += ch
      if (ch === quote && text[i - 1] !== '\\') quote = null
      continue
    }
    if (ch === '\'' || ch === '"') {
      quote = ch
      current += ch
    } else if (ch === '{' || ch === '[') {
      depth++
      current += ch
    } else if (ch === '}' || ch === ']') {
      depth = Math.max(0, depth - 1)
      current += ch
    } else if (ch === delimiter && depth === 0) {
      parts.push(current.trim())
      current = ''
    } else {
      current += ch
    }
  }
  if (current.trim() !== '') parts.push(current.trim())
  return parts
}

function parseScalar(raw) {
  const val = raw.trim()
  if (val === '' || val === 'null' || val === '~') return null
  if (val === 'true') return true
  if (val === 'false') return false
  if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith('\'') && val.endsWith('\''))) {
    const inner = val.slice(1, -1)
    return val.startsWith('\'') ? inner.replace(/''/g, '\'') : inner.replace(/\\"/g, '"')
  }
  if (/^-?\d+(\.\d+)?$/.test(val)) return Number(val)
  if (val.startsWith('[') && val.endsWith(']')) {
    const inner = val.slice(1, -1).trim()
    return inner ? splitTopLevel(inner, ',').map(parseScalar) : []
  }
  if (val.startsWith('{') && val.endsWith('}')) {
    const inner = val.slice(1, -1).trim()
    const obj = {}
    if (!inner) return obj
    for (const entry of splitTopLevel(inner, ',')) {
      const colonIdx = findKeyValueColon(entry)
      if (colonIdx !== -1) {
        const key = parseScalar(entry.slice(0, colonIdx))
        obj[String(key)] = parseScalar(entry.slice(colonIdx + 1))
      }
    }
    return obj
  }
  return val
}

function findKeyValueColon(text) {
  let quote = null
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quote) {
      if (ch === quote && text[i - 1] !== '\\') quote = null
      continue
    }
    if (ch === '\'' || ch === '"') {
      quote = ch
    } else if (ch === ':' && (i + 1 === text.length || /\s/.test(text[i + 1]))) {
      return i
    }
  }
  return -1
}

function tokenizeYamlLines(text) {
  const tokens = []
  for (const rawLine of text.split(/\r?\n/)) {
    const cleaned = stripYamlComment(rawLine).replace(/\s+$/, '')
    if (!cleaned.trim()) continue
    const indent = cleaned.search(/\S/)
    tokens.push({ indent, text: cleaned.trim() })
  }
  return tokens
}

function parseYamlBlock(tokens, index, expectedIndent) {
  if (index >= tokens.length) return [null, index]
  if (tokens[index].text.startsWith('- ') || tokens[index].text === '-') {
    return parseYamlSequence(tokens, index, expectedIndent)
  }
  return parseYamlMapping(tokens, index, expectedIndent)
}

function parseYamlSequence(tokens, startIndex, seqIndent) {
  const result = []
  let i = startIndex
  while (i < tokens.length) {
    const { indent, text } = tokens[i]
    if (indent < seqIndent) break
    if (indent > seqIndent || !(text === '-' || text.startsWith('- '))) break

    const rest = text === '-' ? '' : text.slice(2).trim()
    if (!rest) {
      if (i + 1 < tokens.length && tokens[i + 1].indent > indent) {
        const [child, nextIdx] = parseYamlBlock(tokens, i + 1, tokens[i + 1].indent)
        result.push(child)
        i = nextIdx
      } else {
        result.push(null)
        i++
      }
      continue
    }

    const colonIdx = findKeyValueColon(rest)
    if (colonIdx !== -1 && !rest.startsWith('{') && !rest.startsWith('[')) {
      const itemIndent = indent + 2
      const obj = {}
      const key = String(parseScalar(rest.slice(0, colonIdx)))
      const valRaw = rest.slice(colonIdx + 1).trim()
      if (valRaw) {
        obj[key] = parseScalar(valRaw)
        i++
      } else if (i + 1 < tokens.length && tokens[i + 1].indent > itemIndent) {
        const [child, nextIdx] = parseYamlBlock(tokens, i + 1, tokens[i + 1].indent)
        obj[key] = child
        i = nextIdx
      } else if (i + 1 < tokens.length && tokens[i + 1].indent === itemIndent && tokens[i + 1].text.startsWith('-')) {
        const [child, nextIdx] = parseYamlSequence(tokens, i + 1, itemIndent)
        obj[key] = child
        i = nextIdx
      } else {
        obj[key] = null
        i++
      }

      if (i < tokens.length && tokens[i].indent >= itemIndent) {
        const [restMap, nextIdx] = parseYamlMapping(tokens, i, itemIndent)
        Object.assign(obj, restMap)
        i = nextIdx
      }
      result.push(obj)
    } else {
      result.push(parseScalar(rest))
      i++
    }
  }
  return [result, i]
}

function parseYamlMapping(tokens, startIndex, mapIndent) {
  const result = {}
  let i = startIndex
  while (i < tokens.length) {
    const { indent, text } = tokens[i]
    if (indent < mapIndent) break
    if (indent > mapIndent || text === '-' || text.startsWith('- ')) break

    const colonIdx = findKeyValueColon(text)
    if (colonIdx === -1) {
      i++
      continue
    }
    const key = String(parseScalar(text.slice(0, colonIdx)))
    const valRaw = text.slice(colonIdx + 1).trim()
    if (valRaw) {
      result[key] = parseScalar(valRaw)
      i++
    } else if (i + 1 < tokens.length && tokens[i + 1].indent > indent) {
      const [child, nextIdx] = parseYamlBlock(tokens, i + 1, tokens[i + 1].indent)
      result[key] = child
      i = nextIdx
    } else if (i + 1 < tokens.length && tokens[i + 1].indent === indent && (tokens[i + 1].text === '-' || tokens[i + 1].text.startsWith('- '))) {
      const [child, nextIdx] = parseYamlSequence(tokens, i + 1, indent)
      result[key] = child
      i = nextIdx
    } else {
      result[key] = null
      i++
    }
  }
  return [result, i]
}

export function parseClashYamlProxies(yamlText) {
  if (typeof yamlText !== 'string' || !yamlText.trim()) return []
  const tokens = tokenizeYamlLines(yamlText)
  if (tokens.length === 0) return []

  if (tokens[0].text === '-' || tokens[0].text.startsWith('- ')) {
    const [list] = parseYamlSequence(tokens, 0, tokens[0].indent)
    return Array.isArray(list) ? list.filter(item => item && typeof item === 'object') : []
  }

  for (let i = 0; i < tokens.length; i++) {
    const { indent, text } = tokens[i]
    if (indent === 0 && /^proxies\s*:/.test(text)) {
      const valRaw = text.slice(text.indexOf(':') + 1).trim()
      if (valRaw) {
        const parsed = parseScalar(valRaw)
        return Array.isArray(parsed) ? parsed.filter(item => item && typeof item === 'object') : []
      }
      if (i + 1 < tokens.length) {
        const [list] = parseYamlSequence(tokens, i + 1, tokens[i + 1].indent)
        return Array.isArray(list) ? list.filter(item => item && typeof item === 'object') : []
      }
      return []
    }
  }
  return []
}

function formatHost(server) {
  const host = String(server || '').trim()
  if (host.includes(':') && !host.startsWith('[')) {
    return `[${host}]`
  }
  return host
}

function encodeBase64Utf8(str) {
  const bytes = new TextEncoder().encode(str)
  let binary = ''
  for (const byte of bytes) {
    binary += String.fromCharCode(byte)
  }
  return btoa(binary)
}

function buildQuery(entries) {
  const parts = []
  for (const [key, value] of entries) {
    if (value === undefined || value === null || value === '') continue
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
  }
  return parts.join('&')
}

function buildFragment(name) {
  return name ? `#${encodeURIComponent(String(name))}` : ''
}

const XHTTP_OPTION_KEYS = [
  'mode',
  'no-grpc-header',
  'no-sse-header',
  'x-padding-bytes',
  'x-padding-obfs-mode',
  'x-padding-key',
  'x-padding-header',
  'x-padding-placement',
  'x-padding-method',
  'uplink-http-method',
  'session-placement',
  'session-key',
  'seq-placement',
  'seq-key',
  'uplink-data-placement',
  'uplink-data-key',
  'uplink-chunk-size',
  'sc-max-each-post-bytes',
  'sc-min-posts-interval-ms',
  'sc-max-buffered-posts',
  'sc-stream-up-server-secs'
]

function applyTransportParams(proxy, params) {
  const network = proxy.network || 'tcp'
  params.push(['type', network])

  if (network === 'ws' && proxy['ws-opts']) {
    const ws = proxy['ws-opts']
    if (ws.path) params.push(['path', ws.path])
    const host = ws.headers?.Host || ws.headers?.host
    if (host) params.push(['host', host])
  } else if (network === 'grpc' && proxy['grpc-opts']) {
    const grpc = proxy['grpc-opts']
    if (grpc['grpc-service-name']) params.push(['serviceName', grpc['grpc-service-name']])
  } else if (network === 'h2' && proxy['h2-opts']) {
    const h2 = proxy['h2-opts']
    if (h2.path) params.push(['path', h2.path])
    if (Array.isArray(h2.host) && h2.host.length) params.push(['host', h2.host[0]])
    else if (h2.host) params.push(['host', h2.host])
  } else if (network === 'xhttp' && proxy['xhttp-opts']) {
    const xhttp = proxy['xhttp-opts']
    const host = xhttp.host || xhttp.headers?.Host || xhttp.headers?.host
    if (host) params.push(['host', host])
    if (xhttp.path) params.push(['path', xhttp.path])
    for (const key of XHTTP_OPTION_KEYS) {
      const val = xhttp[key]
      if (val !== undefined && val !== null && typeof val !== 'object') {
        params.push([key, val])
      }
    }
  }
}

function vlessToUri(proxy) {
  if (!proxy.uuid || !proxy.server || !proxy.port) return null
  const params = [['encryption', proxy.encryption || 'none']]
  const reality = proxy['reality-opts']
  if (reality) {
    params.push(['security', 'reality'])
    if (reality['public-key']) params.push(['pbk', reality['public-key']])
    if (reality['short-id']) params.push(['sid', reality['short-id']])
  } else {
    params.push(['security', proxy.tls ? 'tls' : 'none'])
  }

  const sni = proxy.servername || proxy.sni
  if (sni) params.push(['sni', sni])
  if (proxy['client-fingerprint']) params.push(['fp', proxy['client-fingerprint']])
  if (Array.isArray(proxy.alpn) && proxy.alpn.length) params.push(['alpn', proxy.alpn.join(',')])
  if (proxy.flow) params.push(['flow', proxy.flow])
  if (proxy['skip-cert-verify']) params.push(['allowInsecure', '1'])

  applyTransportParams(proxy, params)
  const query = buildQuery(params)
  return `vless://${encodeURIComponent(proxy.uuid)}@${formatHost(proxy.server)}:${proxy.port}${query ? `?${query}` : ''}${buildFragment(proxy.name)}`
}

function hysteria2ToUri(proxy) {
  const password = proxy.password || proxy.auth
  if (!password || !proxy.server || !proxy.port) return null
  const params = []
  if (proxy.ports) params.push(['ports', proxy.ports])
  if (proxy.up) params.push(['up', proxy.up])
  if (proxy.down) params.push(['down', proxy.down])
  if (proxy.obfs) params.push(['obfs', proxy.obfs])
  if (proxy['obfs-password']) params.push(['obfs-password', proxy['obfs-password']])
  if (proxy.sni) params.push(['sni', proxy.sni])
  if (proxy['skip-cert-verify']) params.push(['insecure', '1'])
  if (Array.isArray(proxy.alpn) && proxy.alpn.length) params.push(['alpn', proxy.alpn.join(',')])
  if (proxy['pin-sha256'] || proxy.fingerprint) params.push(['pinSHA256', proxy['pin-sha256'] || proxy.fingerprint])

  const query = buildQuery(params)
  return `hysteria2://${encodeURIComponent(password)}@${formatHost(proxy.server)}:${proxy.port}${query ? `?${query}` : ''}${buildFragment(proxy.name)}`
}

function trojanToUri(proxy) {
  if (!proxy.password || !proxy.server || !proxy.port) return null
  const params = []
  if (proxy.sni) params.push(['sni', proxy.sni])
  if (proxy['client-fingerprint']) params.push(['fp', proxy['client-fingerprint']])
  if (Array.isArray(proxy.alpn) && proxy.alpn.length) params.push(['alpn', proxy.alpn.join(',')])
  if (proxy['skip-cert-verify']) params.push(['allowInsecure', '1'])
  if (proxy.network && proxy.network !== 'tcp') applyTransportParams(proxy, params)

  const query = buildQuery(params)
  return `trojan://${encodeURIComponent(proxy.password)}@${formatHost(proxy.server)}:${proxy.port}${query ? `?${query}` : ''}${buildFragment(proxy.name)}`
}

function ssToUri(proxy) {
  if (!proxy.cipher || !proxy.password || !proxy.server || !proxy.port) return null
  const userInfo = encodeBase64Utf8(`${proxy.cipher}:${proxy.password}`)
  const params = []
  if (proxy.plugin) {
    let pluginStr = proxy.plugin
    if (proxy['plugin-opts'] && typeof proxy['plugin-opts'] === 'object') {
      const opts = Object.entries(proxy['plugin-opts'])
        .map(([k, v]) => (typeof v === 'boolean' ? (v ? k : '') : `${k}=${v}`))
        .filter(Boolean)
        .join(';')
      if (opts) pluginStr += `;${opts}`
    }
    params.push(['plugin', pluginStr])
  }
  const query = buildQuery(params)
  return `ss://${userInfo}@${formatHost(proxy.server)}:${proxy.port}${query ? `?${query}` : ''}${buildFragment(proxy.name)}`
}

function vmessToUri(proxy) {
  if (!proxy.uuid || !proxy.server || !proxy.port) return null
  const payload = {
    v: '2',
    ps: proxy.name || `${proxy.server}:${proxy.port}`,
    add: String(proxy.server),
    port: String(proxy.port),
    id: String(proxy.uuid),
    aid: String(proxy.alterId ?? 0),
    scy: proxy.cipher || 'auto',
    net: proxy.network || 'tcp',
    type: 'none',
    host: '',
    path: '',
    tls: proxy.tls ? 'tls' : '',
    sni: proxy.servername || proxy.sni || ''
  }
  if (payload.net === 'ws' && proxy['ws-opts']) {
    payload.path = proxy['ws-opts'].path || ''
    payload.host = proxy['ws-opts'].headers?.Host || ''
  } else if (payload.net === 'grpc' && proxy['grpc-opts']) {
    payload.path = proxy['grpc-opts']['grpc-service-name'] || ''
  }
  return `vmess://${encodeBase64Utf8(JSON.stringify(payload))}`
}

function tuicToUri(proxy) {
  if (!proxy.uuid || !proxy.server || !proxy.port) return null
  const auth = proxy.password
    ? `${encodeURIComponent(proxy.uuid)}:${encodeURIComponent(proxy.password)}`
    : encodeURIComponent(proxy.uuid)
  const params = []
  if (proxy['congestion-controller']) params.push(['congestion_control', proxy['congestion-controller']])
  if (proxy['udp-relay-mode']) params.push(['udp_relay_mode', proxy['udp-relay-mode']])
  if (proxy.sni) params.push(['sni', proxy.sni])
  if (Array.isArray(proxy.alpn) && proxy.alpn.length) params.push(['alpn', proxy.alpn.join(',')])
  if (proxy['skip-cert-verify']) params.push(['insecure', '1'])

  const query = buildQuery(params)
  return `tuic://${auth}@${formatHost(proxy.server)}:${proxy.port}${query ? `?${query}` : ''}${buildFragment(proxy.name)}`
}

export function proxyToUri(proxy) {
  if (!proxy || typeof proxy !== 'object') return null
  const type = String(proxy.type || '').toLowerCase()
  switch (type) {
    case 'vless':
      return vlessToUri(proxy)
    case 'hysteria2':
    case 'hy2':
      return hysteria2ToUri(proxy)
    case 'trojan':
      return trojanToUri(proxy)
    case 'ss':
      return ssToUri(proxy)
    case 'vmess':
      return vmessToUri(proxy)
    case 'tuic':
      return tuicToUri(proxy)
    default:
      return null
  }
}

export function parseClashConfigToLinks(yamlText) {
  const proxies = parseClashYamlProxies(yamlText)
  if (proxies.length === 0) {
    return {
      success: false,
      links: [],
      skippedCount: 0,
      message: '未在配置中找到有效的 proxies 节点'
    }
  }

  const links = []
  let skippedCount = 0
  for (const proxy of proxies) {
    const uri = proxyToUri(proxy)
    if (uri) {
      links.push(uri)
    } else {
      skippedCount++
    }
  }

  if (links.length === 0) {
    return {
      success: false,
      links: [],
      skippedCount,
      message: '未找到可转换的节点协议或节点缺少必要字段'
    }
  }

  return {
    success: true,
    links,
    skippedCount,
    message: ''
  }
}
