-- NOMAD: Personal Travel Universe
-- PostgreSQL + PostGIS Schema & Row-Level Security Migration

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Enums for data provenance, journey types, and privacy
CREATE TYPE nomad_data_source AS ENUM (
  'google_timeline',
  'manual',
  'csv_import',
  'exif_photo',
  'demo'
);

CREATE TYPE nomad_verification_status AS ENUM (
  'verified',
  'imported',
  'manual',
  'estimated'
);

CREATE TYPE nomad_journey_type AS ENUM (
  'flight',
  'road',
  'rail',
  'sea',
  'other'
);

CREATE TYPE nomad_visibility AS ENUM (
  'private',
  'friends',
  'public'
);

CREATE TYPE nomad_import_status AS ENUM (
  'queued',
  'processing',
  'needs_review',
  'completed',
  'failed'
);

-- 2. Reference Geography Tables
CREATE TABLE IF NOT EXISTS public.countries (
  iso2 CHAR(2) PRIMARY KEY,
  iso3 CHAR(3) UNIQUE NOT NULL,
  name TEXT NOT NULL,
  continent TEXT NOT NULL,
  capital_city_name TEXT,
  land_area_km2 DOUBLE PRECISION NOT NULL CHECK (land_area_km2 >= 0),
  centroid GEOGRAPHY(POINT, 4326),
  geom GEOMETRY(MULTIPOLYGON, 4326)
);

CREATE INDEX IF NOT EXISTS idx_countries_continent ON public.countries (continent);
CREATE INDEX IF NOT EXISTS idx_countries_geom ON public.countries USING GIST (geom);

CREATE TABLE IF NOT EXISTS public.cities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  country_iso2 CHAR(2) NOT NULL REFERENCES public.countries (iso2) ON DELETE CASCADE,
  name TEXT NOT NULL,
  state_province TEXT,
  coords GEOGRAPHY(POINT, 4326) NOT NULL,
  timezone TEXT NOT NULL,
  is_capital BOOLEAN NOT NULL DEFAULT FALSE,
  is_island BOOLEAN NOT NULL DEFAULT FALSE,
  terrain_tags TEXT[] NOT NULL DEFAULT '{}',
  population INTEGER,
  iata_code CHAR(3)
);

CREATE INDEX IF NOT EXISTS idx_cities_country ON public.cities (country_iso2);
CREATE INDEX IF NOT EXISTS idx_cities_coords ON public.cities USING GIST (coords);

