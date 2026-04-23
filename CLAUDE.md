# Terroir — The Coffee Journal

## Stack
- Next.js 16 App Router, TypeScript, React 19
- Supabase (Auth + Postgres) via @supabase/ssr
- Vercel (hosting) + @vercel/functions for background tasks (waitUntil)
- Tailwind CSS + shadcn/ui
- Google Gemini via AI SDK (@ai-sdk/google)
- next-pwa v5.6.0 (incompatible with Next.js 16 — migration pending)

## Project Structure
- app/(journal)/          → all protected routes
    - dashboard/          → main hub
    - dashboard/comparison/ → side-by-side brew comparison (admin only)
    - archive/            → full coffee log feed
    - stats/              → personal statistics
    - recs/               → AI curation (testers only, is_tester = true)
    - settings/           → profile, theme, privacy
    - admin/              → admin terminal (is_admin = true)
- app/join/[code]/        → public share-code deep link (redirects to dashboard)
- app/auth/callback/      → Supabase OAuth callback
- app/actions.ts          → server actions monolith (splitting in progress)
- app/actions/            → domain-split actions
    - normalization.ts    → ghostClerkNormalize (already split, use as model)
- lib/supabase/           → server.ts (client), middleware.ts (session + route guard)
- components/             → all UI components
- lib/coffee-data.ts      → BREW_METHODS, VARIETIES, PROCESSES, LEXICON_NOTES, SPECIALTY_REGIONS
- lib/utils.ts            → generateCleanCode, fuzzyMatch

## Experience Levels (ENUM — use ONLY these values)
'Beginner' | 'Home Pro' | 'Barista'

⚠️ Known mismatches to be aware of:
- dashboard/page.tsx fallback incorrectly uses 'Casual' (not in enum)
- LogController checks for 'Intermediate' and 'Advanced' (not in enum — dead code)
- These will be fixed in the experience-level refactor task

## Key Conventions
- Supabase server client: always use createClient() from lib/supabase/server.ts
- Auth pattern: getAuthUser() helper in actions.ts — throws if no session
- Admin gate: ensureAdmin(user) after getAuthUser() — never skip
- Theme + all profile prefs live in the profiles table, NOT user_metadata
- After any mutation, call revalidatePath() on affected routes
- Multi-select fields (origin, variety, process) currently stored as comma-separated
  strings — treat as strings until array migration is done

## All Server Actions (app/actions.ts unless noted)
Auth:         login, signup, signOut, signInWithGoogle
Profile:      updateProfile, deleteAccount
Coffee:       upsertCoffeeLog, deleteCoffeeLog, fetchCoffeeByCode
Discovery:    getGlobalSuggestions, getUserCafeSuggestions,
              getUserCoffeeNames, getLatestEntryByName, searchCoffees
AI:           executeAIRequest
Admin:        getAdminUserStats, getRecentRoasters, getGlobalCatalog,
              getNormalizationFeed, deleteRoaster, undoNormalization
Comparison:   saveComparisonAction
Support:      submitSupportRequest
Normalization: ghostClerkNormalize (app/actions/normalization.ts)

## Known Issues / Active Backlog (fix in this order)
1. BUG-03: deleteAccount redirects to '/login' — dead route, change to '/'
2. BUG-04: app/join/[code]/page.tsx redirects unauthenticated to '/login' — change to '/'
3. BUG-02: Middleware '/workbox-*.js' uses includes() — never matches, replace with regex
4. BUG-01: app/layout.tsx reads theme from user_metadata — should read from profiles table
5. PERF-03: ghostClerkNormalize calls Gemini on every log — add ilike pre-check first
6. REF-03: next-pwa v5 incompatible with Next.js 16 — migrate to @ducanh2912/next-pwa
7. REF-01: Split app/actions.ts into app/actions/*.ts domain files
8. REF-04: Fix experience level mismatches (dashboard fallback 'Casual', LogController
           dead tiers 'Intermediate'/'Advanced') — align everything to the enum

## Rules for Claude
- Never change function signatures unless the task explicitly requires it
- Never touch Supabase migration files
- Run `npm run build` at the end of every task to confirm no TypeScript errors
- Keep 'use server' directive at the top of every actions file
- One concern per session — don't fix unrelated things noticed along the way
- When splitting actions.ts, keep a re-export barrel so nothing silently breaks