-- =============================================================================
-- Move pg_trgm out of the public schema (audit #10, advisor lint 0014).
-- Status: APPLIED to production 2026-11-14 (version 20261114195109). See docs/supabase-audit-2026-10-20.md
--
-- What depends on pg_trgm:
--   * index roasters_name_trgm_idx (gin_trgm_ops). The index tracks the
--     operator class by OID, so it keeps working after the move.
--   * public.check_roaster_similarity() calls similarity(). Its search_path is
--     already "public, extensions", so it still resolves.
--   * Nothing in the app: roaster suggestions use ILIKE, which is built in.
-- The Supabase API already has "extensions" on its search path.
-- =============================================================================

begin;

alter extension pg_trgm set schema extensions;

commit;
