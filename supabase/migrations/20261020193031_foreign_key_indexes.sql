-- =============================================================================
-- Indexes for unindexed foreign keys.
-- Status: APPLIED to production 2026-10-20 (version 20261020193031).
-- The duplicate-index drop originally in this file is now its own pending
-- migration (20261020200100_drop_duplicate_share_code_index.sql), because the
-- Supabase connector needs a confirmation for DROP statements.
--
-- Backwards compatibility: indexes do not change query results. The tables are
-- small (< 200 rows), so building them takes milliseconds.
-- =============================================================================

begin;

create index if not exists idx_brewing_comparisons_user_id     on public.brewing_comparisons (user_id);
create index if not exists idx_brewing_comparisons_coffee_a_id on public.brewing_comparisons (coffee_a_id);
create index if not exists idx_brewing_comparisons_coffee_b_id on public.brewing_comparisons (coffee_b_id);

create index if not exists idx_flavor_training_sessions_user_id   on public.flavor_training_sessions (user_id);
create index if not exists idx_flavor_training_sessions_coffee_id on public.flavor_training_sessions (coffee_id);

create index if not exists idx_normalization_logs_entry_id on public.normalization_logs (entry_id);

create index if not exists idx_train_sessions_coffee_a_id on public.train_sessions (coffee_a_id);
create index if not exists idx_train_sessions_coffee_b_id on public.train_sessions (coffee_b_id);

commit;
