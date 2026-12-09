"use client";
import SearchOption from "./SearchOption";
import { PAKISTANI_CITIES, SPECIALIZATIONS, canonicalCity } from "@/lib/doctor-search";
import { Grid, TextField, MenuItem } from "@mui/material";
import type { DoctorProfile } from "@/lib/doctors-api";
export type DoctorFieldsValue = Record<
  | "name"
  | "qualifications"
  | "specialization"
  | "licenseNumber"
  | "consultationFee"
  | "clinicName"
  | "clinicAddress"
  | "city"
  | "gender"
  | "languages"
  | "consultationTypes"
  | "experienceYears"
  | "about"
  | "services",
  string
>;
export function doctorFields(profile?: DoctorProfile): DoctorFieldsValue {
  return {
    name: profile?.name || "",
    qualifications: profile?.qualifications || "",
    specialization: profile?.specialization || "",
    licenseNumber: profile?.licenseNumber || "",
    consultationFee: profile?.consultationFee?.toString() || "",
    clinicName: profile?.clinicName || "",
    clinicAddress: profile?.clinicAddress || "",
    city: profile?.city || "",
    gender: profile?.gender || "",
    languages: profile?.languages?.join(", ") || "",
    consultationTypes: profile?.consultationTypes?.join(", ") || "",
    experienceYears: profile?.experienceYears?.toString() || "",
    about: profile?.about || "",
    services: profile?.services?.join(", ") || "",
  };
}
export function doctorPayload(values: DoctorFieldsValue) {
  return {
    ...values,
    city: canonicalCity(values.city),
    consultationFee: values.consultationFee.trim()
      ? Number(values.consultationFee)
      : undefined,
    experienceYears: values.experienceYears.trim()
      ? Number(values.experienceYears)
      : null,
    languages: values.languages
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean),
    services: values.services
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean),
    consultationTypes: values.consultationTypes
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean),
  };
}
export default function DoctorFields({
  values,
  onChange,
  registration = false,
  errors = {},
}: {
  values: DoctorFieldsValue;
  onChange: (v: DoctorFieldsValue) => void;
  registration?: boolean;
  errors?: Partial<Record<keyof DoctorFieldsValue,string>>;
}) {
  const fields: [keyof DoctorFieldsValue, string, boolean][] = [
    ["name", "Professional name", true],
    ["licenseNumber", "Medical license number", true],
    ["specialization", "Specialization", true],
    ["qualifications", "Qualifications", true],
    ["consultationFee", "Consultation fee (PKR)", true],
    ["gender", "Gender", true],
    ["languages", "Languages (comma separated)", true],
    ["consultationTypes", "Consultation types", true],
    ["clinicName", "Clinic name", false],
    ["clinicAddress", "Clinic address (required for physical visits)", false],
    ["city", "City (required for physical visits)", false],
    ["experienceYears", "Years of experience", false],
    ["about", "About your practice", false],
    ["services", "Services (comma separated)", false],
  ];
  return (
    <Grid container spacing={2} sx={{ my: 1 }}>
      {fields
        .filter(
          ([key]) =>
            !registration ||
            !["name", "licenseNumber", "specialization"].includes(key),
        )
        .map(([key, label, required]) => (
          <Grid key={key} size={{ xs: 12, sm: key === "about" ? 12 : 6 }}>
            {key === "city" || key === "specialization" ? <SearchOption freeSolo options={key === "city" ? PAKISTANI_CITIES : SPECIALIZATIONS} value={values[key]} onChange={value=>onChange({...values,[key]:value})} label={label} required={required} error={!!errors[key]} helperText={errors[key]} /> : <TextField
              fullWidth
              label={label}
              required={required}
              value={values[key]}
              error={!!errors[key]}
              helperText={errors[key]}
              select={key === "gender" || key === "consultationTypes"}
              type={
                ["consultationFee", "experienceYears"].includes(key)
                  ? "number"
                  : "text"
              }
              multiline={key === "about" || key === "qualifications"}
              onChange={(e) => onChange({ ...values, [key]: e.target.value })}
              sx={{ "& .MuiOutlinedInput-root": { borderRadius: "12px" } }}
            >
              {key === "gender"
                ? ["Male", "Female", "Other", "Prefer not to say"].map((v) => (
                    <MenuItem key={v} value={v}>
                      {v}
                    </MenuItem>
                  ))
                : key === "consultationTypes"
                  ? ["Physical", "Online", "Physical, Online"].map((v) => (
                      <MenuItem key={v} value={v}>
                        {v}
                      </MenuItem>
                    ))
                  : null}
            </TextField>}
          </Grid>
        ))}
    </Grid>
  );
}
