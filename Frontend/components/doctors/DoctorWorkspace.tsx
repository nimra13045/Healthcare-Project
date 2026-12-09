"use client";
import { useEffect, useState } from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import { API_URL, apiFetch } from "@/lib/auth-api";
import { DoctorProfile, doctorMutation, Schedule } from "@/lib/doctors-api";
import DoctorFields, { doctorFields, doctorPayload } from "./DoctorFields";
import HealthEducationManager from "@/components/health-education/HealthEducationManager";
import CommunityStoriesManager from "@/components/community/CommunityStoriesManager";

type WalletData = {
  payoutAccount: {
    method: string;
    accountTitle: string;
    accountNumber: string;
    bankName: string;
  } | null;
  summary: {
    isOrgAffiliated?: boolean;
    organizationName?: string | null;
    totalEarnedPkr: number;
    platformFeePkr: number;
    organizationSharePkr?: number;
    pendingVerificationPkr: number;
    payAtClinicPendingPkr?: number;
    clinicCollectedPkr?: number;
    onlineVerifiedPkr?: number;
    onlinePendingPkr?: number;
    verifiedEarningsPkr: number;
    transactionCount: number;
  };
  transactions: {
    id: string;
    patientName: string;
    method: string;
    senderAccount: string;
    transactionId: string;
    grossAmountPkr: number;
    platformFeePkr: number;
    organizationSharePkr?: number;
    isOrgAffiliated?: boolean;
    doctorNetPkr: number;
    status: string;
    receiptUrl?: string | null;
    createdAt: string;
  }[];
};

