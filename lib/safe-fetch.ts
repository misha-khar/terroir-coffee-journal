// Fetches a web page whose address came from a user. Server only.
//
// The danger is a link that makes our server talk to something private (cloud
// metadata, localhost, an internal service). So: http(s) on the standard ports
// only, and every address we connect to must be public. The address is checked
// inside the connection's own DNS lookup, so a name can't pass the check and
// then resolve to somewhere else. Redirects go through the same checks.

import { lookup as dnsLookup } from 'node:dns'
import { request as httpRequest, type IncomingMessage } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { BlockList, isIP, type LookupFunction } from 'node:net'
import { pipeline, type Readable } from 'node:stream'
import { createBrotliDecompress, createGunzip, createInflate } from 'node:zlib'

export type PageErrorCode = 'not_allowed' | 'refused' | 'not_found' | 'not_a_page' | 'too_large' | 'timeout' | 'unreachable'

export class PageError extends Error {
  constructor(readonly code: PageErrorCode) {
    super(code)
    this.name = 'PageError'
  }
}

const TIMEOUT_MS = 10_000
const MAX_BYTES = 3_000_000   // after decompression
const MAX_REDIRECTS = 4

const PRIVATE_V4 = new BlockList()
for (const [net, prefix] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16],
  ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 3],
] as const) PRIVATE_V4.addSubnet(net, prefix, 'ipv4')

// IPv6 is the other way round: only global unicast is allowed, minus the ranges
// that can carry an IPv4 address inside them or are reserved.
const GLOBAL_V6 = new BlockList()
GLOBAL_V6.addSubnet('2000::', 3, 'ipv6')
const RESERVED_V6 = new BlockList()
for (const [net, prefix] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20]] as const) {
  RESERVED_V6.addSubnet(net, prefix, 'ipv6')
}

export function isPublicAddress(ip: string): boolean {
  const family = isIP(ip)
  if (family === 4) return !PRIVATE_V4.check(ip, 'ipv4')
  if (family === 6) return GLOBAL_V6.check(ip, 'ipv6') && !RESERVED_V6.check(ip, 'ipv6')
  return false
}

export interface FetchPageOptions {
  timeoutMs?: number
  maxBytes?: number
  /** For tests, which serve pages from localhost. Never pass these from app code. */
  allowAddress?: (ip: string) => boolean
  allowAnyPort?: boolean
}

function checkUrl(url: URL, allowAddress: (ip: string) => boolean, allowAnyPort: boolean) {
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new PageError('not_allowed')
  if (url.username || url.password) throw new PageError('not_allowed')
  // URL drops the port when it's the scheme's default.
  if (url.port && !allowAnyPort) throw new PageError('not_allowed')
  // A literal address never goes through DNS, so it's checked here.
  const host = url.hostname.replace(/^\[|\]$/g, '')
  if (isIP(host) && !allowAddress(host)) throw new PageError('not_allowed')
}

function guardedLookup(allowAddress: (ip: string) => boolean): LookupFunction {
  return (hostname, options, callback) => {
    dnsLookup(hostname, { ...options, all: true }, (err, addresses) => {
      if (err) return callback(err, '', 0)
      if (!addresses.length || addresses.some(a => !allowAddress(a.address))) {
        return callback(new PageError('not_allowed'), '', 0)
      }
      if (options.all) return callback(null, addresses)
      callback(null, addresses[0].address, addresses[0].family)
    })
  }
}

function send(url: URL, lookup: LookupFunction, signal: AbortSignal): Promise<IncomingMessage> {
  return new Promise((resolve, reject) => {
    const request = url.protocol === 'https:' ? httpsRequest : httpRequest
    const req = request(url, {
      agent: false,
      lookup,
      signal,
      headers: {
        'user-agent': 'Mozilla/5.0 (compatible; TerroirLinkReader/1.0)',
        accept: 'text/html,application/xhtml+xml',
        'accept-language': 'en',
        'accept-encoding': 'gzip, deflate, br',
      },
    }, resolve)
    req.on('error', reject)
    req.end()
  })
}

function decoded(res: IncomingMessage): Readable {
  const encoding = (res.headers['content-encoding'] ?? '').trim().toLowerCase()
  if (!encoding || encoding === 'identity') return res
  const unzip = encoding === 'gzip' || encoding === 'x-gzip' ? createGunzip()
    : encoding === 'br' ? createBrotliDecompress()
    : encoding === 'deflate' ? createInflate()
    : null
  if (!unzip) throw new PageError('not_a_page')
  // Errors surface on `unzip`, which the caller is reading.
  return pipeline(res, unzip, () => {})
}

async function readBody(res: IncomingMessage, maxBytes: number): Promise<string> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of decoded(res) as AsyncIterable<Buffer>) {
    size += chunk.length
    if (size > maxBytes) throw new PageError('too_large')
    chunks.push(chunk)
  }
  const charset = /charset=["']?([\w-]+)/i.exec(res.headers['content-type'] ?? '')?.[1] ?? 'utf-8'
  let decoder: TextDecoder
  try { decoder = new TextDecoder(charset) } catch { decoder = new TextDecoder() }
  return decoder.decode(Buffer.concat(chunks))
}

/** The page's HTML. Throws PageError, and nothing else. */
export async function fetchPublicPage(link: string | URL, options: FetchPageOptions = {}): Promise<string> {
  const { timeoutMs = TIMEOUT_MS, maxBytes = MAX_BYTES, allowAddress = isPublicAddress, allowAnyPort = false } = options
  // One deadline for the whole trip: DNS, redirects and the body.
  const signal = AbortSignal.timeout(timeoutMs)
  const lookup = guardedLookup(allowAddress)
  let res: IncomingMessage | null = null
  try {
    let url = new URL(link)
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      checkUrl(url, allowAddress, allowAnyPort)
      res = await send(url, lookup, signal)
      const status = res.statusCode ?? 0
      if (status >= 300 && status < 400 && res.headers.location) {
        res.destroy()
        url = new URL(res.headers.location, url)
        continue
      }
      if (status === 404 || status === 410) throw new PageError('not_found')
      if (status < 200 || status >= 300) throw new PageError('refused')
      if (!/^\s*(text\/html|application\/xhtml\+xml)\b/i.test(res.headers['content-type'] ?? '')) throw new PageError('not_a_page')
      return await readBody(res, maxBytes)
    }
    throw new PageError('unreachable')
  } catch (err) {
    if (err instanceof PageError) throw err
    throw new PageError(signal.aborted ? 'timeout' : 'unreachable')
  } finally {
    res?.destroy()
  }
}
