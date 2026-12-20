-- Repeatable operational-data migrations. Import files are inspected outside the
-- application database; these tables retain provenance, reconciliation, and
-- stable source-to-Common-Time identity without storing payment credentials.

create table public.operational_data_import_batches (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  source_system text not null check (source_system in ('mindbody')),
  status text not null default 'inspecting'
    check (status in ('inspecting','ready','importing','completed','failed','cancelled')),
  file_manifest jsonb not null default '[]'::jsonb check (jsonb_typeof(file_manifest) = 'array'),
  summary jsonb not null default '{}'::jsonb check (jsonb_typeof(summary) = 'object'),
  created_by uuid not null references public.profiles(id),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status = 'completed') = (completed_at is not null))
);

create index operational_data_import_batches_school_created_idx
  on public.operational_data_import_batches(school_id, created_at desc);

create trigger operational_data_import_batches_set_updated_at
before update on public.operational_data_import_batches
for each row execute function public.set_updated_at();

create table public.operational_data_import_issues (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.operational_data_import_batches(id) on delete cascade,
  school_id uuid not null references public.schools(id) on delete cascade,
  record_kind text not null check (record_kind in ('clients','staff','services','appointments','relationships','file')),
  source_record_id text,
  source_row_number integer check (source_row_number is null or source_row_number > 0),
  severity text not null check (severity in ('warning','error')),
  code text not null check (code ~ '^[a-z0-9_]+$'),
  message text not null check (length(message) between 1 and 500),
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

create index operational_data_import_issues_batch_idx
  on public.operational_data_import_issues(batch_id, severity, source_row_number);

create table public.external_operational_record_links (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  source_system text not null check (source_system in ('mindbody')),
  record_kind text not null check (record_kind in ('client','staff','service','appointment','relationship')),
  source_record_id text not null check (length(trim(source_record_id)) between 1 and 250),
  target_table text not null check (target_table in ('people','teachers','students','student_contacts','service_products','lesson_places','lesson_events')),
  target_record_id uuid not null,
  latest_batch_id uuid not null references public.operational_data_import_batches(id) on delete restrict,
  source_fingerprint text not null check (source_fingerprint ~ '^[a-f0-9]{64}$'),
  imported_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, source_system, record_kind, source_record_id),
  unique (school_id, source_system, target_table, target_record_id)
);

create index external_operational_record_links_target_idx
  on public.external_operational_record_links(school_id, target_table, target_record_id);

create trigger external_operational_record_links_set_updated_at
before update on public.external_operational_record_links
for each row execute function public.set_updated_at();

alter table public.operational_data_import_batches enable row level security;
alter table public.operational_data_import_issues enable row level security;
alter table public.external_operational_record_links enable row level security;

create policy operational_data_import_batches_school_read
on public.operational_data_import_batches for select to authenticated
using (public.has_school_role(school_id, array['owner','admin']));

create policy operational_data_import_issues_school_read
on public.operational_data_import_issues for select to authenticated
using (public.has_school_role(school_id, array['owner','admin']));

create policy external_operational_record_links_school_read
on public.external_operational_record_links for select to authenticated
using (public.has_school_role(school_id, array['owner','admin']));

revoke all on public.operational_data_import_batches from anon, authenticated;
revoke all on public.operational_data_import_issues from anon, authenticated;
revoke all on public.external_operational_record_links from anon, authenticated;
grant select on public.operational_data_import_batches to authenticated;
grant select on public.operational_data_import_issues to authenticated;
grant select on public.external_operational_record_links to authenticated;

comment on table public.operational_data_import_batches is
  'Operational school-data migration runs. File contents and payment credentials are intentionally not stored here.';
comment on table public.external_operational_record_links is
  'Stable source identifiers and fingerprints used to make operational imports repeatable and reconcilable.';
