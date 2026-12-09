export const NAV_ITEMS = [
  { label: "Home", href: "/" },
  { label: "Find a Doctor", href: "/finddoctor" },
  { label: "Internships", href: "/internship" },
  { label: "Health Education", href: "/health-education" },
  { label: "Community", href: "/community" },
  { label: "AI Assistant", href: "/AIassistant" },
  { label: "About", href: "/about" },
];
export function isNavigationActive(
  pathname: string | null,
  href: string,
): boolean {
  const path = (pathname || "").replace(/\/+$/, "") || "/";
  if (href === "/") return path === "/";
  if (href === "/internship")
    return ["/internship", "/internships"].some(
      (root) => path === root || path.startsWith(root + "/"),
    );
  if (href === "/finddoctor" && path.startsWith("/doctors/")) return true;
  return path === href || path.startsWith(href + "/");
}
