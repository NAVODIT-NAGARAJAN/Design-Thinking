-- Migration: Add organic_carbon to soil_health table

ALTER TABLE soil_health ADD COLUMN IF NOT EXISTS organic_carbon VARCHAR(20);

