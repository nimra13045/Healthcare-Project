"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  Container,
  Drawer,
  IconButton,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Typography,
  Divider,
} from "@mui/material";
import Grid from "@mui/material/Grid";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import SendRoundedIcon from "@mui/icons-material/SendRounded";
import CalendarMonthRoundedIcon from "@mui/icons-material/CalendarMonthRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import WorkOutlineRoundedIcon from "@mui/icons-material/WorkOutlineRounded";
import FavoriteBorderRoundedIcon from "@mui/icons-material/FavoriteBorderRounded";
import SmartToyRoundedIcon from "@mui/icons-material/SmartToyRounded";
import PersonRoundedIcon from "@mui/icons-material/PersonRounded";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import HealthAndSafetyRoundedIcon from "@mui/icons-material/HealthAndSafetyRounded";
import HistoryRoundedIcon from "@mui/icons-material/HistoryRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import MicRoundedIcon from "@mui/icons-material/MicRounded";
import MicOffRoundedIcon from "@mui/icons-material/MicOffRounded";
import VolumeUpRoundedIcon from "@mui/icons-material/VolumeUpRounded";
import VolumeOffRoundedIcon from "@mui/icons-material/VolumeOffRounded";
import ImageRoundedIcon from "@mui/icons-material/ImageRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import Navbar from "@/components/layout/Navbar";
import { API_URL } from "@/lib/auth-api";
import { storedToken } from "@/lib/auth-session";

interface SlotSuggestion {
  doctorId: string;
  doctorName: string;
  specialization: string | null;
  consultationFee: number | null;
  consultationTypes: string[];
  date: string;
  slotTime: string;
}

interface ChatMessage {
  id: number;
  role: "assistant" | "user";
  text: string;
  imagePreviewUrl?: string;
  suggestions?: SlotSuggestion[];
  isError?: boolean;
}

interface PendingImage {
  base64: string;
  mimeType: string;
  previewUrl: string;
  name: string;
}

interface SavedChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  updatedAt: string;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal?: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex?: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous?: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

const LOCAL_SESSIONS_KEY = "hc_ai_guest_sessions";
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/pjpeg", "image/png", "image/webp", "image/jfif"]);
function normalizeImageMime(file: File): string | null {
  const mime = (file.type || "").toLowerCase();
  const name = (file.name || "").toLowerCase();
  if (mime === "image/png" || (!mime && name.endsWith(".png"))) return "image/png";
  if (mime === "image/webp" || (!mime && name.endsWith(".webp"))) return "image/webp";
  if (
    mime === "image/jpeg" ||
    mime === "image/jpg" ||
    mime === "image/pjpeg" ||
    mime === "image/jfif" ||
    name.endsWith(".jfif") ||
    name.endsWith(".jpg") ||
    name.endsWith(".jpeg")
  ) {
    return "image/jpeg";
  }
  return null;
}

