"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Collapse,
  Divider,
  FormControl,
  IconButton,
  InputLabel,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import Grid from "@mui/material/Grid";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import ContentCopyRoundedIcon from "@mui/icons-material/ContentCopyRounded";
import DescriptionRoundedIcon from "@mui/icons-material/DescriptionRounded";
import ExpandLessRoundedIcon from "@mui/icons-material/ExpandLessRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import FactCheckRoundedIcon from "@mui/icons-material/FactCheckRounded";
import MicRoundedIcon from "@mui/icons-material/MicRounded";
import PictureAsPdfRoundedIcon from "@mui/icons-material/PictureAsPdfRounded";
import StopRoundedIcon from "@mui/icons-material/StopRounded";
import UploadFileRoundedIcon from "@mui/icons-material/UploadFileRounded";
import { API_URL, apiFetch } from "@/lib/auth-api";
import { downloadFormattedCvPdf } from "@/lib/cv-pdf";

interface OpenInternship {
  id: string;
  title: string;
  companyName: string;
  location: string;
}

interface AttachedCvFile {
  name: string;
  size: number;
  text: string;
}

interface RankedMatch {
  internshipId: string;
  title: string;
  companyName: string;
  location: string;
  matchScore: number;
  matchedSkills: string[];
  missingKeywords: string[];
  domainMismatch?: string;
}

interface CvMatchResponse {
  internshipId: string;
  internshipTitle: string;
  companyName: string;
  matchScore: number;
  matchedSkills: string[];
  missingRequirements: string[];
  summary: string;
  disclaimer: string;
  domainMismatch?: string;
  rankedMatches?: RankedMatch[];
}

interface CvEnhanceResponse {
  improvedSummary: string;
  bulletSuggestions: string[];
  formattingTips: string[];
  missingDetails?: string[];
  enhancedDraft: string;
  disclaimer: string;
}

interface GeneratedCvResponse {
  fullName: string;
  headline: string;
  contactLine: string;
  summary: string;
  education: string[];
  clinicalExperience: string[];
  skills: string[];
  certifications?: string[];
  languages?: string[];
  formattedText: string;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function CvAttachmentCard({
  file,
  onRemove,
}: {
  file: AttachedCvFile;
  onRemove: () => void;
}) {
  return (
    <Paper
      variant="outlined"
      sx={{
        p: 1.5,
        borderRadius: "12px",
        bgcolor: "#F0FDFA",
        borderColor: "#99F6E4",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 1.5,
      }}
    >
      <Stack direction="row" spacing={1.25} sx={{ alignItems: "center", minWidth: 0 }}>
        <Box
          sx={{
            width: 38,
            height: 38,
            borderRadius: "10px",
            bgcolor: "#CCFBF1",
            color: "#0F766E",
            display: "grid",
            placeItems: "center",
            flexShrink: 0,
          }}
        >
          <PictureAsPdfRoundedIcon fontSize="small" />
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontWeight: 700, fontSize: 13.5, color: "#15384B" }} noWrap>
            {file.name}
          </Typography>
          <Typography variant="caption" sx={{ color: "#0F766E" }}>
            {formatFileSize(file.size)} · Ready for AI analysis
          </Typography>
        </Box>
      </Stack>
      <IconButton size="small" aria-label="Remove attached CV" onClick={onRemove}>
        <CloseRoundedIcon fontSize="small" />
      </IconButton>
    </Paper>
  );
}

