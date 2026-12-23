"use client";
import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import dynamic from "next/dynamic";
import { motion, useReducedMotion } from "framer-motion";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import SearchRounded from "@mui/icons-material/SearchRounded";
import OndemandVideoRounded from "@mui/icons-material/OndemandVideoRounded";
import VerifiedUserOutlined from "@mui/icons-material/VerifiedUserOutlined";
import PlayCircleFilledRoundedIcon from "@mui/icons-material/PlayCircleFilledRounded";
import AccessTimeRoundedIcon from "@mui/icons-material/AccessTimeRounded";
import MedicalServicesOutlinedIcon from "@mui/icons-material/MedicalServicesOutlined";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import { API_URL } from "@/lib/auth-api";

const Navbar = dynamic(() => import("@/components/layout/Navbar"), {
  ssr: false,
});

const categories = [
  "All Categories",
  "Exercise",
  "Physiotherapy",
  "Posture",
  "Nutrition",
  "Mental Wellness",
  "Preventive Care",
  "General Health Tips",
];

interface HealthVideo {
  id: string;
  title: string;
  category: string;
  summaryEn: string;
  summaryUr: string;
  durationMinutes: number;
  youtubeVideoId: string;
  thumbnailUrl: string;
  doctorId: string | null;
  doctorName: string | null;
  doctorSpecialization?: string | null;
  attributionName: string;
  attributionRole: string;
  authorRole?: string;
  specialtyTopic: string;
}

function formatConsultDoctorLabel(name: string): string {
  const clean = name.trim();
  return /^dr\.?\s/i.test(clean) ? `Consult ${clean}` : `Consult Dr. ${clean}`;
}

function consultationCta(video: HealthVideo): { href: string; label: string } {
  const isExplicitDoctor = video.authorRole?.trim().toLowerCase() === "doctor" && Boolean(video.doctorId && video.doctorName);
  return isExplicitDoctor
    ? { href: `/doctors/${encodeURIComponent(video.doctorId!)}`, label: formatConsultDoctorLabel(video.doctorName!) }
    : { href: "/finddoctor", label: "Consult with Specialist" };
}

