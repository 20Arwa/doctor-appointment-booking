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

const { CLINIC_TIME_ZONE, formatInstantDateTime } = dateFormatModule.exports;

describe("notification timestamp timezone formatting", () => {
  it("uses explicit Riyadh instant formatting in both notification views", () => {
    for (const relativePath of ["components/notification-bell.tsx", "components/in-app-notifications-page.tsx"]) {
      const source = fs.readFileSync(path.join(projectRoot, relativePath), "utf8");
      assert.match(source, /import \{ CLINIC_TIME_ZONE, formatInstantDateTime \} from "@\/lib\/date-format"/);
      assert.match(source, /formatInstantDateTime\(new Date\(item\.created_at\), CLINIC_TIME_ZONE\)/);
      assert.doesNotMatch(source, /new Date\(item\.created_at\)\.toLocaleString\(\)/);
    }
  });

  it("formats the same notification instant identically across browser timezones", () => {
    const originalTimeZone = process.env.TZ;
    try {
      process.env.TZ = "UTC";
      const utcBrowserText = formatInstantDateTime(new Date("2026-11-01T07:00:00.000Z"), CLINIC_TIME_ZONE);
      process.env.TZ = "America/Los_Angeles";
      const westCoastBrowserText = formatInstantDateTime(new Date("2026-11-01T07:00:00.000Z"), CLINIC_TIME_ZONE);

      assert.equal(utcBrowserText, "1 Nov 2026 · 10:00 am");
      assert.equal(westCoastBrowserText, utcBrowserText);
    } finally {
      if (originalTimeZone === undefined) delete process.env.TZ;
      else process.env.TZ = originalTimeZone;
    }
  });
});
