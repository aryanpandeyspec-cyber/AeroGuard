GGgvGVvbh-- ==============================================================================
-- AEROGUARD — Initial Normalized PostgreSQL Schema + Supabase RLS
-- Covers all 21 core domain tables with strict household isolation.
-- ==============================================================================

create extension if not exists "pgcrypto";

-- 1. users (mirrors auth.users profile metadata)
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  display_name text not null,
  preferred_explanation_style text not null default 'simple' check (preferred_explanation_style in ('simple', 'detailed', 'child')),
  preferred_locale text not null default 'en',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. households
create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_by uuid not null references public.users(id) on delete cascade,
  invite_code text not null unique,
  pollution_event_acknowledged_at timestamptz,
  recommendation_states jsonb not null default '{}'::jsonb,
  readiness_completed_keys text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. household_memberships
create table if not exists public.household_memberships (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  role text not null check (role in ('guardian', 'member')),
  joined_at timestamptz not null default now(),
  unique (household_id, user_id)
);

-- 4. family_members
create table if not exists public.family_members (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  linked_user_id uuid references public.users(id) on delete set null,
  name text not null,
  age_group text not null check (age_group in ('child', 'teen', 'adult', 'older_adult')),
  role text not null check (role in ('guardian', 'member')),
  managed_by_guardian boolean not null default false,
  daily_activities text[] not null default '{}',
  outdoor_exposure text not null default 'moderate' check (outdoor_exposure in ('low', 'moderate', 'high')),
  sensitivities text[] not null default '{}',
  notification_enabled boolean not null default true,
  notification_channel text not null default 'in_app' check (notification_channel in ('in_app', 'digest', 'muted')),
  avatar_color text not null default '#DDF3E5',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. locations
create table if not exists public.locations (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  label text not null,
  city text not null,
  region text,
  country_code text not null,
  latitude double precision not null,
  longitude double precision not null,
  aqi_standard text not null check (aqi_standard in ('US_EPA', 'INDIA_CPCB', 'EU_EAQI')),
  is_primary boolean not null default true,
  created_at timestamptz not null default now()
);

-- 6. provider_metadata
create table if not exists public.provider_metadata (
  id text primary key,
  name text not null,
  provider_type text not null check (provider_type in ('station', 'model', 'routing', 'geocoding')),
  attribution text not null,
  license text,
  docs_url text,
  updated_at timestamptz not null default now()
);

-- 7. monitoring_stations
create table if not exists public.monitoring_stations (
  id text primary key,
  provider_id text not null references public.provider_metadata(id),
  name text not null,
  city text,
  country_code text,
  latitude double precision not null,
  longitude double precision not null,
  parameters text[] not null default '{}',
  last_seen_at timestamptz,
  created_at timestamptz not null default now()
);

-- 8. air_readings (raw pollutant observations / modelled current values separated from derived AQI)
create table if not exists public.air_readings (
  id uuid primary key default gen_random_uuid(),
  location_id uuid references public.locations(id) on delete cascade,
  provider_id text not null references public.provider_metadata(id),
  station_id text references public.monitoring_stations(id),
  observation_type text not null check (observation_type in ('observed_station', 'modelled_estimate')),
  measured_at timestamptz not null,
  fetched_at timestamptz not null default now(),
  distance_km double precision,
  pm25_ugm3 double precision,
  pm10_ugm3 double precision,
  no2_ugm3 double precision,
  o3_ugm3 double precision,
  co_ugm3 double precision,
  so2_ugm3 double precision,
  derived_aqi integer,
  aqi_standard text check (aqi_standard in ('US_EPA', 'INDIA_CPCB', 'EU_EAQI')),
  aqi_category text,
  dominant_pollutant text,
  confidence text not null check (confidence in ('high', 'medium', 'low')),
  raw_payload jsonb not null default '{}'
);

-- 9. forecasts
create table if not exists public.forecasts (
  id uuid primary key default gen_random_uuid(),
  location_id uuid references public.locations(id) on delete cascade,
  provider_id text not null references public.provider_metadata(id),
  forecast_for timestamptz not null,
  issued_at timestamptz not null default now(),
  pm25_ugm3 double precision,
  pm10_ugm3 double precision,
  no2_ugm3 double precision,
  o3_ugm3 double precision,
  derived_aqi integer,
  aqi_standard text check (aqi_standard in ('US_EPA', 'INDIA_CPCB', 'EU_EAQI')),
  confidence text not null check (confidence in ('medium', 'low'))
);

-- 10. activities (includes recurring routines)
create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  member_id uuid not null references public.family_members(id) on delete cascade,
  title text not null,
  category text not null check (category in ('morning_walk', 'school_commute', 'office_commute', 'outdoor_sports', 'shopping', 'exercise', 'other')),
  scheduled_start text not null, -- HH:MM or ISO
  duration_minutes integer not null default 45,
  is_outdoor boolean not null default true,
  is_recurring boolean not null default false,
  recurrence_days text[] not null default '{}',
  is_enabled boolean not null default true,
  status text not null default 'planned' check (status in ('planned', 'adjusted', 'moved_indoors', 'completed', 'dismissed')),
  suggested_time text,
  suggested_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 11. recommendations
create table if not exists public.recommendations (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  member_id uuid references public.family_members(id) on delete cascade,
  room_id uuid,
  activity_id uuid references public.activities(id) on delete set null,
  category text not null check (category in ('outdoor', 'indoor', 'commute', 'sustainable', 'emergency')),
  priority text not null check (priority in ('urgent', 'high', 'moderate', 'low')),
  title text not null,
  action_summary text not null,
  why_it_matters text not null,
  rule_version text not null,
  status text not null default 'active' check (status in ('active', 'accepted', 'completed', 'dismissed')),
  reassess_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 12. recommendation_evidence
create table if not exists public.recommendation_evidence (
  id uuid primary key default gen_random_uuid(),
  recommendation_id uuid not null references public.recommendations(id) on delete cascade,
  evidence_type text not null check (evidence_type in ('observation', 'forecast', 'profile', 'room_config', 'official_guideline')),
  label text not null,
  value text not null,
  source text not null,
  observed_at timestamptz
);

-- 13. rooms
create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null,
  room_type text not null check (room_type in ('bedroom', 'living_room', 'kitchen', 'childrens_room', 'study_room', 'other')),
  size_sqm integer not null default 18,
  ventilation_type text not null check (ventilation_type in ('natural_windows', 'exhaust_fan', 'mechanical_hvac', 'limited')),
  has_windows boolean not null default true,
  indoor_sources text[] not null default '{}',
  cooking_exposure text not null default 'low' check (cooking_exposure in ('none', 'low', 'moderate', 'high')),
  has_purifier boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 14. indoor_readings (supports future ESP32 PM2.5 sensors + clear distinction from estimates)
create table if not exists public.indoor_readings (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  room_id uuid not null references public.rooms(id) on delete cascade,
  source_kind text not null check (source_kind in ('esp32_sensor', 'manual_sensor', 'user_observation')),
  sensor_device_id text,
  pm25_ugm3 double precision,
  pm10_ugm3 double precision,
  co2_ppm double precision,
  humidity_pct double precision,
  measured_at timestamptz not null default now()
);

-- 15. purifier_devices
create table if not exists public.purifier_devices (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  room_id uuid references public.rooms(id) on delete set null,
  model_name text not null,
  filter_type text not null,
  room_coverage_sqm integer not null default 25,
  installed_at date not null,
  manufacturer_interval_days integer not null,
  notes text,
  created_at timestamptz not null default now()
);

-- 16. maintenance_reminders
create table if not exists public.maintenance_reminders (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  purifier_id uuid not null references public.purifier_devices(id) on delete cascade,
  due_at date not null,
  status text not null default 'upcoming' check (status in ('upcoming', 'due', 'completed')),
  completed_at timestamptz
);

-- 17. chat_sessions
create table if not exists public.chat_sessions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  title text not null default 'Aero Assistant Session',
  explanation_style text not null default 'simple' check (explanation_style in ('simple', 'detailed', 'child')),
  created_at timestamptz not null default now()
);

-- 18. chat_messages
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.chat_sessions(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  structured_payload jsonb,
  created_at timestamptz not null default now()
);

-- 19. action_logs
create table if not exists public.action_logs (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  member_id uuid references public.family_members(id) on delete set null,
  action_kind text not null check (action_kind in ('recommendation_completed', 'activity_modified', 'indoor_improvement', 'sustainable_choice', 'readiness_check')),
  title text not null,
  impact_category text not null check (impact_category in ('personal_protection', 'emissions_reduction')),
  estimated_co2_saved_kg double precision,
  assumptions text,
  logged_at timestamptz not null default now()
);

-- 20. notifications (Family Air Broadcasts & Environmental Alerts)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  sender_name text not null,
  title text not null,
  message text not null,
  kind text not null check (kind in ('broadcast', 'air_alert', 'maintenance')),
  recipient_member_ids uuid[] not null default '{}',
  acknowledged_by uuid[] not null default '{}',
  completed_by uuid[] not null default '{}',
  created_at timestamptz not null default now()
);

