"use client";
import { useState } from "react";
import {
  Alert,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Typography,
} from "@mui/material";
import { DoctorProfile, doctorMutation } from "@/lib/doctors-api";
export default function DoctorReview({
  doctor,
  onSaved,
  onClose,
}: {
  doctor: DoctorProfile;
  onSaved: (d: DoctorProfile) => void;
  onClose: () => void;
}) {
  const [reason, setReason] = useState(
    doctor.verificationRejectionReason || "",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function review(status: "Verified" | "Rejected") {
    setBusy(true);
    setError("");
    try {
      const result = await doctorMutation<DoctorProfile>(
        `/doctors/${doctor.id}/verify`,
        "PATCH",
        {
          status,
          reason,
          credentials: {
            name: doctor.name,
            qualifications: doctor.qualifications,
            specialization: doctor.specialization,
            licenseNumber: doctor.licenseNumber,
          },
        },
      );
      onSaved(result);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Review could not be saved.");
    } finally {
      setBusy(false);
    }
  }
  async function feature() {
    setBusy(true);
    setError("");
    try {
      onSaved(
        await doctorMutation<DoctorProfile>(
          `/doctors/${doctor.id}/top`,
          "PATCH",
          { isTopDoctor: !doctor.isTopDoctor },
        ),
      );
      onClose();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not update featured status.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      open
      onClose={busy ? undefined : onClose}
      fullWidth
      maxWidth="md"
      slotProps={{ paper: { sx: { borderRadius: 3 } } }}
    >
      <DialogTitle>Review {doctor.name || doctor.email}</DialogTitle>
      <DialogContent>
        {Object.entries({
          Name: doctor.name,
          Email: doctor.email,
          Qualifications: doctor.qualifications,
          Specialization: doctor.specialization,
          License: doctor.licenseNumber,
          Clinic: doctor.clinicName,
          Address: doctor.clinicAddress,
          City: doctor.city,
          Gender: doctor.gender,
          Languages: doctor.languages?.join(", "),
          "Consultation types": doctor.consultationTypes?.join(", "),
          "Fee (PKR)": doctor.consultationFee,
          "Experience (years)": doctor.experienceYears,
          About: doctor.about,
          Services: doctor.services?.join(", "),
          Status: doctor.verificationStatus,
        }).map(([key, value]) => (
          <Typography key={key} sx={{ my: 1, whiteSpace: "pre-wrap" }}>
            <strong>{key}:</strong> {value ?? "Not provided"}
          </Typography>
        ))}
        <Alert severity="info" sx={{ my: 2 }}>
          Review these submitted credentials before approving. Document uploads
          and automatic license verification are not available.
        </Alert>
        <TextField
          fullWidth
          multiline
          label="Rejection reason (required to reject)"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        {error && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {error}
          </Alert>
        )}
      </DialogContent>
      <DialogActions sx={{ flexWrap: "wrap" }}>
        <Button disabled={busy} onClick={onClose}>
          Close
        </Button>
        {doctor.isVerified && (
          <Button disabled={busy} onClick={feature}>
            {doctor.isTopDoctor ? "Remove featured" : "Feature on home page"}
          </Button>
        )}
        <Button
          disabled={busy || !reason.trim()}
          color="error"
          onClick={() => review("Rejected")}
        >
          Reject
        </Button>
        <Button
          disabled={busy}
          variant="contained"
          onClick={() => review("Verified")}
        >
          Approve reviewed credentials
        </Button>
      </DialogActions>
    </Dialog>
  );
}
