-- =============================================================================
-- Migration 0002: Organization, Dynamic RBAC, Shared Locations, Infrastructure
-- Baseline schema v2.0 (ADR-001 through ADR-006).
-- NOTE: Review & test against local/staging PostgreSQL before production.
-- =============================================================================

-- 1. Organizations (Single-Org Multi-Branch now; retains organization_id for SaaS readiness)
create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  legal_name text,
  timezone text not null default 'Asia/Ho_Chi_Minh',
  currency text not null default 'VND',
  settings_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_organizations_updated_at
  before update on public.organizations
  for each row execute function public.set_updated_at();

-- 2. User profiles (1:1 with Supabase auth.users)
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete restrict,
  display_name text not null,
  avatar_key text,
  status text not null default 'active' check (status in ('active', 'inactive', 'suspended')),
  mfa_required_override boolean not null default false,
  last_active_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- 3. Branches & Shared Locations (branch_locations allows shared partner schools)
create table if not exists public.branches (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  code text not null,
  name text not null,
  address text,
  timezone text not null default 'Asia/Ho_Chi_Minh',
  status text not null default 'active' check (status in ('active', 'inactive', 'archived')),
  version integer not null default 1 check (version > 0),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, code)
);

create index if not exists idx_branches_org_status on public.branches(organization_id, status);

create trigger trg_branches_updated_at
  before update on public.branches
  for each row execute function public.set_updated_at();

create table if not exists public.locations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  name text not null,
  address text not null,
  geo_point geography(Point, 4326) not null,
  geofence_radius_m integer not null default 100 check (geofence_radius_m > 0),
  max_accepted_accuracy_m integer not null default 50 check (max_accepted_accuracy_m > 0),
  qr_enabled boolean not null default false,
  location_type text not null check (location_type in ('branch_campus', 'partner_school', 'external')),
  status text not null default 'active' check (status in ('active', 'inactive', 'archived')),
  version integer not null default 1 check (version > 0),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_locations_geo on public.locations using gist(geo_point);
create index if not exists idx_locations_org_status on public.locations(organization_id, status);

create trigger trg_locations_updated_at
  before update on public.locations
  for each row execute function public.set_updated_at();

create table if not exists public.branch_locations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  branch_id uuid not null references public.branches(id) on delete restrict,
  location_id uuid not null references public.locations(id) on delete restrict,
  is_primary_owner boolean not null default false,
  status text not null default 'active' check (status in ('active', 'inactive')),
  effective_from date not null default current_date,
  effective_to date,
  created_at timestamptz not null default now(),
  check (effective_to is null or effective_to > effective_from),
  unique (branch_id, location_id, effective_from)
);

-- 4. Employees & Isolated Private Profiles (Column-level protection via table split)
create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  user_id uuid references auth.users(id) on delete restrict,
  employee_code text not null,
  full_name text not null,
  work_email text,
  phone text,
  employment_type text not null default 'full_time'
    check (employment_type in ('full_time', 'part_time', 'contractor', 'intern')),
  employment_status text not null default 'active'
    check (employment_status in ('onboarding', 'active', 'on_leave', 'inactive', 'terminated')),
  start_date date not null default current_date,
  end_date date,
  version integer not null default 1 check (version > 0),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date is null or end_date >= start_date),
  unique (organization_id, employee_code)
);

create unique index if not exists uq_employees_org_user
  on public.employees(organization_id, user_id)
  where user_id is not null;

create index if not exists idx_employees_org_status on public.employees(organization_id, employment_status);

create trigger trg_employees_updated_at
  before update on public.employees
  for each row execute function public.set_updated_at();

create table if not exists public.employee_private_profiles (
  employee_id uuid primary key references public.employees(id) on delete restrict,
  organization_id uuid not null references public.organizations(id) on delete restrict,
  national_id_number text,
  tax_code text,
  bank_name text,
  bank_account_number text,
  bank_account_holder text,
  emergency_contact_name text,
  emergency_contact_phone text,
  home_address text,
  personal_email text,
  updated_by uuid references auth.users(id) on delete restrict,
  updated_at timestamptz not null default now()
);

create trigger trg_employee_private_updated_at
  before update on public.employee_private_profiles
  for each row execute function public.set_updated_at();

