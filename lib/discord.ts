import { after } from 'next/server'

export function notifyNewUserPendingApproval(email: string, method: 'Email' | 'Google OAuth') {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL
  if (!webhookUrl) return

  // `after` runs after the response is delivered — guaranteed execution in serverless
  // environments without adding any latency to the user-facing redirect.
  after(async () => {
    try {
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          embeds: [{
            title: '🔔 New User — Awaiting Approval',
            color: 0xf59e0b,
            fields: [
              { name: 'Email',     value: email,                    inline: true },
              { name: 'Method',    value: method,                   inline: true },
              { name: 'Signed up', value: new Date().toUTCString(), inline: true },
            ],
            timestamp: new Date().toISOString(),
          }],
        }),
      })
      if (!res.ok) {
        console.error('Discord notification failed:', res.status, await res.text())
      }
    } catch (err) {
      console.error('Discord notification error:', err)
    }
  })
}
