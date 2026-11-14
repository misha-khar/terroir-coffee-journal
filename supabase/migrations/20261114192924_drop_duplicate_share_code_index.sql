-- =============================================================================
-- Drop an exact duplicate index.
-- Status: APPLIED to production 2026-11-14 (version 20261114192924). See docs/supabase-audit-2026-10-20.md
--
-- idx_coffee_entries_share_code duplicates the unique-constraint index
-- coffee_entries_share_code_key, which keeps serving share-code lookups.
-- Zero behaviour change; only saves a little write overhead and storage.
-- =============================================================================

drop index if exists public.idx_coffee_entries_share_code;