function createSessionId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `session-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function dedupeSessions(list: SavedChatSession[]): SavedChatSession[] {
  const seen = new Set<string>();
  const out: SavedChatSession[] = [];
  for (const item of list) {
    if (!item || !item.id || seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

const DEFAULT_WELCOME: ChatMessage = {
  id: 1,
  role: "assistant",
  text: "Hi there! I’m your MedBridge AI assistant. Ask me about verified doctors, real-time schedules, open slots, student internships, or how MedBridge AI works.",
};

const quickPrompts = [
  {
    title: "Find a cardiologist",
    description: "Check real verified doctors and open slots",
    prompt: "I have mild chest discomfort and need a cardiologist consultation.",
    icon: <SearchRoundedIcon />,
    color: "#0D9488",
    bg: "#CCFBF1",
  },
  {
    title: "Earliest slot",
    description: "Find the soonest verified doctor availability",
    prompt: "Find me the earliest available verified doctor appointment.",
    icon: <CalendarMonthRoundedIcon />,
    color: "#2563EB",
    bg: "#DBEAFE",
  },
  {
    title: "Student internships",
    description: "Explore live approved hospital internships",
    prompt: "What internships are currently available for medical students?",
    icon: <WorkOutlineRoundedIcon />,
    color: "#7C3AED",
    bg: "#EDE9FE",
  },
  {
    title: "Platform guide",
    description: "Learn how MedBridge AI works",
    prompt: "What is the purpose of MedBridge AI and how does it help patients and students?",
    icon: <FavoriteBorderRoundedIcon />,
    color: "#DB2777",
    bg: "#FCE7F3",
  },
];

function readGuestSessions(): SavedChatSession[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeGuestSessions(sessions: SavedChatSession[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCAL_SESSIONS_KEY, JSON.stringify(sessions.slice(0, 20)));
  } catch {
    // ignore storage quota errors
  }
}

function AIAssistantContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [input, setInput] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [sessions, setSessions] = useState<SavedChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string>(() => createSessionId());
  const activeSessionIdRef = useRef<string>(activeSessionId);
  const [historyDrawerOpen, setHistoryDrawerOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([DEFAULT_WELCOME]);
  const [verifiedDoctors, setVerifiedDoctors] = useState<Array<{ id: string; name: string; specialization?: string }>>([]);
  const [activeInternships, setActiveInternships] = useState<Array<{ id: string; title: string }>>([]);
  const initialPromptHandled = useRef(false);

  // Voice Input, Voice Reply & Image Upload states
  const [isListening, setIsListening] = useState(false);
  const [voiceLang, setVoiceLang] = useState<"en-US" | "ur-PK">("en-US");
  const [voiceReplyEnabled, setVoiceReplyEnabled] = useState(true);
  const [pendingImage, setPendingImage] = useState<PendingImage | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const isListeningRef = useRef(false);
  const processedIndexRef = useRef(0);
  const lastVoiceChunkRef = useRef("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopSpeech = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  };

  const speakReply = (text: string) => {
    if (!voiceReplyEnabled || !text.trim()) return;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const hasUrduScript = /[\u0600-\u06FF]/.test(text);
    utterance.lang = hasUrduScript || voiceLang === "ur-PK" ? "ur-PK" : "en-US";
    window.speechSynthesis.speak(utterance);
  };

  const toggleVoiceReply = () => {
    if (voiceReplyEnabled) {
      stopSpeech();
      setVoiceReplyEnabled(false);
    } else {
      setVoiceReplyEnabled(true);
    }
  };

  const toggleVoiceInput = () => {
    if (typeof window === "undefined") return;
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const SpeechRecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRecognitionCtor) {
      setBookingError("Voice input is not supported in this browser. Please use Chrome or Edge.");
      return;
    }

    if (isListeningRef.current && recognitionRef.current) {
      isListeningRef.current = false;
      setIsListening(false);
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      return;
    }

    stopSpeech();
    const recognition = new SpeechRecognitionCtor();
    recognition.lang = voiceLang;
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    processedIndexRef.current = 0;
    lastVoiceChunkRef.current = "";
    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      const results = event?.results;
      if (!results || typeof results.length !== "number") return;
      const startIdx = Math.max(processedIndexRef.current, typeof event.resultIndex === "number" ? event.resultIndex : 0);
      const chunks: string[] = [];
      for (let i = startIdx; i < results.length; i++) {
        const res = results[i];
        if (!res || res.isFinal !== true) continue;
        const t = res[0]?.transcript?.trim();
        if (t && t !== lastVoiceChunkRef.current) {
          chunks.push(t);
          lastVoiceChunkRef.current = t;
        }
        processedIndexRef.current = i + 1;
      }
      if (chunks.length) {
        const appended = chunks.join(" ");
        setInput((prev) => (prev.trim() ? `${prev.trim()} ${appended}` : appended));
      }
    };

    recognition.onerror = () => {
      isListeningRef.current = false;
      setIsListening(false);
    };

    recognition.onend = () => {
      if (isListeningRef.current) {
        processedIndexRef.current = 0;
        try {
          recognition.start();
          return;
        } catch {
          // fall through to stop state if browser rejects restart
        }
      }
      isListeningRef.current = false;
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    isListeningRef.current = true;
    setIsListening(true);
    try {
      recognition.start();
    } catch {
      isListeningRef.current = false;
      setIsListening(false);
    }
  };

const compressImageFile = (file: File, maxDim = 1280, quality = 0.72): Promise<File> =>
    new Promise((resolve) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(file);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => {
            if (!blob || blob.size >= file.size) return resolve(file);
            resolve(
              new File([blob], file.name.replace(/\.[^.]+$/, ".jpg"), {
                type: "image/jpeg",
              })
            );
          },
          "image/jpeg",
          quality
        );
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(file);
      };
      img.src = url;
    });

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const normalizedMime =
      ALLOWED_IMAGE_TYPES.has((file.type || "").toLowerCase()) ||
      /\.(jpe?g|png|webp|jfif)$/i.test(file.name)
        ? normalizeImageMime(file)
        : null;
    if (!normalizedMime) {
      setBookingError("Please select a valid image (JPEG, PNG, WebP, or JFIF).");
      return;
    }
    if (file.size === 0 || file.size > MAX_IMAGE_BYTES) {
      setBookingError("Image size must be between 1 byte and 4 MB.");
      return;
    }

    const fileForUpload =
      normalizedMime === "image/png" && file.size > 1_200_000
        ? await compressImageFile(file, 1280, 0.72)
        : file.size > 1_500_000
          ? await compressImageFile(file, 1280, 0.72)
          : file;

    const finalMime = normalizeImageMime(fileForUpload) || normalizedMime;

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const base64 = result.includes(",") ? result.split(",")[1] : "";
      if (!base64) {
        setBookingError("Could not read the selected image.");
        return;
      }
      setBookingError(null);
      setPendingImage({
        base64,
        mimeType: finalMime,
        previewUrl: result,
        name: file.name,
      });
    };
    reader.readAsDataURL(fileForUpload);
  };

  useEffect(() => {
    return () => {
      isListeningRef.current = false;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
      stopSpeech();
    };
  }, []);

  useEffect(() => {
    fetch(`${API_URL}/doctors`).then((r) => (r.ok ? r.json() : [])).then((d) => {
      if (Array.isArray(d)) setVerifiedDoctors(d.filter((x) => x?.id && x?.name));
    }).catch(() => {});
    fetch(`${API_URL}/internships`).then((r) => (r.ok ? r.json() : [])).then((d) => {
      if (Array.isArray(d)) setActiveInternships(d.filter((x) => x?.id && x?.title));
    }).catch(() => {});
  }, []);

  const loadSessions = async () => {
    const token = storedToken();
    if (!token) {
      setSessions(dedupeSessions(readGuestSessions()));
      return;
    }
    try {
      const res = await fetch(`${API_URL}/ai/assistant/sessions`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) setSessions(dedupeSessions(data));
      }
    } catch {
      // keep existing sessions on transient error
    }
  };

  useEffect(() => {
    loadSessions();
  }, []);

  const persistSession = async (nextMessages: ChatMessage[]) => {
    const firstUser = nextMessages.find((m) => m.role === "user");
    if (!firstUser) return;
    const title = (firstUser.text || "Image Analysis").slice(0, 60);
    const sessionId = activeSessionIdRef.current || createSessionId();
    activeSessionIdRef.current = sessionId;
    setActiveSessionId(sessionId);
    const token = storedToken();
    const cleanMessages = nextMessages.slice(-40).map(({ imagePreviewUrl: _omit, ...rest }) => rest);

    if (!token) {
      const updated: SavedChatSession = {
        id: sessionId,
        title,
        messages: cleanMessages,
        updatedAt: new Date().toISOString(),
      };
      const merged = dedupeSessions([updated, ...readGuestSessions().filter((s) => s.id !== sessionId)]).slice(0, 20);
      writeGuestSessions(merged);
      setSessions(merged);
      return;
    }

    try {
      const isUuid = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(sessionId);
      const res = await fetch(`${API_URL}/ai/assistant/sessions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...(isUuid ? { id: sessionId } : {}),
          title,
          messages: cleanMessages,
        }),
      });
      if (res.ok) {
        const payload = await res.json();
        const saved = (payload?.session ?? payload) as SavedChatSession;
        if (saved?.id) {
          activeSessionIdRef.current = saved.id;
          setActiveSessionId(saved.id);
          setSessions((prev) => dedupeSessions([saved, ...prev.filter((s) => s.id !== saved.id)]).slice(0, 30));
        }
      }
    } catch {
      // non-fatal
    }
  };

  const deleteSession = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const token = storedToken();
    const isUuid = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(id);
    if (!token || !isUuid) {
      const next = dedupeSessions(readGuestSessions().filter((s) => s.id !== id));
      writeGuestSessions(next);
      setSessions(next);
    } else {
      try {
        await fetch(`${API_URL}/ai/assistant/sessions/${encodeURIComponent(id)}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        });
        setSessions((prev) => prev.filter((s) => s.id !== id));
      } catch {
        // ignore
      }
    }
    if (activeSessionIdRef.current === id) {
      const freshId = createSessionId();
      activeSessionIdRef.current = freshId;
      setActiveSessionId(freshId);
      setMessages([DEFAULT_WELCOME]);
    }
  };

  const startNewChat = () => {
    stopSpeech();
    const freshId = createSessionId();
    activeSessionIdRef.current = freshId;
    setActiveSessionId(freshId);
    setMessages([
      {
        id: Date.now(),
        role: "assistant",
        text: "New chat started! What would you like help with today?",
      },
    ]);
    setInput("");
    setPendingImage(null);
    setBookingError(null);
    setHistoryDrawerOpen(false);
  };

  const openSavedSession = (s: SavedChatSession) => {
    stopSpeech();
    activeSessionIdRef.current = s.id;
    setActiveSessionId(s.id);
    setMessages(Array.isArray(s.messages) && s.messages.length ? s.messages : [DEFAULT_WELCOME]);
    setBookingError(null);
    setHistoryDrawerOpen(false);
  };

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if ((!trimmed && !pendingImage) || isThinking) return;
    stopSpeech();
    setBookingError(null);

    const attachedImage = pendingImage;
    const userMessage: ChatMessage = {
      id: Date.now(),
      role: "user",
      text: trimmed || (attachedImage ? `Attached image: ${attachedImage.name}` : ""),
      imagePreviewUrl: attachedImage?.previewUrl,
    };
    const baseMessages = [...messages, userMessage];
    setMessages(baseMessages);
    setInput("");
    setPendingImage(null);
    setIsThinking(true);

    try {
      const token = storedToken();
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(`${API_URL}/ai/assistant/chat`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          ...(trimmed ? { userQuery: trimmed } : {}),
          ...(attachedImage
            ? {
                imageBase64: attachedImage.base64,
                imageMimeType: attachedImage.mimeType,
              }
            : {}),
          messages: messages.slice(-10).map((m) => ({ role: m.role, text: m.text })),
        }),
      });

      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        const msg = payload?.message || "Unable to fetch assistant response right now.";
        setMessages((current) => [
          ...current,
          {
            id: Date.now() + 1,
            role: "assistant",
            text: Array.isArray(msg) ? msg.join(", ") : String(msg),
            isError: true,
          },
        ]);
        return;
      }

      const replyText = payload?.reply || "Here is what I found.";
      const assistantMsg: ChatMessage = {
        id: Date.now() + 1,
        role: "assistant",
        text: replyText,
        suggestions: Array.isArray(payload?.suggestions) ? payload.suggestions : [],
      };
      const updatedConversation = [...baseMessages, assistantMsg];
      setMessages(updatedConversation);
      speakReply(replyText);
      await persistSession(updatedConversation);
    } catch {
      setMessages((current) => [
        ...current,
        {
          id: Date.now() + 1,
          role: "assistant",
          text: "Could not reach the MedBridge AI assistant. Please try again shortly.",
          isError: true,
        },
      ]);
    } finally {
      setIsThinking(false);
    }
  };

  useEffect(() => {
    if (initialPromptHandled.current) return;
    const q = searchParams.get("q")?.trim();
    if (q) {
      initialPromptHandled.current = true;
      void sendMessage(q);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const confirmAndBook = (s: SlotSuggestion) => {
    setBookingError(null);
    router.push(
      `/book-appointment?doctorId=${encodeURIComponent(s.doctorId)}&date=${encodeURIComponent(s.date)}&time=${encodeURIComponent(s.slotTime)}&fromAi=1`,
    );
  };

  const historyList = (
    <Box>
      <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", mb: 1.5 }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
          <HistoryRoundedIcon sx={{ color: "#0D9488", fontSize: 20 }} />
          <Typography sx={{ fontWeight: 850, color: "#102A43", fontSize: ".95rem" }}>
            Previous Chats
          </Typography>
        </Stack>
        <Button
          size="small"
          startIcon={<AddRoundedIcon />}
          onClick={startNewChat}
          sx={{ textTransform: "none", fontWeight: 700, color: "#0D9488" }}
        >
          New Chat
        </Button>
      </Stack>
      {!sessions.length ? (
        <Typography sx={{ color: "#64748B", fontSize: ".8rem", py: 1 }}>
          Your saved conversations will appear here.
        </Typography>
      ) : (
        <Stack spacing={1} sx={{ maxHeight: 240, overflowY: "auto" }}>
          {dedupeSessions(sessions).map((s, idx) => (
            <Paper
              key={s.id || `session-${idx}`}
              elevation={0}
              onClick={() => openSavedSession(s)}
              sx={{
                p: 1.25,
                borderRadius: "12px",
                border: "1px solid",
                borderColor: activeSessionId === s.id ? "#0D9488" : "#E8EEF3",
                bgcolor: activeSessionId === s.id ? "#F0FDFA" : "#FFFFFF",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 1,
                "&:hover": { borderColor: "#99F6E4", bgcolor: "#F8FFFD" },
              }}
            >
              <Typography
                noWrap
                sx={{ fontSize: ".82rem", fontWeight: 650, color: "#102A43", flex: 1 }}
              >
                {s.title}
              </Typography>
              <IconButton
                size="small"
                aria-label="Delete chat"
                onClick={(e) => deleteSession(s.id, e)}
                sx={{ color: "#94A3B8", "&:hover": { color: "#DC2626" } }}
              >
                <DeleteOutlineRoundedIcon fontSize="small" />
              </IconButton>
            </Paper>
          ))}
        </Stack>
      )}
    </Box>
  );

  return (
    <Box
      sx={{
        minHeight: "100vh",
        bgcolor: "#F7FAFC",
        color: "#102A43",
        backgroundImage:
          "radial-gradient(circle at 8% 4%, rgba(204,251,241,0.7) 0, transparent 25%), radial-gradient(circle at 95% 30%, rgba(219,234,254,0.55) 0, transparent 24%)",
        "@keyframes float": {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-7px)" },
        },
        "@keyframes pulseGlow": {
          "0%, 100%": { boxShadow: "0 0 0 0 rgba(13,148,136,0.16)" },
          "50%": { boxShadow: "0 0 0 12px rgba(13,148,136,0)" },
        },
      }}
    >
      <Navbar />

      <Container maxWidth="xl" sx={{ py: { xs: 3, md: 5 } }}>
        <Paper
          elevation={0}
          sx={{
            p: { xs: 3, md: 5 },
            mb: 4,
            overflow: "hidden",
            position: "relative",
            borderRadius: { xs: "24px", md: "32px" },
            color: "white",
            background: "linear-gradient(120deg, #102A43 0%, #164E63 52%, #0D9488 100%)",
          }}
        >
          <Box sx={{ position: "absolute", width: 280, height: 280, borderRadius: "50%", bgcolor: "rgba(255,255,255,0.06)", right: { xs: -100, md: 100 }, top: -130 }} />
          <Box sx={{ position: "absolute", width: 170, height: 170, borderRadius: "50%", border: "1px solid rgba(255,255,255,0.16)", right: { xs: -50, md: 280 }, bottom: -100 }} />

          <Grid container spacing={3} sx={{ alignItems: "center", position: "relative" }}>
            <Grid size={{ xs: 12, md: 8 }}>
              <Chip
                icon={<AutoAwesomeRoundedIcon />}
                label="YOUR PERSONAL HEALTHCARE GUIDE"
                sx={{
                  mb: 2.5,
                  bgcolor: "rgba(204,251,241,0.14)",
                  color: "#99F6E4",
                  fontWeight: 800,
                  letterSpacing: ".04em",
                  "& .MuiChip-icon": { color: "#99F6E4" },
                  border: "1px solid rgba(153,246,228,0.24)",
                }}
              />
              <Typography component="h1" sx={{ fontSize: { xs: "2.25rem", sm: "3rem", md: "3.65rem" }, lineHeight: 1.08, fontWeight: 900, letterSpacing: "-.045em", maxWidth: 760 }}>
                Meet your smarter <Box component="span" sx={{ color: "#99F6E4" }}>healthcare</Box> assistant.
              </Typography>
              <Typography sx={{ mt: 2, maxWidth: 660, color: "rgba(255,255,255,0.78)", lineHeight: 1.8, fontSize: { xs: ".98rem", md: "1.08rem" } }}>
                Ask questions about doctors, real-time open slots, student internships, or platform workflows — then proceed smoothly to checkout.
              </Typography>
              <Stack direction="row" spacing={1.2} useFlexGap sx={{ mt: 3, flexWrap: "wrap" }}>
                <Chip icon={<SmartToyRoundedIcon />} label="Live database-grounded AI" sx={{ bgcolor: "rgba(255,255,255,0.1)", color: "white", "& .MuiChip-icon": { color: "#99F6E4" } }} />
                <Chip icon={<HealthAndSafetyRoundedIcon />} label="Payment-gated booking checkout" sx={{ bgcolor: "rgba(255,255,255,0.1)", color: "white", "& .MuiChip-icon": { color: "#99F6E4" } }} />
              </Stack>
            </Grid>

            <Grid size={{ xs: 12, md: 4 }}>
              <Box sx={{ display: "flex", justifyContent: { xs: "flex-start", md: "center" }, mt: { xs: 1, md: 0 } }}>
                <Box sx={{ width: 180, height: 180, borderRadius: "50%", bgcolor: "rgba(255,255,255,0.1)", border: "1px solid rgba(255,255,255,0.2)", display: "grid", placeItems: "center", animation: "float 4s ease-in-out infinite", position: "relative" }}>
                  <Box sx={{ width: 124, height: 124, borderRadius: "38px", bgcolor: "#CCFBF1", color: "#0D9488", display: "grid", placeItems: "center", transform: "rotate(-7deg)", boxShadow: "0 18px 40px rgba(0,0,0,0.18)", animation: "pulseGlow 3s ease-in-out infinite" }}>
                    <AutoAwesomeRoundedIcon sx={{ fontSize: 66, transform: "rotate(7deg)" }} />
                  </Box>
                </Box>
              </Box>
            </Grid>
          </Grid>
        </Paper>

        {bookingError && (
          <Alert severity="error" onClose={() => setBookingError(null)} sx={{ mb: 3, borderRadius: "16px" }}>
            {bookingError}
          </Alert>
        )}

        <Grid container spacing={3}>
          <Grid size={{ xs: 12, lg: 8 }}>
            <Paper elevation={0} sx={{ border: "1px solid #E2E8F0", borderRadius: "26px", overflow: "hidden", bgcolor: "white", boxShadow: "0 14px 40px rgba(16,42,67,0.05)" }}>
              <Box sx={{ px: { xs: 2, md: 3 }, py: 2, borderBottom: "1px solid #EAF0F5", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2, flexWrap: "wrap" }}>
                <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                  <Box sx={{ position: "relative" }}>
                    <Avatar sx={{ bgcolor: "#CCFBF1", color: "#0D9488", width: 46, height: 46 }}><AutoAwesomeRoundedIcon /></Avatar>
                    <Box sx={{ position: "absolute", width: 11, height: 11, borderRadius: "50%", bgcolor: "#22C55E", border: "2px solid white", right: 0, bottom: 0 }} />
                  </Box>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography noWrap sx={{ fontWeight: 850, color: "#102A43" }}>MedBridge Assistant</Typography>
                    <Typography noWrap sx={{ fontSize: ".78rem", color: "#0D9488" }}>Live Gemini AI · Doctors, Schedules &amp; Internships</Typography>
                  </Box>
                </Stack>
                <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", flexWrap: "wrap" }}>
                  <Select
                    size="small"
                    value={voiceLang}
                    onChange={(e) => setVoiceLang(e.target.value as "en-US" | "ur-PK")}
                    aria-label="Voice language"
                    sx={{ height: 34, fontSize: ".78rem", fontWeight: 700, borderRadius: "10px", bgcolor: "#F8FAFC" }}
                  >
                    <MenuItem value="en-US">EN</MenuItem>
                    <MenuItem value="ur-PK">UR</MenuItem>
                  </Select>
                  <IconButton
                    onClick={toggleVoiceReply}
                    aria-label={voiceReplyEnabled ? "Mute voice reply" : "Enable voice reply"}
                    title={voiceReplyEnabled ? "Voice reply ON" : "Voice reply OFF"}
                    sx={{ color: voiceReplyEnabled ? "#0D9488" : "#94A3B8", bgcolor: voiceReplyEnabled ? "#F0FDFA" : "transparent" }}
                  >
                    {voiceReplyEnabled ? <VolumeUpRoundedIcon fontSize="small" /> : <VolumeOffRoundedIcon fontSize="small" />}
                  </IconButton>
                  <Button
                    startIcon={<HistoryRoundedIcon />}
                    onClick={() => setHistoryDrawerOpen(true)}
                    sx={{ textTransform: "none", color: "#526579", fontWeight: 750, display: { xs: "inline-flex", lg: "none" } }}
                  >
                    History
                  </Button>
                  <Button
                    startIcon={<AddRoundedIcon />}
                    onClick={startNewChat}
                    sx={{ textTransform: "none", color: "#526579", fontWeight: 750 }}
                  >
                    New Chat
                  </Button>
                </Stack>
              </Box>

              <Box sx={{ minHeight: 370, maxHeight: 540, overflowY: "auto", px: { xs: 2, md: 3 }, py: 3, bgcolor: "#FBFDFE" }}>
                <Typography sx={{ textAlign: "center", color: "#94A3B8", fontSize: ".72rem", fontWeight: 750, letterSpacing: ".12em", mb: 3 }}>TODAY · YOUR CONVERSATION</Typography>
                <Stack spacing={2.5}>
                  {messages.map((message) => (
                    <Box key={message.id} sx={{ display: "flex", justifyContent: message.role === "user" ? "flex-end" : "flex-start", gap: 1.2, alignItems: "flex-start" }}>
                      {message.role === "assistant" && <Avatar sx={{ width: 32, height: 32, bgcolor: "#CCFBF1", color: "#0D9488" }}><SmartToyRoundedIcon sx={{ fontSize: 18 }} /></Avatar>}
                      <Box sx={{ maxWidth: { xs: "88%", sm: "82%" } }}>
                        <Paper elevation={0} sx={{ p: 2, borderRadius: message.role === "user" ? "18px 18px 4px 18px" : "4px 18px 18px 18px", bgcolor: message.role === "user" ? "#102A43" : message.isError ? "#FEF2F2" : "white", color: message.role === "user" ? "white" : message.isError ? "#991B1B" : "#334155", border: message.role === "assistant" ? `1px solid ${message.isError ? "#FECACA" : "#E2E8F0"}` : "none", boxShadow: message.role === "user" ? "0 8px 20px rgba(16,42,67,0.12)" : "none" }}>
                          {message.imagePreviewUrl && (
                            <Box
                              component="img"
                              src={message.imagePreviewUrl}
                              alt="Uploaded attachment"
                              sx={{ maxWidth: 220, maxHeight: 180, borderRadius: "12px", objectFit: "cover", display: "block", mb: message.text ? 1 : 0 }}
                            />
                          )}
                          {message.text && (
                            <Typography sx={{ whiteSpace: "pre-wrap", fontSize: ".92rem", lineHeight: 1.75 }}>{message.text}</Typography>
                          )}
                        </Paper>
                        {message.role === "assistant" && !message.isError && (() => {
                          const lower = message.text.toLowerCase();
                          const matchedDocs = verifiedDoctors
                            .filter((d) => d.name.trim().length >= 4 && lower.includes(d.name.trim().toLowerCase()))
                            .slice(0, 3);
                          const matchedInterns = activeInternships
                            .filter((i) => i.title.trim().length >= 5 && lower.includes(i.title.trim().toLowerCase()))
                            .slice(0, 3);
                          if (!matchedDocs.length && !matchedInterns.length) return null;
                          return (
                            <Stack direction="row" spacing={1} sx={{ mt: 1, flexWrap: "wrap", gap: 0.8 }}>
                              {matchedDocs.map((d) => (
                                <Button
                                  key={`doc-${d.id}`}
                                  size="small"
                                  variant="outlined"
                                  onClick={() => router.push(`/doctors/${encodeURIComponent(d.id)}`)}
                                  endIcon={<ArrowForwardRoundedIcon sx={{ fontSize: 14 }} />}
                                  sx={{
                                    textTransform: "none",
                                    fontWeight: 700,
                                    fontSize: "0.78rem",
                                    borderRadius: "999px",
                                    borderColor: "#0D9488",
                                    color: "#0F766E",
                                    bgcolor: "#F0FDFA",
                                  }}
                                >
                                  Book Appointment with {d.name}
                                </Button>
                              ))}
                              {matchedInterns.map((i) => (
                                <Button
                                  key={`intern-${i.id}`}
                                  size="small"
                                  variant="outlined"
                                  onClick={() => router.push(`/internships/${encodeURIComponent(i.id)}`)}
                                  endIcon={<ArrowForwardRoundedIcon sx={{ fontSize: 14 }} />}
                                  sx={{
                                    textTransform: "none",
                                    fontWeight: 700,
                                    fontSize: "0.78rem",
                                    borderRadius: "999px",
                                    borderColor: "#7C3AED",
                                    color: "#6D28D9",
                                    bgcolor: "#F5F3FF",
                                  }}
                                >
                                  Apply for {i.title}
                                </Button>
                              ))}
                            </Stack>
                          );
                        })()}
                        {message.suggestions && message.suggestions.length > 0 && (
                          <Stack spacing={1.2} sx={{ mt: 1.5 }}>
                            {message.suggestions.map((s) => {
                              const key = `${s.doctorId}_${s.date}_${s.slotTime}`;
                              return (
                                <Paper key={key} elevation={0} sx={{ p: 1.8, borderRadius: "16px", border: "1px solid #CCFBF1", bgcolor: "#F0FDFA", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 1.5 }}>
                                  <Box>
                                    <Typography sx={{ fontWeight: 850, color: "#102A43", fontSize: ".92rem" }}>
                                      Dr. {s.doctorName}{s.specialization ? ` · ${s.specialization}` : ""}
                                    </Typography>
                                    <Typography sx={{ color: "#0F766E", fontSize: ".8rem", mt: .25 }}>
                                      {s.date} at {s.slotTime}{s.consultationFee != null ? ` · Rs. ${s.consultationFee}` : ""}
                                    </Typography>
                                    <Typography sx={{ color: "#475569", fontSize: ".73rem", mt: .35 }}>
                                      You will select Visit Mode &amp; complete Payment before finalizing.
                                    </Typography>
                                  </Box>
                                  <Button
                                    variant="contained"
                                    size="small"
                                    endIcon={<ArrowForwardRoundedIcon />}
                                    onClick={() => confirmAndBook(s)}
                                    sx={{ textTransform: "none", fontWeight: 750, borderRadius: "10px", bgcolor: "#0D9488", "&:hover": { bgcolor: "#0F766E" } }}
                                  >
                                    Confirm &amp; Book
                                  </Button>
                                </Paper>
                              );
                            })}
                          </Stack>
                        )}
                      </Box>
                      {message.role === "user" && <Avatar sx={{ width: 32, height: 32, bgcolor: "#DBEAFE", color: "#1D4ED8" }}><PersonRoundedIcon sx={{ fontSize: 18 }} /></Avatar>}
                    </Box>
                  ))}
                  {isThinking && (
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1.2 }}>
                      <Avatar sx={{ width: 32, height: 32, bgcolor: "#CCFBF1", color: "#0D9488" }}><SmartToyRoundedIcon sx={{ fontSize: 18 }} /></Avatar>
                      <Paper elevation={0} sx={{ px: 2, py: 1.7, border: "1px solid #E2E8F0", borderRadius: "4px 18px 18px 18px", display: "flex", gap: .65, alignItems: "center" }}>
                        {[0, 1, 2].map((dot) => (
                          <Box key={dot} sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: "#0D9488", animation: "float 0.8s ease-in-out infinite" }} />
                        ))}
                        <Typography sx={{ ml: .5, fontSize: ".8rem", color: "#64748B" }}>Checking live database...</Typography>
                      </Paper>
                    </Box>
                  )}
                </Stack>
              </Box>

              <Box sx={{ p: { xs: 2, md: 3 }, borderTop: "1px solid #EAF0F5", bgcolor: "white" }}>
                {pendingImage && (
                  <Box sx={{ mb: 1.5, display: "inline-flex", alignItems: "center", gap: 1, p: 0.8, pr: 1.2, borderRadius: "14px", border: "1px solid #CCFBF1", bgcolor: "#F0FDFA" }}>
                    <Box
                      component="img"
                      src={pendingImage.previewUrl}
                      alt={pendingImage.name}
                      sx={{ width: 48, height: 48, borderRadius: "10px", objectFit: "cover" }}
                    />
                    <Typography noWrap sx={{ maxWidth: 180, fontSize: ".78rem", fontWeight: 650, color: "#102A43" }}>
                      {pendingImage.name}
                    </Typography>
                    <IconButton size="small" aria-label="Remove image" onClick={() => setPendingImage(null)} sx={{ color: "#64748B" }}>
                      <CloseRoundedIcon fontSize="small" />
                    </IconButton>
                  </Box>
                )}

<input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/pjpeg,image/png,image/webp,image/jfif,.jfif"
                  onChange={handleImageSelect}
                  style={{ display: "none" }}
                />
                <Box
                  component="form"
                  onSubmit={(event: React.FormEvent<HTMLFormElement>) => {
                    event.preventDefault();
                    sendMessage(input);
                  }}
                  sx={{
                    display: "flex",
                    gap: { xs: 0.75, sm: 1.2 },
                    alignItems: "center",
                    width: "100%",
                  }}
                >
                  <IconButton
                    type="button"
                    aria-label="Upload image"
                    disabled={isThinking}
                    onClick={() => fileInputRef.current?.click()}
                    sx={{
                      width: { xs: 44, sm: 52 },
                      height: { xs: 44, sm: 52 },
                      flexShrink: 0,
                      borderRadius: "15px",
                      border: "1px solid #E2E8F0",
                      bgcolor: "#F8FAFC",
                      color: "#102A43",
                      "&:hover": { borderColor: "#0D9488", bgcolor: "#F0FDFA" },
                    }}
                  >
                    <ImageRoundedIcon />
                  </IconButton>

                  <IconButton
                    type="button"
                    aria-label={isListening ? "Stop voice input" : "Start voice input"}
                    disabled={isThinking}
                    onClick={toggleVoiceInput}
                    sx={{
                      width: { xs: 44, sm: 52 },
                      height: { xs: 44, sm: 52 },
                      flexShrink: 0,
                      borderRadius: "15px",
                      border: "1px solid",
                      borderColor: isListening ? "#DC2626" : "#E2E8F0",
                      bgcolor: isListening ? "#FEF2F2" : "#F8FAFC",
                      color: isListening ? "#DC2626" : "#102A43",
                      "&:hover": {
                        borderColor: isListening ? "#DC2626" : "#0D9488",
                        bgcolor: isListening ? "#FEE2E2" : "#F0FDFA",
                      },
                    }}
                  >
                    {isListening ? <MicOffRoundedIcon /> : <MicRoundedIcon />}
                  </IconButton>
    <TextField
  fullWidth={false}
  multiline
  minRows={1}
  maxRows={4}
  value={input}
  onChange={(event) => setInput(event.target.value)}
  onKeyDown={(event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (input.trim() || pendingImage) {
        sendMessage(input);
      }
    }
  }}
  placeholder="Ask about doctors, timings, or symptoms..."
  slotProps={{
    htmlInput: {
      "aria-label": "Write your message",
      dir: "auto",
    },
  }}
  sx={{
    flex: "1 1 auto",
    minWidth: 0,
    "& .MuiOutlinedInput-root": {
      borderRadius: "22px",
      bgcolor: "#F8FAFC",
      fontSize: { xs: ".88rem", sm: ".95rem" },
      minHeight: { xs: 44, sm: 52 },
      px: { xs: 1.75, sm: 2.25 },
      py: { xs: 0.75, sm: 1 },
      alignItems: "center",
      "& fieldset": { borderColor: "#E2E8F0" },
      "&:hover fieldset": { borderColor: "#99F6E4" },
      "&.Mui-focused fieldset": { borderColor: "#0D9488" },
    },
    "& .MuiInputBase-inputMultiline": {
      p: 0,
      pr: 0.75,
      lineHeight: 1.45,
      overflowY: input.includes("\n") || input.length > 140 ? "auto" : "hidden",
      scrollbarWidth: "thin",
      scrollbarColor: "rgba(13, 148, 136, 0.35) transparent",
      "&::-webkit-scrollbar": {
        width: "3px",
      },
      "&::-webkit-scrollbar-track": {
        background: "transparent",
      },
      "&::-webkit-scrollbar-thumb": {
        backgroundColor: "rgba(13, 148, 136, 0.35)",
        borderRadius: "999px",
      },
    },
  }}
/>

                  <IconButton
                    type="submit"
                    aria-label="Send message"
                    disabled={(!input.trim() && !pendingImage) || isThinking}
                    sx={{
                      width: { xs: 44, sm: 52 },
                      height: { xs: 44, sm: 52 },
                      flexShrink: 0,
                      borderRadius: "15px",
                      bgcolor: "#0D9488",
                      color: "white",
                      "&:hover": { bgcolor: "#0F766E", transform: "translateY(-2px)" },
                      "&.Mui-disabled": { bgcolor: "#CBD5E1", color: "white" },
                      transition: "all .2s",
                    }}
                  >
                    <SendRoundedIcon />
                  </IconButton>
                </Box>
                <Typography sx={{ color: "#94A3B8", fontSize: ".72rem", mt: 1.3, textAlign: "center" }}>Clicking Confirm &amp; Book takes you to Visit Mode &amp; Payment checkout before finalizing.</Typography>
              </Box>
            </Paper>
          </Grid>

          <Grid size={{ xs: 12, lg: 4 }}>
            <Paper elevation={0} sx={{ p: 3, border: "1px solid #E2E8F0", borderRadius: "26px", bgcolor: "white", height: "100%" }}>
              {historyList}
              <Divider sx={{ my: 2.5, borderColor: "#EAF0F5" }} />
              <Stack direction="row" spacing={1} sx={{ mb: .7, alignItems: "center" }}>
                <AutoAwesomeRoundedIcon sx={{ color: "#0D9488" }} />
                <Typography variant="h6" sx={{ fontWeight: 900, color: "#102A43" }}>How can I help?</Typography>
              </Stack>
              <Typography sx={{ color: "#64748B", fontSize: ".88rem", lineHeight: 1.7, mb: 2 }}>Choose a topic to explore, or type your own question.</Typography>
              <Stack spacing={1.5}>
                {quickPrompts.map((item) => (
                  <Paper key={item.title} elevation={0} onClick={() => sendMessage(item.prompt)} sx={{ p: 1.7, borderRadius: "17px", border: "1px solid #E8EEF3", cursor: "pointer", transition: "all .22s ease", "&:hover": { borderColor: "#99F6E4", bgcolor: "#F8FFFD", transform: "translateY(-2px)", boxShadow: "0 8px 22px rgba(16,42,67,0.05)" } }}>
                    <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                      <Box sx={{ width: 43, height: 43, borderRadius: "13px", bgcolor: item.bg, color: item.color, display: "grid", placeItems: "center", flexShrink: 0 }}>{item.icon}</Box>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 850, color: "#102A43", fontSize: ".92rem" }}>{item.title}</Typography>
                        <Typography sx={{ mt: .35, color: "#64748B", fontSize: ".77rem", lineHeight: 1.5 }}>{item.description}</Typography>
                      </Box>
                      <ArrowForwardRoundedIcon sx={{ color: "#94A3B8", fontSize: 19 }} />
                    </Stack>
                  </Paper>
                ))}
              </Stack>
              <Divider sx={{ my: 2.5, borderColor: "#EAF0F5" }} />
              <Box sx={{ p: 2, borderRadius: "17px", bgcolor: "#F0FDFA", border: "1px solid #CCFBF1" }}>
                <Stack direction="row" spacing={1.2} sx={{ alignItems: "flex-start" }}>
                  <HealthAndSafetyRoundedIcon sx={{ color: "#0D9488", mt: .2 }} />
                  <Box>
                    <Typography sx={{ fontWeight: 850, color: "#115E59", fontSize: ".87rem" }}>A gentle reminder</Typography>
                    <Typography sx={{ color: "#42736F", fontSize: ".78rem", lineHeight: 1.65, mt: .4 }}>This assistant offers guidance using live verified providers, not a medical diagnosis. For emergencies, call 1122 or visit the nearest ER.</Typography>
                  </Box>
                </Stack>
              </Box>
            </Paper>
          </Grid>
        </Grid>
      </Container>

      <Drawer
        anchor="right"
        open={historyDrawerOpen}
        onClose={() => setHistoryDrawerOpen(false)}
        slotProps={{ paper: { sx: { width: 320, p: 2.5 } } }}
      >
        {historyList}
      </Drawer>
    </Box>
  );
}

export default function AIAssistantPage() {
  return (
    <Suspense fallback={<Box sx={{ minHeight: "100vh", bgcolor: "#F7FAFC" }} />}>
      <AIAssistantContent />
    </Suspense>
  );
}