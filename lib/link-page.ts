// Turns what a user pasted into a link, and a shop page's HTML into the text
// worth sending to the model. Pure, so it can be unit-tested.

export const LINK_MAX_CHARS = 2_000
export const PAGE_TEXT_MAX_CHARS = 14_000

/**
 * The link in what was pasted. Accepts a full link, one without "https://", or
 * the text a phone's Share button adds around it. Null when there isn't one.
 */
export function parseLink(input: unknown): URL | null {
  if (typeof input !== 'string') return null
  const text = input.trim().slice(0, LINK_MAX_CHARS)
  const found = /https?:\/\/[^\s<>"']+/i.exec(text)?.[0].replace(/[).,;!?\]]+$/, '')
  const candidate = found ?? (/^[^\s/:@]+\.[a-z]{2,}(?:[/?#]\S*)?$/i.test(text) ? `https://${text}` : null)
  if (!candidate) return null
  try { return new URL(candidate) } catch { return null }
}

const ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—',
  lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', hellip: '…', bull: '•', middot: '·', deg: '°',
  eacute: 'é', egrave: 'è', ntilde: 'ñ', aacute: 'á', iacute: 'í', oacute: 'ó', uacute: 'ú', ccedil: 'ç', uuml: 'ü', ouml: 'ö',
}

export function decodeEntities(s: string): string {
  return s.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|([a-z]{2,8}));/gi, (whole, dec, hex, name) => {
    if (name) return ENTITIES[name] ?? ENTITIES[name.toLowerCase()] ?? whole
    const code = dec ? Number(dec) : parseInt(hex, 16)
    return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : whole
  })
}

const tidy = (s: string) => decodeEntities(s).replace(/[^\S\n]+/g, ' ').replace(/ ?\n\s*/g, '\n').trim()

// Contents are code or markup, never text to read.
const RAW = new Set(['script', 'style', 'noscript', 'template', 'svg', 'iframe', 'textarea', 'select'])
// The shop's own furniture: menus and links to its other coffees.
const FURNITURE = new Set(['nav', 'header', 'footer'])
const INLINE = new Set(['a', 'abbr', 'b', 'em', 'i', 'mark', 'small', 'span', 'strong', 'sub', 'sup', 'u', 'font'])

interface Scan { text: string; title: string; meta: Record<string, string>; jsonLd: string[] }

const attr = (tag: string, name: string) => {
  const m = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'i').exec(tag)
  return m ? m[1] ?? m[2] ?? m[3] : null
}

// One pass from left to right. An element that never closes ends the scan, so a
// malformed page can't make this slow.
function scan(html: string, skipFurniture: boolean): Scan {
  // ASCII only: toLowerCase() can change a string's length, which would shift every index.
  const lower = html.replace(/[A-Z]+/g, s => s.toLowerCase())
  const out: Scan = { text: '', title: '', meta: {}, jsonLd: [] }
  const parts: string[] = []
  let furniture = 0
  let at = 0
  while (at < html.length) {
    const open = html.indexOf('<', at)
    if (open === -1) { if (!furniture) parts.push(html.slice(at)); break }
    if (!furniture) parts.push(html.slice(at, open))
    if (html.startsWith('<!--', open)) {
      const end = html.indexOf('-->', open + 4)
      if (end === -1) break
      at = end + 3
      continue
    }
    const name = /^<\/?([a-z][a-z0-9-]*)/.exec(lower.slice(open, open + 40))?.[1]
    if (!name) {
      // "<" in ordinary text, or a doctype.
      if (html[open + 1] === '!') {
        const end = html.indexOf('>', open)
        if (end === -1) break
        at = end + 1
      } else {
        if (!furniture) parts.push('<')
        at = open + 1
      }
      continue
    }
    const end = html.indexOf('>', open)
    if (end === -1) break
    const closing = html[open + 1] === '/'
    const tag = html.slice(open, end + 1)
    at = end + 1

    if (!closing && (RAW.has(name) || name === 'title') && !tag.endsWith('/>')) {
      const close = lower.indexOf(`</${name}`, at)
      if (close === -1) break
      const body = html.slice(at, close)
      if (name === 'title') { if (!out.title) out.title = tidy(body) }
      else if (name === 'script' && /ld\+json/i.test(attr(tag, 'type') ?? '')) out.jsonLd.push(body)
      const closeEnd = html.indexOf('>', close)
      if (closeEnd === -1) break
      at = closeEnd + 1
      continue
    }
    if (name === 'meta') {
      const key = (attr(tag, 'property') ?? attr(tag, 'name'))?.toLowerCase()
      const content = attr(tag, 'content')
      if (key && content && !Object.hasOwn(out.meta, key)) out.meta[key] = tidy(content)
      continue
    }
    if (skipFurniture && FURNITURE.has(name)) furniture = Math.max(0, furniture + (closing ? -1 : 1))
    if (!furniture) parts.push(INLINE.has(name) ? '' : '\n')
  }
  out.text = tidy(parts.join(''))
  return out
}

type Json = Record<string, unknown>
const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v)

function findProduct(node: unknown, depth = 0): Json | null {
  if (depth > 6) return null
  if (Array.isArray(node)) {
    for (const n of node) { const p = findProduct(n, depth + 1); if (p) return p }
    return null
  }
  if (!isObject(node)) return null
  if ([node['@type']].flat().some(t => t === 'Product' || t === 'ProductGroup')) return node
  return findProduct(node['@graph'], depth + 1) ?? findProduct(node.mainEntity, depth + 1)
}

function productLines(jsonLd: string[]): string[] {
  for (const raw of jsonLd) {
    let product: Json | null = null
    try { product = findProduct(JSON.parse(raw)) } catch { continue }
    if (!product) continue
    const lines: string[] = []
    const add = (label: string, v: unknown) => {
      // Descriptions are often HTML inside the JSON.
      const s = typeof v === 'string' ? scan(decodeEntities(v), false).text : ''
      if (s) lines.push(`${label}: ${s}`)
    }
    add('Product', product.name)
    add('Brand', isObject(product.brand) ? product.brand.name : product.brand)
    add('Description', product.description)
    for (const p of [product.additionalProperty].flat()) if (isObject(p) && typeof p.name === 'string') add(p.name, p.value)
    if (lines.length) return lines
  }
  return []
}

const TOO_LITTLE = 200

/** What the page says, with the product's own details first. '' if there's nothing to read. */
export function pageToText(html: string): string {
  let page = scan(html, true)
  // A menu that never closes would hide the whole page: read it all instead.
  if (page.text.length < TOO_LITTLE) page = scan(html, false)
  const lines = productLines(page.jsonLd)
  const add = (label: string, v: string | undefined) => { if (v) lines.push(`${label}: ${v}`) }
  add('Page title', page.meta['og:title'] ?? page.title)
  add('Site', page.meta['og:site_name'])
  add('Summary', page.meta['og:description'] ?? page.meta.description)
  if (page.text) lines.push('Page text:', page.text)
  return lines.join('\n').slice(0, PAGE_TEXT_MAX_CHARS)
}
