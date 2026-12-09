export const ORGANIZATION_CATEGORIES = [
  "Hospital",
  "Clinic",
  "Diagnostic Lab",
  "Pharmacy",
  "Pharmaceutical Company",
  "Other",
];
export function matchesOrganizationCategory(
  actual: string | null | undefined,
  selected: string,
) {
  return (
    !selected ||
    selected === "Any Organization" ||
    (!!actual && actual.trim().toLowerCase() === selected.trim().toLowerCase())
  );
}
