-- SQL script to delete all records from analysis_submissions table
DELETE FROM analysis_submissions;

-- Optional: If you want to reset the auto-increment ID counter (PostgreSQL)
-- ALTER SEQUENCE analysis_submissions_id_seq RESTART WITH 1;

-- Optional: To delete specific records based on criteria
-- DELETE FROM analysis_submissions WHERE created_at < '2024-01-01';

-- Optional: To keep only the most recent N records
-- DELETE FROM analysis_submissions 
-- WHERE id NOT IN (
--   SELECT id FROM analysis_submissions 
--   ORDER BY created_at DESC 
--   LIMIT 100
-- );