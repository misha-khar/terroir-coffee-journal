/** Who gets Cloudflare for bag scans and roaster clean-up. Everyone else gets Gemini. */
export const CLOUDFLARE_AI_MODES = ['off', 'admins', 'everyone'] as const
export type CloudflareAiMode = typeof CLOUDFLARE_AI_MODES[number]

export interface AiServiceRow { feature: 'scan' | 'roaster'; service: 'cloudflare' | 'gemini'; calls: number; failed: number; median_ms: number | null }
export interface AiServiceStatus { mode: CloudflareAiMode; hasKeys: boolean; week: AiServiceRow[] }
