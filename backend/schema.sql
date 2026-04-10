-- ============================================================
-- Crop Yield Prediction Platform — PostgreSQL Schema
-- Auth Module: farmers + auth_tokens
-- ============================================================

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Language preference enum
DO $$ BEGIN
    CREATE TYPE language_enum AS ENUM ('en', 'ta', 'hi', 'te');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;


-- ─── farmers ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS farmers (
    id                  UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name           VARCHAR(120)    NOT NULL,
    email               VARCHAR(200)    UNIQUE,
    phone_number        VARCHAR(15)     UNIQUE,
    password_hash       TEXT            NOT NULL,
    preferred_language  language_enum   NOT NULL DEFAULT 'en',
    region              VARCHAR(100),
    profile_photo_url   TEXT,
    is_active           BOOLEAN         NOT NULL DEFAULT TRUE,
    created_at          TIMESTAMP       NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMP       NOT NULL DEFAULT NOW(),

    -- Enforce at least one of email or phone
    CONSTRAINT contact_required CHECK (email IS NOT NULL OR phone_number IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_farmers_email  ON farmers(email);
CREATE INDEX IF NOT EXISTS idx_farmers_phone  ON farmers(phone_number);


-- ─── auth_tokens (refresh token store) ───────────────────────
CREATE TABLE IF NOT EXISTS auth_tokens (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    farmer_id       UUID        NOT NULL REFERENCES farmers(id) ON DELETE CASCADE,
    refresh_token   TEXT        NOT NULL,
    expires_at      TIMESTAMP   NOT NULL,
    revoked         BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMP   NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auth_tokens_farmer ON auth_tokens(farmer_id);


-- ─── Auto-update updated_at trigger ──────────────────────────
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS farmers_updated_at ON farmers;
CREATE TRIGGER farmers_updated_at
    BEFORE UPDATE ON farmers
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();


-- ─── farms ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS farms (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    farmer_id       UUID        NOT NULL REFERENCES farmers(id) ON DELETE CASCADE,
    name            VARCHAR(120) NOT NULL,
    location        VARCHAR(200),
    area_acres      NUMERIC(10,2),
    irrigation_type VARCHAR(60),
    soil_type       VARCHAR(60),
    created_at      TIMESTAMP   NOT NULL DEFAULT NOW()
);
