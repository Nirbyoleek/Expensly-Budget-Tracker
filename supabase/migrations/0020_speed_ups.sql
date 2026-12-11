-- Speed-ups the Supabase advisors flagged. Same rules, same data: nothing here changes who can see what.
-- Safe to run more than once.
--
-- 1. Row-level security: (select auth.uid()) is worked out once per query instead of once per row.
--    0017_rls_initplan.sql had this but was never applied to the live project.
alter policy "own profile" on public.profiles using (id = (select auth.uid())) with check (id = (select auth.uid()));
alter policy "read system and own categories" on public.categories using (user_id is null or user_id = (select auth.uid()));
alter policy "write own categories" on public.categories with check (user_id = (select auth.uid()));
alter policy "update own categories" on public.categories using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy "delete own categories" on public.categories using (user_id = (select auth.uid()));
do $$
declare t text;
begin
  foreach t in array array['accounts','imports','transactions','merchant_rules','budgets','goals','goal_contributions','net_worth_snapshots'] loop
    execute format('alter policy "own rows" on public.%I using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;
alter policy "read own notifications" on public.notifications using (user_id = (select auth.uid()));
alter policy "mark own notifications" on public.notifications using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy "own push subscriptions" on public.push_subscriptions using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- 2. An index behind every foreign key, so deleting an account, category, goal or import
--    (and the per-person lookups RLS does) doesn't scan the whole table.
create index if not exists accounts_user_idx on public.accounts (user_id);
create index if not exists app_errors_user_idx on public.app_errors (user_id);
create index if not exists budgets_category_idx on public.budgets (category_id);
create index if not exists categories_user_idx on public.categories (user_id);
create index if not exists goal_contributions_goal_idx on public.goal_contributions (goal_id);
create index if not exists goal_contributions_user_idx on public.goal_contributions (user_id);
create index if not exists goals_user_idx on public.goals (user_id);
create index if not exists imports_user_idx on public.imports (user_id);
create index if not exists merchant_ai_cache_category_idx on public.merchant_ai_cache (category_id);
create index if not exists merchant_rules_category_idx on public.merchant_rules (category_id);
create index if not exists transactions_account_idx on public.transactions (account_id);
create index if not exists transactions_category_idx on public.transactions (category_id);
create index if not exists transactions_import_idx on public.transactions (import_id);
