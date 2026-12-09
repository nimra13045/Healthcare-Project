export function calendarWeekday(date: string): string {
  const value = new Date(`${date}T12:00:00Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(value.getTime()) ||
    value.toISOString().slice(0, 10) !== date
  )
    return "";
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    timeZone: "UTC",
  }).format(value);
}
// A working day suggestion, NOT a promise of free capacity. The API checks its slots.
export function nextWorkingDate(
  date: string,
  schedules: { dayOfWeek: string; isAvailable: boolean }[],
  today = pakistanToday(),
): string | null {
  if (!calendarWeekday(date)) return null;
  const base = date < today ? today : date;
  for (let offset = date < today ? 0 : 1; offset <= 7; offset++) {
    const day = new Date(`${base}T12:00:00Z`);
    day.setUTCDate(day.getUTCDate() + offset);
    const candidate = day.toISOString().slice(0, 10);
    if (
      schedules.some(
        (s) => s.isAvailable && s.dayOfWeek === calendarWeekday(candidate),
      )
    )
      return candidate;
  }
  return null;
}
export function pakistanToday(now = new Date()): string {
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  return ["year", "month", "day"]
    .map((key) => p.find((part) => part.type === key)!.value)
    .join("-");
}
export function appointmentInstant(date: string, time: string | null): number {
  const match =
    time &&
    /^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i.exec(time.split(/[-–]/)[0].trim());
  if (!match) return NaN;
  let hour = Number(match[1]);
  if (Number(match[2]) > 59 || (match[3] ? hour < 1 || hour > 12 : hour > 23))
    return NaN;
  if (match[3]) hour = (hour % 12) + (match[3].toUpperCase() === "PM" ? 12 : 0);
  const normalized = String(hour).padStart(2, "0") + ":" + match[2];
  return new Date(`${date.slice(0, 10)}T${normalized}:00+05:00`).getTime();
}
export function safeConsultationLink(value?: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}
