-- ============================================================================
-- AlimaCare migration 007: optional doctor room + admin service-role grants
--
-- Additive and idempotent. Run after the shared schema and migrations 001-006
-- (including 005_doctor_shifts and 006_doctor_signup_approval).
--
-- 1. `doctors.room` gives the assignment UI a room to recommend. It is
--    optional: when it is empty the receptionist fills the room manually.
-- 2. The admin panel reads with the service-role key. Migration 005 granted
--    doctor_shifts only to `authenticated`, so the admin's doctor list failed
--    with 42501 (permission denied). Grant the narrow read it needs.
-- ============================================================================

begin;

alter table public.doctors
  add column if not exists room text;

comment on column public.doctors.room
  is 'Optional consultation room shown when this doctor is recommended.';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'doctors_room_length'
  ) then
    alter table public.doctors
      add constraint doctors_room_length
      check (room is null or char_length(btrim(room)) between 1 and 60);
  end if;
end $$;

grant select on table public.doctor_shifts to service_role;

commit;

-- Refresh PostgREST's schema cache so the new column is visible immediately.
notify pgrst, 'reload schema';