create table if not exists public.employee_branch_assignments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  employee_id uuid not null references public.employees(id) on delete restrict,
  branch_id uuid not null references public.branches(id) on delete restrict,
  effective_from date not null default current_date,
  effective_to date,
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  check (effective_to is null or effective_to > effective_from)
);

create index if not exists idx_emp_branch_active
  on public.employee_branch_assignments(organization_id, employee_id, branch_id);

-- 5. Dynamic Configurable RBAC (ADR-003)
create table if not exists public.roles (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  code text not null,
  name text not null,
  description text,
  is_system_role boolean not null default false,
  is_protected boolean not null default false,
  status text not null default 'active' check (status in ('active', 'archived')),
  permission_version integer not null default 1 check (permission_version > 0),
  version integer not null default 1 check (version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, code)
);

create trigger trg_roles_updated_at
  before update on public.roles
  for each row execute function public.set_updated_at();

create table if not exists public.permissions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  module_code text not null,
  description_vi text not null,
  is_sensitive boolean not null default false,
  allowed_scopes text[] not null
    check (allowed_scopes <@ array['own', 'assigned_class', 'branch', 'org']::text[])
);

create table if not exists public.role_permissions (
  organization_id uuid not null references public.organizations(id) on delete restrict,
  role_id uuid not null references public.roles(id) on delete cascade,
  permission_id uuid not null references public.permissions(id) on delete restrict,
  granted_scope text not null check (granted_scope in ('own', 'assigned_class', 'branch', 'org')),
  granted_by uuid references auth.users(id) on delete restrict,
  granted_at timestamptz not null default now(),
  primary key (role_id, permission_id)
);

create table if not exists public.user_role_assignments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete restrict,
  role_id uuid not null references public.roles(id) on delete restrict,
  scope_type text not null check (scope_type in ('own', 'assigned_class', 'branch', 'org')),
  scope_branch_id uuid references public.branches(id) on delete restrict,
  scope_class_id uuid, -- FK added in Phase 3 when public.classes table is migrated
  effective_from timestamptz not null default now(),
  effective_to timestamptz,
  status text not null default 'active' check (status in ('active', 'revoked')),
  granted_by uuid references auth.users(id) on delete restrict,
  revoked_by uuid references auth.users(id) on delete restrict,
  revoked_at timestamptz,
  revoke_reason text,
  created_at timestamptz not null default now(),
  check (effective_to is null or effective_to > effective_from),
  check (
    (scope_type = 'branch' and scope_branch_id is not null and scope_class_id is null) or
    (scope_type = 'assigned_class' and scope_class_id is not null) or
    (scope_type in ('own', 'org') and scope_branch_id is null and scope_class_id is null)
  )
);

create index if not exists idx_user_role_active
  on public.user_role_assignments(organization_id, user_id, status);

-- 6. Infrastructure & Governance Tables
create table if not exists public.app_version_policies (
  id uuid primary key default gen_random_uuid(),
  platform text not null unique check (platform in ('ios', 'android')),
  min_supported_version text not null,
  latest_version text not null,
  update_mode text not null default 'none' check (update_mode in ('none', 'soft', 'force')),
  store_url text,
  message text,
  updated_by uuid references auth.users(id) on delete restrict,
  updated_at timestamptz not null default now()
);

create table if not exists public.idempotency_keys (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  key text not null,
  scope text not null,
  request_hash text not null,
  response_status integer not null,
  response_body_json jsonb not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (organization_id, scope, key)
);

create table if not exists public.device_tokens (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete restrict,
  platform text not null check (platform in ('ios', 'android', 'web')),
  token text not null,
  device_label text,
  last_seen_at timestamptz not null default now(),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, platform, token)
);

create table if not exists public.notification_preferences (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete restrict,
  event_type text not null,
  in_app_enabled boolean not null default true,
  push_enabled boolean not null default true,
  email_enabled boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (user_id, event_type)
);

create table if not exists public.policy_settings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  branch_id uuid references public.branches(id) on delete restrict,
  policy_key text not null,
  value_json jsonb not null,
  version integer not null default 1 check (version > 0),
  updated_by uuid references auth.users(id) on delete restrict,
  updated_at timestamptz not null default now()
);

create unique index if not exists uq_policy_settings_org_branch_key
  on public.policy_settings(organization_id, coalesce(branch_id, '00000000-0000-0000-0000-000000000000'::uuid), policy_key);

