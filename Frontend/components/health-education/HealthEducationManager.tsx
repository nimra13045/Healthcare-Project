"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import OndemandVideoRoundedIcon from "@mui/icons-material/OndemandVideoRounded";
import AddCircleOutlineRoundedIcon from "@mui/icons-material/AddCircleOutlineRounded";
import PlayCircleOutlineRoundedIcon from "@mui/icons-material/PlayCircleOutlineRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import VerifiedRoundedIcon from "@mui/icons-material/VerifiedRounded";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import { apiFetch } from "@/lib/auth-api";

export const HEALTH_EDUCATION_CATEGORIES = [
  "Exercise",
  "Physiotherapy",
  "Posture",
  "Nutrition",
  "Mental Wellness",
  "Preventive Care",
  "General Health Tips",
] as const;

export interface HealthEducationVideo {
  id: string;
  title: string;
  category: string;
  summaryEn: string;
  summaryUr: string;
  durationMinutes: number;
  youtubeVideoId: string;
  thumbnailUrl: string;
  attributionName: string;
  attributionRole: string;
  specialtyTopic: string;
  status: string;
  createdAt: string;
}

export default function HealthEducationManager({
  mode,
  isVerified = true,
}: {
  mode: "doctor" | "admin";
  isVerified?: boolean;
}) {
  const [videos, setVideos] = useState<HealthEducationVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [aiCaptionBusy, setAiCaptionBusy] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [embedWarning, setEmbedWarning] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [previewVideo, setPreviewVideo] = useState<HealthEducationVideo | null>(null);

  const [form, setForm] = useState({
    title: "",
    category: "General Health Tips",
    youtubeUrl: "",
    durationMinutes: "5",
    summaryEn: "",
    summaryUr: "",
    specialtyTopic: "",
    attributionName: "",
  });

  const listEndpoint = mode === "doctor" ? "/health-education/doctor/me" : "/health-education/admin/all";
  const postEndpoint = mode === "doctor" ? "/health-education/doctor" : "/health-education/admin";
  const deletePrefix = mode === "doctor" ? "/health-education/doctor" : "/health-education/admin";

  const loadVideos = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch(listEndpoint);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) setVideos(data);
      }
    } catch {
      // Ignore network failure during initial mount
    } finally {
      setLoading(false);
    }
  }, [listEndpoint]);

  useEffect(() => {
    void loadVideos();
  }, [loadVideos]);

  useEffect(() => {
    const raw = form.youtubeUrl.trim();
    if (!raw) {
      setEmbedWarning("");
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `https://www.youtube.com/oembed?url=${encodeURIComponent(raw.startsWith("http") ? raw : `https://www.youtube.com/watch?v=${raw}`)}&format=json`,
        );
        if (!res.ok) {
          setEmbedWarning("Tip: Third-party embedding may be disabled on this YouTube video. Patients will still get an 'Open on YouTube' button, or you can paste an embeddable YouTube link.");
        } else {
          setEmbedWarning("");
        }
      } catch {
        setEmbedWarning("");
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [form.youtubeUrl]);

  const handleAiCaption = async () => {
    setError("");
    setNotice("");
    if (form.title.trim().length < 4) {
      setError("Enter a video title (at least 4 characters) first to generate AI captions.");
      return;
    }
    setAiCaptionBusy(true);
    try {
      const res = await apiFetch(
        "/health-education/ai-preview",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: form.title,
            category: form.category,
            youtubeUrl: form.youtubeUrl,
            summaryEn: form.summaryEn,
            summaryUr: form.summaryUr,
          }),
        },
        45000,
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(Array.isArray(data?.message) ? data.message.join(", ") : data?.message || `AI screening rejected (HTTP ${res.status}).`);
        return;
      }
      setForm((prev) => ({
        ...prev,
        title: data?.polishedTitle || prev.title,
        summaryEn: data?.summaryEn || prev.summaryEn,
        summaryUr: data?.summaryUr || prev.summaryUr,
      }));
      setNotice("AI safety screening passed and bilingual English + Urdu captions were generated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate AI caption.");
    } finally {
      setAiCaptionBusy(false);
    }
  };

  const handlePublish = async () => {
    setError("");
    setNotice("");
    if (mode === "doctor" && !isVerified) {
      setError("Only verified doctors can publish health education videos.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch(
        postEndpoint,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: form.title,
            category: form.category,
            youtubeUrl: form.youtubeUrl,
            durationMinutes: Number(form.durationMinutes || 5),
            summaryEn: form.summaryEn,
            summaryUr: form.summaryUr,
            specialtyTopic: form.specialtyTopic,
            ...(mode === "admin" && form.attributionName.trim()
              ? { attributionName: form.attributionName.trim() }
              : {}),
          }),
        },
        45000,
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(Array.isArray(data?.message) ? data.message.join(", ") : data?.message || "Failed to publish video.");
        return;
      }
      setNotice("Health education video published live to /health-education.");
      setForm({
        title: "",
        category: "General Health Tips",
        youtubeUrl: "",
        durationMinutes: "5",
        summaryEn: "",
        summaryUr: "",
        specialtyTopic: "",
        attributionName: "",
      });
      await loadVideos();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to publish video.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setError("");
    setNotice("");
    try {
      const res = await apiFetch(`${deletePrefix}/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setError(data?.message || "Failed to remove video.");
        return;
      }
      setVideos((prev) => prev.filter((v) => v.id !== id));
      setNotice("Video removed from library.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <Stack spacing={3}>
      <Paper elevation={0} sx={{ p: { xs: 2.5, sm: 3.5 }, borderRadius: 3, border: "1px solid #E8EDF2" }}>
        <Stack direction={{ xs: "column", sm: "row" }} sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, gap: 1, mb: 1 }}>
          <Stack direction="row" spacing={1.2} sx={{ alignItems: "center" }}>
            <OndemandVideoRoundedIcon sx={{ color: "#079B91" }} />
            <Typography sx={{ fontWeight: 800, fontSize: 18, color: "#1A2B3C" }}>
              {mode === "doctor" ? "Publish Health Education Video" : "Health Education Moderation & Curated Upload"}
            </Typography>
          </Stack>
          <Chip
            icon={<VerifiedRoundedIcon />}
            label={mode === "doctor" ? (isVerified ? "Direct Publish Active" : "Verification Required") : "Admin Curated"}
            size="small"
            color={mode === "doctor" && !isVerified ? "warning" : "success"}
            variant="outlined"
            sx={{ fontWeight: 700 }}
          />
        </Stack>
        <Typography sx={{ color: "#64748B", fontSize: 13.5, mb: 2.5 }}>
          {mode === "doctor"
            ? "Share short, evidence-based YouTube health videos (1–15 mins) with your verified attribution. Videos publish directly to the public Health Education library."
            : "Publish official curated videos or moderate doctor-published educational videos across the platform."}
        </Typography>

        {mode === "doctor" && !isVerified && (
          <Alert severity="warning" sx={{ mb: 2, borderRadius: 2 }}>
            Your doctor account must be verified by Admin before you can publish videos to Health Education.
          </Alert>
        )}
        {error && <Alert severity="error" onClose={() => setError("")} sx={{ mb: 2, borderRadius: 2 }}>{error}</Alert>}
        {notice && <Alert severity="success" onClose={() => setNotice("")} sx={{ mb: 2, borderRadius: 2 }}>{notice}</Alert>}
        {embedWarning && <Alert severity="info" onClose={() => setEmbedWarning("")} sx={{ mb: 2, borderRadius: 2 }}>{embedWarning}</Alert>}

        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" }, gap: 2 }}>
          <TextField
            size="small"
            fullWidth
            label="Video Title"
            placeholder="e.g., 5-Minute Morning Neck Mobility Drill"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <TextField
            select
            size="small"
            fullWidth
            label="Category"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          >
            {HEALTH_EDUCATION_CATEGORIES.map((cat) => (
              <MenuItem key={cat} value={cat}>{cat}</MenuItem>
            ))}
          </TextField>
          <TextField
            size="small"
            fullWidth
            label="YouTube URL or Video ID"
            placeholder="https://www.youtube.com/watch?v=..."
            value={form.youtubeUrl}
            onChange={(e) => setForm({ ...form, youtubeUrl: e.target.value })}
          />
          <Stack direction="row" spacing={1.5}>
            <TextField
              size="small"
              type="number"
              label="Duration (1–15 mins)"
              slotProps={{ htmlInput: { min: 1, max: 15 } }}
              value={form.durationMinutes}
              onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })}
              sx={{ width: 170 }}
            />
            <TextField
              size="small"
              fullWidth
              label="Specialty Topic (optional)"
              placeholder="e.g., Cardiology, Physiotherapy"
              value={form.specialtyTopic}
              onChange={(e) => setForm({ ...form, specialtyTopic: e.target.value })}
            />
          </Stack>
          {mode === "admin" && (
            <TextField
              size="small"
              fullWidth
              label="Attribution / Source Name (optional)"
              placeholder="MedBridge AI Medical Editorial"
              value={form.attributionName}
              onChange={(e) => setForm({ ...form, attributionName: e.target.value })}
              sx={{ gridColumn: { sm: "1 / -1" } }}
            />
          )}
          <TextField
            size="small"
            fullWidth
            multiline
            minRows={2}
            label="English Summary"
            placeholder="Concise, patient-friendly explanation of what this video covers..."
            value={form.summaryEn}
            onChange={(e) => setForm({ ...form, summaryEn: e.target.value })}
          />
          <TextField
            size="small"
            fullWidth
            multiline
            minRows={2}
            label="Urdu Summary (optional)"
            placeholder="مریضوں کے لیے اردو خلاصہ..."
            value={form.summaryUr}
            onChange={(e) => setForm({ ...form, summaryUr: e.target.value })}
          />
        </Box>

        <Stack direction="row" spacing={1.5} sx={{ mt: 2.5, flexWrap: "wrap", gap: 1 }}>
          <Button
            variant="outlined"
            disabled={aiCaptionBusy || submitting || (mode === "doctor" && !isVerified)}
            onClick={() => void handleAiCaption()}
            startIcon={aiCaptionBusy ? <CircularProgress size={16} /> : <AutoAwesomeRoundedIcon />}
            sx={{ borderColor: "#079B91", color: "#079B91", textTransform: "none", fontWeight: 700, borderRadius: 2 }}
          >
            {aiCaptionBusy ? "Screening & Generating..." : "Generate AI Caption"}
          </Button>
          <Button
            variant="contained"
            disabled={submitting || aiCaptionBusy || (mode === "doctor" && !isVerified)}
            onClick={() => void handlePublish()}
            startIcon={submitting ? <CircularProgress size={16} color="inherit" /> : <AddCircleOutlineRoundedIcon />}
            sx={{ bgcolor: "#079B91", "&:hover": { bgcolor: "#067E76" }, textTransform: "none", fontWeight: 700, borderRadius: 2 }}
          >
            {submitting ? "Screening & Publishing..." : "Publish Video Now"}
          </Button>
        </Stack>
      </Paper>

      <Paper elevation={0} sx={{ p: { xs: 2.5, sm: 3.5 }, borderRadius: 3, border: "1px solid #E8EDF2" }}>
        <Typography sx={{ fontWeight: 800, fontSize: 17, color: "#1A2B3C", mb: 2 }}>
          {mode === "doctor" ? `My Published Videos (${videos.length})` : `All Published Health Education Videos (${videos.length})`}
        </Typography>
        {loading ? (
          <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", py: 2 }}>
            <CircularProgress size={20} />
            <Typography sx={{ color: "#64748B", fontSize: 13.5 }}>Loading videos...</Typography>
          </Stack>
        ) : videos.length === 0 ? (
          <Alert severity="info" sx={{ borderRadius: 2 }}>
            No health education videos posted yet.
          </Alert>
        ) : (
          <Stack spacing={1.5}>
            {videos.map((v) => (
              <Paper key={v.id} variant="outlined" sx={{ p: 2, borderRadius: 2.5 }}>
                <Stack direction={{ xs: "column", sm: "row" }} sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, gap: 1.5 }}>
                  <Box sx={{ minWidth: 0 }}>
                    <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap", mb: 0.5 }}>
                      <Typography sx={{ fontWeight: 700, color: "#1A2B3C" }}>{v.title}</Typography>
                      <Chip label={v.category} size="small" color="primary" variant="outlined" />
                      <Chip label={`${v.durationMinutes} min`} size="small" />
                    </Stack>
                    <Typography sx={{ fontSize: 12.5, color: "#64748B" }}>
                      {v.attributionName} · YouTube ID: <code>{v.youtubeVideoId}</code>
                    </Typography>
                    <Typography sx={{ fontSize: 13, color: "#334155", mt: 0.5 }}>{v.summaryEn}</Typography>
                  </Box>
                  <Stack direction="row" spacing={1} sx={{ flexShrink: 0 }}>
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<PlayCircleOutlineRoundedIcon />}
                      onClick={() => setPreviewVideo(v)}
                      sx={{ textTransform: "none" }}
                    >
                      Watch
                    </Button>
                    <Button
                      size="small"
                      color="error"
                      variant="outlined"
                      disabled={deletingId === v.id}
                      startIcon={<DeleteOutlineRoundedIcon />}
                      onClick={() => void handleDelete(v.id)}
                      sx={{ textTransform: "none" }}
                    >
                      {deletingId === v.id ? "Removing..." : "Remove"}
                    </Button>
                  </Stack>
                </Stack>
              </Paper>
            ))}
          </Stack>
        )}
      </Paper>

      <Dialog open={Boolean(previewVideo)} onClose={() => setPreviewVideo(null)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontWeight: 800 }}>
          <span>{previewVideo?.title}</span>
          <IconButton aria-label="Close video" onClick={() => setPreviewVideo(null)}>
            <CloseRoundedIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          {previewVideo && (
            <Stack spacing={1.5}>
              <Box sx={{ position: "relative", pt: "56.25%", borderRadius: 2, overflow: "hidden", bgcolor: "#000" }}>
                <Box
                  component="iframe"
                  src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(previewVideo.youtubeVideoId)}`}
                  title={previewVideo.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  sx={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }}
                />
              </Box>
              <Button
                component="a"
                href={`https://www.youtube.com/watch?v=${encodeURIComponent(previewVideo.youtubeVideoId)}`}
                target="_blank"
                rel="noopener noreferrer"
                size="small"
                variant="outlined"
                startIcon={<OpenInNewRoundedIcon />}
                sx={{ alignSelf: "flex-end", textTransform: "none" }}
              >
                Open on YouTube
              </Button>
            </Stack>
          )}
        </DialogContent>
      </Dialog>
    </Stack>
  );
}
