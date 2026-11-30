-- Миграция 002: добавить статусы, не удаляя существующие события.
alter table public.events
  add column if not exists status text not null default 'published';

alter table public.events
  drop constraint if exists events_status_check;
alter table public.events
  add constraint events_status_check check (status in ('draft','published','cancelled'));

-- Пересоздаём политику чтения: публично доступны только опубликованные события.
drop policy if exists "published events are readable" on public.events;
create policy "published events are readable" on public.events
for select to anon, authenticated
using (status = 'published' or auth.uid() = creator_id);

-- Проверка статуса и времени выполняется в БД, а не только в интерфейсе.
create or replace function public.guard_event_membership()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (
    select 1 from public.events e
    where e.id = new.event_id and e.status = 'published' and e.starts_at > now()
  ) then
    raise exception 'Запись доступна только на опубликованное будущее мероприятие';
  end if;
  return new;
end;
$$;

-- Счётчик участников без выдачи списка user_id клиенту.
drop policy if exists "memberships are readable" on public.event_members;
drop policy if exists "users read own membership" on public.event_members;
create policy "users read own membership" on public.event_members
for select to authenticated using (auth.uid() = user_id);
create or replace function public.get_event_member_count(target_event_id uuid)
returns bigint language sql stable security definer set search_path = public as $$
  select count(*) from public.event_members where event_id = target_event_id;
$$;
grant execute on function public.get_event_member_count(uuid) to anon, authenticated;