export default function AiCareerTools() {
  const [activeTab, setActiveTab] = useState(0);
  const [internships, setInternships] = useState<OpenInternship[]>([]);

  // Tool 1: AI CV Maker
  const [maker, setMaker] = useState({
    fullName: "",
    email: "",
    phone: "",
    city: "",
    degree: "",
    university: "",
    semester: "",
    clinicalRotations: "",
    skills: "",
    objective: "",
  });
  const [makerFile, setMakerFile] = useState<AttachedCvFile | null>(null);
  const [makerLoading, setMakerLoading] = useState(false);
  const [makerError, setMakerError] = useState("");
  const [makerNotice, setMakerNotice] = useState("");
  const [generatedCv, setGeneratedCv] = useState<GeneratedCvResponse | null>(null);
  const [makerPreviewOpen, setMakerPreviewOpen] = useState(false);

  // Continuous Voice Input (shared helper for Maker & Enhancer)
  const [voiceTarget, setVoiceTarget] = useState<"maker" | "enhance" | null>(null);
  const [voiceLang, setVoiceLang] = useState<"en-US" | "ur-PK">("en-US");
  const [interimVoice, setInterimVoice] = useState("");
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const manualStopRef = useRef(false);

  // Tool 2: AI CV Enhancer
  const [targetRole, setTargetRole] = useState("");
  const [enhanceFile, setEnhanceFile] = useState<AttachedCvFile | null>(null);
  const [enhanceNotes, setEnhanceNotes] = useState("");
  const [additionalDetails, setAdditionalDetails] = useState("");
  const [enhanceLoading, setEnhanceLoading] = useState(false);
  const [enhanceError, setEnhanceError] = useState("");
  const [enhanceResult, setEnhanceResult] = useState<CvEnhanceResponse | null>(null);
  const [enhancePreviewOpen, setEnhancePreviewOpen] = useState(false);

  // Tool 3: AI CV Matcher
  const [selectedInternship, setSelectedInternship] = useState("");
  const [matchFile, setMatchFile] = useState<AttachedCvFile | null>(null);
  const [matchNotes, setMatchNotes] = useState("");
  const [matchLoading, setMatchLoading] = useState(false);
  const [matchError, setMatchError] = useState("");
  const [matchResult, setMatchResult] = useState<CvMatchResponse | null>(null);

  const [extractBusyTarget, setExtractBusyTarget] = useState<"maker" | "enhance" | "match" | null>(null);

  useEffect(() => {
    let active = true;
    apiFetch("/internships")
      .then((r) => r.json())
      .then((rows) => {
        if (!active || !Array.isArray(rows)) return;
        setInternships(rows);
        if (rows.length > 0) setSelectedInternship(rows[0].id);
      })
      .catch(() => {});
    return () => {
      active = false;
      manualStopRef.current = true;
      recognitionRef.current?.stop();
    };
  }, []);

  const extractUploadedFile = async (file: File | undefined, target: "maker" | "enhance" | "match") => {
    if (!file) return;
    setMakerError("");
    setEnhanceError("");
    setMatchError("");
    setExtractBusyTarget(target);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch(`${API_URL}/ai/extract-cv-text`, {
        method: "POST",
        body: form,
        signal: AbortSignal.timeout(60000),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.message || "Could not extract readable text from this file.");
      }
      const text = String(data?.text || "").trim();
      if (!text) throw new Error("No readable text found in the uploaded file.");
      const attached: AttachedCvFile = { name: file.name, size: file.size, text };
      if (target === "maker") {
        setMakerFile(attached);
        setMakerNotice(`Attached ${file.name} (${formatFileSize(file.size)}) for CV Maker.`);
      } else if (target === "enhance") {
        setEnhanceFile(attached);
      } else {
        setMatchFile(attached);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Failed to read file.";
      if (target === "maker") setMakerError(msg);
      else if (target === "enhance") setEnhanceError(msg);
      else setMatchError(msg);
    } finally {
      setExtractBusyTarget(null);
    }
  };

  const autoFillProfile = async () => {
    setMakerError("");
    setMakerNotice("");
    try {
      const res = await apiFetch("/auth/me");
      const me = res.ok ? await res.json() : null;
      let stored: Record<string, string> = {};
      try {
        const key = `hc_student_profile_${me?.email || ""}`;
        const raw = window.localStorage.getItem(key);
        if (raw) stored = JSON.parse(raw);
      } catch {}
      setMaker((prev) => ({
        ...prev,
        fullName: me?.name || stored.fullName || prev.fullName,
        email: me?.email || stored.email || prev.email,
        phone: stored.phone || prev.phone,
        city: me?.city || stored.city || prev.city,
        degree: stored.degree || prev.degree,
        university: stored.university || prev.university,
        semester: stored.semester || prev.semester,
      }));
      setMakerNotice("Auto-filled details from your saved Student Profile.");
    } catch {
      setMakerError("Could not load Student Profile.");
    }
  };

  const toggleVoiceInput = (target: "maker" | "enhance") => {
    if (voiceTarget) {
      const pending = interimVoice.trim();
      if (pending) {
        if (voiceTarget === "maker") {
          setMaker((prev) => ({
            ...prev,
            clinicalRotations: prev.clinicalRotations
              ? `${prev.clinicalRotations.trim()} ${pending}`
              : pending,
          }));
        } else {
          setEnhanceNotes((prev) => (prev ? `${prev.trim()} ${pending}` : pending));
        }
      }
      manualStopRef.current = true;
      recognitionRef.current?.stop();
      setVoiceTarget(null);
      setInterimVoice("");
      return;
    }
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
    if (!SpeechRec) {
      const msg = "Voice input is not supported in this browser. Please use Chrome or Edge.";
      if (target === "maker") setMakerError(msg);
      else setEnhanceError(msg);
      return;
    }
    try {
      manualStopRef.current = false;
      const recognition = new SpeechRec() as {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        onresult: (ev: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      recognition.lang = voiceLang;
      recognition.interimResults = true;
      recognition.continuous = true;
      recognition.onresult = (event) => {
        let finalChunk = "";
        let interimChunk = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const item = event.results[i];
          const text = item?.[0]?.transcript || "";
          if (item.isFinal) finalChunk += `${text} `;
          else interimChunk += text;
        }
        if (finalChunk.trim()) {
          if (target === "maker") {
            setMaker((prev) => ({
              ...prev,
              clinicalRotations: prev.clinicalRotations
                ? `${prev.clinicalRotations.trim()} ${finalChunk.trim()}`
                : finalChunk.trim(),
            }));
          } else {
            setEnhanceNotes((prev) => (prev ? `${prev.trim()} ${finalChunk.trim()}` : finalChunk.trim()));
          }
        }
        setInterimVoice(interimChunk.trim());
      };
      recognition.onerror = () => {
        if (manualStopRef.current) {
          setVoiceTarget(null);
          setInterimVoice("");
        }
      };
      recognition.onend = () => {
        if (!manualStopRef.current) {
          try {
            recognition.start();
            return;
          } catch {}
        }
        setVoiceTarget(null);
        setInterimVoice("");
      };
      recognitionRef.current = recognition;
      recognition.start();
      setVoiceTarget(target);
      setMakerError("");
      setEnhanceError("");
    } catch {
      setMakerError("Could not start microphone dictation.");
      setVoiceTarget(null);
    }
  };

  const runCvMaker = async () => {
    setMakerError("");
    setMakerNotice("");
    const fullVoiceAndNotes = [
      maker.clinicalRotations.trim(),
      voiceTarget === "maker" ? interimVoice.trim() : "",
    ]
      .filter(Boolean)
      .join(" ")
      .trim();
    if (!maker.fullName.trim() && !fullVoiceAndNotes && !makerFile?.text) {
      setMakerError("Please auto-fill your profile, type/dictate details, or attach an existing CV.");
      return;
    }
    setMakerLoading(true);
    try {
      const res = await apiFetch(
        "/ai/generate-cv",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...maker,
            clinicalRotations: fullVoiceAndNotes,
            voiceTranscript: fullVoiceAndNotes,
            sourceCvText: makerFile?.text || "",
          }),
        },
        60000,
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message || "Failed to generate CV.");
      setGeneratedCv(data);
    } catch (e) {
      setMakerError(e instanceof Error ? e.message : "Failed to generate CV.");
    } finally {
      setMakerLoading(false);
    }
  };

  const runEnhancer = async (extraInfo?: string) => {
    setEnhanceError("");
    const sourceText = enhanceFile?.text || enhanceNotes.trim();
    if (!sourceText) {
      setEnhanceError("Please attach a PDF/DOCX/TXT CV file or type/dictate your CV notes.");
      return;
    }
    setEnhanceLoading(true);
    try {
      const combinedBase =
        enhanceFile?.text && enhanceNotes.trim()
          ? `${enhanceFile.text}\n\nADDITIONAL NOTES:\n${enhanceNotes.trim()}`
          : sourceText;
      const res = await apiFetch(
        "/ai/enhance-cv",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            cvText: enhanceResult?.enhancedDraft && extraInfo ? enhanceResult.enhancedDraft : combinedBase,
            ...(targetRole.trim() ? { targetRole: targetRole.trim() } : {}),
            ...(extraInfo?.trim() ? { additionalDetails: extraInfo.trim() } : {}),
          }),
        },
        60000,
      );
      const data = await res.json();
      if (!res.ok) {
        setEnhanceError(data?.message || "Failed to enhance CV.");
        return;
      }
      setEnhanceResult(data);
      if (extraInfo?.trim()) {
        setAdditionalDetails("");
      }
    } catch (e: unknown) {
      setEnhanceError(e instanceof Error ? e.message : "Failed to enhance CV.");
    } finally {
      setEnhanceLoading(false);
    }
  };

  const runMatcher = async () => {
    setMatchError("");
    if (!selectedInternship) {
      setMatchError("Please select an open internship first.");
      return;
    }
    const sourceText = matchFile?.text || matchNotes.trim();
    if (!sourceText) {
      setMatchError("Please attach a PDF/DOCX/TXT CV file or type your CV summary.");
      return;
    }
    setMatchLoading(true);
    try {
      const combined =
        matchFile?.text && matchNotes.trim()
          ? `${matchFile.text}\n\nADDITIONAL NOTES:\n${matchNotes.trim()}`
          : sourceText;
      const res = await apiFetch(
        "/ai/match-cv",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ internshipId: selectedInternship, cvText: combined }),
        },
        60000,
      );
      const data = await res.json();
      if (!res.ok) {
        setMatchError(data?.message || "Failed to analyze CV match.");
        return;
      }
      setMatchResult(data);
    } catch (e: unknown) {
      setMatchError(e instanceof Error ? e.message : "Failed to analyze CV match.");
    } finally {
      setMatchLoading(false);
    }
  };

  const safeBaseName = (raw?: string) =>
    (raw || "Student").replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "") || "Student";

  return (
    <Stack spacing={2.5}>
      <Paper elevation={0} sx={{ border: "1px solid #E7EEF1", borderRadius: "16px", px: 1.5, bgcolor: "#FFFFFF" }}>
        <Tabs
          value={activeTab}
          onChange={(_e, v) => setActiveTab(v)}
          variant="scrollable"
          scrollButtons="auto"
          sx={{
            "& .MuiTab-root": { textTransform: "none", fontWeight: 700, fontSize: 14, py: 1.5 },
            "& .Mui-selected": { color: "#07998F" },
            "& .MuiTabs-indicator": { bgcolor: "#07998F", height: 3 },
          }}
        >
          <Tab icon={<DescriptionRoundedIcon fontSize="small" />} iconPosition="start" label="1. AI CV Maker (Text + Urdu/English Voice)" />
          <Tab icon={<AutoAwesomeRoundedIcon fontSize="small" />} iconPosition="start" label="2. AI CV Enhancer + Gap Filler" />
          <Tab icon={<FactCheckRoundedIcon fontSize="small" />} iconPosition="start" label="3. Smart Internship Matcher" />
        </Tabs>
      </Paper>

      {/* Tool 1: AI CV Maker */}
      {activeTab === 0 && (
      <Card elevation={0} sx={{ border: "1px solid #E7EEF1", borderRadius: "18px" }}>
        <CardContent sx={{ p: 3 }}>
          <Stack direction={{ xs: "column", sm: "row" }} sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, gap: 1.5, mb: 1.5 }}>
            <Stack direction="row" spacing={1.2} sx={{ alignItems: "center" }}>
              <DescriptionRoundedIcon sx={{ color: "#07998F" }} />
              <Typography sx={{ fontWeight: 800, fontSize: 18, color: "#15384B" }}>
                Tool 1 — AI CV Maker (Text, Voice &amp; File → PDF)
              </Typography>
            </Stack>
            <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", alignItems: "center" }}>
              <Button size="small" variant="outlined" onClick={() => void autoFillProfile()} sx={{ textTransform: "none", borderRadius: "10px" }}>
                Auto-Fill from Profile
              </Button>
              <TextField
                select
                size="small"
                value={voiceLang}
                onChange={(e) => setVoiceLang(e.target.value as "en-US" | "ur-PK")}
                sx={{ minWidth: 130 }}
              >
                <MenuItem value="en-US">Auto / English</MenuItem>
                <MenuItem value="ur-PK">Urdu (ur-PK)</MenuItem>
              </TextField>
              <Button
                size="small"
                variant={voiceTarget === "maker" ? "contained" : "outlined"}
                color={voiceTarget === "maker" ? "error" : "primary"}
                startIcon={voiceTarget === "maker" ? <StopRoundedIcon /> : <MicRoundedIcon />}
                onClick={() => toggleVoiceInput("maker")}
                sx={{ textTransform: "none", borderRadius: "10px" }}
              >
                {voiceTarget === "maker" ? "Stop Recording" : "Voice Input"}
              </Button>
              <Button
                component="label"
                size="small"
                variant="outlined"
                disabled={extractBusyTarget === "maker"}
                startIcon={<UploadFileRoundedIcon />}
                sx={{ textTransform: "none", borderRadius: "10px" }}
              >
                {extractBusyTarget === "maker" ? "Reading..." : "Attach PDF/DOCX/TXT"}
                <input type="file" hidden accept=".pdf,.docx,.txt" onChange={(e) => void extractUploadedFile(e.target.files?.[0], "maker")} />
              </Button>
            </Stack>
          </Stack>
          <Typography sx={{ color: "#637987", fontSize: 13.5, mb: 2 }}>
            Auto-fill from your Student Profile, type or dictate clinical rotations continuously by voice, or attach an existing CV file to generate an executive 7-section `.pdf` CV.
          </Typography>

          {makerError && <Alert severity="error" onClose={() => setMakerError("")} sx={{ mb: 2 }}>{makerError}</Alert>}
          {makerNotice && <Alert severity="success" onClose={() => setMakerNotice("")} sx={{ mb: 2 }}>{makerNotice}</Alert>}
          {voiceTarget === "maker" && (
            <Alert severity="info" sx={{ mb: 2 }}>
              Recording ({voiceLang})... Speak full sentences naturally, then click <strong>Stop Recording</strong>.
              {interimVoice ? ` Live: "${interimVoice}"` : ""}
            </Alert>
          )}
          {makerFile && (
            <Box sx={{ mb: 2 }}>
              <CvAttachmentCard file={makerFile} onRemove={() => setMakerFile(null)} />
            </Box>
          )}

          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField size="small" fullWidth label="Full Name" value={maker.fullName} onChange={(e) => setMaker({ ...maker, fullName: e.target.value })} />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField size="small" fullWidth label="Email" value={maker.email} onChange={(e) => setMaker({ ...maker, email: e.target.value })} />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField size="small" fullWidth label="Phone" value={maker.phone} onChange={(e) => setMaker({ ...maker, phone: e.target.value })} />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField size="small" fullWidth label="Degree / Program" placeholder="e.g., BS Computer Science, MBBS, DPT, BS Nursing" value={maker.degree} onChange={(e) => setMaker({ ...maker, degree: e.target.value })} />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField size="small" fullWidth label="University / Institute" value={maker.university} onChange={(e) => setMaker({ ...maker, university: e.target.value })} />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField size="small" fullWidth label="Semester / Year & City" value={maker.semester} onChange={(e) => setMaker({ ...maker, semester: e.target.value })} />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField fullWidth multiline minRows={3} label="Projects, Clinical Rotations & Voice Notes" value={maker.clinicalRotations} onChange={(e) => setMaker({ ...maker, clinicalRotations: e.target.value })} />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField fullWidth multiline minRows={3} label="Skills, Certifications & Career Objective" value={maker.skills} onChange={(e) => setMaker({ ...maker, skills: e.target.value })} />
            </Grid>
          </Grid>

          <Stack direction="row" spacing={1.5} sx={{ mt: 2, flexWrap: "wrap" }}>
            <Button
              variant="contained"
              disabled={makerLoading}
              onClick={() => void runCvMaker()}
              startIcon={makerLoading ? <CircularProgress size={16} color="inherit" /> : <AutoAwesomeRoundedIcon />}
              sx={{ bgcolor: "#07998F", "&:hover": { bgcolor: "#067E76" }, textTransform: "none", fontWeight: 700, borderRadius: "10px" }}
            >
              {makerLoading ? "Generating Executive CV..." : "Generate AI CV"}
            </Button>
          </Stack>

          {generatedCv && (
            <Paper variant="outlined" sx={{ mt: 2.5, p: 2.5, borderRadius: "14px", bgcolor: "#F8FAFC", borderColor: "#CBD5E1" }}>
              <Stack direction={{ xs: "column", sm: "row" }} sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, gap: 1.5 }}>
                <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                  <Box sx={{ width: 44, height: 44, borderRadius: "12px", bgcolor: "#CCFBF1", color: "#0F766E", display: "grid", placeItems: "center" }}>
                    <PictureAsPdfRoundedIcon />
                  </Box>
                  <Box>
                    <Typography sx={{ fontWeight: 800, color: "#15384B", fontSize: 15 }}>
                      {safeBaseName(generatedCv.fullName)}_Professional_CV.pdf
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {generatedCv.headline} · Ready to download
                    </Typography>
                  </Box>
                </Stack>
                <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap" }}>
                  <Button
                    size="small"
                    variant="contained"
                    startIcon={<PictureAsPdfRoundedIcon />}
                    onClick={() =>
                      downloadFormattedCvPdf({
                        fileName: `${safeBaseName(generatedCv.fullName)}_Professional_CV.pdf`,
                        fullName: generatedCv.fullName,
                        headline: generatedCv.headline,
                        contactLine: generatedCv.contactLine,
                        formattedText: generatedCv.formattedText,
                      })
                    }
                    sx={{ bgcolor: "#0F766E", textTransform: "none", fontWeight: 700 }}
                  >
                    Download PDF
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<ContentCopyRoundedIcon />}
                    onClick={() => {
                      setEnhanceFile({ name: `${safeBaseName(generatedCv.fullName)}_Professional_CV.pdf`, size: generatedCv.formattedText.length, text: generatedCv.formattedText });
                      setMakerNotice("Attached generated CV to Tool 2 (AI CV Enhancer).");
                      setActiveTab(1);
                    }}
                    sx={{ textTransform: "none" }}
                  >
                    Copy to CV Enhancer
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<ContentCopyRoundedIcon />}
                    onClick={() => {
                      setMatchFile({ name: `${safeBaseName(generatedCv.fullName)}_Professional_CV.pdf`, size: generatedCv.formattedText.length, text: generatedCv.formattedText });
                      setMakerNotice("Attached generated CV to Tool 3 (AI CV Matcher).");
                      setActiveTab(2);
                    }}
                    sx={{ textTransform: "none" }}
                  >
                    Copy to CV Matcher
                  </Button>
                  <Button
                    size="small"
                    endIcon={makerPreviewOpen ? <ExpandLessRoundedIcon /> : <ExpandMoreRoundedIcon />}
                    onClick={() => setMakerPreviewOpen((v) => !v)}
                    sx={{ textTransform: "none" }}
                  >
                    {makerPreviewOpen ? "Hide Preview" : "Preview"}
                  </Button>
                </Stack>
              </Stack>
              <Collapse in={makerPreviewOpen}>
                <Typography component="pre" sx={{ mt: 2, whiteSpace: "pre-wrap", fontFamily: "inherit", fontSize: 13, color: "#1E293B", bgcolor: "#FFFFFF", p: 2, borderRadius: "10px", border: "1px solid #E2E8F0" }}>
                  {generatedCv.formattedText}
                </Typography>
              </Collapse>
            </Paper>
          )}
        </CardContent>
      </Card>
      )}

      {/* Tool 2: Interactive AI CV Enhancer */}
      {activeTab === 1 && (
      <Card elevation={0} sx={{ border: "1px solid #E7EEF1", borderRadius: "18px" }}>
            <CardContent sx={{ p: 3 }}>
              <Stack direction="row" spacing={1.2} sx={{ alignItems: "center", mb: 1.5 }}>
                <AutoAwesomeRoundedIcon sx={{ color: "#07998F" }} />
                <Typography sx={{ fontWeight: 800, fontSize: 18, color: "#15384B" }}>
                  Tool 2 — Interactive AI CV Enhancer
                </Typography>
              </Stack>
              <Typography sx={{ color: "#637987", fontSize: 13.5, mb: 2 }}>
                Attach a PDF, DOCX, or TXT CV (or dictate/type notes) to rewrite and elevate it into an ATS-ready healthcare PDF resume.
              </Typography>

              {enhanceError && (
                <Alert severity="error" onClose={() => setEnhanceError("")} sx={{ mb: 2, borderRadius: "12px" }}>
                  {enhanceError}
                </Alert>
              )}
              {voiceTarget === "enhance" && (
                <Alert severity="info" sx={{ mb: 2 }}>
                  Recording ({voiceLang})... Speak full sentences, then click <strong>Stop Recording</strong>.
                  {interimVoice ? ` Live: "${interimVoice}"` : ""}
                </Alert>
              )}

              <Stack spacing={2}>
                <TextField
                  size="small"
                  label="Target Role (optional)"
                  placeholder="e.g., Clinical Pharmacy Intern, Physiotherapy Trainee"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  fullWidth
                />

                {enhanceFile && (
                  <CvAttachmentCard file={enhanceFile} onRemove={() => setEnhanceFile(null)} />
                )}

                <TextField
                  label="Or type / paste notes & voice additions"
                  multiline
                  minRows={3}
                  maxRows={6}
                  fullWidth
                  value={enhanceNotes}
                  onChange={(e) => setEnhanceNotes(e.target.value)}
                  placeholder="Optional: add clinical highlights or paste CV notes..."
                />

                <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", alignItems: "center" }}>
                  <Button
                    variant="contained"
                    onClick={() => void runEnhancer()}
                    disabled={enhanceLoading}
                    startIcon={enhanceLoading ? <CircularProgress size={16} color="inherit" /> : <AutoAwesomeRoundedIcon />}
                    sx={{ bgcolor: "#15384B", "&:hover": { bgcolor: "#0F2937" }, textTransform: "none", fontWeight: 700, borderRadius: "10px" }}
                  >
                    {enhanceLoading ? "Enhancing..." : "Enhance CV"}
                  </Button>
                  <Button
                    component="label"
                    variant="outlined"
                    size="small"
                    disabled={extractBusyTarget === "enhance"}
                    startIcon={<UploadFileRoundedIcon />}
                    sx={{ textTransform: "none", borderRadius: "10px", color: "#15384B", borderColor: "#CBD5E1" }}
                  >
                    {extractBusyTarget === "enhance" ? "Reading..." : "Upload PDF / DOCX / TXT"}
                    <input type="file" hidden accept=".txt,.pdf,.docx" onChange={(e) => void extractUploadedFile(e.target.files?.[0], "enhance")} />
                  </Button>
                  <Button
                    size="small"
                    variant={voiceTarget === "enhance" ? "contained" : "outlined"}
                    color={voiceTarget === "enhance" ? "error" : "primary"}
                    startIcon={voiceTarget === "enhance" ? <StopRoundedIcon /> : <MicRoundedIcon />}
                    onClick={() => toggleVoiceInput("enhance")}
                    sx={{ textTransform: "none", borderRadius: "10px" }}
                  >
                    {voiceTarget === "enhance" ? "Stop Recording" : "Voice Input"}
                  </Button>
                </Stack>

                {enhanceResult && (
                  <Paper variant="outlined" sx={{ mt: 1, p: 2, borderRadius: "14px", bgcolor: "#F8FAFC", borderColor: "#CBD5E1" }}>
                    <Stack direction={{ xs: "column", sm: "row" }} sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, gap: 1, mb: 1.5 }}>
                      <Stack direction="row" spacing={1.2} sx={{ alignItems: "center" }}>
                        <PictureAsPdfRoundedIcon sx={{ color: "#0F766E" }} />
                        <Box>
                          <Typography sx={{ fontWeight: 800, color: "#15384B", fontSize: 14 }}>
                            {safeBaseName(maker.fullName || targetRole || "Candidate")}_Enhanced_CV.pdf
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            ATS-Ready Enhanced Resume
                          </Typography>
                        </Box>
                      </Stack>
                      <Stack direction="row" spacing={1}>
                        <Button
                          size="small"
                          variant="contained"
                          startIcon={<PictureAsPdfRoundedIcon />}
                          onClick={() =>
                            downloadFormattedCvPdf({
                              fileName: `${safeBaseName(maker.fullName || targetRole || "Candidate")}_Enhanced_CV.pdf`,
                              fullName: maker.fullName || targetRole || "Enhanced Resume",
                              headline: targetRole || "Internship Candidate",
                              formattedText: enhanceResult.enhancedDraft,
                            })
                          }
                          sx={{ bgcolor: "#0F766E", textTransform: "none", fontWeight: 700 }}
                        >
                          Download Enhanced PDF
                        </Button>
                        <Button
                          size="small"
                          endIcon={enhancePreviewOpen ? <ExpandLessRoundedIcon /> : <ExpandMoreRoundedIcon />}
                          onClick={() => setEnhancePreviewOpen((v) => !v)}
                          sx={{ textTransform: "none" }}
                        >
                          {enhancePreviewOpen ? "Hide" : "Preview"}
                        </Button>
                      </Stack>
                    </Stack>

                    <Typography sx={{ fontSize: 13.5, color: "#334155", mb: 1.5 }}>{enhanceResult.improvedSummary}</Typography>
                    <Stack spacing={0.5} sx={{ mb: 1.5 }}>
                      {enhanceResult.bulletSuggestions.map((b, i) => (
                        <Typography key={i} sx={{ fontSize: 13, color: "#334155" }}>• {b}</Typography>
                      ))}
                    </Stack>

                    <Collapse in={enhancePreviewOpen}>
                      <Typography component="pre" sx={{ mb: 1.5, fontSize: 12.5, color: "#1E293B", whiteSpace: "pre-wrap", fontFamily: "inherit", bgcolor: "#FFFFFF", p: 1.5, borderRadius: "10px", border: "1px solid #E2E8F0" }}>
                        {enhanceResult.enhancedDraft}
                      </Typography>
                    </Collapse>

                    <Box sx={{ mt: 1.5, p: 2, borderRadius: "12px", bgcolor: "#FFFBEB", border: "1px solid #FCD34D" }}>
                      <Typography sx={{ fontWeight: 800, fontSize: 13, color: "#92400E", mb: 0.75 }}>
                        Missing Details That Can Boost Your CV Further
                      </Typography>
                      {(enhanceResult.missingDetails || []).map((item, idx) => (
                        <Typography key={idx} sx={{ fontSize: 12.5, color: "#78350F" }}>• {item}</Typography>
                      ))}
                      <TextField
                        fullWidth
                        size="small"
                        multiline
                        minRows={2}
                        sx={{ mt: 1.5, bgcolor: "#FFFFFF" }}
                        placeholder="Add missing details here (e.g., 300 clinical hours at Mayo Hospital, BLS certified)..."
                        value={additionalDetails}
                        onChange={(e) => setAdditionalDetails(e.target.value)}
                      />
                      <Button
                        size="small"
                        variant="contained"
                        disabled={enhanceLoading || !additionalDetails.trim()}
                        onClick={() => void runEnhancer(additionalDetails)}
                        sx={{ mt: 1.2, bgcolor: "#B45309", "&:hover": { bgcolor: "#92400E" }, textTransform: "none", fontWeight: 700 }}
                      >
                        {enhanceLoading ? "Updating CV..." : "Update & Re-Enhance CV"}
                      </Button>
                    </Box>

                    <Typography sx={{ fontSize: 11.5, color: "#64748B", mt: 1.5 }}>{enhanceResult.disclaimer}</Typography>
                  </Paper>
                )}
              </Stack>
            </CardContent>
          </Card>
      )}

      {/* Tool 3: Smart AI CV Matcher */}
      {activeTab === 2 && (
      <Card elevation={0} sx={{ border: "1px solid #E7EEF1", borderRadius: "18px" }}>
            <CardContent sx={{ p: 3 }}>
              <Stack direction="row" spacing={1.2} sx={{ alignItems: "center", mb: 1.5 }}>
                <FactCheckRoundedIcon sx={{ color: "#07998F" }} />
                <Typography sx={{ fontWeight: 800, fontSize: 18, color: "#15384B" }}>
                  Tool 3 — Smart AI CV Matcher
                </Typography>
              </Stack>
              <Typography sx={{ color: "#637987", fontSize: 13.5, mb: 2 }}>
                Attach your PDF/DOCX/TXT CV or type notes to get an alignment score for your target role plus all open MedBridge internships ranked by match.
              </Typography>

              {matchError && (
                <Alert severity="error" onClose={() => setMatchError("")} sx={{ mb: 2, borderRadius: "12px" }}>
                  {matchError}
                </Alert>
              )}

              <Stack spacing={2}>
                <FormControl fullWidth size="small">
                  <InputLabel id="cv-match-internship-label">Target Internship</InputLabel>
                  <Select
                    labelId="cv-match-internship-label"
                    label="Target Internship"
                    value={selectedInternship}
                    onChange={(e) => setSelectedInternship(e.target.value)}
                  >
                    {internships.map((intr) => (
                      <MenuItem key={intr.id} value={intr.id}>
                        {intr.title} — {intr.companyName} ({intr.location})
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                {matchFile && (
                  <CvAttachmentCard file={matchFile} onRemove={() => setMatchFile(null)} />
                )}

                <TextField
                  label="Or type / paste CV notes"
                  multiline
                  minRows={3}
                  maxRows={6}
                  fullWidth
                  value={matchNotes}
                  onChange={(e) => setMatchNotes(e.target.value)}
                  placeholder="Optional: paste your education, clinical rotations, and skills..."
                />

                <Stack direction="row" spacing={1.5} sx={{ flexWrap: "wrap", alignItems: "center" }}>
                  <Button
                    variant="contained"
                    onClick={runMatcher}
                    disabled={matchLoading}
                    startIcon={matchLoading ? <CircularProgress size={16} color="inherit" /> : <FactCheckRoundedIcon />}
                    sx={{ bgcolor: "#07998F", "&:hover": { bgcolor: "#067E76" }, textTransform: "none", fontWeight: 700, borderRadius: "10px" }}
                  >
                    {matchLoading ? "Analyzing..." : "Analyze Match"}
                  </Button>
                  <Button
                    component="label"
                    variant="outlined"
                    size="small"
                    disabled={extractBusyTarget === "match"}
                    startIcon={<UploadFileRoundedIcon />}
                    sx={{ textTransform: "none", borderRadius: "10px", color: "#15384B", borderColor: "#CBD5E1" }}
                  >
                    {extractBusyTarget === "match" ? "Reading..." : "Upload PDF / DOCX / TXT"}
                    <input type="file" hidden accept=".txt,.pdf,.docx" onChange={(e) => void extractUploadedFile(e.target.files?.[0], "match")} />
                  </Button>
                </Stack>

                {matchResult && (
                  <Box sx={{ mt: 1, p: 2, borderRadius: "14px", bgcolor: "#F8FAFC", border: "1px solid #E2E8F0" }}>
                    <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 1, flexWrap: "wrap", gap: 1 }}>
                      <Typography sx={{ fontWeight: 800, color: "#15384B" }}>
                        Target Alignment: {matchResult.matchScore}%
                      </Typography>
                      {matchResult.matchScore >= 40 ? (
                        <Button component={Link} href={`/internships/${matchResult.internshipId}/apply`} size="small" variant="contained" sx={{ bgcolor: "#07998F", textTransform: "none" }}>
                          1-Click Apply
                        </Button>
                      ) : (
                        <Chip label="Low Domain Alignment — Not Recommended" size="small" color="warning" variant="outlined" sx={{ fontWeight: 700 }} />
                      )}
                    </Stack>
                    <LinearProgress
                      variant="determinate"
                      value={matchResult.matchScore}
                      sx={{ height: 8, borderRadius: 4, mb: 2, bgcolor: "#E2E8F0", "& .MuiLinearProgress-bar": { bgcolor: "#07998F" } }}
                    />
                    <Typography sx={{ fontSize: 13.5, color: "#334155", mb: 1.5 }}>{matchResult.summary}</Typography>
                    {matchResult.matchScore < 40 && matchResult.domainMismatch && (
                      <Alert severity="warning" sx={{ mb: 1.5, borderRadius: "10px" }}>
                        <strong>Field / Domain Mismatch:</strong> {matchResult.domainMismatch}
                      </Alert>
                    )}

                    <Typography sx={{ fontSize: 12, fontWeight: 700, color: "#0F766E", mb: 0.5 }}>Matched Domain Skills &amp; Qualifications</Typography>
                    <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap", mb: 1.5 }}>
                      {matchResult.matchedSkills.length ? (
                        matchResult.matchedSkills.map((s) => <Chip key={s} label={s} size="small" color="success" variant="outlined" />)
                      ) : (
                        <Typography sx={{ fontSize: 12, color: "#64748B" }}>No direct domain qualification matches yet.</Typography>
                      )}
                    </Stack>

                    <Typography sx={{ fontSize: 12, fontWeight: 700, color: "#B45309", mb: 0.5 }}>Missing Keywords</Typography>
                    <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap", mb: 2 }}>
                      {matchResult.missingRequirements.length ? (
                        matchResult.missingRequirements.map((s) => <Chip key={s} label={s} size="small" color="warning" variant="outlined" />)
                      ) : (
                        <Typography sx={{ fontSize: 12, color: "#0F766E" }}>All key requirements covered.</Typography>
                      )}
                    </Stack>

                    {Array.isArray(matchResult.rankedMatches) && matchResult.rankedMatches.length > 0 && (
                      <>
                        <Divider sx={{ my: 1.5 }} />
                        <Typography sx={{ fontSize: 13, fontWeight: 800, color: "#15384B", mb: 1 }}>
                          All Matching Open Internships on MedBridge AI
                        </Typography>
                        {!matchResult.rankedMatches.some((m) => m.matchScore >= 40) && (
                          <Alert severity="info" sx={{ mb: 1.5 }}>
                            No strong internship matches found for your field yet. Check back when roles matching your degree are posted.
                          </Alert>
                        )}
                        <Stack spacing={1}>
                          {matchResult.rankedMatches.map((m) => (
                            <Paper key={m.internshipId} variant="outlined" sx={{ p: 1.5, borderRadius: 2.5, bgcolor: "#FFFFFF" }}>
                              <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                                <Box>
                                  <Typography sx={{ fontWeight: 700, fontSize: 13, color: "#15384B" }}>{m.title}</Typography>
                                  <Typography variant="caption" color="text.secondary">{m.companyName} · {m.location}</Typography>
                                  {m.matchScore < 40 && m.domainMismatch && (
                                    <Typography sx={{ fontSize: 11.5, color: "#B45309", mt: 0.25 }}>
                                      {m.domainMismatch}
                                    </Typography>
                                  )}
                                </Box>
                                <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }}>
                                  <Chip label={`${m.matchScore}% Match`} size="small" color={m.matchScore >= 40 ? "primary" : "default"} sx={{ fontWeight: 700 }} />
                                  {m.matchScore >= 40 ? (
                                    <Button component={Link} href={`/internships/${m.internshipId}/apply`} size="small" variant="outlined" sx={{ textTransform: "none" }}>
                                      1-Click Apply
                                    </Button>
                                  ) : (
                                    <Chip label="Low Domain Alignment — Not Recommended" size="small" color="warning" variant="outlined" sx={{ fontWeight: 700 }} />
                                  )}
                                </Stack>
                              </Stack>
                            </Paper>
                          ))}
                        </Stack>
                      </>
                    )}

                    <Typography sx={{ fontSize: 11.5, color: "#64748B", mt: 1.5 }}>{matchResult.disclaimer}</Typography>
                  </Box>
                )}
              </Stack>
            </CardContent>
          </Card>
      )}
    </Stack>
  );
}
