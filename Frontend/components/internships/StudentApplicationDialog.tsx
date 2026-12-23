"use client";
import { useEffect, useRef, useState } from "react";
import { Alert, Box, Button, Checkbox, FormControlLabel, LinearProgress, MenuItem, Stack, Step, StepLabel, Stepper, TextField, Typography } from "@mui/material";
import { internshipsRequest, type InternshipRecord } from "@/lib/internships-api";
import { apiFetch } from "@/lib/auth-api";
import { validateReceiptImageFile } from "@/lib/receipt-validation";
import { CompensationTermsCard, resolveCompensation } from "./CompensationBadge";

type Receipt = { id: string; status: string };
// Shared application logic retained; this now renders inline on the dedicated page.
export default function StudentApplicationForm({ row, onClose, onSaved }: { row: InternshipRecord; onClose: () => void; onSaved: (receipt: Receipt) => void }) {
  const [profile, setProfile] = useState<{ name: string | null; email: string; role: string } | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  const [step, setStep] = useState(0);
  const [agreed, setAgreed] = useState(false);
  const [existing, setExisting] = useState<Receipt | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [fields, setFields] = useState({ phone: '', degree: '', university: '', semester: '', motivation: '' });
  const [paymentMethod, setPaymentMethod] = useState('JazzCash');
  const [tid, setTid] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(null);
  const [cv, setCv] = useState<File | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const comp = resolveCompensation(row);
  const isTrainingFee = comp.mode === 'Training Fee';
  const submitting = useRef(false);
  useEffect(() => {
    const abort = new AbortController();
    Promise.all([
      internshipsRequest<{ name: string | null; email: string; role: string }>("/auth/me", { signal: abort.signal }),
      internshipsRequest<(Receipt & { internship: { id: string } | null })[]>("/internships/my-applications", { signal: abort.signal }),
      internshipsRequest<{ detailedApplicationsReady?: boolean }>("/internships/capabilities", { public: true, signal: abort.signal }).catch(() => null),
    ]).then(([account, applications, capabilities]) => {
      if (abort.signal.aborted) return;
      if (account.role !== "student") throw new Error("Only student accounts can apply.");
      setProfile(account);
      if (capabilities) {
        setEnabled(capabilities.detailedApplicationsReady === true);
      } else {
        setError("Could not verify application capabilities right now. Please retry.");
      }
      setExisting(applications.find(a => a.internship?.id === row.id) || null);
    }).catch(e => { if (!abort.signal.aborted) setError(e.message); })
      .finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, [row.id, retry]);
  async function submit() {
    if (submitting.current || !profile || !agreed || existing || (enabled && !validate())) return;
    submitting.current = true; setBusy(true); setError("");
    try {
      const body = enabled ? new FormData() : undefined;
      if (body) {
        for (const [key, value] of Object.entries(fields)) body.append(key, value.trim());
        body.append('cv', cv!);
      }
      const receipt = await internshipsRequest<Receipt>(`/internships/${row.id}/apply`, { method: "POST", body });
      if (!receipt.id || !receipt.status) throw new Error("Response could not be confirmed. Check My Applications before retrying.");
      if (isTrainingFee && tid.trim()) {
        let uploadedReceiptUrl: string | undefined;
        if (receiptFile) {
          const fd = new FormData();
          fd.append("file", receiptFile);
          fd.append("transactionId", tid.trim());
          const upRes = await apiFetch("/payments/upload-receipt", { method: "POST", body: fd });
          const upData = await upRes.json().catch(() => null);
          if (!upRes.ok) {
            throw new Error(
              upData?.message ||
                "Uploaded payment screenshot could not be verified. Please upload a clear payment receipt.",
            );
          }
          if (upData?.receiptUrl) uploadedReceiptUrl = upData.receiptUrl;
        }
        await internshipsRequest(`/internships/${row.id}/fee-payment`, {
          method: "POST",
          body: {
            applicationId: receipt.id,
            method: paymentMethod,
            senderAccount: fields.phone.trim(),
            transactionId: tid.trim(),
            amountPkr: comp.amount,
            ...(uploadedReceiptUrl ? { receiptUrl: uploadedReceiptUrl } : {}),
          },
        });
      }
      onSaved(receipt);
    } catch (e) { setError(e instanceof Error ? e.message : "Application could not be saved."); }
    finally { submitting.current = false; setBusy(false); }
  }
  function validate() {
    const errors: Record<string, string> = {};
    if (!profile?.name?.trim()) errors.name = 'Save your name in My Profile first.';
    for (const [key, limit] of Object.entries({ phone: 32, degree: 200, university: 200, semester: 80, motivation: 3000 })) {
      const value = fields[key as keyof typeof fields].trim();
      if ((key !== 'motivation' && !value) || value.length > limit) errors[key] = `Enter ${key} (maximum ${limit} characters).`;
    }
    if (!/^[+\d][\d ()-]{6,31}$/.test(fields.phone.trim())) errors.phone = 'Enter a valid phone number.';
    if (isTrainingFee && tid.trim().length < 4) errors.tid = 'Enter the Transaction Reference ID (TID) for the training fee.';
    if (!cv || cv.type !== 'application/pdf' || !/\.pdf$/i.test(cv.name) || cv.size > 5 * 1024 * 1024 || cv.size === 0) errors.cv = 'Choose one PDF up to 5 MiB.';
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }
  return <Box>
    <Typography variant="h5" sx={{ fontWeight: 800, color: "#15384B", mb: 3 }}>Your application</Typography>
    <Stack spacing={2} sx={{ pt: 1 }}>
      <Stepper activeStep={step} alternativeLabel>{["Your profile", "Review & submit"].map(label => <Step key={label}><StepLabel>{label}</StepLabel></Step>)}</Stepper>
      {loading && <LinearProgress />}
      {error && <Alert severity="error" action={!profile ? <Button onClick={() => { setLoading(true); setError(''); setRetry(n => n + 1); }}>Retry</Button> : undefined}>{error}</Alert>}
      {existing && <Alert severity="info">You already applied. Status: {existing.status}. See My Applications in your student dashboard.</Alert>}
      {!loading && profile && <>
        <TextField label="Student name" value={profile.name || ""} error={!!fieldErrors.name} helperText={fieldErrors.name || 'From your saved account profile'} slotProps={{ input: { readOnly: true } }} />
        <TextField label="Email" value={profile.email} slotProps={{ input: { readOnly: true } }} />
        {!enabled && !error && <Alert severity="info">Detailed applications and private CV uploads are not enabled yet. These fields are disabled. You may still submit a profile-only application using your saved name and email; no additional details or CV will be saved.</Alert>}
        <Box component="fieldset" disabled={!enabled || busy || step === 1 || !!existing} sx={{ border: 0, p: 0, m: 0, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField fullWidth label="Phone" value={fields.phone} error={!!fieldErrors.phone} helperText={fieldErrors.phone} onChange={e => setFields({ ...fields, phone: e.target.value })} disabled={!enabled || busy || step === 1 || !!existing} slotProps={{ htmlInput: { maxLength: 32, type: 'tel' } }} />
            <TextField fullWidth label="Degree / field" value={fields.degree} error={!!fieldErrors.degree} helperText={fieldErrors.degree} onChange={e => setFields({ ...fields, degree: e.target.value })} disabled={!enabled || busy || step === 1 || !!existing} slotProps={{ htmlInput: { maxLength: 200 } }} />
          </Stack>
          <TextField label="University / institute" value={fields.university} error={!!fieldErrors.university} helperText={fieldErrors.university} onChange={e => setFields({ ...fields, university: e.target.value })} disabled={!enabled || busy || step === 1 || !!existing} slotProps={{ htmlInput: { maxLength: 200 } }} />
          <TextField label="Semester / year" value={fields.semester} error={!!fieldErrors.semester} helperText={fieldErrors.semester} onChange={e => setFields({ ...fields, semester: e.target.value })} disabled={!enabled || busy || step === 1 || !!existing} slotProps={{ htmlInput: { maxLength: 80 } }} />
          <TextField label="Motivation statement (optional)" multiline minRows={3} value={fields.motivation} error={!!fieldErrors.motivation} helperText={fieldErrors.motivation || `${fields.motivation.length}/3000`} onChange={e => setFields({ ...fields, motivation: e.target.value })} disabled={!enabled || busy || step === 1 || !!existing} slotProps={{ htmlInput: { maxLength: 3000 } }} />
          {isTrainingFee && (
            <Box sx={{ p: 2, borderRadius: 2.5, bgcolor: '#FFFBEB', border: '1px solid #FCD34D' }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#92400E', mb: 0.5 }}>
                Training Fee Payment Required (PKR {comp.amount.toLocaleString()})
              </Typography>
              <Typography variant="body2" sx={{ color: '#78350F', mb: 1.5 }}>
                {comp.paymentInstructions || 'Pay the training fee to the organization account and enter your Transaction Reference ID (TID) below for verification.'}
              </Typography>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <TextField
                  select
                  label="Payment Method"
                  value={paymentMethod}
                  onChange={e => setPaymentMethod(e.target.value)}
                  disabled={busy || step === 1 || !!existing}
                  sx={{ minWidth: 170 }}
                >
                  {['JazzCash', 'EasyPaisa', 'Bank Transfer'].map(m => (
                    <MenuItem key={m} value={m}>{m}</MenuItem>
                  ))}
                </TextField>
                <TextField
                  fullWidth
                  required
                  label="Transaction Reference ID (TID)"
                  value={tid}
                  onChange={e => { setTid(e.target.value); setFieldErrors({ ...fieldErrors, tid: '' }); }}
                  error={!!fieldErrors.tid}
                  helperText={fieldErrors.tid || 'e.g., JC-8829103 or Bank IBFT reference'}
                  disabled={busy || step === 1 || !!existing}
                  slotProps={{ htmlInput: { maxLength: 120 } }}
                />
              </Stack>
              <Stack spacing={1} sx={{ mt: 1.5 }}>
                <Button
                  component="label"
                  size="small"
                  variant="outlined"
                  disabled={busy || step === 1 || !!existing}
                  sx={{ alignSelf: 'flex-start', textTransform: 'none', borderColor: '#B45309', color: '#92400E', fontWeight: 700 }}
                >
                  {receiptFile ? `Screenshot: ${receiptFile.name}` : 'Upload Fee Receipt Screenshot (JPG, PNG, WebP, max 5 MiB)'}
                  <input
                    type="file"
                    hidden
                    accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                    onChange={async e => {
                      const f = e.target.files?.[0] || null;
                      if (receiptPreviewUrl) URL.revokeObjectURL(receiptPreviewUrl);
                      if (!f) {
                        setReceiptFile(null);
                        setReceiptPreviewUrl(null);
                        return;
                      }
                      const errMsg = await validateReceiptImageFile(f);
                      if (errMsg) {
                        e.target.value = '';
                        setReceiptFile(null);
                        setReceiptPreviewUrl(null);
                        setError(errMsg);
                        return;
                      }
                      setError('');
                      setReceiptFile(f);
                      setReceiptPreviewUrl(URL.createObjectURL(f));
                    }}
                  />
                </Button>
                {receiptPreviewUrl && (
                  <Box sx={{ border: '1px solid #FCD34D', borderRadius: 2, p: 1, bgcolor: '#FFFFFF', maxWidth: 260 }}>
                    <img src={receiptPreviewUrl} alt="Fee Receipt Preview" style={{ width: '100%', maxHeight: 150, objectFit: 'contain', display: 'block', borderRadius: 6 }} />
                  </Box>
                )}
              </Stack>
            </Box>
          )}
          <TextField type="file" label="CV (PDF, maximum 5 MiB)" disabled={!enabled || busy || step === 1 || !!existing} error={!!fieldErrors.cv} helperText={fieldErrors.cv || cv?.name || 'Private: only you and this internship’s organization can download your CV.'} slotProps={{ inputLabel: { shrink: true }, htmlInput: { accept: '.pdf,application/pdf' } }} onChange={e => { setCv((e.target as HTMLInputElement).files?.[0] || null); setFieldErrors({ ...fieldErrors, cv: '' }); }} />
          <Typography variant="caption">{enabled ? 'On submission, these details are saved with this application, without changing your account profile.' : 'Disabled fields are not submitted or saved.'} No CV data is sent to an AI provider.</Typography>
        </Box>
        {step === 1 && <>
          <Typography sx={{ fontWeight: 700 }}>{row.companyName} · {row.location}</Typography>
          <Typography>{String(row.internshipType || "")} · Deadline: {String(row.applicationDeadline || "Not provided")}</Typography>
          <CompensationTermsCard row={row} />
          <Typography variant="body2">Submitting records your application for organization review. It does not guarantee acceptance. If your connection is interrupted, check My Applications before retrying.</Typography>
          <FormControlLabel control={<Checkbox disabled={busy || !!existing} checked={agreed} onChange={e => setAgreed(e.target.checked)} />} label={enabled ? "I reviewed these details and want to submit my application and private CV." : "I understand that only my saved profile is included and want to apply."} />
        </>}
      </>}
    </Stack>
    <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ pt: 3, flexWrap: "wrap", gap: 1 }}>
      <Button disabled={busy} onClick={onClose}>Cancel</Button>
      {step === 1 && <Button disabled={busy} onClick={() => setStep(0)}>Back</Button>}
      <Button variant="contained" sx={{ bgcolor: "#07998F" }} disabled={loading || busy || !profile || !!existing || (step === 1 && !agreed)} onClick={() => step === 0 ? ((!enabled || validate()) && setStep(1)) : void submit()}>{busy ? "Submitting..." : step === 0 ? "Review application" : enabled ? "Submit application & CV" : "Submit profile-only application"}</Button>
    </Stack>
  </Box>;
}
