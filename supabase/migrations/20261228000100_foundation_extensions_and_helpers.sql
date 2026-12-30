-- =============================================================================
-- Migration 0001: Extensions & Core Helper Functions (v2.0-baseline)
-- NOTE: File only — NOT executed against any live database yet.
-- =============================================================================

create extension if not exists pgcrypto;
create extension if not exists postgis;
create extension if not exists btree_gist;

-- Automatically keep updated_at fresh on mutable tables.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Hard immutability guard for audit logs, attendance_events, schedule_revisions,
-- and locked payroll tables.
create or replace function public.prevent_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Immutable record: % on %.% is not permitted.',
    tg_op, tg_table_schema, tg_table_name
    using errcode = '42501';
end;
$$;
