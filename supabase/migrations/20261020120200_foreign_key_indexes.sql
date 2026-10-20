-- =============================================================================
-- Indexes for unindexed foreign keys + drop one duplicate index.
-- Status: PROPOSED, not yet applied to production. See docs/supabase-audit-2026-10-20.md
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

-- Exact duplicate of the unique-constraint index coffee_entries_share_code_key.
drop index if exists public.idx_coffee_entries_share_code;

commit;