export default function HealthEducationPage() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All Categories");
  const [videos, setVideos] = useState<HealthVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeVideo, setActiveVideo] = useState<HealthVideo | null>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    let active = true;
    fetch(`${API_URL}/health-education`)
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (active && Array.isArray(data)) setVideos(data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return videos.filter((v) => {
      if (category !== "All Categories" && v.category !== category) return false;
      if (!q) return true;
      return (
        v.title.toLowerCase().includes(q) ||
        v.summaryEn.toLowerCase().includes(q) ||
        (v.summaryUr || "").toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q) ||
        v.attributionName.toLowerCase().includes(q) ||
        (v.specialtyTopic || "").toLowerCase().includes(q)
      );
    });
  }, [videos, category, search]);

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "#F8FBFC", color: "#15384B" }}>
      <Navbar />
      <Box
        component="section"
        sx={{
          background: "linear-gradient(130deg,#E6F7F4,#F8FBFC)",
          py: { xs: 6, md: 9 },
          borderBottom: "1px solid #DCECE9",
        }}
      >
        <Container maxWidth="lg" sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "1.1fr 1fr" }, alignItems: "center", gap: { xs: 4, md: 6 } }}>
          <Box sx={{ minWidth: 0 }}>
            <Chip
              icon={<VerifiedUserOutlined />}
              label="Health Education"
              sx={{
                mb: 3,
                bgcolor: "#D7F1EB",
                color: "#067C74",
                fontWeight: 700,
              }}
            />
            <Typography
              component="h1"
              sx={{
                fontSize: { xs: "2.4rem", md: "3.8rem" },
                fontWeight: 850,
                lineHeight: 1.12,
                letterSpacing: "-1px",
              }}
            >
              Learn Better.
              <br />
              <Box component="span" sx={{ color: "#07998F" }}>
                Live Healthier.
              </Box>
            </Typography>
            <Typography
              sx={{
                mt: 3,
                maxWidth: 640,
                fontSize: { xs: 16, md: 18 },
                lineHeight: 1.8,
                color: "#526B78",
              }}
            >
              Doctor-curated educational videos on movement, physiotherapy, nutrition, and everyday wellbeing—each with verified attribution and bilingual English + Urdu summaries.
            </Typography>
          </Box>
          <Box component={motion.figure} initial={false} whileHover={reducedMotion ? undefined : { y: -4 }} transition={{ duration: reducedMotion ? 0 : 0.25 }} sx={{ m: 0, minWidth: 0, position: "relative", p: 2 }}>
            <Box aria-hidden="true" sx={{ position: "absolute", inset: "0 12% 12% 0", bgcolor: "#CDEDE7", borderRadius: "48px 48px 100px 48px" }} />
            <Box sx={{ position: "relative", aspectRatio: "3 / 2", overflow: "hidden", borderRadius: 6, border: "6px solid white", boxShadow: "0 16px 40px rgba(7,153,143,0.12)" }}>
              <Image
                src="/images/image1.png"
                alt="Healthcare professional reviewing written notes at a desk"
                fill
                priority
                loading="eager"
                sizes="(max-width: 899px) 90vw, 500px"
                style={{ objectFit: "cover" }}
              />
            </Box>
            <Typography component="figcaption" sx={{ position: "relative", mt: 1.5, color: "#526B78", fontSize: 12 }}>
              Verified medical education curated by MedBridge AI physicians.
            </Typography>
          </Box>
        </Container>
      </Box>

      <Container maxWidth="lg" sx={{ py: { xs: 4, md: 6 } }}>
        <Paper
          variant="outlined"
          sx={{
            p: { xs: 2, sm: 3 },
            borderRadius: 4,
            borderColor: "#DEEAEE",
            mb: 4,
          }}
        >
          <TextField
            fullWidth
            label="Search health education videos"
            placeholder="Search by title or topic"
            value={search}
            suppressHydrationWarning
            onChange={(e) => setSearch(e.target.value)}
            slotProps={{
              htmlInput: { suppressHydrationWarning: true },
              input: {
                suppressHydrationWarning: true,
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchRounded sx={{ color: "#07998F" }} />
                  </InputAdornment>
                ),
              },
            }}
            sx={{ "& .MuiOutlinedInput-root": { borderRadius: 3 } }}
          />
          <Stack
            direction="row"
            role="group"
            aria-label="Video categories"
            sx={{ flexWrap: "wrap", gap: 1, mt: 2.5 }}
          >
            {categories.map((value) => (
              <Chip
                key={value}
                label={value}
                onClick={() => setCategory(value)}
                component="button"
                suppressHydrationWarning
                aria-pressed={category === value}
                sx={{
                  bgcolor: category === value ? "#07998F" : "#F0F5F7",
                  color: category === value ? "white" : "#15384B",
                  fontWeight: 600,
                  "&:hover": {
                    bgcolor: category === value ? "#067D75" : "#E0EEEB",
                  },
                  "&:focus-visible": {
                    outline: "2px solid #07998F",
                    outlineOffset: 2,
                  },
                }}
              />
            ))}
          </Stack>
        </Paper>

        {loading ? (
          <Paper variant="outlined" sx={{ p: 6, borderRadius: 5, textAlign: "center", borderColor: "#DCE8ED" }}>
            <CircularProgress sx={{ color: "#07998F", mb: 2 }} />
            <Typography sx={{ color: "#617886" }}>Loading verified health education library...</Typography>
          </Paper>
        ) : filtered.length === 0 ? (
          <Paper
            component={motion.section}
            initial={false}
            animate={{ opacity: 1 }}
            transition={{ duration: reducedMotion ? 0 : 0.2 }}
            variant="outlined"
            sx={{ p: { xs: 4, md: 7 }, borderRadius: 5, borderColor: "#DCE8ED", textAlign: "center" }}
            aria-live="polite"
          >
            <Box
              sx={{
                display: "grid",
                placeItems: "center",
                width: 80,
                height: 80,
                bgcolor: "#E6F7F4",
                color: "#07998F",
                borderRadius: 5,
                mx: "auto",
                mb: 3,
              }}
            >
              <OndemandVideoRounded sx={{ fontSize: 40 }} />
            </Box>
            <Typography component="h2" variant="h5" sx={{ fontWeight: 800 }}>
              No matching videos found
            </Typography>
            <Typography sx={{ mt: 2, color: "#617886", maxWidth: 560, mx: "auto", lineHeight: 1.8 }}>
              No verified videos match your current filter
              {category !== "All Categories" ? ` in ${category}` : ""}.
            </Typography>
            {(search || category !== "All Categories") && (
              <Button
                onClick={() => {
                  setSearch("");
                  setCategory("All Categories");
                }}
                sx={{ mt: 3, color: "#07998F" }}
              >
                Reset filters
              </Button>
            )}
          </Paper>
        ) : (
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))", md: "repeat(3, minmax(0, 1fr))" },
              gap: 3,
            }}
          >
            {filtered.map((v) => (
              <Card
                key={v.id}
                elevation={0}
                sx={{
                  border: "1px solid #DCE8ED",
                  borderRadius: 4,
                  display: "flex",
                  flexDirection: "column",
                  overflow: "hidden",
                  bgcolor: "#FFFFFF",
                  transition: "transform 0.2s ease, box-shadow 0.2s ease",
                  "&:hover": {
                    transform: "translateY(-3px)",
                    boxShadow: "0 14px 32px rgba(21,56,75,0.08)",
                  },
                }}
              >
                <Box
                  onClick={() => setActiveVideo(v)}
                  sx={{ position: "relative", aspectRatio: "16 / 9", bgcolor: "#0F172A", cursor: "pointer", overflow: "hidden" }}
                >
                  <Box
                    component="img"
                    src={v.thumbnailUrl}
                    alt={v.title}
                    sx={{ width: "100%", height: "100%", objectFit: "cover", opacity: 0.92 }}
                  />
                  <Box
                    sx={{
                      position: "absolute",
                      inset: 0,
                      display: "grid",
                      placeItems: "center",
                      background: "linear-gradient(180deg, rgba(15,23,42,0.08) 0%, rgba(15,23,42,0.52) 100%)",
                    }}
                  >
                    <PlayCircleFilledRoundedIcon sx={{ fontSize: 54, color: "#FFFFFF", opacity: 0.92 }} />
                  </Box>
                  <Chip
                    icon={<AccessTimeRoundedIcon sx={{ fontSize: 15, color: "#FFFFFF !important" }} />}
                    label={`${v.durationMinutes} min`}
                    size="small"
                    sx={{
                      position: "absolute",
                      bottom: 10,
                      right: 10,
                      bgcolor: "rgba(15, 23, 42, 0.84)",
                      color: "#FFFFFF",
                      fontWeight: 700,
                    }}
                  />
                </Box>

                <CardContent sx={{ p: 2.5, flex: 1, display: "flex", flexDirection: "column", gap: 1.25 }}>
                  <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap", gap: 0.75 }}>
                    <Chip label={v.category} size="small" sx={{ bgcolor: "#E6F7F4", color: "#067C74", fontWeight: 700 }} />
                    <Chip
                      icon={<VerifiedUserOutlined sx={{ fontSize: 14 }} />}
                      label="Verified Attribution"
                      size="small"
                      variant="outlined"
                      color="success"
                      sx={{ fontWeight: 600 }}
                    />
                  </Stack>

                  <Typography sx={{ fontWeight: 800, fontSize: 16.5, color: "#15384B", lineHeight: 1.35 }}>
                    {v.title}
                  </Typography>

                  <Typography sx={{ fontSize: 12.5, fontWeight: 700, color: "#07998F" }}>
                    {v.doctorName || v.attributionName}
                  </Typography>

                  <Typography sx={{ fontSize: 13.5, color: "#475569", lineHeight: 1.6 }}>
                    {v.summaryEn}
                  </Typography>

                  {v.summaryUr && (
                    <Typography
                      dir="rtl"
                      sx={{
                        fontSize: 13.5,
                        color: "#334155",
                        bgcolor: "#F8FAFC",
                        p: 1.25,
                        borderRadius: 2,
                        border: "1px solid #E2E8F0",
                        lineHeight: 1.75,
                      }}
                    >
                      {v.summaryUr}
                    </Typography>
                  )}

                  <Stack direction="row" spacing={1} sx={{ mt: "auto", pt: 1.5, flexWrap: "wrap", gap: 1 }}>
                    <Button
                      variant="contained"
                      size="small"
                      startIcon={<PlayCircleFilledRoundedIcon />}
                      onClick={() => setActiveVideo(v)}
                      sx={{ bgcolor: "#07998F", "&:hover": { bgcolor: "#067E76" }, textTransform: "none", fontWeight: 700, borderRadius: 2 }}
                    >
                      Watch Video
                    </Button>
                    <Button
                      component={Link}
                      href={consultationCta(v).href}
                      variant="outlined"
                      size="small"
                      startIcon={<MedicalServicesOutlinedIcon />}
                      sx={{ borderColor: "#07998F", color: "#07998F", textTransform: "none", fontWeight: 700, borderRadius: 2 }}
                    >
                      {consultationCta(v).label}
                    </Button>
                  </Stack>
                </CardContent>
              </Card>
            ))}
          </Box>
        )}

        <Alert severity="info" sx={{ mt: 4, borderRadius: 3, alignItems: "center" }}>
          General education only—not a diagnosis, treatment plan or personal exercise prescription. For guidance suited to your health or recovery, consult a qualified healthcare professional. This library is not an emergency service.
        </Alert>
        <Typography sx={{ textAlign: "center", mt: 4, color: "#718692", fontSize: 13 }}>
          MedBridge AI · Better Care, Together.
        </Typography>
      </Container>

      <Dialog open={Boolean(activeVideo)} onClose={() => setActiveVideo(null)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontWeight: 800, pr: 2 }}>
          <Box sx={{ pr: 2 }}>{activeVideo?.title}</Box>
          <IconButton aria-label="Close video" onClick={() => setActiveVideo(null)}>
            <CloseRoundedIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          {activeVideo && (
            <Stack spacing={2}>
              <Box sx={{ position: "relative", pt: "56.25%", borderRadius: 2, overflow: "hidden", bgcolor: "#000" }}>
                <Box
                  component="iframe"
                  src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(activeVideo.youtubeVideoId)}?autoplay=1`}
                  title={activeVideo.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  sx={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }}
                />
              </Box>
              <Stack direction={{ xs: "column", sm: "row" }} sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, gap: 1.5 }}>
                <Box>
                  <Typography sx={{ fontWeight: 700, color: "#15384B" }}>{activeVideo.doctorName || activeVideo.attributionName}</Typography>
                  <Typography sx={{ fontSize: 13, color: "#64748B" }}>{activeVideo.summaryEn}</Typography>
                </Box>
                <Stack direction="row" spacing={1} sx={{ flexShrink: 0, flexWrap: "wrap" }}>
                  <Button
                    component="a"
                    href={`https://www.youtube.com/watch?v=${encodeURIComponent(activeVideo.youtubeVideoId)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    variant="outlined"
                    startIcon={<OpenInNewRoundedIcon />}
                    sx={{ textTransform: "none", fontWeight: 700 }}
                  >
                    Open on YouTube
                  </Button>
                  <Button
                    component={Link}
                    href={consultationCta(activeVideo).href}
                    variant="contained"
                    startIcon={<MedicalServicesOutlinedIcon />}
                    sx={{ bgcolor: "#07998F", "&:hover": { bgcolor: "#067E76" }, textTransform: "none", fontWeight: 700 }}
                  >
                    {consultationCta(activeVideo).label}
                  </Button>
                </Stack>
              </Stack>
            </Stack>
          )}
        </DialogContent>
      </Dialog>
    </Box>
  );
}
