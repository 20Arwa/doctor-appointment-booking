const DEFAULT_APPLICATION_TIME_ZONE = "Asia/Riyadh";

function localDateTime(timeZone, instant = new Date()) {
  if (!timeZone) return null;
  try {
    const values = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(instant).filter((part) => part.type !== "literal").map(({ type, value }) => [type, value]));
    return { date: `${values.year}-${values.month}-${values.day}`, time: `${values.hour}:${values.minute}` };
  } catch (_error) {
    return null;
  }
}

function wallTimeToInstant(date, time, timeZone = DEFAULT_APPLICATION_TIME_ZONE) {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date));
  const timeMatch = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(String(time));
  if (!dateMatch || !timeMatch || !timeZone) return null;

  const [, yearText, monthText, dayText] = dateMatch;
  const [, hourText, minuteText, secondText = "00"] = timeMatch;
  const target = [yearText, monthText, dayText, hourText, minuteText, secondText].map(Number);
  const [year, month, day, hour, minute, second] = target;
  const wallUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  const checkDate = new Date(wallUtc);
  if (checkDate.getUTCFullYear() !== year || checkDate.getUTCMonth() !== month - 1
    || checkDate.getUTCDate() !== day || hour > 23 || minute > 59 || second > 59) return null;

  try {
    const formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    let candidate = wallUtc;
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const parts = Object.fromEntries(formatter.formatToParts(new Date(candidate))
        .filter((part) => part.type !== "literal").map(({ type, value }) => [type, Number(value)]));
      const renderedUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
      const next = candidate + (wallUtc - renderedUtc);
      if (next === candidate) break;
      candidate = next;
    }
    const finalParts = Object.fromEntries(formatter.formatToParts(new Date(candidate))
      .filter((part) => part.type !== "literal").map(({ type, value }) => [type, Number(value)]));
    if ([finalParts.year, finalParts.month, finalParts.day, finalParts.hour, finalParts.minute, finalParts.second]
      .some((value, index) => value !== target[index])) return null;
    return new Date(candidate);
  } catch (_error) {
    return null;
  }
}

function slotStartsInFuture(slot, now) {
  return slot.date > now.date || (slot.date === now.date && slot.start_time > now.time);
}

module.exports = { DEFAULT_APPLICATION_TIME_ZONE, localDateTime, slotStartsInFuture, wallTimeToInstant };
