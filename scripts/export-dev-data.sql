-- Export Development Data Script
-- ================================
-- Run this in the Development database from Replit Database Pane
-- Copy the output to import into Production

-- 1. Export Users (excluding passwords for security)
SELECT 
  'INSERT INTO users (id, username, role) VALUES (' || 
  id || ', ''' || username || ''', ''' || COALESCE(role, 'user') || ''');'
FROM users
WHERE role = 'admin' OR role = 'manager';

-- 2. Export Recent Meetings (last 30 days)
SELECT 
  'INSERT INTO meetings (id, user_id, zoom_meeting_id, title, start_time, duration, status, created_at, source) VALUES (' ||
  id || ', ' || 
  COALESCE(user_id::text, 'NULL') || ', ''' || 
  COALESCE(zoom_meeting_id, '') || ''', ''' || 
  REPLACE(COALESCE(title, ''), '''', '''''') || ''', ''' || 
  start_time || ''', ' || 
  COALESCE(duration::text, 'NULL') || ', ''' || 
  COALESCE(status, '') || ''', ''' || 
  created_at || ''', ''' || 
  COALESCE(source, 'zoom') || ''');'
FROM meetings
WHERE created_at > NOW() - INTERVAL '30 days'
ORDER BY id;

-- 3. Export Transcripts for Recent Meetings
SELECT 
  'INSERT INTO transcripts (id, meeting_id, content, speaker_labels, created_at) VALUES (' ||
  t.id || ', ' || 
  t.meeting_id || ', ''' || 
  REPLACE(SUBSTRING(t.content, 1, 100), '''', '''''') || '...' || ''', ' || 
  CASE WHEN t.speaker_labels IS NULL THEN 'NULL' ELSE '''' || t.speaker_labels::text || '''' END || ', ''' || 
  t.created_at || ''');'
FROM transcripts t
JOIN meetings m ON t.meeting_id = m.id
WHERE m.created_at > NOW() - INTERVAL '30 days'
ORDER BY t.id;

-- 4. Export Shared Analysis Workflow Submissions
SELECT 
  'INSERT INTO shared_analysis_workflow_submissions (id, token, meeting_id, data, created_at, updated_at) VALUES (' ||
  id || ', ''' || 
  token || ''', ' || 
  COALESCE(meeting_id::text, 'NULL') || ', ''' || 
  REPLACE(data::text, '''', '''''') || ''', ''' || 
  created_at || ''', ''' || 
  updated_at || ''');'
FROM shared_analysis_workflow_submissions
WHERE created_at > NOW() - INTERVAL '30 days'
ORDER BY id;