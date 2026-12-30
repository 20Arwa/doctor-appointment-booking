const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const migrationsDirectory = path.join(__dirname, "..", "migrations");
const migrationName = "034_riyadh_schedule_timezone.sql";
const migrationSql = fs.readFileSync(path.join(migrationsDirectory, migrationName), "utf8");

test("Riyadh schedule timezone migration follows the latest migration", () => {
  const migrationFiles = fs.readdirSync(migrationsDirectory).filter((file) => file.endsWith(".sql")).sort();
  assert.equal(migrationFiles.length, 35);
  assert.equal(migrationFiles.at(-1), migrationName);
});

test("updates only the schedule timezone default and legacy Kolkata metadata", () => {
  assert.match(migrationSql, /ALTER TABLE doctor_schedules\s+ALTER COLUMN time_zone SET DEFAULT 'Asia\/Riyadh';/);
  assert.match(migrationSql, /UPDATE doctor_schedules\s+SET time_zone = 'Asia\/Riyadh'\s+WHERE time_zone = 'Asia\/Kolkata';/);
  assert.doesNotMatch(migrationSql, /scheduled_date|scheduled_start_time|scheduled_end_time|availability\s+SET|UPDATE\s+appointments/i);
});
