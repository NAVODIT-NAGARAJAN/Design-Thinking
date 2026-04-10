-- Migration: create weather_records table for storing current + forecast payloads

CREATE TABLE IF NOT EXISTS weather_records (
  id UUID PRIMARY KEY,
  location VARCHAR(200) NOT NULL,
  kind VARCHAR(20) NOT NULL,
  provider VARCHAR(50),
  data TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_weather_records_location ON weather_records (location);
CREATE INDEX IF NOT EXISTS idx_weather_records_created_at ON weather_records (created_at);
CREATE INDEX IF NOT EXISTS idx_weather_records_kind ON weather_records (kind);

