export const CLINIC_TIME_ZONE = "Asia/Riyadh";

export function formatDateOnly(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;
  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return value;
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(date);
}

export function dateNavigationTarget(value: string | null, fallback: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || "");
  const candidate = match ? new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))) : null;
  const valid = Boolean(candidate && candidate.getUTCFullYear() === Number(match?.[1]) && candidate.getUTCMonth() === Number(match?.[2]) - 1 && candidate.getUTCDate() === Number(match?.[3]));
  const date = valid ? value! : fallback;
  return { date, month: `${date.slice(0, 7)}-01` };
}

export function formatInstantDate(value: Date, timeZone = CLINIC_TIME_ZONE) {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone }).format(value);
}

export function formatInstantTime(value: Date, timeZone = CLINIC_TIME_ZONE) {
  return new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone }).format(value);
}

export function formatInstantDateTime(value: Date, timeZone = CLINIC_TIME_ZONE) {
  return `${formatInstantDate(value, timeZone)} · ${formatInstantTime(value, timeZone)}`;
}

export function clinicDateTime(value: Date | number = new Date()) {
  const instant = typeof value === "number" ? new Date(value) : value;
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone: CLINIC_TIME_ZONE,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(instant).filter(({ type }) => type !== "literal").map(({ type, value: part }) => [type, part]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}:${parts.second}` };
}

export function formatClinicWallTime(value: string) {
  const match = /^(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/.exec(value);
  if (!match) return value;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return value;
  return `${hour % 12 || 12}:${match[2]} ${hour >= 12 ? "PM" : "AM"}`;
}

export function compareClinicWallTime(date: string, time: string, now: Date | number = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const match = /^(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?$/.exec(time);
  if (!match || Number(match[1]) > 23 || Number(match[2]) > 59 || Number(match[3] || 0) > 59) return null;
  const wallTime = `${match[1]}:${match[2]}:${match[3] || "00"}`;
  const current = clinicDateTime(now);
  const appointmentValue = `${date}T${wallTime}`;
  const currentValue = `${current.date}T${current.time}`;
  return appointmentValue > currentValue ? 1 : appointmentValue < currentValue ? -1 : 0;
}

export function isClinicWallTimeAfter(date: string, time: string, now: Date | number = new Date()) {
  return compareClinicWallTime(date, time, now) === 1;
}
