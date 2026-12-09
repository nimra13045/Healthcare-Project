"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Paper,
  Rating,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import { API_URL, apiFetch } from "@/lib/auth-api";
import { storedToken, tokenClaims } from "@/lib/auth-session";

interface ReviewItem {
  id: string;
  rating: number;
  comment: string;
  patientName: string;
  createdAt: string;
}

interface ReviewsPayload {
  doctorId: string;
  averageRating: number;
  reviewCount: number;
  reviews: ReviewItem[];
}

export default function PatientReviewsSection({ doctorId }: { doctorId: string }) {
  const [data, setData] = useState<ReviewsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [rating, setRating] = useState<number | null>(5);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState("");
  const [isPatient, setIsPatient] = useState(false);

  useEffect(() => {
    const token = storedToken();
    const session = token ? tokenClaims(token) : null;
    setIsPatient(session?.role === "patient");
  }, []);

  const fetchReviews = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const res = await fetch(`${API_URL}/doctors/${encodeURIComponent(doctorId)}/reviews`, { cache: "no-store" });
      if (!res.ok) throw new Error("Unable to load verified reviews.");
      setData(await res.json());
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Unable to load verified reviews.");
    } finally {
      setLoading(false);
    }
  }, [doctorId]);

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError("");
    setSubmitSuccess("");
    if (!rating || rating < 1 || rating > 5) {
      setSubmitError("Please select a rating from 1 to 5 stars.");
      return;
    }
    if (!comment.trim()) {
      setSubmitError("Please write a short review comment.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch(`/doctors/${encodeURIComponent(doctorId)}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, comment: comment.trim() }),
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        setSubmitError(payload?.message || "Could not submit review.");
        return;
      }
      setComment("");
      setSubmitSuccess("Thank you! Your verified review has been published.");
      await fetchReviews();
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : "Could not submit review.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Paper elevation={0} sx={{ p: 3, border: "1px solid #E3ECEF", borderRadius: 3 }}>
      <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 2, flexWrap: "wrap", gap: 1 }}>
        <Typography variant="h6" sx={{ color: "#15384B", fontWeight: 800 }}>
          Verified Patient Reviews
        </Typography>
        {data && (
          <Chip
            icon={<StarRoundedIcon sx={{ color: "#F59E0B !important" }} />}
            label={data.reviewCount > 0 ? `${data.averageRating} (${data.reviewCount} review${data.reviewCount === 1 ? "" : "s"})` : "No reviews yet"}
            sx={{ bgcolor: "#FEF3C7", color: "#92400E", fontWeight: 700 }}
          />
        )}
      </Stack>

      {loading && (
        <Stack direction="row" spacing={1} sx={{ alignItems: "center", py: 2 }}>
          <CircularProgress size={18} />
          <Typography sx={{ color: "#64748B", fontSize: 14 }}>Loading verified reviews...</Typography>
        </Stack>
      )}
      {loadError && <Alert severity="error" sx={{ mb: 2 }}>{loadError}</Alert>}

      {!loading && data && data.reviews.length === 0 && (
        <Typography sx={{ color: "#64748B", fontSize: 14, mb: 2 }}>
          No verified patient reviews yet. Reviews can only be submitted after a completed appointment.
        </Typography>
      )}

      {!loading && data && data.reviews.length > 0 && (
        <Stack spacing={1.5} sx={{ mb: 3 }}>
          {data.reviews.map((r) => (
            <Box key={r.id} sx={{ p: 2, borderRadius: 2, bgcolor: "#F8FAFC", border: "1px solid #E2E8F0" }}>
              <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 0.5 }}>
                <Typography sx={{ fontWeight: 700, fontSize: 14, color: "#15384B" }}>{r.patientName}</Typography>
                <Rating value={r.rating} readOnly size="small" />
              </Stack>
              <Typography sx={{ color: "#475569", fontSize: 14, lineHeight: 1.6 }}>{r.comment}</Typography>
              <Typography sx={{ color: "#94A3B8", fontSize: 11.5, mt: 0.5 }}>
                {new Date(r.createdAt).toLocaleDateString()}
              </Typography>
            </Box>
          ))}
        </Stack>
      )}

      {isPatient && (
        <Box component="form" onSubmit={handleSubmit} sx={{ pt: 2, borderTop: "1px solid #E2E8F0" }}>
          <Typography sx={{ fontWeight: 700, fontSize: 14.5, color: "#15384B", mb: 1 }}>
            Leave a Verified Review
          </Typography>
          {submitError && <Alert severity="error" sx={{ mb: 1.5 }}>{submitError}</Alert>}
          {submitSuccess && <Alert severity="success" sx={{ mb: 1.5 }}>{submitSuccess}</Alert>}
          <Stack spacing={1.5}>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
              <Typography sx={{ fontSize: 13.5, color: "#475569" }}>Rating:</Typography>
              <Rating value={rating} onChange={(_, val) => setRating(val)} />
            </Stack>
            <TextField
              label="Your experience"
              multiline
              minRows={2}
              maxRows={5}
              fullWidth
              size="small"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share feedback from your completed consultation..."
            />
            <Box>
              <Button
                type="submit"
                variant="contained"
                disabled={submitting}
                sx={{ bgcolor: "#07998F", "&:hover": { bgcolor: "#067D75" }, textTransform: "none", fontWeight: 700 }}
              >
                {submitting ? "Submitting..." : "Submit Review"}
              </Button>
            </Box>
          </Stack>
        </Box>
      )}
    </Paper>
  );
}
