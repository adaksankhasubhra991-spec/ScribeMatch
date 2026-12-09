-- ScribeMatch Production PostgreSQL + Row-Level Security Schema
-- Aligned with PRD Section 11 & P1/P2 features for AWS Amplify Gen3 / Managed PostgreSQL

create extension if not exists pgcrypto;
create extension if not exists btree_gist;

create table if not exists profiles (
  id uuid primary key,
  role text not null check (role in ('student', 'volunteer', 'coordinator')),
  display_name text not null,
  city text,
  languages text[] not null default '{}',
  subjects text[] not null default '{}',
  education_level text,
  org_id uuid,
  verified boolean not null default false,
  is_minor_guardian_account boolean not null default false,
  guardian_name text,
  adult_confirmed boolean not null default false,
  completed_exams_count integer not null default 0,
  on_time_rate numeric(4,2) not null default 1.00,
  last_matched_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists contact_details (
  user_id uuid primary key references profiles(id) on delete cascade,
  phone text,
  email text
);

create table if not exists exam_requests (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references profiles(id) on delete cascade,
  exam_name text not null,
  subject text not null,
  language text not null,
  level text,
  start_at timestamptz not null,
  end_at timestamptz not null check (end_at > start_at),
  venue_name text not null,
  venue_city text not null,
  notes text,
  eligibility_note text,
  guardian_managed boolean not null default false,
  status text not null default 'open'
    check (status in ('open', 'matched', 'completed', 'cancelled', 'unfilled')),
  cancel_reason text,
  created_at timestamptz not null default now()
);

create table if not exists claims (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references exam_requests(id) on delete cascade,
  volunteer_id uuid not null references profiles(id) on delete cascade,
  slot tstzrange not null,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'standby', 'declined', 'withdrawn')),
  eligibility_confirmed boolean not null default false,
  withdraw_reason text,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  unique (request_id, volunteer_id),
  -- Prevent overlapping accepted slots at the PostgreSQL database layer
  exclude using gist (volunteer_id with =, slot with &&) where (status = 'accepted')
);

create table if not exists feedback (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references exam_requests(id) on delete cascade,
  from_user uuid not null references profiles(id) on delete cascade,
  on_time boolean,
  followed_instructions boolean,
  would_work_again boolean,
  created_at timestamptz not null default now(),
  unique (request_id, from_user)
);

create table if not exists availability_windows (
  id uuid primary key default gen_random_uuid(),
  volunteer_id uuid not null references profiles(id) on delete cascade,
  day_of_week text not null check (day_of_week in ('Any', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun')),
  start_time text not null,
  end_time text not null,
  city text,
  notify_matching boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists reminder_preferences (
  user_id uuid primary key references profiles(id) on delete cascade,
  in_app_enabled boolean not null default true,
  email_opt_in boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists problem_reports (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references exam_requests(id) on delete cascade,
  reported_by_id uuid not null references profiles(id) on delete cascade,
  category text not null check (category in ('safety', 'no_show_risk', 'eligibility', 'other')),
  details text not null,
  created_at timestamptz not null default now()
);

create table if not exists in_app_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  message text not null,
  created_at timestamptz not null default now(),
  read boolean not null default false
);

-- Enable Row-Level Security
alter table profiles enable row level security;
alter table contact_details enable row level security;
alter table exam_requests enable row level security;
alter table claims enable row level security;
alter table feedback enable row level security;
alter table availability_windows enable row level security;
alter table reminder_preferences enable row level security;
alter table problem_reports enable row level security;
alter table in_app_alerts enable row level security;

-- Contact reveal strictly restricted to owner or active matched counterparty
create policy contact_select_matched_only on contact_details
  for select using (
    auth.uid() = user_id
    or exists (
      select 1
      from exam_requests r
      join claims c on c.request_id = r.id
      where r.status = 'matched'
        and c.status = 'accepted'
        and (
          (r.student_id = auth.uid() and c.volunteer_id = contact_details.user_id)
          or (c.volunteer_id = auth.uid() and r.student_id = contact_details.user_id)
        )
    )
  );

create policy requests_owner_or_open on exam_requests
  for select using (
    student_id = auth.uid()
    or status = 'open'
    or exists (
      select 1 from claims c where c.request_id = exam_requests.id and c.volunteer_id = auth.uid()
    )
  );

create policy claims_participant_select on claims
  for select using (
    volunteer_id = auth.uid()
    or exists (
      select 1 from exam_requests r where r.id = claims.request_id and r.student_id = auth.uid()
    )
  );

create policy availability_owner_only on availability_windows
  for all using (volunteer_id = auth.uid()) with check (volunteer_id = auth.uid());

create policy reminder_owner_only on reminder_preferences
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy alerts_owner_only on in_app_alerts
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Profiles: authenticated users can read public profiles and update only their own preferences.
create policy profiles_authenticated_select on profiles
  for select using (auth.uid() is not null);

create policy profiles_owner_preferences_update on profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

-- Enforce immutable role, verified, org_id, completed_exams_count, and on_time_rate
-- even when PostgREST Data API (/rest/profiles) accepts PATCH requests from authenticated clients.
create or replace function prevent_privileged_profile_column_updates()
returns trigger
language plpgsql
as $$
begin
  if current_user = 'authenticated' then
    if new.role is distinct from old.role
      or new.verified is distinct from old.verified
      or new.org_id is distinct from old.org_id
      or new.completed_exams_count is distinct from old.completed_exams_count
      or new.on_time_rate is distinct from old.on_time_rate then
      raise exception 'Authenticated users cannot modify role, verification status, organization, or completion metrics.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_profiles_protect_privileged on profiles;
create trigger trg_profiles_protect_privileged
  before update on profiles
  for each row execute function prevent_privileged_profile_column_updates();