-- 21. consent_records
create table if not exists public.consent_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  consent_type text not null check (consent_type in ('household_data', 'child_profile_guardian', 'location_lookup', 'notifications')),
  granted boolean not null,
  granted_at timestamptz not null default now()
);

-- ==============================================================================
-- Indexes
-- ==============================================================================
create index if not exists idx_memberships_user on public.household_memberships(user_id);
create index if not exists idx_family_members_household on public.family_members(household_id);
create index if not exists idx_locations_household on public.locations(household_id);
create index if not exists idx_air_readings_location_time on public.air_readings(location_id, measured_at desc);
create index if not exists idx_forecasts_location_time on public.forecasts(location_id, forecast_for asc);
create index if not exists idx_activities_household on public.activities(household_id);
create index if not exists idx_recommendations_household on public.recommendations(household_id);
create index if not exists idx_rooms_household on public.rooms(household_id);
create index if not exists idx_indoor_readings_room on public.indoor_readings(room_id, measured_at desc);
create index if not exists idx_action_logs_household on public.action_logs(household_id, logged_at desc);
create index if not exists idx_notifications_household on public.notifications(household_id, created_at desc);
create index if not exists idx_activities_member on public.activities(member_id);
create index if not exists idx_purifiers_household on public.purifier_devices(household_id);
create index if not exists idx_chat_sessions_household on public.chat_sessions(household_id);
create index if not exists idx_chat_messages_session on public.chat_messages(session_id, created_at asc);