create table if not exists public.data_export_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  branch_id uuid references public.branches(id) on delete restrict,
  actor_user_id uuid not null references auth.users(id) on delete restrict,
  export_type text not null,
  filter_json jsonb not null default '{}'::jsonb,
  row_count integer not null default 0,
  file_storage_key text,
  ip_address inet,
  client_platform text check (client_platform in ('web', 'ios', 'android', 'system')),
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  actor_user_id uuid references auth.users(id) on delete restrict,
  action text not null,
  entity_type text not null,
  entity_id text,
  before_json jsonb,
  after_json jsonb,
  reason text,
  request_id text,
  client_platform text check (client_platform in ('web', 'ios', 'android', 'system')),
  ip_address inet,
  user_agent text,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_org_time on public.audit_logs(organization_id, created_at desc);

create trigger trg_audit_logs_immutable
  before update or delete on public.audit_logs
  for each row execute function public.prevent_mutation();

create trigger trg_data_export_logs_immutable
  before update or delete on public.data_export_logs
  for each row execute function public.prevent_mutation();

-- 7. Security Helper Functions (SECURITY DEFINER + empty search_path)
create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.user_id = auth.uid()
      and p.status = 'active'
  );
$$;

-- Evaluates dynamic (permission_key, scope) strictly within the grant's own scope.
create or replace function public.has_permission(
  p_permission_code text,
  p_required_scope text,
  p_branch_id uuid default null,
  p_class_id uuid default null
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  with ranked as (
    select
      case s when 'own' then 1 when 'assigned_class' then 2 when 'branch' then 3 when 'org' then 4 else 0 end as req_rank
    from (select p_required_scope as s) x
  )
  select
    public.is_active_user()
    and exists (
      select 1
      from public.user_role_assignments ura
      join public.roles r on r.id = ura.role_id and r.status = 'active'
      join public.role_permissions rp on rp.role_id = r.id
      join public.permissions perm on perm.id = rp.permission_id
      cross join ranked rk
      where ura.user_id = auth.uid()
        and ura.status = 'active'
        and ura.effective_from <= now()
        and (ura.effective_to is null or ura.effective_to > now())
        and perm.code = p_permission_code
        and rk.req_rank > 0
        and least(
          case ura.scope_type when 'own' then 1 when 'assigned_class' then 2 when 'branch' then 3 when 'org' then 4 else 0 end,
          case rp.granted_scope when 'own' then 1 when 'assigned_class' then 2 when 'branch' then 3 when 'org' then 4 else 0 end
        ) >= rk.req_rank
        and (
          ura.scope_type = 'org'
          or (ura.scope_type = 'branch' and p_branch_id is not null and ura.scope_branch_id = p_branch_id)
          or (ura.scope_type = 'assigned_class' and p_class_id is not null and ura.scope_class_id = p_class_id)
          or ura.scope_type = 'own'
        )
    );
$$;

-- 8. Enable Default-Deny RLS on all foundation tables
alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.branches enable row level security;
alter table public.locations enable row level security;
alter table public.branch_locations enable row level security;
alter table public.employees enable row level security;
alter table public.employee_private_profiles enable row level security;
alter table public.employee_branch_assignments enable row level security;
alter table public.roles enable row level security;
alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;
alter table public.user_role_assignments enable row level security;
alter table public.app_version_policies enable row level security;
alter table public.idempotency_keys enable row level security;
alter table public.device_tokens enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.policy_settings enable row level security;
alter table public.data_export_logs enable row level security;
alter table public.audit_logs enable row level security;

-- Minimal baseline SELECT policies (all writes flow exclusively through apps/api)
create policy profiles_select_own on public.profiles
  for select using (public.is_active_user() and user_id = auth.uid());

create policy branches_select_scoped on public.branches
  for select using (
    public.has_permission('branch.read', 'org')
    or public.has_permission('branch.read', 'branch', id)
  );

create policy employees_select_scoped on public.employees
  for select using (
    user_id = auth.uid()
    or public.has_permission('employee.read', 'org')
  );

create policy employee_private_select_scoped on public.employee_private_profiles
  for select using (
    public.has_permission('employee.private.read', 'org')
    or exists (
      select 1 from public.employees e
      where e.id = employee_private_profiles.employee_id and e.user_id = auth.uid()
    )
  );

create policy audit_logs_select_org on public.audit_logs
  for select using (public.has_permission('audit.read', 'org'));

create policy app_version_policies_public_read on public.app_version_policies
  for select using (true);
