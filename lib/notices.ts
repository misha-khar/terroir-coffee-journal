// Messages other pages send to the dashboard via ?error= / ?message=.
// Only these fixed texts are ever shown; anything else in the URL is ignored,
// so a crafted link can't put arbitrary text on the page.

export interface Notice { tone: 'info' | 'warn'; text: string }

const NOTICES: Record<string, Notice> = {
  'error:Access Restricted': { tone: 'warn', text: "That feature isn't available on your account yet." },
  'message:Comparison Archived': { tone: 'info', text: 'Comparison saved.' },
  'message:Training Session Saved': { tone: 'info', text: 'Training session saved.' },
  'message:Password updated successfully.': { tone: 'info', text: 'Password updated.' },
}

export function noticeFrom(params: { error?: string | string[]; message?: string | string[] }): Notice | null {
  const pick = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)
  const err = pick(params.error), msg = pick(params.message)
  if (err && NOTICES[`error:${err}`]) return NOTICES[`error:${err}`]
  if (msg && NOTICES[`message:${msg}`]) return NOTICES[`message:${msg}`]
  return null
}
