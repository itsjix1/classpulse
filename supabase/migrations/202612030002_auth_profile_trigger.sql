-- Automatically create the least-privileged teacher profile on Auth signup.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id,full_name,role,preferred_locale,school_name,plan_tier)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'),''),split_part(new.email,'@',1)),
    'teacher',
    case when new.raw_user_meta_data ->> 'preferred_locale' = 'ar' then 'ar' else 'en' end,
    nullif(trim(new.raw_user_meta_data ->> 'school_name'),''),
    'free'
  ) on conflict(id) do nothing;
  return new;
end;
$$;
revoke all on function public.handle_new_user() from public;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();
