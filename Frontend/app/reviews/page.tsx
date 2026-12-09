"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Container,
  Divider,
  Grid,
  MenuItem,
  Paper,
  Rating,
  Skeleton,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import VerifiedRoundedIcon from "@mui/icons-material/VerifiedRounded";
import BusinessRoundedIcon from "@mui/icons-material/BusinessRounded";
import Navbar from "@/components/layout/Navbar";
import { useAuth } from "@/components/auth/AuthProvider";
import { API_URL, apiFetch } from "@/lib/auth-api";
import { loginUrl } from "@/lib/auth-session";

type DoctorReviewItem = {
  id: string;
  rating: number;
  comment: string;
  patientName: string;
  createdAt: string;
  doctorId: string;
  doctorName: string;
  specialization: string | null;
};

type OrgReviewItem = {
  id: string;
  rating: number;
  comment: string;
  studentName: string;
  createdAt: string;
  organizationId: string;
  companyName: string;
};

type DoctorSummary = {
  id: string;
  name: string;
  specialization: string | null;
  averageRating: number | null;
  reviewCount: number;
  hasPhoto?: boolean;
};

type OrgSummary = {
  organizationId: string;
  companyName: string;
  averageRating: number | null;
  reviewCount: number;
};

export default function ReviewsPage() {
  const { session } = useAuth();
  const [tab, setTab] = useState(0);
  const [loading, setLoading] = useState(true);
  const [doctors, setDoctors] = useState<DoctorSummary[]>([]);
  const [doctorReviews, setDoctorReviews] = useState<DoctorReviewItem[]>([]);
  const [orgs, setOrgs] = useState<OrgSummary[]>([]);
  const [orgReviews, setOrgReviews] = useState<OrgReviewItem[]>([]);

  // Write a Verified Review state
  const [eligibleDoctors, setEligibleDoctors] = useState<Array<{ id: string; name: string }>>([]);
  const [eligibleOrgs, setEligibleOrgs] = useState<Array<{ id: string; name: string }>>([]);
  const [targetId, setTargetId] = useState("");
  const [rating, setRating] = useState<number>(5);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    (async () => {
      try {
        const [docsRes, intRes] = await Promise.all([
          fetch(`${API_URL}/doctors`).then((r) => (r.ok ? r.json() : [])),
          fetch(`${API_URL}/internships`).then((r) => (r.ok ? r.json() : [])),
        ]);

        const docList: DoctorSummary[] = Array.isArray(docsRes) ? docsRes : [];
        const docReviewBatches = await Promise.all(
          docList.slice(0, 20).map(async (d) => {
            try {
              const r = await fetch(`${API_URL}/doctors/${encodeURIComponent(d.id)}/reviews`);
              const data = r.ok ? await r.json() : null;
              const rows = Array.isArray(data?.reviews) ? data.reviews : [];
              return rows.map((rev: any) => ({
                ...rev,
                doctorId: d.id,
                doctorName: d.name,
                specialization: d.specialization,
              }));
            } catch {
              return [];
            }
          }),
        );

        const orgMap = new Map<string, OrgSummary>();
        if (Array.isArray(intRes)) {
          for (const row of intRes) {
            if (row.organizationId && !orgMap.has(row.organizationId)) {
              orgMap.set(row.organizationId, {
                organizationId: row.organizationId,
                companyName: row.companyName || "Organization",
                averageRating: row.organizationRating ?? null,
                reviewCount: row.organizationReviewCount ?? 0,
              });
            }
          }
        }
        const orgList = [...orgMap.values()];
        const orgReviewBatches = await Promise.all(
          orgList.slice(0, 20).map(async (o) => {
            try {
              const r = await fetch(`${API_URL}/organizations/${encodeURIComponent(o.organizationId)}/reviews`);
              const data = r.ok ? await r.json() : null;
              const rows = Array.isArray(data?.reviews) ? data.reviews : [];
              return rows.map((rev: any) => ({
                ...rev,
                organizationId: o.organizationId,
                companyName: o.companyName,
              }));
            } catch {
              return [];
            }
          }),
        );

        if (!active) return;
        setDoctors(docList);
        setDoctorReviews(docReviewBatches.flat());
        setOrgs(orgList);
        setOrgReviews(orgReviewBatches.flat());
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [reload]);

  useEffect(() => {
    if (!session) return;
    let active = true;
    if (session.role === "patient" || session.role === "student") {
      apiFetch("/appointments/my-appointments")
        .then((r) => (r.ok ? r.json() : []))
        .then((rows: any[]) => {
          if (!active || !Array.isArray(rows)) return;
          const completed = new Map<string, string>();
          for (const a of rows) {
            if (a.status === "Completed" && a.doctor?.id) {
              completed.set(a.doctor.id, a.doctor.name || "Doctor");
            }
          }
          setEligibleDoctors([...completed.entries()].map(([id, name]) => ({ id, name })));
        })
        .catch(() => {});
    }
    if (session.role === "student") {
      apiFetch("/internships/my-applications")
        .then((r) => (r.ok ? r.json() : []))
        .then((rows: any[]) => {
          if (!active || !Array.isArray(rows)) return;
          const applied = new Map<string, string>();
          for (const app of rows) {
            const orgId = app.internship?.organization?.id;
            if (orgId) applied.set(orgId, app.internship?.companyName || "Organization");
          }
          setEligibleOrgs([...applied.entries()].map(([id, name]) => ({ id, name })));
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [session]);

  async function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError("");
    setSubmitSuccess("");
    if (!targetId) {
      setSubmitError("Please select a doctor or organization.");
      return;
    }
    setSubmitting(true);
    try {
      const endpoint =
        tab === 0
          ? `/doctors/${encodeURIComponent(targetId)}/reviews`
          : `/organizations/${encodeURIComponent(targetId)}/reviews`;
      const res = await apiFetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, comment: comment.trim() }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.message || "Could not submit review.");
      setComment("");
      setTargetId("");
      setSubmitSuccess("Thank you! Your verified review has been published.");
      setReload((n) => n + 1);
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : "Could not submit review.");
    } finally {
      setSubmitting(false);
    }
  }

  const options = tab === 0 ? eligibleDoctors : eligibleOrgs;

  return (
    <Box sx={{ bgcolor: "#F8FBFC", minHeight: "100vh", pb: 8, color: "#15384B" }}>
      <Navbar />
      <Box sx={{ bgcolor: "#F0FDFA", borderBottom: "1px solid #CCFBF1", py: 5 }}>
        <Container maxWidth="lg">
          <Chip
            icon={<VerifiedRoundedIcon sx={{ color: "#0F766E !important" }} />}
            label="Verified Patient & Student Feedback"
            sx={{ mb: 1.5, bgcolor: "#CCFBF1", color: "#0F766E", fontWeight: 700 }}
          />
          <Typography variant="h3" sx={{ fontWeight: 900, fontSize: { xs: "2rem", md: "2.6rem" } }}>
            Reviews &amp; Ratings
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 1, maxWidth: 650 }}>
            Real ratings from patients with completed appointments and healthcare students who applied to partner organizations.
          </Typography>
        </Container>
      </Box>

      <Container maxWidth="lg" sx={{ mt: 4 }}>
        <Paper elevation={0} sx={{ borderRadius: 3, border: "1px solid #E2E8F0", mb: 4 }}>
          <Tabs
            value={tab}
            onChange={(_, v) => {
              setTab(v);
              setTargetId("");
              setSubmitError("");
              setSubmitSuccess("");
            }}
            sx={{ px: 2, borderBottom: "1px solid #E2E8F0" }}
          >
            <Tab label={`Doctor Ratings (${doctorReviews.length})`} sx={{ fontWeight: 700, textTransform: "none" }} />
            <Tab label={`Organization / Internship Ratings (${orgReviews.length})`} sx={{ fontWeight: 700, textTransform: "none" }} />
          </Tabs>
        </Paper>

        <Grid container spacing={4}>
          <Grid size={{ xs: 12, md: 8 }}>
            {loading ? (
              <Stack spacing={2}>
                {[0, 1, 2].map((n) => (
                  <Skeleton key={n} variant="rounded" height={120} />
                ))}
              </Stack>
            ) : tab === 0 ? (
              <Stack spacing={2.5}>
                {doctors.map((d) => (
                  <Paper key={d.id} elevation={0} sx={{ p: 2.5, borderRadius: 3, border: "1px solid #E2E8F0" }}>
                    <Stack direction="row" spacing={2} sx={{ alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
                      <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                        <Avatar src={d.hasPhoto ? `${API_URL}/doctors/${encodeURIComponent(d.id)}/photo` : undefined} sx={{ bgcolor: "#E8F7F5", color: "#07998F" }}>
                          {d.name?.slice(0, 1)}
                        </Avatar>
                        <Box>
                          <Typography sx={{ fontWeight: 800 }}>{d.name}</Typography>
                          <Typography variant="body2" color="text.secondary">{d.specialization || "Verified Doctor"}</Typography>
                        </Box>
                      </Stack>
                      <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                        <Rating value={d.averageRating || 0} precision={0.1} readOnly size="small" />
                        <Typography sx={{ fontWeight: 700, fontSize: 13 }}>
                          {d.averageRating != null ? `${d.averageRating.toFixed(1)} (${d.reviewCount})` : "No reviews yet"}
                        </Typography>
                      </Stack>
                    </Stack>
                  </Paper>
                ))}
                <Divider sx={{ my: 1 }} />
                <Typography variant="h6" sx={{ fontWeight: 800 }}>Recent Verified Doctor Reviews</Typography>
                {doctorReviews.length === 0 ? (
                  <Alert severity="info">No doctor reviews submitted yet.</Alert>
                ) : (
                  doctorReviews.map((r) => (
                    <Card key={r.id} variant="outlined" sx={{ borderRadius: 3 }}>
                      <CardContent>
                        <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 1 }}>
                          <Box>
                            <Typography sx={{ fontWeight: 700 }}>{r.doctorName}</Typography>
                            <Typography variant="caption" color="text.secondary">
                              Reviewed by {r.patientName} · {new Date(r.createdAt).toLocaleDateString()}
                            </Typography>
                          </Box>
                          <Rating value={r.rating} readOnly size="small" />
                        </Stack>
                        {r.comment && <Typography variant="body2">{r.comment}</Typography>}
                      </CardContent>
                    </Card>
                  ))
                )}
              </Stack>
            ) : (
              <Stack spacing={2.5}>
                {orgs.map((o) => (
                  <Paper key={o.organizationId} elevation={0} sx={{ p: 2.5, borderRadius: 3, border: "1px solid #E2E8F0" }}>
                    <Stack direction="row" spacing={2} sx={{ alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }}>
                      <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                        <Avatar sx={{ bgcolor: "#EFF6FF", color: "#2563EB" }}>
                          <BusinessRoundedIcon />
                        </Avatar>
                        <Typography sx={{ fontWeight: 800 }}>{o.companyName}</Typography>
                      </Stack>
                      <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                        <Rating value={o.averageRating || 0} precision={0.1} readOnly size="small" />
                        <Typography sx={{ fontWeight: 700, fontSize: 13 }}>
                          {o.averageRating != null ? `${o.averageRating.toFixed(1)} (${o.reviewCount})` : "No reviews yet"}
                        </Typography>
                      </Stack>
                    </Stack>
                  </Paper>
                ))}
                <Divider sx={{ my: 1 }} />
                <Typography variant="h6" sx={{ fontWeight: 800 }}>Recent Verified Organization Reviews</Typography>
                {orgReviews.length === 0 ? (
                  <Alert severity="info">No organization reviews submitted yet.</Alert>
                ) : (
                  orgReviews.map((r) => (
                    <Card key={r.id} variant="outlined" sx={{ borderRadius: 3 }}>
                      <CardContent>
                        <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 1 }}>
                          <Box>
                            <Typography sx={{ fontWeight: 700 }}>{r.companyName}</Typography>
                            <Typography variant="caption" color="text.secondary">
                              Reviewed by {r.studentName} · {new Date(r.createdAt).toLocaleDateString()}
                            </Typography>
                          </Box>
                          <Rating value={r.rating} readOnly size="small" />
                        </Stack>
                        {r.comment && <Typography variant="body2">{r.comment}</Typography>}
                      </CardContent>
                    </Card>
                  ))
                )}
              </Stack>
            )}
          </Grid>

          <Grid size={{ xs: 12, md: 4 }}>
            <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: "1px solid #E2E8F0", position: { md: "sticky" }, top: 24 }}>
              <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1.5 }}>
                <StarRoundedIcon sx={{ color: "#F59E0B" }} />
                <Typography variant="h6" sx={{ fontWeight: 800 }}>Write a Verified Review</Typography>
              </Stack>
              {!session ? (
                <Box>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                    Sign in as a Patient (with a completed appointment) or Student (who applied to an internship) to submit a verified review.
                  </Typography>
                  <Button component={Link} href={loginUrl("/reviews")} variant="contained" fullWidth sx={{ bgcolor: "#07998F" }}>
                    Sign in to Write a Review
                  </Button>
                </Box>
              ) : options.length === 0 ? (
                <Alert severity="info">
                  {tab === 0
                    ? "You can rate a doctor once you have a Completed appointment."
                    : "You can rate an organization once you have applied to one of their internships."}
                </Alert>
              ) : (
                <Box component="form" onSubmit={handleSubmitReview}>
                  {submitError && <Alert severity="error" sx={{ mb: 2 }}>{submitError}</Alert>}
                  {submitSuccess && <Alert severity="success" sx={{ mb: 2 }}>{submitSuccess}</Alert>}
                  <TextField
                    select
                    fullWidth
                    required
                    label={tab === 0 ? "Select Doctor (Completed Visit)" : "Select Organization (Applied)"}
                    value={targetId}
                    onChange={(e) => setTargetId(e.target.value)}
                    sx={{ mb: 2 }}
                  >
                    {options.map((opt) => (
                      <MenuItem key={opt.id} value={opt.id}>{opt.name}</MenuItem>
                    ))}
                  </TextField>
                  <Typography variant="body2" sx={{ fontWeight: 700, mb: 0.5 }}>Star Rating</Typography>
                  <Rating value={rating} onChange={(_, v) => setRating(v || 5)} size="large" sx={{ mb: 2 }} />
                  <TextField
                    fullWidth
                    multiline
                    rows={3}
                    label="Your Review"
                    placeholder="Share your honest experience..."
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    sx={{ mb: 2 }}
                  />
                  <Button type="submit" variant="contained" fullWidth disabled={submitting} sx={{ bgcolor: "#07998F", fontWeight: 700, textTransform: "none" }}>
                    {submitting ? "Submitting..." : "Publish Verified Review"}
                  </Button>
                </Box>
              )}
            </Paper>
          </Grid>
        </Grid>
      </Container>
    </Box>
  );
}
