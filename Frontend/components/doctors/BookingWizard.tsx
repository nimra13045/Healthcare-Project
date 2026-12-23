"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { validateReceiptImageFile } from "@/lib/receipt-validation";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  Checkbox,
  Chip,
  CircularProgress,
  Container,
  Divider,
  FormControlLabel,
  Grid,
  MenuItem,
  Paper,
  Radio,
  RadioGroup,
  Skeleton,
  Snackbar,
  Stack,
  Step,
  StepLabel,
  Stepper,
  TextField,
  Typography,
} from "@mui/material";
import { AnimatePresence, motion } from "framer-motion";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import LocalHospitalIcon from "@mui/icons-material/LocalHospital";
import VideocamRoundedIcon from "@mui/icons-material/VideocamRounded";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import VerifiedIcon from "@mui/icons-material/Verified";
import PaymentRoundedIcon from "@mui/icons-material/PaymentRounded";
import AccountBalanceWalletRoundedIcon from "@mui/icons-material/AccountBalanceWalletRounded";
import AccountBalanceRoundedIcon from "@mui/icons-material/AccountBalanceRounded";
import ContentCopyRoundedIcon from "@mui/icons-material/ContentCopyRounded";
import Navbar from "@/components/layout/Navbar";
import WeeklyScheduleList from "@/components/doctors/WeeklyScheduleList";
import { useAuth } from "@/components/auth/AuthProvider";
import { type Account } from "@/components/auth/ProfileEditor";
import { API_URL, apiFetch, ApiError } from "@/lib/auth-api";
import { loginUrl, ROLE_ROUTES } from "@/lib/auth-session";
import {
  publicDoctorRequest,
  doctorMutation,
  type DoctorProfile,
} from "@/lib/doctors-api";
import {
  pakistanToday,
  calendarWeekday,
  nextWorkingDate,
} from "@/lib/appointment-utils";

const steps = [
  "Visit Mode",
  "Date & Time",
  "Patient Details",
  "Payment & Fee",
  "Review & Confirm",
];

const inputSx = {
  "& .MuiOutlinedInput-root": {
    borderRadius: "9px",
    backgroundColor: "#fff",
    "& fieldset": { borderColor: "#dce8ed" },
  },
};

const PHONE_REGEX = /^(?:\+?92[\s-]?\d{3}[\s-]?\d{7}|03\d{2}-?\d{7}|\+\d[\d\s-]{7,18})$/;

function normalizedPaymentAccount(value: string): string {
  const compact = value.replace(/\s+/g, "").replace(/[^\dA-Za-z]/g, "").toUpperCase();
  const digits = compact.replace(/\D/g, "");
  return /^92\d{10}$/.test(digits) ? `0${digits.slice(2)}` : compact;
}

type Availability = {
  date: string;
  slots: string[];
  consultationTypes: string[];
  timeZone: string;
  slotMinutes: number;
};

type PayoutInfo = {
  doctorId: string;
  doctorName: string;
  consultationFee: number;
  configured: boolean;
  method: string;
  accountTitle: string;
  accountNumber: string;
  bankName: string;
};

type Receipt = {
  id: string;
  status: string;
  appointmentDate: string;
  slotTime: string;
  visitType?: string;
  paymentStatus?: string;
  paymentRef?: string;
};

type TransferMethod = "JazzCash" | "EasyPaisa" | "Bank Transfer";

