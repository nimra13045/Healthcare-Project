import type { InternshipRecord } from "./internships-api";
import { matchesOrganizationCategory } from './organization-category';

const text = (value: unknown) =>
  typeof value === "string" ? value.trim() : "";
export function portalToday(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  return ["year", "month", "day"]
    .map((key) => parts.find((p) => p.type === key)!.value)
    .join("-");
}
// Only call with the moderated public API response, never organization/admin lists.
// The backend remains authoritative; these checks also reject stale or malformed cards.
export function portalInternships(
  rows: InternshipRecord[],
  today = portalToday(),
) {
  return rows
    .filter((row) => {
      const deadline = text(row.applicationDeadline);
      const date = new Date(deadline + "T12:00:00Z");
      return (
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          row.id,
        ) &&
        text(row.title) &&
        /^\d{4}-\d{2}-\d{2}$/.test(deadline) &&
        Number.isFinite(date.getTime()) &&
        date.toISOString().slice(0, 10) === deadline &&
        deadline >= today &&
        (row.moderationStatus === undefined ||
          row.moderationStatus === "Approved") &&
        row.isActive !== false
      );
    })
    .map((row) => ({
      id: row.id,
      title: row.title,
      organization: text(row.companyName) || "Organization not provided",
      organizationId: text(row.organizationId) || null,
      organizationRating: typeof row.organizationRating === "number" ? row.organizationRating : null,
      organizationReviewCount: typeof row.organizationReviewCount === "number" ? row.organizationReviewCount : 0,
      organizationCategory: text(row.organizationCategory) || null,
      field: text(row.department),
      badge: text(row.department) || "Healthcare internship",
      location: text(row.location) || "Location not provided",
      type: text(row.internshipType) || "Type not provided",
      deadline: text(row.applicationDeadline),
      eligibility:
        [text(row.eligibleDegree), text(row.eligibleSemester)]
          .filter(Boolean)
          .join(" · ") || "Eligibility not provided",
    }));
}
export type PortalInternship = ReturnType<typeof portalInternships>[number];
const normalize = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
export const HEALTHCARE_FIELDS = [
  "MBBS",
  "BDS",
  "DPT",
  "Pharm-D",
  "Nursing",
  "Psychology",
  "Clinical Psychology",
  "Medical Laboratory Technology",
  "Radiology/Medical Imaging",
  "Nutrition & Dietetics",
  "Public Health",
  "Biotechnology",
  "Occupational Therapy",
  "Speech & Language Therapy",
  "Optometry",
  "Dental Hygiene",
  "Health Informatics",
  "Biomedical Engineering",
  "Emergency Medical Services",
  "Operation Theatre Technology",
  "Respiratory Therapy",
].sort((a, b) => a.localeCompare(b));
const fieldAliases: Record<string, string> = {
  medicine: "MBBS",
  "general medicine": "MBBS",
  dentistry: "BDS",
  "dental surgery": "BDS",
  physiotherapy: "DPT",
  "physical therapy": "DPT",
  "doctor of physical therapy": "DPT",
  pharmacy: "Pharm-D",
  pharmd: "Pharm-D",
  "doctor of pharmacy": "Pharm-D",
  "bs nursing": "Nursing",
  "bsc nursing": "Nursing",
  nursing: "Nursing",
  mlt: "Medical Laboratory Technology",
  "medical lab technology": "Medical Laboratory Technology",
  "medical technology": "Medical Laboratory Technology",
  radiology: "Radiology/Medical Imaging",
  "medical imaging": "Radiology/Medical Imaging",
  nutrition: "Nutrition & Dietetics",
  dietetics: "Nutrition & Dietetics",
  "nutrition and dietetics": "Nutrition & Dietetics",
};
export function canonicalField(value: string): string {
  const clean = normalize(value);
  return (
    fieldAliases[clean] ||
    HEALTHCARE_FIELDS.find((v) => normalize(v) === clean) ||
    value.trim()
  );
}
export function canonicalInternshipType(value: string): string {
  const clean = normalize(value);
  if (["on site", "onsite", "in person"].includes(clean)) return "On-site";
  return clean === "remote"
    ? "Remote"
    : clean === "hybrid"
      ? "Hybrid"
      : value.trim();
}
export function filterPortalInternships<T extends PortalInternship>(
  rows: T[],
  field: string,
  city: string,
  type: string,
  organization: string,
  search = "",
  organizationCategory = "",
) {
  const term = normalize(search);
  return rows.filter(
    (row) =>
      matchesOrganizationCategory(row.organizationCategory, organizationCategory) &&
      (field === "All Fields" ||
        normalize(canonicalField(row.field)) ===
          normalize(canonicalField(field))) &&
      (city === "All Cities" ||
        ` ${normalize(row.location)} `.includes(` ${normalize(city)} `)) &&
      (type === "All Types" ||
        normalize(canonicalInternshipType(row.type)) ===
          normalize(canonicalInternshipType(type))) &&
      (["Any Organization", "All Organizations"].includes(organization) ||
        normalize(row.organization) === normalize(organization)) &&
      (!term ||
        normalize(`${row.title} ${row.organization} ${row.location}`).includes(
          term,
        )),
  );
}
export function portalOptions(values: string[]) {
  const unique = new Map<string, string>();
  for (const value of values)
    if (value.trim() && !unique.has(normalize(value)))
      unique.set(normalize(value), value.trim());
  return [...unique.values()].sort((a, b) => a.localeCompare(b));
}
