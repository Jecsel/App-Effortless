-- Database Sync Script: Development to Production
-- ================================================
-- Use this script to export development data and import to production
-- Run these queries in the Replit Database Pane

-- STEP 1: EXPORT FROM DEVELOPMENT
-- ================================
-- Run these in Development database to get data

-- Export users (if needed - be careful with passwords)
-- COPY (SELECT * FROM users WHERE role = 'admin') TO '/tmp/users_export.csv' CSV HEADER;

-- Export configuration data
-- Example: Export shared analysis submissions
-- SELECT * FROM shared_analysis_workflow_submissions;

-- Export meeting data (last 30 days as example)
-- SELECT * FROM meetings 
-- WHERE created_at > NOW() - INTERVAL '30 days'
-- ORDER BY created_at DESC;

-- Export related transcripts
-- SELECT t.* FROM transcripts t
-- JOIN meetings m ON t.meeting_id = m.id
-- WHERE m.created_at > NOW() - INTERVAL '30 days';

-- STEP 2: IMPORT TO PRODUCTION
-- =============================
-- IMPORTANT: Always backup production first!

-- Create a backup point (if using Replit's checkpoint feature)
-- Or export production data first:
-- pg_dump production_db > production_backup_$(date +%Y%m%d).sql

-- Clear existing data if doing full replacement (BE VERY CAREFUL!)
-- TRUNCATE TABLE meetings CASCADE;
-- TRUNCATE TABLE transcripts CASCADE;

-- Import the data
-- INSERT INTO meetings (columns...) VALUES ...;
-- INSERT INTO transcripts (columns...) VALUES ...;

-- STEP 3: VERIFY
-- ==============
-- Check data counts match
SELECT 'Development Meetings' as source, COUNT(*) FROM meetings;
-- Compare with production count after import

-- Check relationships are intact
SELECT COUNT(*) as orphaned_transcripts
FROM transcripts t
LEFT JOIN meetings m ON t.meeting_id = m.id
WHERE m.id IS NULL;