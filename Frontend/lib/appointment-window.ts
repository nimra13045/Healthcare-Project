export function parseAppointmentStartMs(dateStr?: string | null, slotTime?: string | null): number | null {
  const ymd = String(dateStr || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;

  const rawTime = String(slotTime || "").trim();
  let hours = 0;
  let minutes = 0;
  const ampmMatch = rawTime.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  const h24Match = rawTime.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (ampmMatch) {
    hours = Number(ampmMatch[1]);
    minutes = Number(ampmMatch[2]);
    const meridiem = ampmMatch[3].toUpperCase();
    if (meridiem === "PM" && hours < 12) hours += 12;
    if (meridiem === "AM" && hours === 12) hours = 0;
  } else if (h24Match) {
    hours = Number(h24Match[1]);
    minutes = Number(h24Match[2]);
  } else {
    return null;
  }

  const hh = String(hours).padStart(2, "0");
  const mm = String(minutes).padStart(2, "0");
  const parsed = new Date(`${ymd}T${hh}:${mm}:00+05:00`).getTime();
  return Number.isFinite(parsed) ? parsed : null;
}

export function getVideoCallWindowState(
  dateStr?: string | null,
  slotTime?: string | null,
  nowMs: number = Date.now(),
) {
  const ymd = String(dateStr || "").slice(0, 10);
  const timeDisplay = String(slotTime || "Scheduled").trim();
  const startMs = parseAppointmentStartMs(dateStr, slotTime);
  if (startMs == null) {
    return {
      isWithinWindow: false,
      isWithin30Mins: false,
      isExpired: false,
      label: `Available 10 mins before slot · ${ymd} ${timeDisplay}`,
    };
  }

  const openAt = startMs - 10 * 60_000;
  const closeAt = startMs + 45 * 60_000;
  const notifyAt = startMs - 30 * 60_000;

  const isWithinWindow = nowMs >= openAt && nowMs <= closeAt;
  const isWithin30Mins = nowMs >= notifyAt && nowMs <= closeAt;
  const isExpired = nowMs > closeAt;

  return {
    isWithinWindow,
    isWithin30Mins,
    isExpired,
    label: isExpired
      ? "Consultation Window Ended"
      : `Available 10 mins before slot · ${ymd} ${timeDisplay}`,
  };
}