export default function DoctorWorkspace({
  profile,
  onSaved,
  scheduleOnly,
  walletOnly,
  videosOnly,
  communityOnly,
}: {
  profile: DoctorProfile;
  onSaved: (profile: DoctorProfile) => void;
  scheduleOnly: boolean;
  walletOnly?: boolean;
  videosOnly?: boolean;
  communityOnly?: boolean;
}) {
  const [values, setValues] = useState(() => doctorFields(profile));
  const [schedule, setSchedule] = useState({
    dayOfWeek: "Monday",
    startTime: "09:00",
    endTime: "17:00",
  });
  const [editing, setEditing] = useState<string | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoNonce, setPhotoNonce] = useState(0);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [wallet, setWallet] = useState<WalletData | null>(null);
  const [viewReceiptUrl, setViewReceiptUrl] = useState<string | null>(null);
  const [payoutForm, setPayoutForm] = useState({
    method: "JazzCash",
    accountTitle: "",
    accountNumber: "",
    bankName: "",
  });

  useEffect(() => {
    if (!walletOnly) return;
    let active = true;
    apiFetch("/doctors/me/wallet")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: WalletData | null) => {
        if (!active || !data) return;
        setWallet(data);
        if (data.payoutAccount) {
          setPayoutForm({
            method: data.payoutAccount.method || "JazzCash",
            accountTitle: data.payoutAccount.accountTitle || "",
            accountNumber: data.payoutAccount.accountNumber || "",
            bankName: data.payoutAccount.bankName || "",
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [walletOnly]);

  async function savePayoutAccount(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    const title = payoutForm.accountTitle.trim();
    const num = payoutForm.accountNumber.trim();
    if (title.length < 3) {
      setError("Account Title must be at least 3 characters.");
      return;
    }
    if (payoutForm.method === "Bank IBAN") {
      if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,28}$/i.test(num.replace(/\s+/g, ""))) {
        setError("Enter a valid Bank IBAN (e.g., PK36SCBL0000001123456702).");
        return;
      }
      if (!payoutForm.bankName.trim()) {
        setError("Bank Name is required for Bank IBAN payouts.");
        return;
      }
    } else if (!/^03\d{2}-?\d{7}$/.test(num)) {
      setError(`Enter a valid 11-digit ${payoutForm.method} mobile number (e.g., 0300-1234567).`);
      return;
    }
    setBusy(true);
    try {
      const res = await apiFetch("/doctors/me/payout-account", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payoutForm),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.message || "Could not save payout account.");
      setMessage("Payout account saved. Patients will see this account during checkout.");
      const refreshed = await apiFetch("/doctors/me/wallet").then((r) => (r.ok ? r.json() : null));
      if (refreshed) setWallet(refreshed);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save payout account.");
    } finally {
      setBusy(false);
    }
  }

  async function verifyTransaction(txId: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await apiFetch(`/doctors/me/wallet/${encodeURIComponent(txId)}/verify`, {
        method: "PATCH",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.message || "Could not verify transaction.");
      const refreshed = await apiFetch("/doctors/me/wallet").then((r) => (r.ok ? r.json() : null));
      if (refreshed) setWallet(refreshed);
      setMessage(`Transaction ${data.transactionId} marked as VERIFIED.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not verify transaction.");
    } finally {
      setBusy(false);
    }
  }
  async function resizePhotoIfNeeded(file: File): Promise<File> {
    const MAX_BYTES = 5 * 1024 * 1024;
    const RESIZE_THRESHOLD = 1.5 * 1024 * 1024;
    const MAX_DIM = 1024;
    const imgUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("Selected file is not a valid image."));
        el.src = imgUrl;
      });
      if (file.size <= RESIZE_THRESHOLD && img.width <= MAX_DIM && img.height <= MAX_DIM) {
        return file;
      }
      const scale = Math.min(1, MAX_DIM / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) return file;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const outType = file.type === "image/png" ? "image/png" : file.type === "image/webp" ? "image/webp" : "image/jpeg";
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, outType, 0.85));
      if (!blob) return file;
      const resized = new File([blob], file.name, { type: outType });
      if (resized.size > MAX_BYTES) {
        throw new Error("Profile photo exceeds 5 MB even after compression. Please choose a smaller image.");
      }
      return resized;
    } finally {
      URL.revokeObjectURL(imgUrl);
    }
  }
  async function uploadPhoto(file: File | undefined) {
    if (!file) return;
    setPhotoBusy(true);
    setError("");
    setMessage("");
    try {
      const prepared = await resizePhotoIfNeeded(file);
      if (prepared.size > 5 * 1024 * 1024) {
        throw new Error("Profile photo must be 5 MB or smaller.");
      }
      const form = new FormData();
      form.append("photo", prepared);
      const res = await apiFetch("/doctors/me/photo", { method: "POST", body: form });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.message || "Could not upload profile photo.");
      onSaved({ ...profile, hasPhoto: true });
      setPhotoNonce((n) => n + 1);
      setMessage("Profile photo uploaded successfully.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not upload profile photo.");
    } finally {
      setPhotoBusy(false);
    }
  }
  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const updated = await doctorMutation<DoctorProfile>(
        "/doctors/me",
        "PATCH",
        doctorPayload(values),
      );
      onSaved(updated);
      setMessage(
        "Profile saved. Verification status: " + updated.verificationStatus,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save profile.");
    } finally {
      setBusy(false);
    }
  }
  async function saveSchedule(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const saved = await doctorMutation<Schedule>(
        "/doctors/schedule" + (editing ? "/" + editing : ""),
        editing ? "PATCH" : "POST",
        { ...schedule, isAvailable: true },
      );
      onSaved({
        ...profile,
        schedules: [
          ...profile.schedules.filter((s) => s.id !== saved.id),
          saved,
        ],
      });
      setEditing(null);
      setMessage("Working hours saved.");
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not save working hours.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function disable(id: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await doctorMutation("/doctors/schedule/" + id, "DELETE");
      onSaved({
        ...profile,
        schedules: profile.schedules.map((s) =>
          s.id === id ? { ...s, isAvailable: false } : s,
        ),
      });
      setMessage(
        "Working hours removed for that day.",
      );
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not remove working hours.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function resetAllHours() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await doctorMutation("/doctors/schedule", "DELETE");
      onSaved({ ...profile, schedules: [] });
      setEditing(null);
      setResetOpen(false);
      setMessage("All working hours cleared.");
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not reset working hours.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Paper sx={{ p: { xs: 2, md: 3 }, my: 3, borderRadius: 3 }} elevation={0}>
      <Typography variant="h6">
        {communityOnly ? "Community & Stories" : videosOnly ? "Health Education Videos" : walletOnly ? "Earnings & Payouts" : scheduleOnly ? "My working schedule" : "My professional profile"}
      </Typography>
      <Alert severity={profile.isVerified ? "success" : profile.verificationRejectionReason ? "warning" : "info"} sx={{ my: 2 }}>
        Verification: {profile.verificationStatus}.
        {profile.verificationRejectionReason ? ` Listing removed/rejected by Admin: ${profile.verificationRejectionReason}` : ""}
      </Alert>
      {error && <Alert severity="error">{error}</Alert>}
      {message && <Alert severity="success">{message}</Alert>}
      {communityOnly ? (
        <Box sx={{ mt: 2 }}>
          <CommunityStoriesManager role="doctor" isVerified={Boolean(profile.isVerified)} />
        </Box>
      ) : videosOnly ? (
        <Box sx={{ mt: 2 }}>
          <HealthEducationManager mode="doctor" isVerified={Boolean(profile.isVerified)} />
        </Box>
      ) : walletOnly ? (
        <Box sx={{ mt: 2 }}>
          {wallet?.summary.isOrgAffiliated && (
            <Alert severity="info" sx={{ mb: 2, borderRadius: 2 }}>
              Organization-Affiliated Doctor ({wallet.summary.organizationName || "Hospital"}): <strong>75% Doctor Net Share</strong> · 15% Organization Share · 10% Platform Fee.
            </Alert>
          )}
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(4, minmax(0, 1fr))" }, gap: 2, mb: 3 }}>
            {[
              {
                label: "Online Consultation Net Earnings",
                value: `PKR ${(wallet?.summary.onlineVerifiedPkr || 0).toLocaleString()}`,
                sub: `Pending TID: PKR ${(wallet?.summary.onlinePendingPkr || 0).toLocaleString()}`,
                bg: "#ECFDF5",
                color: "#065F46",
              },
              {
                label: "Pay-at-Clinic Net Earnings",
                value: `PKR ${((wallet?.summary.clinicCollectedPkr || 0) + (wallet?.summary.payAtClinicPendingPkr || 0)).toLocaleString()}`,
                sub: `Collected: PKR ${(wallet?.summary.clinicCollectedPkr || 0).toLocaleString()} · Pending: PKR ${(wallet?.summary.payAtClinicPendingPkr || 0).toLocaleString()}`,
                bg: "#EFF6FF",
                color: "#1D4ED8",
              },
              {
                label: "Platform Fee (10%)",
                value: `PKR ${(wallet?.summary.platformFeePkr || 0).toLocaleString()}`,
                sub: wallet?.summary.isOrgAffiliated ? `Org Share (15%): PKR ${(wallet?.summary.organizationSharePkr || 0).toLocaleString()}` : "Independent (90/10 split)",
                bg: "#F8FAFC",
                color: "#334155",
              },
              {
                label: "Total Net Earned",
                value: `PKR ${(wallet?.summary.totalEarnedPkr || 0).toLocaleString()}`,
                sub: "Verified Online + Collected Clinic",
                bg: "#F0FDFA",
                color: "#0F766E",
              },
            ].map((card) => (
              <Paper key={card.label} elevation={0} sx={{ p: 2, borderRadius: 2.5, bgcolor: card.bg, border: "1px solid #E2E8F0" }}>
                <Typography sx={{ fontSize: 12, color: "#64748B", fontWeight: 600 }}>{card.label}</Typography>
                <Typography sx={{ fontSize: 20, fontWeight: 800, color: card.color, mt: 0.5 }}>{card.value}</Typography>
                <Typography sx={{ fontSize: 11, color: "#64748B", mt: 0.4 }}>{card.sub}</Typography>
              </Paper>
            ))}
          </Box>

          <Box component="form" onSubmit={savePayoutAccount} sx={{ p: 2.5, borderRadius: 2.5, bgcolor: "#F8FAFC", border: "1px solid #E2E8F0", mb: 3 }}>
            <Typography sx={{ fontWeight: 800, fontSize: 15, color: "#15384B", mb: 1.5 }}>
              Payout Account Settings (Displayed to Online Patients)
            </Typography>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ mb: 2 }}>
              <TextField
                select
                label="Payout Method"
                value={payoutForm.method}
                onChange={(e) => setPayoutForm({ ...payoutForm, method: e.target.value })}
                sx={{ minWidth: 160 }}
              >
                {["JazzCash", "EasyPaisa", "Bank IBAN"].map((m) => (
                  <MenuItem key={m} value={m}>{m}</MenuItem>
                ))}
              </TextField>
              <TextField
                required
                fullWidth
                label="Account Title"
                placeholder="Dr. Muhammad Nazir"
                value={payoutForm.accountTitle}
                onChange={(e) => setPayoutForm({ ...payoutForm, accountTitle: e.target.value })}
              />
              <TextField
                required
                fullWidth
                label={payoutForm.method === "Bank IBAN" ? "IBAN / Account Number" : "Mobile Wallet Number"}
                placeholder={payoutForm.method === "Bank IBAN" ? "PK36SCBL0000001123456702" : "0300-1234567"}
                value={payoutForm.accountNumber}
                onChange={(e) => setPayoutForm({ ...payoutForm, accountNumber: e.target.value })}
              />
              {payoutForm.method === "Bank IBAN" && (
                <TextField
                  required
                  fullWidth
                  label="Bank Name"
                  placeholder="Meezan Bank / HBL"
                  value={payoutForm.bankName}
                  onChange={(e) => setPayoutForm({ ...payoutForm, bankName: e.target.value })}
                />
              )}
            </Stack>
            <Button type="submit" variant="contained" disabled={busy} sx={{ bgcolor: "#07998F", textTransform: "none", fontWeight: 700 }}>
              Save Payout Account
            </Button>
          </Box>

          <Divider sx={{ my: 2 }} />
          <Typography sx={{ fontWeight: 800, fontSize: 15, color: "#15384B", mb: 1.5 }}>
            Earnings Ledger &amp; Incoming TIDs
          </Typography>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Patient</TableCell>
                  <TableCell>Method &amp; Sender</TableCell>
                  <TableCell>TID</TableCell>
                  <TableCell>Gross / Net</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Action</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(wallet?.transactions || []).length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} align="center" sx={{ py: 3, color: "#64748B" }}>
                      No payment transactions recorded yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  (wallet?.transactions || []).map((tx) => (
                    <TableRow key={tx.id}>
                      <TableCell sx={{ fontWeight: 600 }}>{tx.patientName}</TableCell>
                      <TableCell>{tx.method}{tx.senderAccount ? ` (${tx.senderAccount})` : ""}</TableCell>
                      <TableCell><code>{tx.transactionId}</code></TableCell>
                      <TableCell>
                        <Typography sx={{ fontSize: 12.5, fontWeight: 700, color: "#15384B" }}>
                          Gross: PKR {tx.grossAmountPkr.toLocaleString()} · Net ({tx.isOrgAffiliated || (tx.organizationSharePkr || 0) > 0 ? "75%" : "90%"}): PKR {tx.doctorNetPkr.toLocaleString()}
                        </Typography>
                        <Typography sx={{ fontSize: 11, color: "#64748B" }}>
                          {(tx.isOrgAffiliated || (tx.organizationSharePkr || 0) > 0) ? `Org (15%): PKR ${(tx.organizationSharePkr || 0).toLocaleString()} · ` : ""}
                          Platform (10%): PKR {tx.platformFeePkr.toLocaleString()}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          label={tx.status}
                          color={tx.status === "VERIFIED" ? "success" : tx.status === "PENDING_VERIFICATION" ? "warning" : "default"}
                        />
                      </TableCell>
                      <TableCell align="right">
                        <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end", flexWrap: "wrap" }}>
                          {tx.receiptUrl && (
                            <Button
                              size="small"
                              variant="outlined"
                              onClick={() => setViewReceiptUrl(tx.receiptUrl!)}
                              sx={{ textTransform: "none" }}
                            >
                              View Payment Screenshot
                            </Button>
                          )}
                          {tx.status === "PENDING_VERIFICATION" && (
                            <Button size="small" variant="outlined" disabled={busy} onClick={() => verifyTransaction(tx.id)} sx={{ textTransform: "none" }}>
                              Verify TID
                            </Button>
                          )}
                          {tx.status === "PAY_AT_CLINIC" && (
                            <Button size="small" variant="contained" disabled={busy} onClick={() => verifyTransaction(tx.id)} sx={{ bgcolor: "#07998F", textTransform: "none" }}>
                              Mark Collected / Verified
                            </Button>
                          )}
                        </Stack>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
          <Dialog open={!!viewReceiptUrl} onClose={() => setViewReceiptUrl(null)} maxWidth="sm" fullWidth>
            <DialogTitle sx={{ fontWeight: 800 }}>Payment Receipt Screenshot</DialogTitle>
            <DialogContent dividers>
              {viewReceiptUrl && (
                <Box sx={{ textAlign: "center" }}>
                  <img
                    src={`${API_URL}${viewReceiptUrl}`}
                    alt="Payment Receipt"
                    style={{ maxWidth: "100%", maxHeight: 500, borderRadius: 8 }}
                  />
                </Box>
              )}
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setViewReceiptUrl(null)}>Close</Button>
            </DialogActions>
          </Dialog>
        </Box>
      ) : !scheduleOnly ? (
        <Box component="form" onSubmit={saveProfile}>
          <Stack direction="row" spacing={2} sx={{ alignItems: "center", my: 2, p: 2, borderRadius: 2, bgcolor: "#F8FAFC", border: "1px solid #E2E8F0" }}>
            <Avatar
              src={profile.hasPhoto ? `${API_URL}/doctors/${encodeURIComponent(profile.id)}/photo?v=${photoNonce}` : undefined}
              sx={{ width: 64, height: 64, bgcolor: "#DDF3EF", color: "#087D75", fontWeight: 800 }}
            >
              {(profile.name || "DR").slice(0, 2).toUpperCase()}
            </Avatar>
            <Box>
              <Typography sx={{ fontWeight: 700, fontSize: 14, color: "#15384B" }}>Profile Photo</Typography>
              <Typography sx={{ fontSize: 12, color: "#64748B", mb: 1 }}>JPEG, PNG, or WebP (max 5 MB, auto-resized)</Typography>
              <Button component="label" size="small" variant="outlined" disabled={photoBusy} sx={{ textTransform: "none" }}>
                {photoBusy ? "Uploading..." : "Upload Photo"}
                <input type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={(e) => uploadPhoto(e.target.files?.[0])} />
              </Button>
            </Box>
          </Stack>
          <Typography sx={{ my: 2 }}>
            Changing your name, qualifications, specialization or license
            requires a new admin review. Fee and working-hour changes do not.
          </Typography>
          <DoctorFields values={values} onChange={setValues} />
          <Button type="submit" disabled={busy} variant="contained">
            Save professional profile
          </Button>
        </Box>
      ) : (
        <>
          <Box component="form" onSubmit={saveSchedule} sx={{ my: 2 }}>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              <TextField
                select
                label="Day"
                value={schedule.dayOfWeek}
                onChange={(e) =>
                  setSchedule({ ...schedule, dayOfWeek: e.target.value })
                }
              >
                {[
                  "Monday",
                  "Tuesday",
                  "Wednesday",
                  "Thursday",
                  "Friday",
                  "Saturday",
                  "Sunday",
                ].map((day) => (
                  <MenuItem key={day} value={day}>
                    {day}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                required
                label="Start"
                type="time"
                value={schedule.startTime}
                onChange={(e) =>
                  setSchedule({ ...schedule, startTime: e.target.value })
                }
                slotProps={{ inputLabel: { shrink: true } }}
              />
              <TextField
                required
                label="End"
                type="time"
                value={schedule.endTime}
                onChange={(e) =>
                  setSchedule({ ...schedule, endTime: e.target.value })
                }
                slotProps={{ inputLabel: { shrink: true } }}
              />
              <Button type="submit" variant="contained" disabled={busy} sx={{ bgcolor: "#07998F", "&:hover": { bgcolor: "#067D75" }, textTransform: "none", fontWeight: 700 }}>
                {editing ? "Save changes" : "Save / Add Hours"}
              </Button>
              {editing && (
                <Button onClick={() => setEditing(null)}>Cancel edit</Button>
              )}
              {profile.schedules.some((s) => s.isAvailable) && (
                <Button
                  color="error"
                  variant="outlined"
                  disabled={busy}
                  onClick={() => setResetOpen(true)}
                  sx={{ textTransform: "none" }}
                >
                  Reset All Hours
                </Button>
              )}
            </Stack>
          </Box>
          <Stack spacing={1} sx={{ mt: 2 }}>
            {["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((day) => {
              const s = profile.schedules.find((item) => item.dayOfWeek === day && item.isAvailable);
              return (
                <Stack
                  key={day}
                  direction={{ xs: "column", sm: "row" }}
                  spacing={1}
                  sx={{
                    alignItems: { sm: "center" },
                    justifyContent: "space-between",
                    px: 2,
                    py: 1.1,
                    borderRadius: "10px",
                    bgcolor: s ? "#F0FDFA" : "#F8FAFC",
                    border: s ? "1px solid #CCFBF1" : "1px solid #E2E8F0",
                  }}
                >
                  <Typography sx={{ fontWeight: 700, fontSize: 13.5, color: s ? "#0F766E" : "#94A3B8", minWidth: 110 }}>
                    {day}
                  </Typography>
                  <Typography sx={{ flex: 1, fontSize: 13.5, color: s ? "#15384B" : "#94A3B8" }}>
                    {s ? `${s.startTime} – ${s.endTime}` : "Off"}
                  </Typography>
                  {s ? (
                    <Stack direction="row" spacing={1}>
                      <Button
                        size="small"
                        disabled={busy}
                        onClick={() => {
                          setEditing(s.id);
                          setSchedule({
                            dayOfWeek: s.dayOfWeek,
                            startTime: to24(s.startTime),
                            endTime: to24(s.endTime),
                          });
                        }}
                        sx={{ textTransform: "none" }}
                      >
                        Edit
                      </Button>
                      <Button
                        size="small"
                        color="error"
                        disabled={busy}
                        onClick={() => disable(s.id)}
                        sx={{ textTransform: "none" }}
                      >
                        Remove
                      </Button>
                    </Stack>
                  ) : (
                    <Chip label="Off" size="small" sx={{ height: 22, fontSize: 11, bgcolor: "#E2E8F0", color: "#64748B" }} />
                  )}
                </Stack>
              );
            })}
          </Stack>
          <Dialog open={resetOpen} onClose={busy ? undefined : () => setResetOpen(false)} maxWidth="xs" fullWidth>
            <DialogTitle>Reset All Working Hours</DialogTitle>
            <DialogContent>
              <Typography sx={{ fontSize: 14, color: "#475569" }}>
                Are you sure you want to clear all saved working hours? Existing appointments will remain unchanged.
              </Typography>
            </DialogContent>
            <DialogActions>
              <Button disabled={busy} onClick={() => setResetOpen(false)}>Cancel</Button>
              <Button variant="contained" color="error" disabled={busy} onClick={resetAllHours}>
                {busy ? "Clearing..." : "Confirm Reset"}
              </Button>
            </DialogActions>
          </Dialog>
        </>
      )}
    </Paper>
  );
}
function to24(value: string) {
  const m = /^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i.exec(value);
  if (!m) return "";
  const hour = m[3]
    ? (Number(m[1]) % 12) + (m[3].toUpperCase() === "PM" ? 12 : 0)
    : Number(m[1]);
  return String(hour).padStart(2, "0") + ":" + m[2];
}
