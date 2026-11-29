'use client'

import { useRef, useState } from 'react'
import { Camera, Loader2, RotateCcw, ThumbsUp, ThumbsDown, Scale, Star, ArrowRight } from 'lucide-react'
import { predictCoffeeMatch, type CoffeeMatchInput } from '@/app/actions/coffee-match'
import { compressImageFile } from '@/lib/image-compress'
import { MATCH_MAX_IMAGES, MATCH_DESCRIPTION_MIN, MATCH_DESCRIPTION_MAX, MATCH_METHODS, type CoffeeMatchResult, type MatchVerdict, type MatchMethod } from '@/lib/coffee-match'

const VERDICT: Record<MatchVerdict, { label: string; icon: React.ReactNode; tone: string; bar: string }> = {
  likely:   { label: "You'll likely love it",   icon: <ThumbsUp size={16} />,   tone: 'text-emerald-700 bg-emerald-50 border-emerald-200', bar: 'bg-emerald-500' },
  maybe:    { label: 'Could go either way',      icon: <Scale size={16} />,      tone: 'text-amber-800 bg-amber-50 border-amber-200',       bar: 'bg-amber-500' },
  unlikely: { label: 'Probably not for you',     icon: <ThumbsDown size={16} />, tone: 'text-rose-700 bg-rose-50 border-rose-200',          bar: 'bg-rose-500' },
}

