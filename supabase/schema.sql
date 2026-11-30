-- CAMPUS PULSE: базовая схема БД. Выполнить в Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 5 and 80),
  description text not null check (char_length(description) between 15 and 600),
  category text not null check (category in ('Образование','Культура','Спорт','Технологии','Развлечения','Другое')),
  starts_at timestamptz not null,
  location text not null check (char_length(location) between 2 and 160),
  cover_style text not null default 'violet' check (cover_style in ('violet','blue','orange','green')),
  created_at timestamptz not null default now()
);

create table if not exists public.event_members (
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

alter table public.events enable row level security;
alter table public.event_members enable row level security;

grant select, insert, update, delete on public.events to authenticated;
grant select, insert, delete on public.event_members to authenticated;
grant select on public.events to anon;
grant select on public.event_members to anon;

-- Гости и авторизованные пользователи видят только опубликованные события.
-- Поле status добавляется миграцией 002; до её применения эта политика заменяется после миграции.
create policy "published events are readable" on public.events
for select to anon, authenticated using (true);

create policy "creator inserts own event" on public.events
for insert to authenticated with check (auth.uid() = creator_id);
create policy "creator updates own event" on public.events
for update to authenticated using (auth.uid() = creator_id) with check (auth.uid() = creator_id);
create policy "creator deletes own event" on public.events
for delete to authenticated using (auth.uid() = creator_id);

create policy "users read own membership" on public.event_members
for select to authenticated using (auth.uid() = user_id);
create policy "user joins as self" on public.event_members
for insert to authenticated with check (auth.uid() = user_id);
create policy "user leaves own membership" on public.event_members
for delete to authenticated using (auth.uid() = user_id);

-- Серверная защита: нельзя записаться на прошедшее мероприятие.
create or replace function public.guard_event_membership()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.events e where e.id = new.event_id and e.starts_at > now()) then
    raise exception 'Нельзя записаться на прошедшее или несуществующее мероприятие';
  end if;
  return new;
end;
$$;
create trigger check_event_membership_before_insert
before insert on public.event_members
for each row execute function public.guard_event_membership();


-- Безопасный агрегированный счётчик: возвращает число, но не раскрывает персональные данные участников.
create or replace function public.get_event_member_count(target_event_id uuid)
returns bigint language sql stable security definer set search_path = public as $$
  select count(*) from public.event_members where event_id = target_event_id;
$$;
grant execute on function public.get_event_member_count(uuid) to anon, authenticated;
