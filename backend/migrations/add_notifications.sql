-- migration: add_notifications.sql
-- Run this script if you already have an existing database.
-- SQLAlchemy's Base.metadata.create_all() will handle this automatically on a fresh database.

-- Add FCM token column to the farmers table
ALTER TABLE farmers ADD COLUMN IF NOT EXISTS fcm_token TEXT;

-- Create the notifications inbox table
CREATE TABLE IF NOT EXISTS notifications (
    id          UUID         NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    farmer_id   UUID         NOT NULL REFERENCES farmers(id) ON DELETE CASCADE,
    type        VARCHAR(50)  NOT NULL,  -- weather_alert | pest_warning | irrigation_reminder | fertilizer_suggestion
    title       VARCHAR(200) NOT NULL,
    body        TEXT         NOT NULL,
    is_read     BOOLEAN      NOT NULL DEFAULT FALSE,
    sent_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ix_notifications_farmer_id ON notifications (farmer_id);
CREATE INDEX IF NOT EXISTS ix_notifications_sent_at   ON notifications (sent_at DESC);
