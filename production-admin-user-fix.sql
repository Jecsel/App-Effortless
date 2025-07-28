-- Production Admin User Creation Script
-- Run this directly on the production database to fix 401 login issues

-- First, check if user exists and delete if necessary
DELETE FROM users WHERE username = 'tjecsel3@gmail.com';

-- Create admin user with proper bcrypt hash for password: 123123123
INSERT INTO users (username, password) VALUES 
  ('tjecsel3@gmail.com', '$2b$10$//Aotun5le8NvAyTZFF5l.8v2hncNPK4Fg17dX6GhIvPMe2XFuW26');

-- Verify creation
SELECT id, username, 'password_hidden' as password_status FROM users WHERE username = 'tjecsel3@gmail.com';

-- Check total user count
SELECT COUNT(*) as total_users FROM users;