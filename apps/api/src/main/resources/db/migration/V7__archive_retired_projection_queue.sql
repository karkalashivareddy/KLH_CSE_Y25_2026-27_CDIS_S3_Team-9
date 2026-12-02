-- Retain historical projection records outside the active application schema.
CREATE SCHEMA IF NOT EXISTS cloudresilience_archive;
ALTER TABLE mongo_shadow_tasks SET SCHEMA cloudresilience_archive;
