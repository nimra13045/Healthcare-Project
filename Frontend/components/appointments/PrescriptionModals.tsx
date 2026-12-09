"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/auth-api";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import PrintRoundedIcon from "@mui/icons-material/PrintRounded";
import MedicationRoundedIcon from "@mui/icons-material/MedicationRounded";

export type MedicineItem = {
  name: string;
  dosage: string;
  duration: string;
};

export type PrescriptionRecord = {
  id: string;
  appointmentId: string;
  diagnosis: string;
  medicines: MedicineItem[];
  advice: string;
  followUpDate: string | null;
  labTests?: string | null;
  nutritionPlan?: string | null;
  rehabExercises?: string | null;
  createdAt: string;
  updatedAt: string;
  appointment?: {
    id: string;
    status: string;
    appointmentDate: string;
    slotTime: string;
  };
  doctor?: {
    id: string;
    name: string;
    specialization: string;
    pmdcNumber: string;
  };
  patient?: {
    id: string;
    name: string;
    email: string;
  };
};

export function DoctorPrescriptionDialog({
  open,
  appointmentId,
  patientName,
  hasExisting,
  onClose,
  onSaved,
}: {
  open: boolean;
  appointmentId: string | null;
  patientName: string;
  hasExisting?: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [diagnosis, setDiagnosis] = useState("");
  const [medicines, setMedicines] = useState<MedicineItem[]>([{ name: "", dosage: "", duration: "" }]);
  const [advice, setAdvice] = useState("");
  const [followUpDate, setFollowUpDate] = useState("");
  const [labTests, setLabTests] = useState("");
  const [nutritionPlan, setNutritionPlan] = useState("");
  const [rehabExercises, setRehabExercises] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || !appointmentId) return;
    setError("");
    if (!hasExisting) {
      setDiagnosis("");
      setMedicines([{ name: "", dosage: "", duration: "" }]);
      setAdvice("");
      setFollowUpDate("");
      setLabTests("");
      setNutritionPlan("");
      setRehabExercises("");
      return;
    }
    let active = true;
    setLoading(true);
    apiFetch(`/appointments/${encodeURIComponent(appointmentId)}/prescription`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: PrescriptionRecord | null) => {
        if (!active || !data) return;
        setDiagnosis(data.diagnosis || "");
        setMedicines(
          Array.isArray(data.medicines) && data.medicines.length
            ? data.medicines
            : [{ name: "", dosage: "", duration: "" }],
        );
        setAdvice(data.advice || "");
        setFollowUpDate(data.followUpDate || "");
        setLabTests(data.labTests || "");
        setNutritionPlan(data.nutritionPlan || "");
        setRehabExercises(data.rehabExercises || "");
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, appointmentId, hasExisting]);

  const handleSave = async () => {
    if (!appointmentId) return;
    const cleanMeds = medicines
      .map((m) => ({
        name: m.name.trim(),
        dosage: m.dosage.trim(),
        duration: m.duration.trim(),
      }))
      .filter((m) => m.name.length > 0);

    if (!diagnosis.trim()) {
      setError("Diagnosis is required.");
      return;
    }
    if (!cleanMeds.length) {
      setError("Please add at least one medicine.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const res = await apiFetch(`/appointments/${encodeURIComponent(appointmentId)}/prescription`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          diagnosis: diagnosis.trim(),
          medicines: cleanMeds,
          advice: advice.trim(),
          followUpDate: followUpDate.trim() || null,
          labTests: labTests.trim() || null,
          nutritionPlan: nutritionPlan.trim() || null,
          rehabExercises: rehabExercises.trim() || null,
        }),
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok) throw new Error(payload?.message || "Failed to save e-prescription.");
      onSaved();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save e-prescription.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ fontWeight: 800, display: "flex", alignItems: "center", gap: 1 }}>
        <MedicationRoundedIcon sx={{ color: "#07998F" }} />
        {hasExisting ? "Edit E-Prescription" : "Write E-Prescription"} — {patientName}
      </DialogTitle>
      <DialogContent dividers>
        {loading ? (
          <Box sx={{ py: 4, display: "flex", justifyContent: "center" }}>
            <CircularProgress size={28} sx={{ color: "#07998F" }} />
          </Box>
        ) : (
          <Stack spacing={2.5} sx={{ mt: 0.5 }}>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField
              label="Clinical Diagnosis"
              value={diagnosis}
              onChange={(e) => setDiagnosis(e.target.value)}
              fullWidth
              required
              placeholder="e.g., Acute Viral Pharyngitis"
            />

            <Box>
              <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", mb: 1 }}>
                <Typography sx={{ fontWeight: 700, fontSize: 14, color: "#15384B" }}>
                  Medicines (Rx)
                </Typography>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<AddRoundedIcon />}
                  onClick={() => setMedicines((prev) => [...prev, { name: "", dosage: "", duration: "" }])}
                  sx={{ textTransform: "none", fontWeight: 700 }}
                >
                  Add Medicine
                </Button>
              </Stack>

              <Stack spacing={1.2}>
                {medicines.map((med, idx) => (
                  <Stack key={idx} direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ alignItems: "center" }}>
                    <TextField
                      size="small"
                      label="Medicine Name"
                      value={med.name}
                      onChange={(e) =>
                        setMedicines((prev) => prev.map((m, i) => (i === idx ? { ...m, name: e.target.value } : m)))
                      }
                      sx={{ flex: 2 }}
                      placeholder="e.g., Paracetamol 500mg"
                      fullWidth
                    />
                    <TextField
                      size="small"
                      label="Dosage"
                      value={med.dosage}
                      onChange={(e) =>
                        setMedicines((prev) => prev.map((m, i) => (i === idx ? { ...m, dosage: e.target.value } : m)))
                      }
                      sx={{ flex: 1.3 }}
                      placeholder="1 tab twice daily"
                      fullWidth
                    />
                    <TextField
                      size="small"
                      label="Duration"
                      value={med.duration}
                      onChange={(e) =>
                        setMedicines((prev) => prev.map((m, i) => (i === idx ? { ...m, duration: e.target.value } : m)))
                      }
                      sx={{ flex: 1 }}
                      placeholder="5 days"
                      fullWidth
                    />
                    <IconButton
                      size="small"
                      color="error"
                      disabled={medicines.length <= 1}
                      onClick={() => setMedicines((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label="Remove medicine"
                    >
                      <DeleteOutlineRoundedIcon fontSize="small" />
                    </IconButton>
                  </Stack>
                ))}
              </Stack>
            </Box>

            <TextField
              label="Clinical Advice & Notes"
              value={advice}
              onChange={(e) => setAdvice(e.target.value)}
              fullWidth
              multiline
              minRows={2}
              placeholder="Hydration, rest, avoid cold beverages..."
            />

            <TextField
              label="Recommended Lab Tests (Optional)"
              value={labTests}
              onChange={(e) => setLabTests(e.target.value)}
              fullWidth
              multiline
              minRows={2}
              placeholder="e.g., CBC, Fasting Lipid Profile, HbA1c..."
            />

            <TextField
              label="Nutrition & Diet Plan (Optional)"
              value={nutritionPlan}
              onChange={(e) => setNutritionPlan(e.target.value)}
              fullWidth
              multiline
              minRows={2}
              placeholder="e.g., High-protein balanced meals, 2.5L water/day, low sodium..."
            />

            <TextField
              label="Physiotherapy / DPT Exercises & Rehab Plan (Optional)"
              value={rehabExercises}
              onChange={(e) => setRehabExercises(e.target.value)}
              fullWidth
              multiline
              minRows={2}
              placeholder="e.g., Cervical isometric stretches 10 reps x 2/day, posture correction..."
            />

            <TextField
              label="Follow-Up Date (Optional)"
              type="date"
              value={followUpDate}
              onChange={(e) => setFollowUpDate(e.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
              sx={{ maxWidth: 260 }}
            />
          </Stack>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button disabled={saving} onClick={onClose} sx={{ textTransform: "none" }}>
          Cancel
        </Button>
        <Button
          variant="contained"
          disabled={saving || loading}
          onClick={handleSave}
          sx={{ bgcolor: "#07998F", textTransform: "none", fontWeight: 700 }}
        >
          {saving ? "Saving..." : "Save E-Prescription"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function escapeHtml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function ViewPrescriptionDialog({
  open,
  appointmentId,
  onClose,
}: {
  open: boolean;
  appointmentId: string | null;
  onClose: () => void;
}) {
  const [rx, setRx] = useState<PrescriptionRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || !appointmentId) return;
    let active = true;
    setLoading(true);
    setError("");
    setRx(null);
    apiFetch(`/appointments/${encodeURIComponent(appointmentId)}/prescription`)
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok) throw new Error(data?.message || "Could not load e-prescription.");
        return data as PrescriptionRecord;
      })
      .then((data) => {
        if (active) setRx(data);
      })
      .catch((e) => {
        if (active) setError(e instanceof Error ? e.message : "Could not load e-prescription.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, appointmentId]);

  const handlePrint = () => {
    if (!rx) return;
    const win = window.open("", "_blank", "width=820,height=900");
    if (!win) {
      window.print();
      return;
    }
    const medRows = (rx.medicines || [])
      .map(
        (m, idx) =>
          `<tr>
            <td style="padding:8px;border:1px solid #cbd5e1;">${idx + 1}</td>
            <td style="padding:8px;border:1px solid #cbd5e1;font-weight:600;">${escapeHtml(m.name)}</td>
            <td style="padding:8px;border:1px solid #cbd5e1;">${escapeHtml(m.dosage || "As directed")}</td>
            <td style="padding:8px;border:1px solid #cbd5e1;">${escapeHtml(m.duration || "-")}</td>
          </tr>`,
      )
      .join("");
    const apptDate = rx.appointment?.appointmentDate
      ? new Date(rx.appointment.appointmentDate).toLocaleDateString()
      : new Date(rx.createdAt).toLocaleDateString();

    win.document.write(`<!doctype html>
<html>
<head>
  <title>MedBridge AI E-Prescription</title>
  <style>
    body { font-family: Arial, sans-serif; color: #0f172a; margin: 32px; line-height: 1.5; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #07998F; padding-bottom: 14px; margin-bottom: 18px; }
    .brand { font-size: 22px; font-weight: 800; color: #07998F; }
    .meta { font-size: 13px; color: #475569; }
    .box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 16px; margin-bottom: 16px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th { background: #f1f5f9; text-align: left; padding: 8px; border: 1px solid #cbd5e1; font-size: 13px; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">MedBridge AI — Digital E-Prescription</div>
      <div class="meta">Verified Consultation Summary</div>
    </div>
    <div class="meta" style="text-align:right;">
      <div><strong>${escapeHtml(rx.doctor?.name || "Doctor")}</strong></div>
      <div>${escapeHtml(rx.doctor?.specialization || "Specialist")}</div>
      <div>PMDC: ${escapeHtml(rx.doctor?.pmdcNumber || "Verified")}</div>
    </div>
  </div>
  <div class="box">
    <div><strong>Patient:</strong> ${escapeHtml(rx.patient?.name || "Patient")} (${escapeHtml(rx.patient?.email || "")})</div>
    <div><strong>Consultation Date:</strong> ${escapeHtml(apptDate)} ${escapeHtml(rx.appointment?.slotTime || "")}</div>
  </div>
  <div style="margin-bottom:14px;">
    <strong>Diagnosis:</strong> ${escapeHtml(rx.diagnosis)}
  </div>
  <div>
    <strong>Prescribed Medicines (Rx):</strong>
    <table>
      <thead>
        <tr><th>#</th><th>Medicine</th><th>Dosage</th><th>Duration</th></tr>
      </thead>
      <tbody>${medRows}</tbody>
    </table>
  </div>
  ${rx.advice ? `<div style="margin-top:16px;"><strong>Clinical Advice:</strong><br/>${escapeHtml(rx.advice)}</div>` : ""}
  ${rx.labTests ? `<div style="margin-top:12px;"><strong>Recommended Lab Tests:</strong><br/>${escapeHtml(rx.labTests)}</div>` : ""}
  ${rx.nutritionPlan ? `<div style="margin-top:12px;"><strong>Nutrition &amp; Diet Plan:</strong><br/>${escapeHtml(rx.nutritionPlan)}</div>` : ""}
  ${rx.rehabExercises ? `<div style="margin-top:12px;"><strong>Physiotherapy / DPT Rehab Plan:</strong><br/>${escapeHtml(rx.rehabExercises)}</div>` : ""}
  ${rx.followUpDate ? `<div style="margin-top:12px;"><strong>Follow-Up Date:</strong> ${escapeHtml(rx.followUpDate)}</div>` : ""}
</body>
</html>`);
    win.document.close();
    win.focus();
    win.print();
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span>MedBridge AI — E-Prescription Summary</span>
        {rx && (
          <Button
            size="small"
            variant="contained"
            startIcon={<PrintRoundedIcon />}
            onClick={handlePrint}
            sx={{ bgcolor: "#07998F", textTransform: "none", fontWeight: 700 }}
          >
            Print / Save PDF
          </Button>
        )}
      </DialogTitle>
      <DialogContent dividers>
        {loading && (
          <Box sx={{ py: 4, display: "flex", justifyContent: "center" }}>
            <CircularProgress size={28} sx={{ color: "#07998F" }} />
          </Box>
        )}
        {error && <Alert severity="error">{error}</Alert>}
        {rx && (
          <Stack spacing={2}>
            <Box
              sx={{
                p: 2,
                borderRadius: 2.5,
                bgcolor: "#F4FBF9",
                border: "1px solid #CBECE6",
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "space-between",
                gap: 2,
              }}
            >
              <Box>
                <Typography sx={{ fontWeight: 800, fontSize: 16, color: "#07998F" }}>
                  MedBridge AI Verified Rx
                </Typography>
                <Typography sx={{ fontSize: 13, color: "#475569" }}>
                  Patient: <strong>{rx.patient?.name}</strong> ({rx.patient?.email})
                </Typography>
                <Typography sx={{ fontSize: 12.5, color: "#64748B" }}>
                  Visit Date:{" "}
                  {rx.appointment?.appointmentDate
                    ? new Date(rx.appointment.appointmentDate).toLocaleDateString()
                    : new Date(rx.createdAt).toLocaleDateString()}{" "}
                  · {rx.appointment?.slotTime || ""}
                </Typography>
              </Box>
              <Box sx={{ textAlign: { xs: "left", sm: "right" } }}>
                <Typography sx={{ fontWeight: 800, fontSize: 15, color: "#15384B" }}>
                  {rx.doctor?.name}
                </Typography>
                <Typography sx={{ fontSize: 13, color: "#475569" }}>
                  {rx.doctor?.specialization}
                </Typography>
                <Typography sx={{ fontSize: 12, color: "#07998F", fontWeight: 700 }}>
                  PMDC: {rx.doctor?.pmdcNumber}
                </Typography>
              </Box>
            </Box>

            <Box>
              <Typography sx={{ fontSize: 12, fontWeight: 700, color: "#64748B", textTransform: "uppercase" }}>
                Diagnosis
              </Typography>
              <Typography sx={{ fontWeight: 700, color: "#15384B", mt: 0.4 }}>
                {rx.diagnosis}
              </Typography>
            </Box>

            <Divider />

            <Box>
              <Typography sx={{ fontSize: 12, fontWeight: 700, color: "#64748B", textTransform: "uppercase", mb: 1 }}>
                Medicines (Rx)
              </Typography>
              <Table size="small" sx={{ border: "1px solid #E2E8F0" }}>
                <TableHead sx={{ bgcolor: "#F8FAFC" }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 700 }}>#</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Medicine</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Dosage</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Duration</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {(rx.medicines || []).map((m, idx) => (
                    <TableRow key={idx}>
                      <TableCell>{idx + 1}</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>{m.name}</TableCell>
                      <TableCell>{m.dosage || "As directed"}</TableCell>
                      <TableCell>{m.duration || "-"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Box>

            {rx.advice && (
              <Box>
                <Typography sx={{ fontSize: 12, fontWeight: 700, color: "#64748B", textTransform: "uppercase" }}>
                  Clinical Advice
                </Typography>
                <Typography sx={{ color: "#334155", mt: 0.4, whiteSpace: "pre-line" }}>
                  {rx.advice}
                </Typography>
              </Box>
            )}

            {rx.labTests && (
              <Box>
                <Typography sx={{ fontSize: 12, fontWeight: 700, color: "#64748B", textTransform: "uppercase" }}>
                  Recommended Lab Tests
                </Typography>
                <Typography sx={{ color: "#334155", mt: 0.4, whiteSpace: "pre-line" }}>
                  {rx.labTests}
                </Typography>
              </Box>
            )}

            {rx.nutritionPlan && (
              <Box>
                <Typography sx={{ fontSize: 12, fontWeight: 700, color: "#64748B", textTransform: "uppercase" }}>
                  Nutrition &amp; Diet Plan
                </Typography>
                <Typography sx={{ color: "#334155", mt: 0.4, whiteSpace: "pre-line" }}>
                  {rx.nutritionPlan}
                </Typography>
              </Box>
            )}

            {rx.rehabExercises && (
              <Box>
                <Typography sx={{ fontSize: 12, fontWeight: 700, color: "#64748B", textTransform: "uppercase" }}>
                  Physiotherapy / DPT Rehab Plan
                </Typography>
                <Typography sx={{ color: "#334155", mt: 0.4, whiteSpace: "pre-line" }}>
                  {rx.rehabExercises}
                </Typography>
              </Box>
            )}

            {rx.followUpDate && (
              <Alert severity="info" sx={{ borderRadius: 2 }}>
                Recommended Follow-Up Date: <strong>{rx.followUpDate}</strong>
              </Alert>
            )}
          </Stack>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 1.5 }}>
        <Button onClick={onClose} sx={{ textTransform: "none" }}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}
