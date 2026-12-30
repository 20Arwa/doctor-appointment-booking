ALTER TABLE doctor_schedules
  ALTER COLUMN time_zone SET DEFAULT 'Asia/Riyadh';

UPDATE doctor_schedules
SET time_zone = 'Asia/Riyadh'
WHERE time_zone = 'Asia/Kolkata';
