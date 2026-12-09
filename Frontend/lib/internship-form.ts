export const WORK_ARRANGEMENTS = ["On-site", "Remote", "Hybrid"];
export const COMMITMENTS = ["Full-time", "Part-time"];
export function internshipWorkFields(values: Record<string, string>) {
  const schedule = (values.hours || "").trim();
  return {
    internshipType: values.type || "",
    hours: values.commitment ? `${values.commitment} | ${schedule}` : schedule,
  };
}
export function readInternshipSchedule(hours: string) {
  for (const commitment of COMMITMENTS) {
    const prefix = `${commitment} | `;
    if (hours.startsWith(prefix)) return { commitment, hours: hours.slice(prefix.length) };
    if (hours === `${commitment} |`) return { commitment, hours: "" };
  }
  return { commitment: "", hours };
}
/** Validate populated draft fields without requiring a complete posting. */
export function internshipFieldErrors(values: Record<string, string>) {
  const errors: Record<string, string> = {};
  if (values.commitment && !COMMITMENTS.includes(values.commitment)) errors.commitment = "Choose Full-time or Part-time.";
  if (internshipWorkFields(values).hours.length > 200) errors.hours = "Shorten the schedule; schedule and commitment together must fit within 200 characters.";
  if (values.type && !WORK_ARRANGEMENTS.includes(values.type)) errors.type = "Choose On-site, Remote or Hybrid. Put Part-time / Full-time in Hours / schedule.";
  if (values.seats && (!/^\d+$/.test(values.seats) || Number(values.seats) < 1 || Number(values.seats) > 10000)) errors.seats = "Enter 1–10,000 seats.";
  for (const key of ["startDate", "endDate", "deadline"]) {
    const value = values[key];
    if (!value) continue;
    const date = new Date(value + "T12:00:00Z");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) errors[key] = "Enter a valid date.";
  }
  if (values.startDate && values.endDate && values.endDate < values.startDate) errors.endDate = "End date must not precede start date.";
  if (values.deadline && values.startDate && values.deadline > values.startDate) errors.deadline = "Deadline must be on or before the start date.";
  if (values.stipendType && !["Paid", "Unpaid"].includes(values.stipendType)) errors.stipendType = "Choose Paid or Unpaid.";
  if (values.stipendAmount?.trim()) {
    const amount = Number(values.stipendAmount);
    if (values.stipendType !== "Paid" || !Number.isFinite(amount) || amount <= 0 || amount > 9999999999.99 || Math.abs(amount * 100 - Math.round(amount * 100)) > 0.0001) errors.stipendAmount = "For paid internships, enter a positive amount with at most two decimal places.";
  }
  return errors;
}
