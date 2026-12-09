"use client";
import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Skeleton,
  Stack,
  TextField,
  Typography,
  MenuItem,
} from "@mui/material";
import { apiFetch } from "@/lib/auth-api";
import { ORGANIZATION_CATEGORIES } from '@/lib/organization-category';
import { doctorMutation, type DoctorProfile } from "@/lib/doctors-api";
import DoctorFields, {
  doctorFields,
  doctorPayload,
  type DoctorFieldsValue,
} from "@/components/doctors/DoctorFields";

export type Account = {
  id: string;
  name: string | null;
  email: string;
  role: string;
  createdAt: string;
  organizationCategory?: string | null;
};
export default function ProfileEditor({
  account,
  onSaved,
  onCancel,
}: {
  account: Account;
  onSaved: (account: Account) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(account.name || "");
  const [category, setCategory] = useState(account.organizationCategory || '');
  const [values, setValues] = useState<DoctorFieldsValue>();
  const [errors, setErrors] = useState<
    Partial<Record<keyof DoctorFieldsValue, string>>
  >({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (account.role !== "doctor") return;
    const abort = new AbortController();
    apiFetch("/doctors/me", { signal: abort.signal })
      .then((r) => r.json())
      .then((d: DoctorProfile) => {
        if (!abort.signal.aborted) setValues(doctorFields(d));
      })
      .catch((e) => {
        if (!abort.signal.aborted) setError(e.message);
      });
    return () => abort.abort();
  }, [account.role, retry]);
  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (busy || (account.role === "doctor" && !values)) return;
    const invalid: typeof errors = {};
    const current = values?.name ?? name;
    if (!current.trim() || current.trim().length > 200)
      invalid.name = "Enter a name between 1 and 200 characters.";
    if (account.role === "doctor" && values) {
      for (const key of [
        "qualifications",
        "specialization",
        "licenseNumber",
        "gender",
        "languages",
        "consultationTypes",
      ] as const)
        if (!values[key].trim()) invalid[key] = "This field is required.";
      if (
        !values.consultationFee.trim() ||
        !Number.isFinite(Number(values.consultationFee)) ||
        Number(values.consultationFee) < 0
      )
        invalid.consultationFee = "Enter a nonnegative fee.";
    }
    setErrors(invalid);
    if (Object.keys(invalid).length) return;
    setBusy(true);
    setError("");
    let persisted = false;
    try {
      if (account.role === "doctor")
        await doctorMutation("/doctors/me", "PATCH", doctorPayload(values!));
      else await doctorMutation("/auth/me", "PATCH", { name: name.trim(), ...(account.role === 'organization' ? { organizationCategory: category || null } : {}) });
      persisted = true;
      const refreshed: Account = await (await apiFetch("/auth/me")).json();
      if (refreshed.id !== account.id || refreshed.role !== account.role)
        throw new Error("Account changed. Please sign in again.");
      onSaved(refreshed);
    } catch (e) {
      const message =
        e instanceof Error ? e.message : "Profile could not be saved.";
      setError(
        persisted
          ? "Profile saved, but refresh failed. Close and refresh your account before retrying. " +
              message
          : message,
      );
      if (!persisted) {
        const field = (
          Object.keys(values || { name: "" }) as (keyof DoctorFieldsValue)[]
        ).find((key) => message.toLowerCase().startsWith(key.toLowerCase()));
        if (field) setErrors({ [field]: message });
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <Box component="form" onSubmit={save}>
      <Stack spacing={2}>
        {error && (
          <Alert
            severity="error"
            action={
              account.role === "doctor" && !values ? (
                <Button
                  onClick={() => {
                    setError("");
                    setRetry((n) => n + 1);
                  }}
                >
                  Retry
                </Button>
              ) : undefined
            }
          >
            {error}
          </Alert>
        )}
        <TextField
          label="Account email"
          value={account.email}
          fullWidth
          slotProps={{ input: { readOnly: true } }}
          helperText="Email changes require a separate verification workflow."
        />
        <Typography variant="body2" color="text.secondary">
          Role: {account.role}
        </Typography>
        {account.role === "doctor" ? (
          <>
            <Alert severity="info">
              Name, qualifications, specialization or license changes return
              your profile to pending admin review. Verification cannot be
              edited here.
            </Alert>
            {values ? (
              <DoctorFields
                values={values}
                onChange={setValues}
                errors={errors}
              />
            ) : (
              <Skeleton variant="rounded" height={220} />
            )}
          </>
        ) : (
          <>
            <TextField
              label="Full name"
              required
              fullWidth
              value={name}
              onChange={(e) => setName(e.target.value)}
              error={!!errors.name}
              helperText={errors.name}
              slotProps={{ htmlInput: { maxLength: 200 } }}
            />
            {account.role === 'organization' && <TextField select label="Organization Type" value={category} onChange={e=>setCategory(e.target.value)} fullWidth><MenuItem value="">Not provided</MenuItem>{ORGANIZATION_CATEGORIES.map(v=><MenuItem key={v} value={v}>{v}</MenuItem>)}</TextField>}
            <Alert severity="info">
              {account.role === 'organization' ? 'Your account name and organization type are editable.' : 'Only your account name is currently editable.'}{" "}
              {account.role === "student"
                ? "Education and CV metadata"
                : account.role === "organization"
                  ? "Organization address and business details"
                  : "Phone, date of birth and other contact fields"}{" "}
              need additional saved fields and are not collected here.
            </Alert>
          </>
        )}
        <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end" }}>
          <Button onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={busy || (account.role === "doctor" && !values)}
            sx={{ bgcolor: "#07998F" }}
          >
            {busy ? "Saving…" : "Save changes"}
          </Button>
        </Stack>
      </Stack>
    </Box>
  );
}
