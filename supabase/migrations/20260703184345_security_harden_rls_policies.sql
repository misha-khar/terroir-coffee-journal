-- Already applied to production on 2026-07-03. Copied from
-- supabase_migrations.schema_migrations so local history matches the remote;
-- `supabase db push` skips versions that are already applied.

-- CRITICAL: remove RLS policies that authorize on user-editable auth user_metadata.is_admin.
-- Any user could self-set user_metadata.is_admin=true and read all rows. Safe to drop:
-- equivalent admin access is already provided by the check_is_admin()-based policies
-- ("Admins can manage all entries" on coffee_entries, "Admins can manage logs" on normalization_logs).
drop policy if exists "Admins can view all entries" on public.coffee_entries;
drop policy if exists "Allow admins to read logs" on public.normalization_logs;

-- HIGH: profiles were readable in full (including email) by any authenticated user via
-- USING(true) policies. Replace with least-privilege: own row and admin reads keep working
-- through their existing dedicated policies; cross-user reads are limited to public-archive
-- owners so share-code lookups continue to resolve.
drop policy if exists "Public Metadata Visibility" on public.profiles;
drop policy if exists "Public Profile Metadata Access" on public.profiles;
create policy "Public archive profiles are viewable"
  on public.profiles for select
  to authenticated
  using (is_public_archive = true);

-- HIGH: normalization_logs INSERT had WITH CHECK(true), letting any authenticated user
-- inject arbitrary rows into the admin-visible feed. Restrict to logs for the caller's
-- own coffee entries (the only legitimate writer is the entry owner's background normalizer).
drop policy if exists "Allow authenticated inserts" on public.normalization_logs;
create policy "Users can log normalization for own entries"
  on public.normalization_logs for insert
  to authenticated
  with check (
    exists (
      select 1 from public.coffee_entries ce
      where ce.id = normalization_logs.entry_id
        and ce.user_id = auth.uid()
    )
  );
