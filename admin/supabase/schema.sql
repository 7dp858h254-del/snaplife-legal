-- SnapLife admin panel: production backend (Supabase). Run in the SQL editor.
-- Principle: the browser is never trusted. Every permission is enforced by RLS.
create table if not exists admin_roles (id text primary key, name text not null, description text, perms text[] not null default '{}', is_system boolean default false);
create table if not exists admin_staff (user_id uuid primary key references auth.users on delete cascade, name text not null, role_id text not null references admin_roles(id), status text not null default 'active' check (status in ('active','disabled')), created_at timestamptz default now());
create table if not exists admin_audit (id bigint generated always as identity primary key, at timestamptz default now(), actor uuid, action text not null, entity text, detail text);
create table if not exists ops_tasks (id uuid primary key default gen_random_uuid(), dept text not null, agent text not null, title text not null, summary text, priority text default 'normal', status text not null default 'pending' check (status in ('pending','approved','rejected','revision')), note text, created_at timestamptz default now(), decided_by uuid, decided_at timestamptz);

-- helper: does the signed-in admin hold a permission?
create or replace function public.has_perm(p text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from admin_staff s join admin_roles r on r.id = s.role_id
                 where s.user_id = auth.uid() and s.status = 'active' and ('*' = any(r.perms) or p = any(r.perms)));
$$;

alter table admin_roles enable row level security; alter table admin_staff enable row level security; alter table admin_audit enable row level security; alter table ops_tasks enable row level security;
create policy roles_read   on admin_roles for select using (has_perm('staff.view'));
create policy roles_write  on admin_roles for all    using (has_perm('roles.manage')) with check (has_perm('roles.manage'));
create policy staff_read   on admin_staff for select using (user_id = auth.uid() or has_perm('staff.view'));
create policy staff_write  on admin_staff for all    using (has_perm('staff.manage')) with check (has_perm('staff.manage'));
create policy audit_read   on admin_audit for select using (has_perm('audit.view'));
create policy audit_insert on admin_audit for insert with check (actor = auth.uid());   -- no update/delete policies: append-only
create policy tasks_read   on ops_tasks   for select using (has_perm('dashboard.view'));
create policy tasks_decide on ops_tasks   for update using (has_perm('announcements.manage')) with check (has_perm('announcements.manage'));