-- 3. Core User & Profile Tables
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  auth_provider TEXT NOT NULL DEFAULT 'email',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.user_profiles (
  user_id UUID PRIMARY KEY REFERENCES public.users (id) ON DELETE CASCADE,
  traveler_name TEXT,
  display_name TEXT NOT NULL,
  avatar_url TEXT,
  home_city_id UUID REFERENCES public.cities (id) ON DELETE SET NULL,
  home_coords GEOGRAPHY(POINT, 4326),
  home_mask_radius_km INTEGER NOT NULL DEFAULT 25 CHECK (home_mask_radius_km BETWEEN 5 AND 150),
  explorer_level INTEGER NOT NULL DEFAULT 1,
  explorer_xp INTEGER NOT NULL DEFAULT 0,
  travel_personality TEXT NOT NULL DEFAULT 'Urban Explorer',
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  is_demo_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Social Profile & Privacy Controls (Private by Default)
CREATE TABLE IF NOT EXISTS public.social_profiles (
  user_id UUID PRIMARY KEY REFERENCES public.users (id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL,
  bio TEXT DEFAULT '',
  visibility nomad_visibility NOT NULL DEFAULT 'private',
  show_countries BOOLEAN NOT NULL DEFAULT TRUE,
  show_cities BOOLEAN NOT NULL DEFAULT TRUE,
  show_distances BOOLEAN NOT NULL DEFAULT TRUE,
  show_wrapped BOOLEAN NOT NULL DEFAULT TRUE,
  show_exact_routes BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Travel Destinations, Trips, Journeys, Flights, RoadTrips, Stops
CREATE TABLE IF NOT EXISTS public.destinations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users (id) ON DELETE CASCADE,
  city_id UUID REFERENCES public.cities (id) ON DELETE SET NULL,
  country_iso2 CHAR(2) NOT NULL REFERENCES public.countries (iso2),
  custom_name TEXT NOT NULL,
  state_province TEXT,
  coords GEOGRAPHY(POINT, 4326) NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  is_capital BOOLEAN NOT NULL DEFAULT FALSE,
  is_island BOOLEAN NOT NULL DEFAULT FALSE,
  terrain_tags TEXT[] NOT NULL DEFAULT '{}',
  first_visited_at TIMESTAMPTZ NOT NULL,
  last_visited_at TIMESTAMPTZ NOT NULL,
  visit_count INTEGER NOT NULL DEFAULT 1 CHECK (visit_count >= 1),
  data_source nomad_data_source NOT NULL DEFAULT 'manual',
  data_confidence REAL NOT NULL DEFAULT 1.0 CHECK (data_confidence BETWEEN 0 AND 1),
  verification_status nomad_verification_status NOT NULL DEFAULT 'manual',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_destinations_user ON public.destinations (user_id);
CREATE INDEX IF NOT EXISTS idx_destinations_coords ON public.destinations USING GIST (coords);

CREATE TABLE IF NOT EXISTS public.trips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users (id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_international BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT DEFAULT '',
  privacy_level nomad_visibility NOT NULL DEFAULT 'private',
  data_source nomad_data_source NOT NULL DEFAULT 'manual',
  verification_status nomad_verification_status NOT NULL DEFAULT 'manual',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_trips_user_dates ON public.trips (user_id, start_date DESC);

CREATE TABLE IF NOT EXISTS public.journeys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users (id) ON DELETE CASCADE,
  trip_id UUID REFERENCES public.trips (id) ON DELETE SET NULL,
  journey_type nomad_journey_type NOT NULL,
  origin_dest_id UUID NOT NULL REFERENCES public.destinations (id) ON DELETE CASCADE,
  dest_dest_id UUID NOT NULL REFERENCES public.destinations (id) ON DELETE CASCADE,
  started_at TIMESTAMPTZ NOT NULL,
  ended_at TIMESTAMPTZ,
  distance_km DOUBLE PRECISION NOT NULL CHECK (distance_km >= 0),
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes >= 0),
  is_duration_estimated BOOLEAN NOT NULL DEFAULT FALSE,
  route_geom GEOGRAPHY(LINESTRING, 4326),
  data_source nomad_data_source NOT NULL DEFAULT 'manual',
  data_confidence REAL NOT NULL DEFAULT 1.0 CHECK (data_confidence BETWEEN 0 AND 1),
  verification_status nomad_verification_status NOT NULL DEFAULT 'manual',
  dedup_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_journeys_user_started ON public.journeys (user_id, started_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_journeys_user_dedup ON public.journeys (user_id, dedup_hash) WHERE dedup_hash IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.flights (
  journey_id UUID PRIMARY KEY REFERENCES public.journeys (id) ON DELETE CASCADE,
  airline_code TEXT,
  flight_number TEXT,
  origin_iata CHAR(3),
  dest_iata CHAR(3),
  aircraft_type TEXT,
  cabin_class TEXT,
  is_red_eye BOOLEAN NOT NULL DEFAULT FALSE,
  is_sunrise_arrival BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS public.road_trips (
  journey_id UUID PRIMARY KEY REFERENCES public.journeys (id) ON DELETE CASCADE,
  vehicle_type TEXT DEFAULT 'car',
  polyline_encoded TEXT,
  scenic_tags TEXT[] NOT NULL DEFAULT '{}',
  is_distance_estimated BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS public.travel_stops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  journey_id UUID NOT NULL REFERENCES public.journeys (id) ON DELETE CASCADE,
  destination_id UUID NOT NULL REFERENCES public.destinations (id) ON DELETE CASCADE,
  stop_order INTEGER NOT NULL CHECK (stop_order >= 0),
  arrived_at TIMESTAMPTZ,
  departed_at TIMESTAMPTZ,
  notes TEXT
);

-- 6. Raw Imports, Location Records, Travel Photos
CREATE TABLE IF NOT EXISTS public.import_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users (id) ON DELETE CASCADE,
  source_type nomad_data_source NOT NULL,
  status nomad_import_status NOT NULL DEFAULT 'queued',
  consent_confirmed_at TIMESTAMPTZ NOT NULL,
  records_parsed INTEGER NOT NULL DEFAULT 0,
  duplicates_skipped INTEGER NOT NULL DEFAULT 0,
  conflicts_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.location_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users (id) ON DELETE CASCADE,
  import_job_id UUID REFERENCES public.import_jobs (id) ON DELETE SET NULL,
  coords GEOGRAPHY(POINT, 4326) NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL,
  accuracy_meters REAL,
  source_type nomad_data_source NOT NULL,
  raw_payload JSONB,
  reconciled_journey_id UUID REFERENCES public.journeys (id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_location_records_user_time ON public.location_records (user_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_location_records_coords ON public.location_records USING GIST (coords);

CREATE TABLE IF NOT EXISTS public.travel_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users (id) ON DELETE CASCADE,
  trip_id UUID REFERENCES public.trips (id) ON DELETE SET NULL,
  destination_id UUID REFERENCES public.destinations (id) ON DELETE SET NULL,
  storage_path TEXT NOT NULL,
  taken_at TIMESTAMPTZ,
  exif_coords GEOGRAPHY(POINT, 4326),
  caption TEXT DEFAULT '',
  consent_granted BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tourist_spots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users (id) ON DELETE CASCADE,
  trip_id UUID REFERENCES public.trips (id) ON DELETE SET NULL,
  destination_id UUID NOT NULL REFERENCES public.destinations (id) ON DELETE CASCADE,
  coords GEOGRAPHY(POINT, 4326),
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'landmark',
  visited_at DATE NOT NULL,
  rating SMALLINT CHECK (rating BETWEEN 1 AND 5),
  review_note TEXT NOT NULL DEFAULT '',
  moment_type TEXT NOT NULL DEFAULT 'standard' CHECK (moment_type IN ('standard', 'sunrise', 'sunset', 'night')),
  photo_paths TEXT[] NOT NULL DEFAULT '{}',
  data_source nomad_data_source NOT NULL DEFAULT 'manual',
  verification_status nomad_verification_status NOT NULL DEFAULT 'manual',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_tourist_spots_user_dest ON public.tourist_spots (user_id, destination_id);

-- 7. Gamification, Insights & Social Challenges
CREATE TABLE IF NOT EXISTS public.travel_achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users (id) ON DELETE CASCADE,
  badge_code TEXT NOT NULL,
  unlocked_at TIMESTAMPTZ,
  progress_current DOUBLE PRECISION NOT NULL DEFAULT 0,
  progress_target DOUBLE PRECISION NOT NULL,
  qualified_status TEXT NOT NULL DEFAULT 'includes_estimates',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (user_id, badge_code)
);

CREATE TABLE IF NOT EXISTS public.travel_insights (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users (id) ON DELETE CASCADE,
  scope TEXT NOT NULL,
  scope_period TEXT NOT NULL,
  category TEXT NOT NULL,
  fact_text TEXT NOT NULL,
  metric_value DOUBLE PRECISION,
  is_estimated BOOLEAN NOT NULL DEFAULT FALSE,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.friendships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id UUID NOT NULL REFERENCES public.users (id) ON DELETE CASCADE,
  addressee_id UUID NOT NULL REFERENCES public.users (id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'blocked')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (requester_id <> addressee_id),
  UNIQUE (requester_id, addressee_id)
);

CREATE TABLE IF NOT EXISTS public.travel_challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id UUID NOT NULL REFERENCES public.users (id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  metric_type TEXT NOT NULL,
  target_value DOUBLE PRECISION NOT NULL CHECK (target_value > 0),
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  participant_ids UUID[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at)
);

-- 8. Row-Level Security (RLS)
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.social_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.destinations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.journeys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flights ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.road_trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_stops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.import_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.location_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tourist_spots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_insights ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.friendships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_challenges ENABLE ROW LEVEL SECURITY;

-- Strict owner-only policies for sensitive travel data
CREATE POLICY owner_users ON public.users FOR ALL USING (auth.uid() = id);
CREATE POLICY owner_profiles ON public.user_profiles FOR ALL USING (auth.uid() = user_id);
CREATE POLICY owner_destinations ON public.destinations FOR ALL USING (auth.uid() = user_id);
CREATE POLICY owner_trips ON public.trips FOR ALL USING (auth.uid() = user_id);
CREATE POLICY owner_journeys ON public.journeys FOR ALL USING (auth.uid() = user_id);
CREATE POLICY owner_flights ON public.flights FOR ALL USING (
  EXISTS (SELECT 1 FROM public.journeys j WHERE j.id = journey_id AND j.user_id = auth.uid())
);
CREATE POLICY owner_road_trips ON public.road_trips FOR ALL USING (
  EXISTS (SELECT 1 FROM public.journeys j WHERE j.id = journey_id AND j.user_id = auth.uid())
);
CREATE POLICY owner_travel_stops ON public.travel_stops FOR ALL USING (
  EXISTS (SELECT 1 FROM public.journeys j WHERE j.id = journey_id AND j.user_id = auth.uid())
);
CREATE POLICY owner_import_jobs ON public.import_jobs FOR ALL USING (auth.uid() = user_id);
-- Location records are strictly private, never visible to friends or public
CREATE POLICY owner_location_records ON public.location_records FOR ALL USING (auth.uid() = user_id);
CREATE POLICY owner_travel_photos ON public.travel_photos FOR ALL USING (auth.uid() = user_id);
CREATE POLICY owner_tourist_spots ON public.tourist_spots FOR ALL USING (auth.uid() = user_id);
CREATE POLICY owner_achievements ON public.travel_achievements FOR ALL USING (auth.uid() = user_id);
CREATE POLICY owner_insights ON public.travel_insights FOR ALL USING (auth.uid() = user_id);

-- Social profile visibility policies
CREATE POLICY social_profile_owner ON public.social_profiles FOR ALL USING (auth.uid() = user_id);
CREATE POLICY social_profile_public_read ON public.social_profiles FOR SELECT USING (visibility = 'public');
CREATE POLICY social_profile_friends_read ON public.social_profiles FOR SELECT USING (
  visibility = 'friends' AND EXISTS (
    SELECT 1 FROM public.friendships f
    WHERE f.status = 'accepted'
      AND ((f.requester_id = auth.uid() AND f.addressee_id = user_id)
        OR (f.addressee_id = auth.uid() AND f.requester_id = user_id))
  )
);

CREATE POLICY friendships_participant ON public.friendships FOR ALL
  USING (auth.uid() = requester_id OR auth.uid() = addressee_id);

CREATE POLICY challenges_participant ON public.travel_challenges FOR ALL
  USING (auth.uid() = creator_id OR auth.uid() = ANY(participant_ids));

-- 9. Helper Function: Check if point falls inside user's protected home radius
CREATE OR REPLACE FUNCTION public.is_near_home(p_user_id UUID, p_point GEOGRAPHY)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT COALESCE(
    (
      SELECT ST_DWithin(up.home_coords, p_point, up.home_mask_radius_km * 1000.0)
      FROM public.user_profiles up
      WHERE up.user_id = p_user_id AND up.home_coords IS NOT NULL
    ),
    FALSE
  );
$$;