-- ==============================================================================
-- Helper Function (in private schema) & Row Level Security (RLS)
-- ==============================================================================
create schema if not exists private;

create or replace function private.is_household_member(hid uuid)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1 from public.household_memberships m
    where m.household_id = hid and m.user_id = (select auth.uid())
  );
$$;

revoke all on function private.is_household_member(uuid) from public;
grant usage on schema private to authenticated;
grant execute on function private.is_household_member(uuid) to authenticated;

alter table public.users enable row level security;
alter table public.households enable row level security;
alter table public.household_memberships enable row level security;
alter table public.family_members enable row level security;
alter table public.locations enable row level security;
alter table public.provider_metadata enable row level security;
alter table public.monitoring_stations enable row level security;
alter table public.air_readings enable row level security;
alter table public.forecasts enable row level security;
alter table public.activities enable row level security;
alter table public.recommendations enable row level security;
alter table public.recommendation_evidence enable row level security;
alter table public.rooms enable row level security;
alter table public.indoor_readings enable row level security;
alter table public.purifier_devices enable row level security;
alter table public.maintenance_reminders enable row level security;
alter table public.chat_sessions enable row level security;
alter table public.chat_messages enable row level security;
alter table public.action_logs enable row level security;
alter table public.notifications enable row level security;
alter table public.consent_records enable row level security;

create policy "users_own_profile" on public.users for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "households_member_access" on public.households for select to authenticated
  using (private.is_household_member(id) or created_by = (select auth.uid()));
create policy "households_insert_own" on public.households for insert to authenticated
  with check (created_by = (select auth.uid()));
create policy "households_update_member" on public.households for update to authenticated
  using (private.is_household_member(id)) with check (private.is_household_member(id));
create policy "households_delete_owner" on public.households for delete to authenticated
  using (created_by = (select auth.uid()));
create policy "memberships_member_access" on public.household_memberships for all to authenticated
  using (user_id = (select auth.uid()) or private.is_household_member(household_id))
  with check (user_id = (select auth.uid()) or private.is_household_member(household_id));
create policy "family_members_household_iso" on public.family_members for all to authenticated
  using (private.is_household_member(household_id)) with check (private.is_household_member(household_id));
create policy "locations_household_iso" on public.locations for all to authenticated
  using (private.is_household_member(household_id)) with check (private.is_household_member(household_id));
create policy "provider_metadata_read" on public.provider_metadata for select to authenticated using (true);
create policy "monitoring_stations_read" on public.monitoring_stations for select to authenticated using (true);
create policy "air_readings_household_iso" on public.air_readings for all to authenticated
  using (exists (select 1 from public.locations l where l.id = location_id and private.is_household_member(l.household_id)));
create policy "forecasts_household_iso" on public.forecasts for all to authenticated
  using (exists (select 1 from public.locations l where l.id = location_id and private.is_household_member(l.household_id)));
create policy "activities_household_iso" on public.activities for all to authenticated
  using (private.is_household_member(household_id)) with check (private.is_household_member(household_id));
create policy "recommendations_household_iso" on public.recommendations for all to authenticated
  using (private.is_household_member(household_id)) with check (private.is_household_member(household_id));
create policy "rec_evidence_household_iso" on public.recommendation_evidence for all to authenticated
  using (exists (select 1 from public.recommendations r where r.id = recommendation_id and private.is_household_member(r.household_id)));
create policy "rooms_household_iso" on public.rooms for all to authenticated
  using (private.is_household_member(household_id)) with check (private.is_household_member(household_id));
create policy "indoor_readings_household_iso" on public.indoor_readings for all to authenticated
  using (private.is_household_member(household_id)) with check (private.is_household_member(household_id));
create policy "purifiers_household_iso" on public.purifier_devices for all to authenticated
  using (private.is_household_member(household_id)) with check (private.is_household_member(household_id));
create policy "reminders_household_iso" on public.maintenance_reminders for all to authenticated
  using (private.is_household_member(household_id)) with check (private.is_household_member(household_id));
create policy "chat_sessions_household_iso" on public.chat_sessions for all to authenticated
  using (private.is_household_member(household_id)) with check (private.is_household_member(household_id));
create policy "chat_messages_household_iso" on public.chat_messages for all to authenticated
  using (exists (select 1 from public.chat_sessions s where s.id = session_id and private.is_household_member(s.household_id)));
create policy "action_logs_household_iso" on public.action_logs for all to authenticated
  using (private.is_household_member(household_id)) with check (private.is_household_member(household_id));
create policy "notifications_household_iso" on public.notifications for all to authenticated
  using (private.is_household_member(household_id)) with check (private.is_household_member(household_id));
create policy "consent_records_own" on public.consent_records for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
