-- Seed data for testing the authentication module
-- Run AFTER schema.sql

-- Sample farmers (passwords are bcrypt of "farmer123")
INSERT INTO farmers (full_name, email, phone_number, password_hash, preferred_language, region)
VALUES
  (
    'Ravi Kumar',
    'ravi@example.com',
    '+919876543210',
    '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMeSSi7xvK3G5vFJBcAn8W.Woi',
    'ta',
    'Tamil Nadu'
  ),
  (
    'Anita Devi',
    'anita@example.com',
    '+919123456789',
    '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMeSSi7xvK3G5vFJBcAn8W.Woi',
    'hi',
    'Uttar Pradesh'
  ),
  (
    'Suresh Reddy',
    'suresh@example.com',
    '+919000001111',
    '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMeSSi7xvK3G5vFJBcAn8W.Woi',
    'te',
    'Andhra Pradesh'
  );

-- Sample farms linked to first farmer
INSERT INTO farms (farmer_id, name, location, area_acres, irrigation_type, soil_type)
SELECT id, 'Ravi Farm 1', 'Coimbatore', 5.5, 'Drip', 'Black Cotton'
FROM farmers WHERE email = 'ravi@example.com';