export default function BookingWizard({
  id,
  initialDate,
  initialTime,
  fromAi = false,
}: {
  id: string;
  initialDate?: string;
  initialTime?: string;
  fromAi?: boolean;
}) {
  const { session } = useAuth();
  const [doctor, setDoctor] = useState<DoctorProfile>();
  const [account, setAccount] = useState<Account>();
  const [payoutInfo, setPayoutInfo] = useState<PayoutInfo | null>(null);
  const [loadError, setLoadError] = useState("");
  const [retry, setRetry] = useState(0);
  const [step, setStep] = useState(0);

  // Step 1: Visit Mode
  const [visit, setVisit] = useState("");

  // Step 2: Date & Time
  const [date, setDate] = useState(() =>
    initialDate && /^\d{4}-\d{2}-\d{2}$/.test(initialDate) ? initialDate : pakistanToday(),
  );
  const [time, setTime] = useState(() => initialTime || "");
  const [availability, setAvailability] = useState<Availability>();
  const [slotsError, setSlotsError] = useState("");
  const [slotsRevision, setSlotsRevision] = useState(0);

  // Step 3: Patient Details
  const [patientPhone, setPatientPhone] = useState("");
  const [patientDob, setPatientDob] = useState("");
  const [reason, setReason] = useState("");

  // Step 4: Direct Transfer Payment (No OTP)
  const [transferMethod, setTransferMethod] = useState<TransferMethod>("JazzCash");
  const [senderAccount, setSenderAccount] = useState("");
  const [transactionId, setTransactionId] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(null);
  const [copiedAccount, setCopiedAccount] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<string>("Pay at Clinic");

  // Step 5: Review & Confirm
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<Receipt>();
  const [bookingNotice, setBookingNotice] = useState("");

  const canBook = !!session && ["patient", "student"].includes(session.role);

  useEffect(() => {
    const abort = new AbortController();
    setLoadError("");
    if (
      !/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(id)
    ) {
      setLoadError("Choose a verified doctor from Find a Doctor first.");
      return;
    }
    publicDoctorRequest<DoctorProfile>("/doctors/" + id, abort.signal)
      .then((d) => {
        if (abort.signal.aborted) return;
        if (!d.isVerified || d.verificationStatus !== "Verified")
          throw new Error("This doctor is not available for public booking.");
        setDoctor(d);
        const defaultMode = d.consultationTypes?.[0] || "";
        setVisit(defaultMode);
        setPaymentStatus(defaultMode === "Online" ? "Pending Verification" : "Pay at Clinic");
      })
      .catch((e) => {
        if (!abort.signal.aborted) setLoadError(e.message);
      });
    return () => abort.abort();
  }, [id, retry]);

  useEffect(() => {
    if (!canBook) return;
    const abort = new AbortController();
    setAccount(undefined);
    apiFetch("/auth/me", { signal: abort.signal })
      .then((r) => r.json())
      .then((a: Account) => {
        if (!abort.signal.aborted) {
          if (a.id !== session!.userId || a.role !== session!.role)
            throw new Error("Please sign in again.");
          setAccount(a);
        }
      })
      .catch((e) => {
        if (!abort.signal.aborted) setLoadError(e.message);
      });
    apiFetch(`/doctors/${encodeURIComponent(id)}/payout-info`, { signal: abort.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((info: PayoutInfo | null) => {
        if (!abort.signal.aborted && info) setPayoutInfo(info);
      })
      .catch(() => {});
    apiFetch("/patients/me/profile", { signal: abort.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((p: { phone?: string; dateOfBirth?: string } | null) => {
        if (abort.signal.aborted || !p) return;
        if (p.phone) setPatientPhone((prev) => prev || p.phone || "");
        if (p.dateOfBirth) setPatientDob((prev) => prev || p.dateOfBirth || "");
      })
      .catch(() => {});
    return () => abort.abort();
  }, [canBook, session, id, retry]);

  useEffect(() => {
    setAvailability(undefined);
    setTime("");
    setSlotsError("");
    if (!canBook || !doctor || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
    const abort = new AbortController();
    apiFetch(
      "/appointments/availability?" +
        new URLSearchParams({ doctorId: id, date }),
      { signal: abort.signal },
    )
      .then((r) => r.json())
      .then((a: Availability) => {
        if (!abort.signal.aborted) setAvailability(a);
      })
      .catch((e) => {
        if (!abort.signal.aborted) setSlotsError(e.message);
      });
    return () => abort.abort();
  }, [canBook, doctor, id, date, slotsRevision]);

  const modes =
    availability?.consultationTypes || doctor?.consultationTypes || [];
  const workingSchedules = doctor?.schedules.filter((s) => s.isAvailable) || [];
  const nextWorking = nextWorkingDate(date, workingSchedules);
  const scheduledDay = workingSchedules.some(
    (s) => s.dayOfWeek === calendarWeekday(date),
  );

  function selectVisitMode(mode: string) {
    setVisit(mode);
    setPaymentStatus(mode === "Physical" ? "Pay at Clinic" : "Pending Verification");
  }

  function validatePatientDetails(): string | null {
    const trimmedPhone = patientPhone.trim();
    if (!PHONE_REGEX.test(trimmedPhone)) {
      return "Enter a valid phone number (e.g., 0300-1234567 or +92 300 1234567).";
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(patientDob) || patientDob > pakistanToday()) {
      return "Enter a valid date of birth.";
    }
    if (reason.trim().length < 5) {
      return "Please describe your reason for visit or symptoms (at least 5 characters).";
    }
    return null;
  }

  function validatePaymentStep(): string | null {
    if (visit === "Physical") return null;
    if (senderAccount.trim().length < 5) {
      return "Enter your sender mobile/account number (at least 5 characters).";
    }
    if (transactionId.trim().length < 4) {
      return "Enter the Transaction Reference ID (TID) from your transfer receipt (at least 4 characters).";
    }
    const sender = normalizedPaymentAccount(senderAccount);
    const receiver = normalizedPaymentAccount(payoutInfo?.accountNumber || "");
    if (sender && receiver && sender === receiver) {
      return "Your sender mobile/account cannot be the same as the doctor's receiving account.";
    }
    return null;
  }

  async function next() {
    setError("");
    if (!modes.includes(visit)) {
      setError("Choose a consultation type currently offered by the doctor.");
      setStep(0);
      return;
    }
    if (
      step >= 1 &&
      (!availability ||
        availability.date !== date ||
        !availability.slots.includes(time))
    ) {
      setError("Choose an available time slot.");
      setStep(1);
      return;
    }
    if (step >= 2) {
      const detailsError = validatePatientDetails();
      if (detailsError) {
        setError(detailsError);
        setStep(2);
        return;
      }
    }
    if (step === 3) {
      const payError = validatePaymentStep();
      if (payError) {
        setError(payError);
        return;
      }
    }
    if (step < 4) {
      setStep((s) => s + 1);
      return;
    }
    if (!agreed) {
      setError("Please confirm the reviewed details before booking.");
      return;
    }
    if (submitting.current || !account) return;
    submitting.current = true;
    setBusy(true);
    try {
      const cleanTid = transactionId.trim();
      let uploadedReceiptUrl: string | undefined;
      if (visit === "Online" && receiptFile) {
        const fd = new FormData();
        fd.append("file", receiptFile);
        if (cleanTid) fd.append("transactionId", cleanTid);
        const upRes = await apiFetch("/payments/upload-receipt", {
          method: "POST",
          body: fd,
        });
        const upData = await upRes.json().catch(() => null);
        if (!upRes.ok) {
          throw new Error(
            upData?.message ||
              "Uploaded payment screenshot could not be verified. Please upload a clear JazzCash, EasyPaisa, or bank transfer receipt.",
          );
        }
        if (upData?.receiptUrl) uploadedReceiptUrl = upData.receiptUrl;
      }

      const saved = await doctorMutation<Receipt>("/appointments", "POST", {
        doctorId: id,
        appointmentDate: date,
        slotTime: time,
        consultationType: visit,
        patientPhone: patientPhone.trim(),
        patientDob,
        reason: reason.trim(),
        paymentStatus: visit === "Physical" ? "Pay at Clinic" : "Pending Verification",
        paymentRef: visit === "Online" ? cleanTid : undefined,
        paymentMethod: visit === "Online" ? transferMethod : "Pay at Clinic",
      });
      if (!saved.id || !saved.status)
        throw new Error(
          "The server response was incomplete. Check My Appointments before trying again.",
        );

      try {
        const payRes = await apiFetch("/payments/record", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            doctorId: id,
            appointmentId: saved.id,
            method: visit === "Physical" ? "Pay at Clinic" : transferMethod,
            senderAccount: visit === "Physical" ? patientPhone.trim() : senderAccount.trim(),
            transactionId: visit === "Physical" ? "" : cleanTid,
            ...(uploadedReceiptUrl ? { receiptUrl: uploadedReceiptUrl } : {}),
          }),
        });
        if (!payRes.ok && payRes.status < 500) {
          const payErr = await payRes.json().catch(() => null);
          throw new Error(payErr?.message || "Appointment saved, but payment receipt could not be recorded.");
        }
      } catch (payError) {
        if (payError instanceof Error && payError.message.includes("Transaction ID")) {
          throw payError;
        }
        console.warn("Non-critical post-booking payment ledger sync issue:", payError);
      }

      setReceipt(saved);
      setStep(5);
      setBookingNotice("Appointment request saved. You can track it in My Appointments.");
      try {
        window.dispatchEvent(new CustomEvent("medbridge:appointment-booked", { detail: { appointmentId: saved.id } }));
      } catch {
        // An optional in-browser notification must never affect a confirmed booking.
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save appointment.");
      if (e instanceof ApiError && e.status === 409) {
        setSlotsRevision((n) => n + 1);
        setStep(1);
      }
    } finally {
      setBusy(false);
      submitting.current = false;
    }
  }

  const appointmentsUrl =
    session?.role === "student"
      ? "/student"
      : "/patient/dashboard?section=appointments";

  const feeDisplay =
    doctor?.consultationFee == null
      ? "Not provided"
      : "PKR " + Number(doctor.consultationFee).toLocaleString();

  return (
    <Box
      sx={{ bgcolor: "#F8FBFC", minHeight: "100vh", pb: 6, color: "#15384B" }}
    >
      <Navbar />
      <Container maxWidth="lg" sx={{ mt: 4 }}>
        <Button
          component={Link}
          href="/finddoctor"
          startIcon={<ArrowBackIcon />}
          sx={{ mb: 2, color: "#64748b" }}
        >
          Back to Doctors List
        </Button>
        {loadError ? (
          <Alert
            severity="error"
            action={
              <Button
                onClick={() => {
                  setLoadError("");
                  setRetry((n) => n + 1);
                }}
              >
                Retry
              </Button>
            }
          >
            {loadError}
          </Alert>
        ) : !doctor ? (
          <Skeleton variant="rounded" height={380} />
        ) : (
          <>
            <Paper
              sx={{
                p: { xs: 1.5, sm: 3 },
                mb: 4,
                borderRadius: "20px",
                border: "1px solid #e2e8f0",
                overflowX: "auto",
              }}
              elevation={0}
            >
              <Stepper
                activeStep={Math.min(step, 4)}
                alternativeLabel
                sx={{ minWidth: { xs: 480, sm: 0 } }}
              >
                {steps.map((label) => (
                  <Step key={label}>
                    <StepLabel>{label}</StepLabel>
                  </Step>
                ))}
              </Stepper>
            </Paper>
            {fromAi && (
              <Alert severity="info" sx={{ mb: 3, borderRadius: "14px" }}>
                Pre-selected slot from MedBridge AI:{" "}
                <strong>{date}</strong>
                {time ? (
                  <>
                    {" "}
                    at <strong>{time}</strong>
                  </>
                ) : null}
                . Please choose your Visit Mode (Online vs In-Clinic), verify Patient Details, and complete Payment before confirming.
              </Alert>
            )}
            <Grid container spacing={4} sx={{ alignItems: "flex-start" }}>
              <Grid size={{ xs: 12, md: 7, lg: 8 }}>
                {!session ? (
                  <Alert
                    severity="info"
                    action={
                      <Button
                        component={Link}
                        href={loginUrl(
                          fromAi
                            ? `/book-appointment?doctorId=${encodeURIComponent(id)}&date=${encodeURIComponent(date)}&time=${encodeURIComponent(time)}&fromAi=1`
                            : "/book-appointment?id=" + id,
                        )}
                      >
                        Sign in
                      </Button>
                    }
                  >
                    Sign in to check availability and book.
                  </Alert>
                ) : !canBook ? (
                  <Alert severity="info">
                    Only patient and student accounts can book.{" "}
                    <Link href={ROLE_ROUTES[session.role]}>
                      Return to dashboard
                    </Link>
                  </Alert>
                ) : !account ? (
                  <Skeleton variant="rounded" height={300} />
                ) : (
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={step}
                      initial={{ opacity: 0, x: -15 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 15 }}
                      transition={{ duration: 0.2 }}
                    >
                      <Paper
                        elevation={0}
                        sx={{
                          p: { xs: 2.5, sm: 4 },
                          borderRadius: "24px",
                          border: "1px solid #e2e8f0",
                          boxShadow: "0 10px 30px rgba(0,0,0,0.03)",
                        }}
                      >
                        {error && (
                          <Alert severity="error" sx={{ mb: 2 }}>
                            {error}{" "}
                            {step === 4 && (
                              <Link href={appointmentsUrl}>
                                Check My Appointments
                              </Link>
                            )}
                          </Alert>
                        )}

                        {step === 0 && (
                          <>
                            <Typography variant="h5" sx={{ fontWeight: 800 }}>
                              Choose Visit Mode
                            </Typography>
                            <Typography
                              color="text.secondary"
                              sx={{ mt: 1, mb: 3 }}
                            >
                              Select how you would like to consult with{" "}
                              {doctor.name}.
                            </Typography>
                            <Grid container spacing={2.5}>
                              {[
                                {
                                  value: "Physical",
                                  label: "In-Clinic Physical Visit",
                                  icon: <LocalHospitalIcon />,
                                },
                                {
                                  value: "Online",
                                  label: "Online Video Consultation",
                                  icon: <VideocamRoundedIcon />,
                                },
                              ].map((mode) => (
                                <Grid size={{ xs: 12, sm: 6 }} key={mode.value}>
                                  <Card
                                    component="button"
                                    type="button"
                                    disabled={!modes.includes(mode.value)}
                                    onClick={() => selectVisitMode(mode.value)}
                                    aria-pressed={visit === mode.value}
                                    elevation={0}
                                    sx={{
                                      p: 3,
                                      width: "100%",
                                      height: "100%",
                                      textAlign: "left",
                                      font: "inherit",
                                      color: "inherit",
                                      cursor: "pointer",
                                      borderRadius: "16px",
                                      border:
                                        visit === mode.value
                                          ? "2px solid #07998F"
                                          : "1px solid #e2e8f0",
                                      bgcolor:
                                        visit === mode.value
                                          ? "#f0f9f8"
                                          : "white",
                                      "&:disabled": {
                                        opacity: 0.5,
                                        cursor: "not-allowed",
                                      },
                                      "&:focus-visible": {
                                        outline: "3px solid #07998F",
                                      },
                                    }}
                                  >
                                    <Box sx={{ color: "#07998F", mb: 1 }}>
                                      {mode.icon}
                                    </Box>
                                    <Typography sx={{ fontWeight: 700 }}>
                                      {mode.label}
                                    </Typography>
                                    <Typography
                                      variant="body2"
                                      color="text.secondary"
                                      sx={{ mt: 1 }}
                                    >
                                      {!modes.includes(mode.value)
                                        ? "Not offered by this doctor"
                                        : mode.value === "Physical"
                                          ? doctor.clinicAddress ||
                                            doctor.city ||
                                            "Visit doctor at clinic"
                                          : "Secure live video room inside MedBridge"}
                                    </Typography>
                                  </Card>
                                </Grid>
                              ))}
                            </Grid>
                          </>
                        )}

                        {step === 1 && (
                          <>
                            <Typography variant="h5" sx={{ fontWeight: 800 }}>
                              Select Date & Time
                            </Typography>
                            <Typography
                              color="text.secondary"
                              sx={{ mb: 3, mt: 1 }}
                            >
                              Pakistan time (Asia/Karachi). Choose a working day
                              and available slot.
                            </Typography>
                            <TextField
                              type="date"
                              label="Appointment date"
                              value={date}
                              onChange={(e) => setDate(e.target.value)}
                              fullWidth
                              slotProps={{
                                inputLabel: { shrink: true },
                                htmlInput: { min: pakistanToday() },
                              }}
                              sx={inputSx}
                            />
                            <Box sx={{ mt: 3 }}>
                              <Typography
                                variant="body2"
                                sx={{ mb: 2, color: "text.secondary" }}
                              >
                                {calendarWeekday(date)} {date}. Working hours:{" "}
                                {workingSchedules
                                  .map(
                                    (s) =>
                                      `${s.dayOfWeek} ${s.startTime}–${s.endTime}`,
                                  )
                                  .join("; ") || "No active schedule provided"}
                                .
                              </Typography>
                              {slotsError ? (
                                <Alert
                                  severity="error"
                                  action={
                                    <Button
                                      onClick={() =>
                                        setSlotsRevision((n) => n + 1)
                                      }
                                    >
                                      Retry
                                    </Button>
                                  }
                                >
                                  {slotsError}
                                </Alert>
                              ) : !date ? (
                                <Alert severity="info">
                                  Choose a date to load available times.
                                </Alert>
                              ) : !availability ? (
                                <CircularProgress aria-label="Loading available slots" />
                              ) : !availability.slots.length ? (
                                <Alert severity="info">
                                  {scheduledDay
                                    ? "No bookable slots remain on this date. Times may have passed or already been reserved."
                                    : `The doctor has no working hours on ${calendarWeekday(date)}.`}
                                  {nextWorking && (
                                    <Box sx={{ mt: 1 }}>
                                      <Button
                                        onClick={() => setDate(nextWorking)}
                                      >
                                        Check {calendarWeekday(nextWorking)},{" "}
                                        {nextWorking}
                                      </Button>
                                    </Box>
                                  )}
                                </Alert>
                              ) : (
                                <>
                                  <Typography variant="body2" sx={{ mb: 2 }}>
                                    {availability.slotMinutes}-minute
                                    appointments from the doctor&apos;s saved
                                    working hours.
                                  </Typography>
                                  <Stack
                                    direction="row"
                                    sx={{ flexWrap: "wrap", gap: 1 }}
                                  >
                                    {availability.slots.map((slot) => (
                                      <Button
                                        key={slot}
                                        variant={
                                          time === slot
                                            ? "contained"
                                            : "outlined"
                                        }
                                        aria-pressed={time === slot}
                                        onClick={() => setTime(slot)}
                                        sx={{
                                          borderRadius: 2,
                                          minWidth: 92,
                                          ...(time === slot
                                            ? { bgcolor: "#07998F" }
                                            : {}),
                                        }}
                                      >
                                        {slot}
                                      </Button>
                                    ))}
                                  </Stack>
                                </>
                              )}
                            </Box>
                            <Button
                              sx={{ mt: 2 }}
                              onClick={() => setSlotsRevision((n) => n + 1)}
                            >
                              Refresh availability
                            </Button>
                          </>
                        )}

                        {step === 2 && (
                          <>
                            <Typography
                              variant="h5"
                              sx={{ mb: 1, fontWeight: 800 }}
                            >
                              Patient Details
                            </Typography>
                            <Typography color="text.secondary" sx={{ mb: 3 }}>
                              Provide your contact information and symptoms so{" "}
                              {doctor.name} can prepare for your visit.
                            </Typography>
                            <Grid container spacing={2}>
                              <Grid size={{ xs: 12, sm: 6 }}>
                                <TextField
                                  fullWidth
                                  label="Patient Name"
                                  value={account.name || ""}
                                  placeholder="Account Name"
                                  slotProps={{
                                    input: { readOnly: true },
                                    inputLabel: { shrink: true },
                                  }}
                                  sx={inputSx}
                                />
                              </Grid>
                              <Grid size={{ xs: 12, sm: 6 }}>
                                <TextField
                                  fullWidth
                                  label="Account Email"
                                  value={account.email}
                                  slotProps={{ input: { readOnly: true } }}
                                  sx={inputSx}
                                />
                              </Grid>
                              <Grid size={{ xs: 12, sm: 6 }}>
                                <TextField
                                  fullWidth
                                  required
                                  label="Phone Number"
                                  placeholder="0300-1234567"
                                  value={patientPhone}
                                  onChange={(e) =>
                                    setPatientPhone(e.target.value)
                                  }
                                  helperText="Pakistani or international format (e.g. 0300-1234567)"
                                  sx={inputSx}
                                />
                              </Grid>
                              <Grid size={{ xs: 12, sm: 6 }}>
                                <TextField
                                  fullWidth
                                  required
                                  type="date"
                                  label="Date of Birth"
                                  value={patientDob}
                                  onChange={(e) =>
                                    setPatientDob(e.target.value)
                                  }
                                  slotProps={{
                                    inputLabel: { shrink: true },
                                    htmlInput: { max: pakistanToday() },
                                  }}
                                  sx={inputSx}
                                />
                              </Grid>
                              <Grid size={12}>
                                <TextField
                                  fullWidth
                                  select
                                  label="Visit Type"
                                  value={visit}
                                  onChange={(e) =>
                                    selectVisitMode(e.target.value)
                                  }
                                  sx={inputSx}
                                >
                                  {modes.map((m) => (
                                    <MenuItem key={m} value={m}>
                                      {m === "Online"
                                        ? "Online Video Consultation"
                                        : "In-Clinic Physical Visit"}
                                    </MenuItem>
                                  ))}
                                </TextField>
                              </Grid>
                              <Grid size={12}>
                                <TextField
                                  fullWidth
                                  required
                                  multiline
                                  rows={3}
                                  label="Reason for Visit / Symptoms"
                                  placeholder="Briefly describe your symptoms, duration, or questions for the doctor..."
                                  value={reason}
                                  onChange={(e) => setReason(e.target.value)}
                                  sx={inputSx}
                                />
                              </Grid>
                            </Grid>
                          </>
                        )}

                        {step === 3 && (
                          <>
                            <Typography
                              variant="h5"
                              sx={{ mb: 1, fontWeight: 800 }}
                            >
                              Payment & Fee
                            </Typography>
                            <Typography color="text.secondary" sx={{ mb: 3 }}>
                              {visit === "Physical"
                                ? "No advance payment is required for physical clinic visits."
                                : "Transfer the consultation fee via your JazzCash, EasyPaisa, or Bank app and submit your Transaction Reference ID (TID)."}
                            </Typography>

                            <Card
                              variant="outlined"
                              sx={{
                                p: 2.5,
                                borderRadius: 3,
                                mb: 3,
                                bgcolor: "#F0FDFA",
                                borderColor: "#CCFBF1",
                              }}
                            >
                              <Stack
                                direction="row"
                                sx={{
                                  justifyContent: "space-between",
                                  alignItems: "center",
                                }}
                              >
                                <Box>
                                  <Typography
                                    sx={{ fontWeight: 700, color: "#0F766E" }}
                                  >
                                    {visit === "Online"
                                      ? "Online Video Consultation Fee"
                                      : "In-Clinic Consultation Fee"}
                                  </Typography>
                                  <Typography
                                    variant="body2"
                                    color="text.secondary"
                                  >
                                    {doctor.name} · {doctor.specialization}
                                  </Typography>
                                </Box>
                                <Typography
                                  variant="h5"
                                  sx={{ fontWeight: 800, color: "#07998F" }}
                                >
                                  {feeDisplay}
                                </Typography>
                              </Stack>
                            </Card>

                            {visit === "Physical" ? (
                              <Alert
                                severity="info"
                                icon={<LocalHospitalIcon />}
                                sx={{ borderRadius: 2.5 }}
                              >
                                <Typography sx={{ fontWeight: 700 }}>
                                  Pay at Clinic upon arrival ({feeDisplay})
                                </Typography>
                                <Typography variant="body2" sx={{ mt: 0.5 }}>
                                  Clinic address:{" "}
                                  {doctor.clinicAddress ||
                                    doctor.city ||
                                    "Confirmed by clinic"}
                                  . Please arrive 10 minutes before your slot.
                                </Typography>
                              </Alert>
                            ) : (
                              <Box>
                                <Card
                                  variant="outlined"
                                  sx={{
                                    p: 2.5,
                                    mb: 3,
                                    borderRadius: 3,
                                    bgcolor: "#F8FAFC",
                                    borderColor: "#cbd5e1",
                                  }}
                                >
                                  <Typography
                                    sx={{
                                      fontWeight: 800,
                                      fontSize: 15,
                                      color: "#15384B",
                                      mb: 1,
                                    }}
                                  >
                                    Doctor Payout Account / ڈاکٹر کا اکاؤنٹ
                                  </Typography>
                                  {payoutInfo?.configured ? (
                                    <>
                                      <Typography variant="body2">
                                        <strong>Method:</strong> {payoutInfo.method}
                                        {payoutInfo.bankName ? ` (${payoutInfo.bankName})` : ""}
                                      </Typography>
                                      <Typography variant="body2">
                                        <strong>Account Title:</strong> {payoutInfo.accountTitle}
                                      </Typography>
                                      <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", mt: 0.5, flexWrap: "wrap" }}>
                                        <Typography variant="body2">
                                          <strong>Account / IBAN:</strong>{" "}
                                          <code>{payoutInfo.accountNumber}</code>
                                        </Typography>
                                        <Button
                                          size="small"
                                          variant="outlined"
                                          startIcon={<ContentCopyRoundedIcon sx={{ fontSize: 14 }} />}
                                          onClick={() => {
                                            navigator.clipboard?.writeText(payoutInfo.accountNumber).catch(() => {});
                                            setCopiedAccount(true);
                                            setTimeout(() => setCopiedAccount(false), 2000);
                                          }}
                                          sx={{ textTransform: "none", py: 0.2, fontSize: 12 }}
                                        >
                                          {copiedAccount ? "Copied!" : "Copy Number"}
                                        </Button>
                                      </Stack>
                                    </>
                                  ) : (
                                    <Alert
                                      severity="warning"
                                      sx={{ my: 1 }}
                                      action={
                                        modes.includes("In-Clinic") ? (
                                          <Button
                                            size="small"
                                            variant="contained"
                                            onClick={() => {
                                              setVisit("In-Clinic");
                                              setStep(1);
                                            }}
                                            sx={{ bgcolor: "#07998F", textTransform: "none", fontWeight: 700, whiteSpace: "nowrap" }}
                                          >
                                            Switch to In-Clinic Visit (Pay at Clinic)
                                          </Button>
                                        ) : undefined
                                      }
                                    >
                                      This doctor has not configured a direct payout account yet. Online receipt submission is disabled—please switch to an In-Clinic visit (Pay at Clinic).
                                    </Alert>
                                  )}
                                  <Divider sx={{ my: 1.5 }} />
                                  <Typography sx={{ fontWeight: 700, fontSize: 13, color: "#0F766E", mb: 0.5 }}>
                                    3-Step Direct Transfer Guide (English &amp; اردو):
                                  </Typography>
                                  <Stack spacing={0.6} sx={{ fontSize: 12.5, color: "#475569" }}>
                                    <Typography variant="caption" sx={{ display: "block" }}>
                                      <strong>1.</strong> Copy the account number above and open your JazzCash, EasyPaisa, or Banking app. — اوپر دیا گیا نمبر کاپی کریں اور اپنی جاز کیش، ایزی پیسہ یا بینک ایپ کھولیں۔
                                    </Typography>
                                    <Typography variant="caption" sx={{ display: "block" }}>
                                      <strong>2.</strong> Transfer <strong>{feeDisplay}</strong> (your bank app handles PIN/OTP securely). — <strong>{feeDisplay}</strong> ٹرانسفر کریں۔
                                    </Typography>
                                    <Typography variant="caption" sx={{ display: "block" }}>
                                      <strong>3.</strong> Enter your Sender Number and Transaction ID (TID) below. — نیچے اپنا نمبر اور ٹرانزیکشن آئی ڈی (TID) درج کریں۔
                                    </Typography>
                                  </Stack>
                                </Card>

                                <Box
                                  component="fieldset"
                                  disabled={!payoutInfo?.configured}
                                  sx={{
                                    border: 0,
                                    p: 0,
                                    m: 0,
                                    opacity: payoutInfo?.configured ? 1 : 0.5,
                                    pointerEvents: payoutInfo?.configured ? "auto" : "none",
                                  }}
                                >
                                <Typography
                                  sx={{ fontWeight: 700, mb: 1.5, fontSize: 15 }}
                                >
                                  Select Your Transfer Method
                                </Typography>
                                <RadioGroup
                                  value={transferMethod}
                                  onChange={(e) =>
                                    setTransferMethod(
                                      e.target.value as TransferMethod,
                                    )
                                  }
                                >
                                  <Grid container spacing={1.5} sx={{ mb: 2.5 }}>
                                    {[
                                      {
                                        id: "JazzCash" as const,
                                        desc: "JazzCash Mobile Wallet",
                                        icon: <AccountBalanceWalletRoundedIcon />,
                                      },
                                      {
                                        id: "EasyPaisa" as const,
                                        desc: "EasyPaisa Mobile Wallet",
                                        icon: <PaymentRoundedIcon />,
                                      },
                                      {
                                        id: "Bank Transfer" as const,
                                        desc: "IBFT / Bank App Transfer",
                                        icon: <AccountBalanceRoundedIcon />,
                                      },
                                    ].map((g) => (
                                      <Grid size={{ xs: 12, sm: 4 }} key={g.id}>
                                        <Card
                                          variant="outlined"
                                          onClick={() =>
                                            setTransferMethod(g.id)
                                          }
                                          sx={{
                                            p: 1.5,
                                            cursor: "pointer",
                                            borderRadius: 2.5,
                                            borderColor:
                                              transferMethod === g.id
                                                ? "#07998F"
                                                : "#e2e8f0",
                                            bgcolor:
                                              transferMethod === g.id
                                                ? "#f0f9f8"
                                                : "#fff",
                                          }}
                                        >
                                          <FormControlLabel
                                            value={g.id}
                                            control={<Radio size="small" />}
                                            label={
                                              <Box>
                                                <Typography
                                                  sx={{
                                                    fontWeight: 700,
                                                    fontSize: 13,
                                                  }}
                                                >
                                                  {g.id}
                                                </Typography>
                                                <Typography
                                                  variant="caption"
                                                  color="text.secondary"
                                                >
                                                  {g.desc}
                                                </Typography>
                                              </Box>
                                            }
                                          />
                                        </Card>
                                      </Grid>
                                    ))}
                                  </Grid>
                                </RadioGroup>

                                <Grid container spacing={2}>
                                  <Grid size={{ xs: 12, sm: 6 }}>
                                    <TextField
                                      fullWidth
                                      required
                                      label="Sender Mobile / Account Number"
                                      placeholder="0300-1234567"
                                      value={senderAccount}
                                      onChange={(e) =>
                                        setSenderAccount(e.target.value)
                                      }
                                      sx={inputSx}
                                    />
                                  </Grid>
                                  <Grid size={{ xs: 12, sm: 6 }}>
                                    <TextField
                                      fullWidth
                                      required
                                      label="Transaction Reference ID (TID)"
                                      placeholder="e.g. TID-98451230"
                                      value={transactionId}
                                      onChange={(e) =>
                                        setTransactionId(e.target.value)
                                      }
                                      sx={inputSx}
                                    />
                                  </Grid>
                                  <Grid size={{ xs: 12 }}>
                                    <Stack spacing={1}>
                                      <Button
                                        component="label"
                                        variant="outlined"
                                        sx={{ alignSelf: "flex-start", textTransform: "none", borderRadius: "10px", borderColor: "#07998F", color: "#07998F", fontWeight: 700 }}
                                      >
                                        {receiptFile ? `Screenshot: ${receiptFile.name}` : "Upload Transaction Screenshot (JPG, PNG, WebP, max 5 MiB)"}
                                        <input
                                          type="file"
                                          hidden
                                          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                                          onChange={async (e) => {
                                            const f = e.target.files?.[0] || null;
                                            if (receiptPreviewUrl) URL.revokeObjectURL(receiptPreviewUrl);
                                            if (!f) {
                                              setReceiptFile(null);
                                              setReceiptPreviewUrl(null);
                                              return;
                                            }
                                            const errMsg = await validateReceiptImageFile(f);
                                            if (errMsg) {
                                              e.target.value = "";
                                              setReceiptFile(null);
                                              setReceiptPreviewUrl(null);
                                              setError(errMsg);
                                              return;
                                            }
                                            setError("");
                                            setReceiptFile(f);
                                            setReceiptPreviewUrl(URL.createObjectURL(f));
                                          }}
                                        />
                                      </Button>
                                      {receiptPreviewUrl && (
                                        <Box sx={{ mt: 0.5, border: "1px solid #CBD5E1", borderRadius: 2, p: 1, bgcolor: "#FFFFFF", maxWidth: 260 }}>
                                          <img src={receiptPreviewUrl} alt="Transaction Screenshot Preview" style={{ width: "100%", maxHeight: 160, objectFit: "contain", display: "block", borderRadius: 6 }} />
                                        </Box>
                                      )}
                                    </Stack>
                                  </Grid>
                                </Grid>
                                </Box>
                              </Box>
                            )}
                          </>
                        )}

                        {step === 4 && (
                          <>
                            <Typography
                              variant="h5"
                              sx={{ mb: 3, fontWeight: 800 }}
                            >
                              Review & Confirm
                            </Typography>
                            <Card
                              variant="outlined"
                              sx={{
                                p: 2.5,
                                borderRadius: 3,
                                bgcolor: "#fafcfc",
                              }}
                            >
                              <Typography sx={{ fontWeight: 700, fontSize: 16 }}>
                                {doctor.name} · {doctor.specialization}
                              </Typography>
                              <Typography sx={{ mt: 1 }}>
                                <strong>Date & Time:</strong> {date} at {time}{" "}
                                (Pakistan time)
                              </Typography>
                              <Typography sx={{ mt: 0.5 }}>
                                <strong>Visit Mode:</strong>{" "}
                                {visit === "Physical"
                                  ? "In-Clinic Physical Visit"
                                  : "Online Video Consultation"}
                              </Typography>
                              <Divider sx={{ my: 2 }} />
                              <Typography sx={{ fontWeight: 700, mb: 0.5 }}>
                                Patient Information
                              </Typography>
                              <Typography variant="body2">
                                {account.name || "Patient"} · {account.email}
                              </Typography>
                              <Typography variant="body2" sx={{ mt: 0.5 }}>
                                <strong>Phone:</strong> {patientPhone} ·{" "}
                                <strong>DOB:</strong> {patientDob}
                              </Typography>
                              <Typography variant="body2" sx={{ mt: 0.5 }}>
                                <strong>Reason / Symptoms:</strong> {reason}
                              </Typography>
                              <Divider sx={{ my: 2 }} />
                              <Stack
                                direction="row"
                                sx={{
                                  justifyContent: "space-between",
                                  alignItems: "center",
                                  flexWrap: "wrap",
                                  gap: 1,
                                }}
                              >
                                <Typography
                                  variant="h6"
                                  sx={{ color: "#07998F", fontWeight: 800 }}
                                >
                                  Consultation fee: {feeDisplay}
                                </Typography>
                                <Chip
                                  label={
                                    visit === "Online"
                                      ? `${transferMethod} · TID: ${transactionId.trim()} (Pending Verification)`
                                      : "Pay at Clinic upon arrival"
                                  }
                                  color={
                                    visit === "Online" ? "warning" : "default"
                                  }
                                  sx={{ fontWeight: 700 }}
                                />
                              </Stack>
                            </Card>
                            <FormControlLabel
                              sx={{ mt: 2 }}
                              control={
                                <Checkbox
                                  checked={agreed}
                                  onChange={(e) => setAgreed(e.target.checked)}
                                />
                              }
                              label="I confirm these details are accurate and understand the appointment awaits doctor confirmation."
                            />
                          </>
                        )}

                        {step === 5 && receipt && (
                          <Box sx={{ py: 3, textAlign: "center" }}>
                            <CheckCircleIcon
                              sx={{ fontSize: 70, color: "#07998F" }}
                            />
                            <Typography variant="h4" sx={{ fontWeight: 800 }}>
                              Appointment Request Submitted
                            </Typography>
                            <Stack
                              direction="row"
                              spacing={1}
                              sx={{ justifyContent: "center", my: 2 }}
                            >
                              <Chip label={receipt.status} color="primary" />
                              <Chip
                                label={
                                  receipt.paymentStatus ||
                                  (visit === "Online"
                                    ? "Pending Verification"
                                    : "Pay at Clinic")
                                }
                                color={
                                  visit === "Online" ? "warning" : "default"
                                }
                              />
                            </Stack>
                            <Typography>
                              {doctor.name} ·{" "}
                              {receipt.appointmentDate.slice(0, 10)} at{" "}
                              {receipt.slotTime} (
                              {visit === "Online"
                                ? "Online Video"
                                : "In-Clinic"}
                              )
                            </Typography>
                            {receipt.paymentRef && (
                              <Typography
                                variant="body2"
                                color="text.secondary"
                                sx={{ mt: 1 }}
                              >
                                Transaction TID: {receipt.paymentRef}
                              </Typography>
                            )}
                            <Typography
                              variant="body2"
                              sx={{ mt: 1.5, overflowWrap: "anywhere" }}
                            >
                              Appointment ID: {receipt.id}
                            </Typography>
                            <Stack
                              direction={{ xs: "column", sm: "row" }}
                              spacing={2}
                              sx={{ mt: 3, justifyContent: "center" }}
                            >
                              <Button
                                component={Link}
                                href={appointmentsUrl}
                                variant="contained"
                                sx={{ bgcolor: "#07998F" }}
                              >
                                My Appointments
                              </Button>
                              <Button
                                component={Link}
                                href="/"
                                variant="outlined"
                              >
                                Home
                              </Button>
                            </Stack>
                          </Box>
                        )}

                        {step < 5 && (
                          <Stack
                            direction="row"
                            spacing={2}
                            sx={{ mt: 4, justifyContent: "space-between" }}
                          >
                            <Button
                              disabled={busy || step === 0}
                              onClick={() => {
                                setError("");
                                setStep((s) => s - 1);
                              }}
                            >
                              Back
                            </Button>
                            <Button
                              variant="contained"
                              onClick={next}
                              disabled={
                                busy ||
                                (step === 0 && !modes.includes(visit)) ||
                                (step === 1 && (!time || !availability)) ||
                                (step === 3 &&
                                  visit === "Online" &&
                                  (!payoutInfo?.configured ||
                                    !senderAccount.trim() ||
                                    !transactionId.trim())) ||
                                (step === 4 && !agreed)
                              }
                              sx={{
                                borderRadius: "10px",
                                px: 4,
                                bgcolor: "#07998F",
                              }}
                            >
                              {busy
                                ? "Saving booking..."
                                : step === 3 && visit === "Online"
                                  ? "Submit Payment Receipt & Continue →"
                                  : step === 4
                                    ? "Confirm & Book"
                                    : "Continue →"}
                            </Button>
                          </Stack>
                        )}
                      </Paper>
                    </motion.div>
                  </AnimatePresence>
                )}
              </Grid>
              <Grid size={{ xs: 12, md: 5, lg: 4 }}>
                <Box sx={{ position: { md: "sticky" }, top: 20 }}>
                  <motion.div
                    animate={{ y: [0, -6, 0] }}
                    transition={{
                      repeat: Infinity,
                      duration: 4,
                      ease: "easeInOut",
                    }}
                  >
                    <Paper
                      elevation={0}
                      sx={{
                        p: 3.5,
                        borderRadius: "24px",
                        background:
                          "linear-gradient(135deg,#ffffff 0%,#f0f9f8 100%)",
                        border: "1px solid #dce8ed",
                        boxShadow: "0 20px 40px rgba(7,155,145,.08)",
                        textAlign: "center",
                      }}
                    >
                      <Avatar
                        src={
                          doctor.hasPhoto
                            ? `${API_URL}/doctors/${encodeURIComponent(doctor.id)}/photo`
                            : undefined
                        }
                        sx={{
                          width: 96,
                          height: 96,
                          mx: "auto",
                          mb: 2,
                          bgcolor: "#e1f5f4",
                          color: "#07998F",
                          border: "3px solid #07998F",
                          fontSize: 32,
                        }}
                      >
                        {doctor.name?.slice(0, 1)}
                      </Avatar>
                      <Typography variant="h6" sx={{ fontWeight: 800 }}>
                        {doctor.name}
                      </Typography>
                      <Typography color="primary" sx={{ fontWeight: 600 }}>
                        {doctor.specialization}
                      </Typography>
                      <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{ my: 1 }}
                      >
                        {doctor.qualifications || "Qualifications not provided"}
                      </Typography>
                      <Chip
                        icon={<VerifiedIcon />}
                        label="Verified doctor"
                        size="small"
                        sx={{ bgcolor: "#e1f5f4", color: "#07998F" }}
                      />
                      <Divider sx={{ my: 2 }} />
                      <Typography variant="body2">
                        {doctor.clinicAddress ||
                          doctor.city ||
                          "Clinic location not provided"}
                      </Typography>
                      <Typography sx={{ mt: 2, fontWeight: 700 }}>
                        Fee: {feeDisplay}
                      </Typography>
                      <WeeklyScheduleList
                        schedules={workingSchedules}
                        onSelectDay={(nextDate) => {
                          setDate(nextDate);
                          if (step === 0) setStep(1);
                        }}
                      />
                      <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{ mt: 2 }}
                      >
                        Real working hours. Booking requests require doctor
                        confirmation.
                      </Typography>
                    </Paper>
                  </motion.div>
                </Box>
              </Grid>
            </Grid>
          </>
        )}
      </Container>
      <Snackbar
        open={Boolean(bookingNotice)}
        autoHideDuration={4200}
        onClose={() => setBookingNotice("")}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        sx={{ bottom: { xs: 12, sm: 24 }, left: { xs: 12, sm: "50%" }, right: { xs: 12, sm: "auto" }, maxWidth: { xs: "calc(100vw - 24px)", sm: 460 } }}
      >
        <Alert severity="success" variant="filled" onClose={() => setBookingNotice("")} sx={{ width: "100%", py: 0.5, borderRadius: 2, alignItems: "center", "& .MuiAlert-message": { minWidth: 0, fontSize: { xs: 13, sm: 14 }, lineHeight: 1.35 } }}>
          {bookingNotice}
        </Alert>
      </Snackbar>
    </Box>
  );
}
