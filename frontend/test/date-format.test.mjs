import assert from "node:assert/strict";
import fs from "node:fs";
import Module, { createRequire } from "node:module";
import path from "node:path";
import ts from "typescript";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const modulePath = path.join(root, "lib", "date-format.ts");
const dateFormatModule = new Module(modulePath);
dateFormatModule.filename = modulePath;
dateFormatModule.paths = Module._nodeModulePaths(path.dirname(modulePath));
dateFormatModule._compile(ts.transpileModule(fs.readFileSync(modulePath, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, modulePath);
const { clinicDateTime, compareClinicWallTime, formatClinicWallTime, formatDateOnly, formatInstantDateTime, isClinicWallTimeAfter } = dateFormatModule.exports;

describe("clinic timezone date formatting", () => {
  it("keeps date-only values unchanged across browser timezone settings", () => {
    const originalTimeZone = process.env.TZ;
    try {
      process.env.TZ = "Pacific/Honolulu";
      assert.equal(formatDateOnly("2026-01-02"), "2 Jan 2026");
      process.env.TZ = "Pacific/Kiritimati";
      assert.equal(formatDateOnly("2026-01-02"), "2 Jan 2026");
    } finally {
      if (originalTimeZone === undefined) delete process.env.TZ;
      else process.env.TZ = originalTimeZone;
    }
  });

  it("keeps appointment wall times unchanged and compares against Riyadh local time", () => {
    const originalTimeZone = process.env.TZ;
    try {
      process.env.TZ = "America/Los_Angeles";
      assert.equal(formatClinicWallTime("09:05:00"), "9:05 AM");
      assert.equal(clinicDateTime(Date.parse("2026-01-01T20:59:59.000Z")).date, "2026-01-01");
      assert.equal(isClinicWallTimeAfter("2026-01-02", "00:00:00", Date.parse("2026-01-01T20:59:59.000Z")), true);
      assert.equal(compareClinicWallTime("2026-01-02", "00:00:00", Date.parse("2026-01-01T21:00:00.000Z")), 0);
      assert.equal(isClinicWallTimeAfter("2026-01-01", "23:59:00", Date.parse("2026-01-01T21:00:00.000Z")), false);
      process.env.TZ = "Asia/Tokyo";
      assert.equal(formatClinicWallTime("09:05:00"), "9:05 AM");
      assert.equal(isClinicWallTimeAfter("2026-01-02", "00:00:00", Date.parse("2026-01-01T20:59:59.000Z")), true);
    } finally {
      if (originalTimeZone === undefined) delete process.env.TZ;
      else process.env.TZ = originalTimeZone;
    }
  });

  it("formats actual timestamp instants explicitly in Asia/Riyadh by default", () => {
    assert.equal(formatInstantDateTime(new Date("2026-11-01T07:00:00.000Z")), "1 Nov 2026 · 10:00 am");
  });
});
