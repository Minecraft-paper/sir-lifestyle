-- Explicit deny policies document why these tables have no browser grants.
create policy staff_bootstrap_no_browser_access on private.staff_bootstrap
  for all to anon,authenticated using (false) with check (false);
create policy integration_tokens_no_browser_access on public.integration_tokens
  for all to anon,authenticated using (false) with check (false);
