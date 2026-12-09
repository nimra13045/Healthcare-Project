import { API_URL, apiFetch, ApiError } from "./auth-api";

export type Schedule = {
  id: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  isAvailable: boolean;
};
export type DoctorProfile = {
  id: string;
  email: string;
  name: string | null;
  qualifications: string | null;
  specialization: string | null;
  licenseNumber?: string | null;
  consultationFee: number | null;
  clinicName: string | null;
  clinicAddress: string | null;
  city: string | null;
  gender: string | null;
  languages: string[] | null;
  consultationTypes: string[] | null;
  experienceYears: number | null;
  about: string | null;
  services: string[] | null;
  isVerified: boolean;
  isTopDoctor: boolean;
  hasPhoto?: boolean;
  averageRating?: number;
  reviewCount?: number;
  verificationStatus: "Pending" | "Verified" | "Rejected";
  verificationRejectionReason?: string | null;
  schedules: Schedule[];
};
export function doctorView(d: DoctorProfile) {
  return {
    ...d,
    name: d.name || "Name not provided",
    qualification: d.qualifications || "Not provided",
    qualifications: d.qualifications || "Not provided",
    specialty: d.specialization || "Not provided",
    fee: d.consultationFee,
    experience: d.experienceYears,
    location: d.clinicAddress || d.city || "Not provided",
    address: d.clinicAddress || "",
    city: d.city || "",
    gender: d.gender || "Not provided",
    image: d.hasPhoto ? `${API_URL}/doctors/${encodeURIComponent(d.id)}/photo` : "",
    averageRating: d.averageRating ?? 0,
    reviewCount: d.reviewCount ?? 0,
    clinic: d.clinicName || "Not provided",
    about: d.about || "Not provided",
    languages: d.languages || [],
    services: d.services || [],
    consultationTypes: d.consultationTypes || [],
    online: Boolean(d.consultationTypes?.includes("Online")),
    inClinic: Boolean(d.consultationTypes?.includes("Physical")),
    availability:
      d.schedules
        .filter((s) => s.isAvailable)
        .map((s) => `${s.dayOfWeek} ${s.startTime}–${s.endTime}`)
        .join("; ") || "Working hours not provided",
  };
}
export type DoctorView = ReturnType<typeof doctorView>;
export async function publicDoctorRequest<T>(
  path: string,
  signal?: AbortSignal,
): Promise<T> {
  if (!/^\/doctors(?:\/top|\/[\da-f-]+)?$/i.test(path))
    throw new Error("Invalid doctor address.");
  let response: Response;
  try {
    response = await fetch(API_URL + path, {
      cache: "no-store",
      redirect: "error",
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(15000)])
        : AbortSignal.timeout(15000),
    });
  } catch {
    throw new Error(
      "Cannot load doctors. Please check your connection and try again.",
    );
  }
  if (!response.ok)
    throw new ApiError(
      response.status === 404
        ? "Verified doctor not found."
        : "Cannot load doctors. Please try again.",
      response.status,
    );
  return response.json();
}
export async function doctorMutation<T>(
  path: string,
  method: string,
  body?: unknown,
): Promise<T> {
  const response = await apiFetch(path, {
    method,
    headers: { "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return response.json();
}
