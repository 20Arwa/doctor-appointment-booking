import assert from "node:assert/strict";
import fs from "node:fs";
import Module from "node:module";
import path from "node:path";
import ts from "typescript";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dateFormatPath = path.join(projectRoot, "lib", "date-format.ts");
const dateFormatModule = new Module(dateFormatPath);
dateFormatModule.filename = dateFormatPath;
dateFormatModule.paths = Module._nodeModulePaths(path.dirname(dateFormatPath));
dateFormatModule._compile(ts.transpileModule(fs.readFileSync(dateFormatPath, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, dateFormatPath);
const { isClinicWallTimeAfter } = dateFormatModule.exports;

describe("doctor appointment end-time boundary", () => {
  it("keeps an in-progress appointment scheduled and hides completion until its end", () => {
    const page = fs.readFileSync(path.join(projectRoot, "components", "doctor-appointments-page.tsx"), "utf8");
    const now = Date.parse("2026-11-01T07:15:00.000Z"); // 10:15 Riyadh time.
    const date = "2026-11-01";

    assert.equal(isClinicWallTimeAfter(date, "10:00:00", now), false);
    assert.equal(isClinicWallTimeAfter(date, "10:30:00", now), true);
    assert.match(page, /function appointmentIsAfterNow\(appointment: Pick<PatientAppointment, "date" \| "end_time">, now: number\)/);
    assert.match(page, /return isClinicWallTimeAfter\(appointment\.date, appointment\.end_time, now\)/);
    assert.match(page, /const scheduled = appointments\.filter\([\s\S]*?return appointmentIsAfterNow\(appointment, now\)/);
    assert.match(page, /const past = appointments\.filter\([\s\S]*?\|\| !appointmentIsAfterNow\(appointment, now\)/);
    assert.match(page, /hidden=\{appointmentIsAfterNow\(appointment, now\)\}/);
  });
});
