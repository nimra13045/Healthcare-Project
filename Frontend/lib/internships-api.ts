import { API_URL, apiFetch, ApiError } from "./auth-api";
export type InternshipRecord = {
  id: string;
  title: string;
  companyName: string;
  location: string;
  description: string;
  moderationStatus?: "Draft" | "Pending" | "Approved" | "Rejected";
  revision?: number;
  rejectionReason?: string | null;
  isActive?: boolean;
  feeMode?: string;
  feeAmountPkr?: number;
  stipendType?: string | null;
  stipendAmount?: string | number | null;
  paymentInstructions?: string;
  applicantCount?: number;
  [key: string]: string | number | boolean | null | undefined;
};
export const internshipLabels: Record<string, string> = {
  title: "Title",
  companyName: "Organization",
  organizationCategory: "Organization category",
  department: "Department",
  location: "Location",
  internshipType: "Type",
  description: "Overview",
  responsibilities: "Responsibilities",
  requiredSkills: "Required skills",
  qualifications: "Qualifications",
  eligibleDegree: "Eligible degree",
  eligibleSemester: "Semester / year",
  duration: "Duration",
  hours: "Hours / schedule",
  seats: "Seats",
  startDate: "Start date",
  endDate: "End date",
  applicationDeadline: "Application deadline",
  stipendType: "Stipend",
  stipendAmount: "Monthly stipend (PKR)",
  benefits: "Benefits",
  applicationInstructions: "Application instructions",
};

// Older demo backends do not expose private application-detail routes yet.
// Check their explicit capability before requesting a potentially missing route.
export async function readApplicationDetails<T>(id: string, signal?: AbortSignal): Promise<
  { available: false } | { available: true; downloadsReady: boolean; application: T }
> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))
    throw new Error('Invalid application address.');
  const capabilities = await internshipsRequest<{ applicationDetailsReady?: boolean; detailedApplicationsReady?: boolean }>(
    '/internships/capabilities', { public: true, signal },
  );
  if (capabilities.applicationDetailsReady !== true) return { available: false };
  const application = await internshipsRequest<T>(`/internships/applications/${id}/details`, { signal });
  return { available: true, downloadsReady: capabilities.detailedApplicationsReady === true, application };
}

export async function internshipsRequest<T>(
  path: string,
  options: {
    public?: boolean;
    method?: string;
    body?: unknown;
    signal?: AbortSignal;
  } = {},
): Promise<T> {
  const init: RequestInit = {
    method: options.method || "GET",
    signal: options.signal,
    ...(options.body === undefined
      ? {}
      : typeof FormData !== 'undefined' && options.body instanceof FormData ? { body: options.body } : {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(options.body),
        }),
  };
  let response: Response;
  if (options.public) {
    if (
      !/^\/internships(?:\/capabilities|\/[0-9a-f-]{36})?$/i.test(path) ||
      init.method !== "GET"
    )
      throw new Error("Invalid public internship request.");
    response = await fetch(API_URL + path, {
      ...init,
      cache: "no-store",
      redirect: "error",
      signal: options.signal
        ? AbortSignal.any([options.signal, AbortSignal.timeout(15000)])
        : AbortSignal.timeout(15000),
    });
  } else response = await apiFetch(path, init, typeof FormData !== 'undefined' && options.body instanceof FormData ? 75000 : 15000);
  if (!response.ok) {
    let message = "Unable to load internships. Please retry.";
    try {
      const data = await response.json();
      if (typeof data.message === "string") message = data.message;
    } catch {
      /* No raw response output. */
    }
    throw new ApiError(message, response.status);
  }
  return response.json();
}
