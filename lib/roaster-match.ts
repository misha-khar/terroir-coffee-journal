// Some bags only show the roaster as a small web address, which the AI often
// misspells ("THEBORDOMSET.COM"). Match those to a roaster we already know.

const WEB_ADDRESS = /^(?:https?:\/\/)?(?:www\.)?([^\s./@]+)\.(?:com|net|org|co|coffee|cafe|shop|us|ca|co\.uk)\/?$/i
/** More typos are allowed in longer names. Short ones are too easily mistaken for each other. */
const typosAllowed = (length: number) => length < 8 ? 0 : length < 12 ? 2 : 3

const plain = (s: string) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]/g, '')
const WORDS = /\b(?:the|coffee|roasters?|roasting|company|co)\b/gi

export const isWebAddress = (name: string) => WEB_ADDRESS.test(name.trim())

function typos(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    row = next
  }
  return row[b.length]
}

/**
 * The known roaster a web address belongs to, or the address unchanged if none
 * is clearly the closest. Names that aren't web addresses are never changed:
 * similar names are often different roasters.
 */
export function roasterFromWebAddress(name: string, known: string[]): string {
  const site = name.trim().match(WEB_ADDRESS)?.[1]
  if (!site) return name
  const host = plain(site)
  const scored = known.map(roaster => {
    const spellings = [plain(roaster), plain(roaster.replace(WORDS, ' '))].filter(s => s.length > 2)
    return {
      roaster,
      off: Math.min(Infinity, ...spellings.map(s => {
        const off = typos(host, s)
        return off <= typosAllowed(Math.min(host.length, s.length)) ? off : Infinity
      })),
    }
  }).sort((a, b) => a.off - b.off)
  const [best, second] = scored
  return best && best.off < Infinity && !(second && second.off === best.off) ? best.roaster : name
}
