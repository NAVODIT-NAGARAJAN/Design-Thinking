-- Migration: Add harvest_date, fertilizer_usage, previous_yield to crops table
-- Run this if your crops table already exists and is missing the new columns.
-- PostgreSQL 9.5+: IF NOT EXISTS supported. For older versions, run only the lines that don't error.

ALTER TABLE crops ADD COLUMN IF NOT EXISTS harvest_date TIMESTAMP;
ALTER TABLE crops ADD COLUMN IF NOT EXISTS fertilizer_usage VARCHAR(200);
ALTER TABLE crops ADD COLUMN IF NOT EXISTS previous_yield VARCHAR(100);