export default function CoffeeMatch() {
  const inputRef = useRef<HTMLInputElement>(null)
  // Bumped on every new attempt or reset, so a late reply from an abandoned
  // request is ignored.
  const attemptRef = useRef(0)
  const [phase, setPhase] = useState<'idle' | 'loading' | 'done'>('idle')
  const [previews, setPreviews] = useState<string[]>([])
  const [result, setResult] = useState<CoffeeMatchResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [description, setDescription] = useState('')
  const [method, setMethod] = useState<MatchMethod | null>(null)
  // The description actually sent, shown above the result.
  const [asked, setAsked] = useState<string | null>(null)

  function reset() {
    attemptRef.current++
    setPhase('idle'); setPreviews([]); setResult(null); setError(null); setAsked(null)
  }

  async function run(input: CoffeeMatchInput, attempt: number) {
    try {
      const res = await predictCoffeeMatch(input)
      if (attempt !== attemptRef.current) return
      if (res.error !== undefined) { setError(res.error); setPhase('idle'); setPreviews([]); setAsked(null) }
      else { setResult(res.result); setPhase('done') }
    } catch {
      if (attempt !== attemptRef.current) return
      setError('Something went wrong — try again.'); setPhase('idle'); setPreviews([]); setAsked(null)
    }
  }

  function handleDescribe(e: React.FormEvent) {
    e.preventDefault()
    const text = description.trim()
    if (text.length < MATCH_DESCRIPTION_MIN || phase === 'loading') return
    const attempt = ++attemptRef.current
    setError(null); setResult(null); setPreviews([]); setAsked(text); setPhase('loading')
    run({ description: text, method }, attempt)
  }

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return
    const picked = Array.from(files).slice(0, MATCH_MAX_IMAGES)
    if (inputRef.current) inputRef.current.value = ''
    const attempt = ++attemptRef.current
    setError(null); setResult(null); setAsked(null); setPhase('loading')

    let images: string[]
    try {
      images = await Promise.all(picked.map(compressImageFile))
    } catch (e) {
      if (attempt !== attemptRef.current) return
      setError(e instanceof Error ? e.message : 'Could not read that photo.')
      setPhase('idle'); setPreviews([])
      return
    }
    if (attempt !== attemptRef.current) return
    setPreviews(images.map(b64 => `data:image/jpeg;base64,${b64}`))
    await run({ images, method }, attempt)
  }

  const v = result ? VERDICT[result.verdict] : null
  const c = result?.coffee
  const details = c ? [c.origin_country?.join(', '), c.process?.join(', '), c.variety?.join(', ')].filter(Boolean).join(' · ') : ''

  return (
    <section className="p-8 md:p-10 bg-card border border-border rounded-[3rem] shadow-sm space-y-6" aria-label="Will I like it?">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/50 leading-relaxed">
            Snap or describe a coffee you&apos;re thinking of buying. We&apos;ll check it against your journal.
          </p>
        </div>
        <span className="shrink-0 bg-muted text-muted-foreground text-[8px] font-black px-2 py-0.5 rounded-full uppercase tracking-widest border border-border">Beta</span>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        aria-label="Photo of a coffee bag"
        onChange={e => handleFiles(e.target.files)}
      />

      {phase === 'idle' && (
        <div className="space-y-2" role="radiogroup" aria-label="How will you brew it?">
          <p className="text-[9px] font-black uppercase tracking-[0.3em] text-muted-foreground/60 italic">How will you have it? <span className="normal-case tracking-normal font-bold not-italic text-muted-foreground/40">(optional)</span></p>
          <div className="flex flex-wrap gap-2">
            {MATCH_METHODS.map(m => {
              const on = method === m.id
              return (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setMethod(on ? null : m.id)}
                  className={`px-4 py-2 rounded-xl border text-[10px] font-black uppercase tracking-widest transition-colors ${on ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted/40 text-muted-foreground border-border hover:border-primary/40'}`}
                >
                  {m.label}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {phase === 'idle' && (
        <button
          type="button"
          onClick={() => { setError(null); inputRef.current?.click() }}
          className="w-full flex items-center justify-center gap-3 py-5 bg-primary text-primary-foreground rounded-[2rem] text-[10px] font-black uppercase tracking-[0.2em] hover:opacity-90 transition-all shadow-xl"
        >
          <Camera size={18} /> Photo of the bag
        </button>
      )}

      {phase === 'idle' && (
        <form onSubmit={handleDescribe} className="space-y-3" aria-label="Describe a coffee">
          <div className="flex items-center gap-3" aria-hidden>
            <span className="h-px flex-1 bg-border" />
            <span className="text-[9px] font-black uppercase tracking-[0.3em] text-muted-foreground/50 italic">or describe it</span>
            <span className="h-px flex-1 bg-border" />
          </div>
          <textarea
            value={description}
            onChange={e => setDescription(e.target.value)}
            maxLength={MATCH_DESCRIPTION_MAX}
            rows={3}
            aria-label="Describe the coffee"
            placeholder="e.g. Onyx Kayon Mountain, Ethiopia natural — strawberry, jasmine, cacao nib"
            className="w-full resize-none rounded-[1.5rem] border border-border bg-muted/40 p-4 text-sm font-medium text-foreground placeholder:text-muted-foreground/40 outline-none focus:border-primary transition-colors"
          />
          <div className="flex items-center justify-between gap-3">
            <span className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground/40">{description.length}/{MATCH_DESCRIPTION_MAX}</span>
            <button
              type="submit"
              disabled={description.trim().length < MATCH_DESCRIPTION_MIN}
              className="flex items-center gap-2 px-6 py-3 bg-card border border-border rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] hover:bg-primary hover:text-primary-foreground transition-all disabled:opacity-40 disabled:pointer-events-none"
            >
              Check it <ArrowRight size={12} />
            </button>
          </div>
        </form>
      )}

      {asked && phase !== 'idle' && (
        <p className="text-sm italic text-muted-foreground border-l-2 border-border pl-3 break-words">&ldquo;{asked}&rdquo;</p>
      )}

      {previews.length > 0 && phase !== 'idle' && (
        <div className="flex gap-3">
          {previews.map((src, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={i} src={src} alt={`Bag photo ${i + 1}`} className="h-20 w-20 object-cover rounded-2xl border border-border" />
          ))}
        </div>
      )}

      {phase === 'loading' && (
        <p className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground" role="status">
          <Loader2 size={14} className="animate-spin" /> Reading the bag and checking your journal…
        </p>
      )}

      {error && (
        <p className="text-[10px] font-black uppercase tracking-wider text-red-400" role="alert">{error}</p>
      )}

      {phase === 'done' && result && v && c && (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500" data-testid="match-result">
          <div className="space-y-1">
            <p className="text-lg font-black italic uppercase tracking-tight text-foreground leading-tight">
              {c.coffee_name ?? 'Unnamed coffee'}
            </p>
            {(c.roaster_name || details) && (
              <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                {[c.roaster_name, details].filter(Boolean).join(' · ')}
              </p>
            )}
            {c.flavor_notes && (
              <p className="text-[10px] font-bold text-muted-foreground/70">{c.flavor_notes.join(', ')}</p>
            )}
          </div>

          <div className={`p-5 rounded-[1.75rem] border space-y-3 ${v.tone}`}>
            <p className="flex items-center gap-2 text-sm font-black uppercase tracking-tight">{v.icon} {v.label}</p>
            <div className="h-2 w-full rounded-full bg-black/5 overflow-hidden" role="meter" aria-label="Match" aria-valuemin={0} aria-valuemax={100} aria-valuenow={result.match_score}>
              <div className={`h-full ${v.bar}`} style={{ width: `${result.match_score}%` }} />
            </div>
            <p className="flex flex-wrap gap-x-4 gap-y-1 text-[10px] font-black uppercase tracking-widest opacity-80">
              <span>{result.match_score}% match</span>
              {result.predicted_rating !== null && <span>Predicted {result.predicted_rating}/10</span>}
              <span>{result.confidence} confidence</span>
            </p>
            {result.relative && (
              <p className="text-[10px] font-black uppercase tracking-widest opacity-80" data-testid="match-relative">
                {result.relative.label} · your typical{result.method && result.relative.byMethod ? ` ${MATCH_METHODS.find(m => m.id === result.method)?.label.toLowerCase()}` : ''} is {result.relative.typical}
              </p>
            )}
            {result.summary && <p className="text-sm font-medium leading-relaxed">{result.summary}</p>}
          </div>

          {result.reasons.length > 0 && (
            <ul className="space-y-2">
              {result.reasons.map((r, i) => (
                <li key={i} className="text-sm text-muted-foreground leading-relaxed flex gap-2"><span aria-hidden>•</span>{r}</li>
              ))}
            </ul>
          )}

          {result.similar.length > 0 && (
            <div className="space-y-3">
              <p className="text-[9px] font-black uppercase tracking-[0.3em] text-muted-foreground/60 italic">Closest in your journal</p>
              {result.similar.map((s, i) => (
                <div key={i} className="flex items-start justify-between gap-4 p-4 bg-muted/40 border border-border rounded-2xl">
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-xs font-black uppercase tracking-tight text-foreground truncate">{s.coffee_name ?? 'Untitled'}</p>
                    {s.roaster_name && <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground truncate">{s.roaster_name}</p>}
                    {s.why && <p className="text-[11px] text-muted-foreground/80">{s.why}</p>}
                  </div>
                  {s.rating !== null && (
                    <span className="shrink-0 flex items-center gap-1 text-xs font-black text-foreground"><Star size={12} /> {s.rating}</span>
                  )}
                </div>
              ))}
            </div>
          )}

          <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground/40">
            A prediction from your ratings, not a guarantee.
          </p>
        </div>
      )}

      {phase !== 'idle' && (
        <button
          type="button"
          onClick={reset}
          className="flex items-center gap-2 mx-auto px-6 py-3 bg-card border border-border rounded-2xl text-[10px] font-black uppercase tracking-[0.2em] hover:bg-primary hover:text-primary-foreground transition-all"
        >
          <RotateCcw size={12} /> {phase === 'loading' ? 'Cancel' : 'Try another'}
        </button>
      )}
    </section>
  )
}
