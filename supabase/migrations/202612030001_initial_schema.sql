-- ClassPulse: apply with `supabase db push` or paste into Supabase SQL editor.
create extension if not exists pgcrypto;

create type public.app_role as enum ('teacher','admin');
create type public.plan_tier as enum ('free','pro','school');
create type public.session_status as enum ('draft','completed');
create type public.attendance_status as enum ('present','absent','late','excused');
create type public.behavior_category as enum ('positive','negative','neutral');

create table public.organizations (
  id uuid primary key default gen_random_uuid(), name text not null,
  created_at timestamptz not null default now()
);
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '', role public.app_role not null default 'teacher',
  preferred_locale text not null default 'en' check (preferred_locale in ('ar','en')),
  school_name text, organization_id uuid references public.organizations(id) on delete set null,
  plan_tier public.plan_tier not null default 'free', created_at timestamptz not null default now()
);
create table public.classes (
  id uuid primary key default gen_random_uuid(), teacher_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 120), subject text not null default '',
  grade_level text not null default '', academic_year text not null default '', schedule_label text not null default '',
  archived_at timestamptz, created_at timestamptz not null default now()
);
create table public.students (
  id uuid primary key default gen_random_uuid(), class_id uuid not null references public.classes(id) on delete cascade,
  full_name text not null check (length(trim(full_name)) between 1 and 160), student_code text,
  parent_contact text, seat_row integer check (seat_row is null or seat_row > 0),
  seat_col integer check (seat_col is null or seat_col > 0), created_at timestamptz not null default now(),
  unique (class_id, student_code)
);
create table public.sessions (
  id uuid primary key default gen_random_uuid(), class_id uuid not null references public.classes(id) on delete cascade,
  session_date date not null default current_date, topic text not null default '', notes text not null default '',
  status public.session_status not null default 'draft', created_at timestamptz not null default now(),
  unique(class_id, session_date, topic)
);
create table public.attendance_logs (
  id uuid primary key default gen_random_uuid(), session_id uuid not null references public.sessions(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  status public.attendance_status not null default 'present', late_minutes integer check(late_minutes is null or late_minutes >= 0),
  updated_at timestamptz not null default now(), unique(session_id, student_id)
);
create table public.behavior_tags (
  id uuid primary key default gen_random_uuid(), teacher_id uuid not null references public.profiles(id) on delete cascade,
  label_ar text not null, label_en text not null, category public.behavior_category not null default 'neutral',
  color_hex text not null default '#7C76DD' check(color_hex ~ '^#[0-9A-Fa-f]{6}$'), icon_name text not null default 'sparkles',
  created_at timestamptz not null default now(), unique(teacher_id,label_en)
);
create table public.student_notes (
  id uuid primary key default gen_random_uuid(), session_id uuid not null references public.sessions(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  tag_id uuid references public.behavior_tags(id) on delete set null,
  custom_note text check(custom_note is null or length(custom_note)<=4000), created_at timestamptz not null default now()
);

create index classes_teacher_created_idx on public.classes(teacher_id,created_at desc) where archived_at is null;
create index students_class_name_idx on public.students(class_id,full_name);
create index sessions_class_date_idx on public.sessions(class_id,session_date desc);
create index attendance_session_status_idx on public.attendance_logs(session_id,status);
create index attendance_student_idx on public.attendance_logs(student_id,updated_at desc);
create index notes_student_created_idx on public.student_notes(student_id,created_at desc);
create index tags_teacher_category_idx on public.behavior_tags(teacher_id,category);

create function public.set_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
create trigger attendance_logs_updated_at before update on public.attendance_logs
for each row execute function public.set_updated_at();

-- Resolve ownership through the class/session relationships. Admins can read
-- rows only when both profiles have the same explicitly assigned organization.
create function public.can_access_teacher(target_teacher uuid, allow_org_admin boolean default true)
returns boolean language sql stable security definer set search_path = '' as $$
 select target_teacher = (select auth.uid()) or (
   allow_org_admin and exists (
    select 1 from public.profiles viewer join public.profiles owner
      on viewer.organization_id = owner.organization_id
    where viewer.id = (select auth.uid()) and viewer.role = 'admin'
      and viewer.organization_id is not null and owner.id = target_teacher
   )
 )
$$;
create function public.owns_class(target_class uuid, allow_org_admin boolean default true)
returns boolean language sql stable security definer set search_path = '' as $$
 select exists(select 1 from public.classes c where c.id=target_class and public.can_access_teacher(c.teacher_id,allow_org_admin))
$$;
create function public.owns_student(target_student uuid, allow_org_admin boolean default true)
returns boolean language sql stable security definer set search_path = '' as $$
 select exists(select 1 from public.students s join public.classes c on c.id=s.class_id where s.id=target_student and public.can_access_teacher(c.teacher_id,allow_org_admin))
$$;
create function public.owns_session(target_session uuid, allow_org_admin boolean default true)
returns boolean language sql stable security definer set search_path = '' as $$
 select exists(select 1 from public.sessions s join public.classes c on c.id=s.class_id where s.id=target_session and public.can_access_teacher(c.teacher_id,allow_org_admin))
$$;
create function public.can_read_profile(target_profile uuid)
returns boolean language sql stable security definer set search_path = '' as $$
 select target_profile = (select auth.uid()) or exists (
   select 1 from public.profiles viewer join public.profiles owner on viewer.organization_id=owner.organization_id
   where viewer.id=(select auth.uid()) and viewer.role='admin' and viewer.organization_id is not null and owner.id=target_profile
 )
$$;
revoke all on function public.can_access_teacher(uuid,boolean) from public;
revoke all on function public.owns_class(uuid,boolean) from public;
revoke all on function public.owns_student(uuid,boolean) from public;
revoke all on function public.owns_session(uuid,boolean) from public;
revoke all on function public.can_read_profile(uuid) from public;
grant execute on function public.can_access_teacher(uuid,boolean) to authenticated;
grant execute on function public.owns_class(uuid,boolean) to authenticated;
grant execute on function public.owns_student(uuid,boolean) to authenticated;
grant execute on function public.owns_session(uuid,boolean) to authenticated;
grant execute on function public.can_read_profile(uuid) to authenticated;

alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.classes enable row level security;
alter table public.students enable row level security;
alter table public.sessions enable row level security;
alter table public.attendance_logs enable row level security;
alter table public.behavior_tags enable row level security;
alter table public.student_notes enable row level security;

create policy "Members read assigned organization" on public.organizations for select to authenticated
 using (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.organization_id=id));
create policy "Users read own profile; org admins read member profiles" on public.profiles for select to authenticated
 using (public.can_read_profile(id));
create policy "Users update safe profile fields" on public.profiles for update to authenticated
 using(id=(select auth.uid())) with check(id=(select auth.uid()));
create policy "Users create own teacher profile" on public.profiles for insert to authenticated with check(id=(select auth.uid()) and role='teacher' and plan_tier='free' and organization_id is null);
create policy "Teacher or org admin reads classes" on public.classes for select to authenticated using (public.can_access_teacher(teacher_id,true));
create policy "Teacher manages own classes" on public.classes for all to authenticated using (teacher_id=(select auth.uid())) with check (teacher_id=(select auth.uid()));
create policy "Teacher or org admin reads students" on public.students for select to authenticated using (public.owns_class(class_id,true));
create policy "Teacher manages own students" on public.students for all to authenticated using (public.owns_class(class_id,false)) with check (public.owns_class(class_id,false));
create policy "Teacher or org admin reads sessions" on public.sessions for select to authenticated using (public.owns_class(class_id,true));
create policy "Teacher manages own sessions" on public.sessions for all to authenticated using (public.owns_class(class_id,false)) with check (public.owns_class(class_id,false));
create policy "Teacher or org admin reads attendance" on public.attendance_logs for select to authenticated
 using (public.owns_session(session_id,true) and public.owns_student(student_id,true));
create policy "Teacher manages own attendance" on public.attendance_logs for all to authenticated
 using (public.owns_session(session_id,false) and public.owns_student(student_id,false))
 with check (public.owns_session(session_id,false) and public.owns_student(student_id,false));
create policy "Teacher or org admin reads tags" on public.behavior_tags for select to authenticated using (public.can_access_teacher(teacher_id,true));
create policy "Teacher manages own tags" on public.behavior_tags for all to authenticated using (teacher_id=(select auth.uid())) with check (teacher_id=(select auth.uid()));
create policy "Teacher or org admin reads notes" on public.student_notes for select to authenticated
 using (public.owns_session(session_id,true) and public.owns_student(student_id,true));
create policy "Teacher manages own notes" on public.student_notes for all to authenticated
 using (public.owns_session(session_id,false) and public.owns_student(student_id,false))
 with check (public.owns_session(session_id,false) and public.owns_student(student_id,false) and (tag_id is null or exists(select 1 from public.behavior_tags t where t.id=tag_id and t.teacher_id=(select auth.uid()))));

-- Authenticated application users may use their RLS-guarded tables.
grant usage on schema public to authenticated;
grant select,insert,update,delete on public.classes,public.students,public.sessions,public.attendance_logs,public.behavior_tags,public.student_notes to authenticated;
grant select on public.organizations to authenticated;
grant select,insert on public.profiles to authenticated;
grant update(full_name,preferred_locale,school_name) on public.profiles to authenticated;
