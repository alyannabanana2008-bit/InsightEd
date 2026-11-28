-- InsightED : Supabase schema
-- Run once in the Supabase SQL Editor on a new project.

create schema if not exists private;

-- ============ TABLES ============

-- Teachers (one row per Supabase Auth user)
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  name        text not null,
  email       text not null unique,
  department  text not null default 'General',
  school_name text not null default '',
  initials    text not null default '',
  created_at  timestamptz not null default now()
);

create table public.assessments (
  id                    uuid primary key default gen_random_uuid(),
  owner_id              uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title                 text not null default 'Untitled Classroom Assessment',
  subject               text not null default '',
  grade_level           text not null default 'Grade 10',
  section               text not null default 'Section A',   -- class section
  school_year           text not null default '2026–2027',
  term                  text not null default 'Quarter 2',
  assessment_type       text not null default 'Short Quiz' check (assessment_type in
    ('Short Quiz','Long Quiz','Long Test','Periodic Assessment','Classroom Evaluation',
     'Performance Task','Identification','Multiple Choice','True or False','Custom')),
  topic                 text not null default '',
  instructions          text not null default '',
  assessment_date       date,
  archived              boolean not null default false,
  document_settings     jsonb not null default '{}',
  presentation_settings jsonb not null default '{}',
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create table public.assessment_sections (
  id            uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.assessments(id) on delete cascade,
  title         text not null,
  instructions  text not null default '',
  position      int  not null default 0,     -- "order" in the app
  unique (id, assessment_id)
);

create table public.questions (
  id              uuid primary key default gen_random_uuid(),
  assessment_id   uuid not null references public.assessments(id) on delete cascade,
  section_id      uuid not null,
  type            text not null check (type in
    ('multiple_choice','true_false','identification','short_answer','performance_task')),
  prompt          text not null default '',
  options         jsonb not null default '[]' check (jsonb_typeof(options) = 'array'),
  correct_answer  text not null default '',
  points          numeric(6,2) not null default 1 check (points >= 0),
  image_url       text,
  rubric_criteria jsonb,
  topic_tag       text,
  position        int not null default 0,
  unique (id, assessment_id),
  -- a question's section must belong to the same assessment
  foreign key (section_id, assessment_id)
    references public.assessment_sections(id, assessment_id) on delete cascade
);

create table public.collaborators (
  assessment_id uuid not null references public.assessments(id) on delete cascade,
  teacher_id    uuid not null references public.profiles(id) on delete cascade,
  role          text not null check (role in ('owner','editor','viewer')),
  added_at      timestamptz not null default now(),
  primary key (assessment_id, teacher_id)
);

create table public.comments (
  id            uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.assessments(id) on delete cascade,
  question_id   uuid,
  author_id     uuid default auth.uid() references public.profiles(id) on delete set null,
  body          text not null check (length(trim(body)) > 0),
  resolved      boolean not null default false,
  created_at    timestamptz not null default now(),
  foreign key (question_id, assessment_id)
    references public.questions(id, assessment_id) on delete set null (question_id)
);

create table public.revisions (
  id            uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.assessments(id) on delete cascade,
  version       text not null,
  author_id     uuid default auth.uid() references public.profiles(id) on delete set null,
  summary       text not null default '',
  snapshot      jsonb not null,   -- { title, instructions, sections[], questions[] }
  created_at    timestamptz not null default now(),
  unique (assessment_id, version)
);

-- Templates are copied as a whole, so sections/questions stay as JSON
create table public.templates (
  id                    uuid primary key default gen_random_uuid(),
  owner_id              uuid default auth.uid() references public.profiles(id) on delete cascade,
  is_system             boolean not null default false,
  name                  text not null,
  description           text not null default '',
  category              text not null default 'Teacher Saved',
  assessment_type       text not null default 'Short Quiz',
  subject               text not null default 'General',
  grade_level           text not null default 'Grade 10',
  instructions          text not null default '',
  sections              jsonb not null default '[]',
  questions             jsonb not null default '[]',
  document_settings     jsonb not null default '{}',
  presentation_settings jsonb not null default '{}',
  created_at            timestamptz not null default now(),
  check (is_system or owner_id is not null)
);

create table public.question_bank (
  id              uuid primary key default gen_random_uuid(),
  author_id       uuid default auth.uid() references public.profiles(id) on delete set null,
  subject         text not null default 'General',
  topic           text not null default 'General Topic',
  grade_level     text not null default 'Grade 10',
  type            text not null check (type in
    ('multiple_choice','true_false','identification','short_answer','performance_task')),
  prompt          text not null check (length(trim(prompt)) > 0),
  options         jsonb not null default '[]' check (jsonb_typeof(options) = 'array'),
  correct_answer  text not null default '',
  points          numeric(6,2) not null default 1 check (points >= 0),
  image_url       text,
  rubric_criteria jsonb,
  created_at      timestamptz not null default now()
);

create table public.export_records (
  id               uuid primary key default gen_random_uuid(),
  assessment_id    uuid references public.assessments(id) on delete set null,
  assessment_title text not null,        -- kept even if the assessment is deleted
  format           text not null check (format in ('pptx','pdf','docx')),
  exported_by      uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  exported_at      timestamptz not null default now()
);

-- ============ INDEXES ============
create index on public.assessments (owner_id);
create index on public.assessment_sections (assessment_id);
create index on public.questions (assessment_id);
create index on public.questions (section_id);
create index on public.collaborators (teacher_id);
create index on public.comments (assessment_id);
create index on public.comments (question_id);
create index on public.templates (owner_id);
create index on public.question_bank (author_id);
create index on public.question_bank (subject, grade_level);
create index on public.export_records (exported_by, exported_at desc);
create index on public.export_records (assessment_id);

-- ============ FUNCTIONS & TRIGGERS ============

-- Create a profile automatically when a teacher signs up
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  full_name text := coalesce(nullif(trim(new.raw_user_meta_data->>'name'), ''),
                             split_part(new.email, '@', 1));
begin
  insert into public.profiles (id, name, email, department, school_name, initials)
  values (
    new.id, full_name, new.email,
    coalesce(new.raw_user_meta_data->>'department', 'General'),
    coalesce(new.raw_user_meta_data->>'school_name', ''),
    upper(left(full_name, 1) ||
          case when position(' ' in full_name) > 0
               then left(regexp_replace(full_name, '^.*\s', ''), 1) else '' end)
  );
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function private.handle_new_user();

-- Add the owner to collaborators automatically
create function private.add_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.collaborators (assessment_id, teacher_id, role)
  values (new.id, new.owner_id, 'owner');
  return new;
end $$;

create trigger assessments_add_owner after insert on public.assessments
for each row execute function private.add_owner();

create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger assessments_touch before update on public.assessments
for each row execute function private.touch_updated_at();

-- Permission helpers (security definer avoids recursive RLS)
create function private.can_view(a uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.collaborators
                 where assessment_id = a and teacher_id = auth.uid());
$$;

create function private.can_edit(a uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.collaborators
                 where assessment_id = a and teacher_id = auth.uid()
                   and role in ('owner','editor'));
$$;

create function private.is_owner(a uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.assessments
                 where id = a and owner_id = auth.uid());
$$;

grant usage on schema private to authenticated;
grant execute on all functions in schema private to authenticated;

-- ============ PRIVILEGES ============
-- Logged-out visitors get nothing. Some columns are deliberately not updatable.
revoke all on public.profiles, public.assessments, public.assessment_sections,
  public.questions, public.collaborators, public.comments, public.revisions,
  public.templates, public.question_bank, public.export_records
  from anon, authenticated;

grant select on public.profiles to authenticated;
grant update (name, department, school_name, initials) on public.profiles to authenticated;

grant select, insert, delete on public.assessments to authenticated;
grant update (title, subject, grade_level, section, school_year, term, assessment_type,
  topic, instructions, assessment_date, archived, document_settings,
  presentation_settings) on public.assessments to authenticated;

grant select, insert, update, delete on public.assessment_sections, public.questions,
  public.templates, public.question_bank to authenticated;

grant select, insert, delete on public.collaborators to authenticated;
grant update (role) on public.collaborators to authenticated;

grant select, insert on public.comments to authenticated;
grant update (resolved) on public.comments to authenticated;

grant select, insert on public.revisions, public.export_records to authenticated;

grant all on public.profiles, public.assessments, public.assessment_sections,
  public.questions, public.collaborators, public.comments, public.revisions,
  public.templates, public.question_bank, public.export_records to service_role;

-- ============ ROW LEVEL SECURITY ============
alter table public.profiles            enable row level security;
alter table public.assessments         enable row level security;
alter table public.assessment_sections enable row level security;
alter table public.questions           enable row level security;
alter table public.collaborators       enable row level security;
alter table public.comments            enable row level security;
alter table public.revisions           enable row level security;
alter table public.templates           enable row level security;
alter table public.question_bank       enable row level security;
alter table public.export_records      enable row level security;

create policy "read teachers" on public.profiles for select to authenticated using (true);
create policy "update self" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy "view" on public.assessments for select to authenticated
  using (owner_id = auth.uid() or private.can_view(id));
create policy "create" on public.assessments for insert to authenticated
  with check (owner_id = auth.uid());
create policy "edit" on public.assessments for update to authenticated
  using (private.can_edit(id)) with check (private.can_edit(id));
create policy "owner deletes" on public.assessments for delete to authenticated
  using (owner_id = auth.uid());

create policy "view" on public.assessment_sections for select to authenticated
  using (private.can_view(assessment_id));
create policy "edit" on public.assessment_sections for all to authenticated
  using (private.can_edit(assessment_id)) with check (private.can_edit(assessment_id));

create policy "view" on public.questions for select to authenticated
  using (private.can_view(assessment_id));
create policy "edit" on public.questions for all to authenticated
  using (private.can_edit(assessment_id)) with check (private.can_edit(assessment_id));

create policy "view" on public.collaborators for select to authenticated
  using (private.can_view(assessment_id));
create policy "owner adds" on public.collaborators for insert to authenticated
  with check (private.is_owner(assessment_id) and role <> 'owner');
create policy "owner changes" on public.collaborators for update to authenticated
  using (private.is_owner(assessment_id) and role <> 'owner')
  with check (private.is_owner(assessment_id) and role <> 'owner');
create policy "owner removes" on public.collaborators for delete to authenticated
  using (private.is_owner(assessment_id) and role <> 'owner');

create policy "view" on public.comments for select to authenticated
  using (private.can_view(assessment_id));
create policy "add" on public.comments for insert to authenticated
  with check (private.can_view(assessment_id) and author_id = auth.uid());
create policy "resolve" on public.comments for update to authenticated
  using (private.can_view(assessment_id)) with check (private.can_view(assessment_id));

create policy "view" on public.revisions for select to authenticated
  using (private.can_view(assessment_id));
create policy "add" on public.revisions for insert to authenticated
  with check (private.can_edit(assessment_id) and author_id = auth.uid());

-- Templates and question bank are shared with all signed-in teachers (as in the app now)
create policy "read" on public.templates for select to authenticated using (true);
create policy "add own" on public.templates for insert to authenticated
  with check (owner_id = auth.uid() and not is_system);
create policy "update own" on public.templates for update to authenticated
  using (owner_id = auth.uid() and not is_system)
  with check (owner_id = auth.uid() and not is_system);
create policy "delete own" on public.templates for delete to authenticated
  using (owner_id = auth.uid() and not is_system);

create policy "read" on public.question_bank for select to authenticated using (true);
create policy "add own" on public.question_bank for insert to authenticated
  with check (author_id = auth.uid());
create policy "update own" on public.question_bank for update to authenticated
  using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy "delete own" on public.question_bank for delete to authenticated
  using (author_id = auth.uid());

create policy "read own" on public.export_records for select to authenticated
  using (exported_by = auth.uid());
create policy "add own" on public.export_records for insert to authenticated
  with check (exported_by = auth.uid()
              and (assessment_id is null or private.can_view(assessment_id)));

-- ============ STORAGE (question images and school logos) ============
-- Upload path: <user id>/<file name>
insert into storage.buckets (id, name, public)
values ('assessment-images', 'assessment-images', false)
on conflict (id) do nothing;

create policy "teachers read images" on storage.objects for select to authenticated
  using (bucket_id = 'assessment-images');
create policy "upload own images" on storage.objects for insert to authenticated
  with check (bucket_id = 'assessment-images'
              and (storage.foldername(name))[1] = auth.uid()::text);
create policy "delete own images" on storage.objects for delete to authenticated
  using (bucket_id = 'assessment-images'
         and (storage.foldername(name))[1] = auth.uid()::text);
