"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Collapse,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import Grid from "@mui/material/Grid";
import VideoCallIcon from "@mui/icons-material/VideoCall";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ShieldOutlinedIcon from "@mui/icons-material/ShieldOutlined";
import MicIcon from "@mui/icons-material/MicRounded";
import MicOffIcon from "@mui/icons-material/MicOffRounded";
import VideocamIcon from "@mui/icons-material/VideocamRounded";
import VideocamOffIcon from "@mui/icons-material/VideocamOffRounded";
import CallEndIcon from "@mui/icons-material/CallEndRounded";
import SendIcon from "@mui/icons-material/SendRounded";
import DashboardRoundedIcon from "@mui/icons-material/DashboardRounded";
import LoginRoundedIcon from "@mui/icons-material/LoginRounded";
import CalendarMonthRoundedIcon from "@mui/icons-material/CalendarMonthRounded";
import TaskAltRoundedIcon from "@mui/icons-material/TaskAltRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import { useRouter, useSearchParams } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import { apiFetch } from "@/lib/auth-api";
import { ROLE_ROUTES, storedToken, tokenClaims } from "@/lib/auth-session";

interface ConsultationRoom {
  appointmentId: string;
  roomName: string;
  meetingUrl: string;
  doctorName: string;
  patientName: string;
  appointmentDate: string;
  slotTime: string;
}

interface AppointmentSummary {
  id: string;
  status: string;
  appointmentDate: string;
  slotTime: string;
  visitType?: string;
  videoCallUrl?: string | null;
  doctor?: { name?: string; specialization?: string | null };
  patient?: { name?: string };
}

interface ChatItem {
  id: string;
  senderName: string;
  senderRole: "doctor" | "patient";
  text: string;
  time: string;
}

function pakistanTodayYmd() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());
}

function appointmentYmd(raw: string) {
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw).slice(0, 10);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(d);
}

function formatTimer(seconds: number) {
  const mins = Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0");
  const secs = (seconds % 60).toString().padStart(2, "0");
  return `${mins}:${secs}`;
}

function ConsultationContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialId = searchParams.get("appointmentId") || "";

  const [appointmentId, setAppointmentId] = useState(initialId);
  const [sessionInfo, setSessionInfo] = useState<ReturnType<typeof tokenClaims> | null>(null);
  const [confirmedOnline, setConfirmedOnline] = useState<AppointmentSummary[]>([]);
  const [listLoading, setListLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [room, setRoom] = useState<ConsultationRoom | null>(null);
  const [userName, setUserName] = useState("Participant");

  // WebRTC & Call state
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const sinceSeqRef = useRef<number>(0);

  const [peerConnected, setPeerConnected] = useState(false);
  const [attendance, setAttendance] = useState<{ doctorJoined: boolean; patientJoined: boolean }>({
    doctorJoined: false,
    patientJoined: false,
  });
  const [showPastMissed, setShowPastMissed] = useState(false);
  const [completeDialogOpen, setCompleteDialogOpen] = useState(false);
  const [completingCall, setCompletingCall] = useState(false);
  const [completionNotice, setCompletionNotice] = useState("");
  const [micEnabled, setMicEnabled] = useState(true);
  const [camEnabled, setCamEnabled] = useState(true);
  const [mediaWarning, setMediaWarning] = useState("");
  const [callSeconds, setCallSeconds] = useState(0);
  const [chatMessages, setChatMessages] = useState<ChatItem[]>([]);
  const [chatInput, setChatInput] = useState("");

  useEffect(() => {
    const token = storedToken();
    const claims = token ? tokenClaims(token) : null;
    setSessionInfo(claims);
    if (!token || !claims) return;

    apiFetch("/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((me) => {
        if (me?.name) setUserName(String(me.name).trim());
        else if (me?.email) setUserName(String(me.email).split("@")[0]);
      })
      .catch(() => {});

    setListLoading(true);
    const endpoint = claims.role === "doctor" ? "/appointments/doctor" : "/appointments/my-appointments";
    apiFetch(endpoint)
      .then((r) => r.json())
      .then((rows) => {
        if (!Array.isArray(rows)) return;
        const onlineConfirmed = rows.filter(
          (a: AppointmentSummary) =>
            a.status === "Confirmed" &&
            ((a.visitType || "").toLowerCase() === "online" || Boolean(a.videoCallUrl)),
        );
        setConfirmedOnline(onlineConfirmed);
      })
      .catch(() => {})
      .finally(() => setListLoading(false));
  }, []);

  useEffect(() => {
    if (!appointmentId) {
      setRoom(null);
      return;
    }
    let active = true;
    setLoading(true);
    setError("");
    setRoom(null);
    apiFetch(`/appointments/${encodeURIComponent(appointmentId)}/consultation`)
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok) throw new Error(data?.message || `Unable to open consultation (HTTP ${res.status}).`);
        if (active) setRoom(data);
      })
      .catch((e: unknown) => {
        if (active) setError(e instanceof Error ? e.message : "Unable to open consultation room.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [appointmentId]);

  const sendSignal = useCallback(
    async (type: "join" | "offer" | "answer" | "ice" | "chat" | "leave", payload: unknown = null) => {
      if (!appointmentId) return;
      try {
        await apiFetch(`/appointments/${encodeURIComponent(appointmentId)}/rtc/signal`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ type, payload }),
        });
      } catch {
        // non-fatal signaling retry on next poll
      }
    },
    [appointmentId],
  );

  const cleanupCall = useCallback(() => {
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    setPeerConnected(false);
    setCallSeconds(0);
  }, []);

  useEffect(() => {
    if (!room || !appointmentId) return;
    let active = true;
    sinceSeqRef.current = 0;
    setPeerConnected(false);
    setCallSeconds(0);
    setMediaWarning("");
    setChatMessages([]);

    const startWebRtc = async () => {
      const pc = new RTCPeerConnection({
        iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
      });
      pcRef.current = pc;

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          void sendSignal("ice", event.candidate.toJSON());
        }
      };

      pc.ontrack = (event) => {
        if (!active) return;
        const [stream] = event.streams;
        if (remoteVideoRef.current && stream) {
          remoteVideoRef.current.srcObject = stream;
          setPeerConnected(true);
        }
      };

      pc.onconnectionstatechange = () => {
        if (!active) return;
        if (pc.connectionState === "connected") {
          setPeerConnected(true);
        } else if (["disconnected", "failed", "closed"].includes(pc.connectionState)) {
          setPeerConnected(false);
        }
      };

      if (typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
          if (!active) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          localStreamRef.current = stream;
          if (localVideoRef.current) {
            localVideoRef.current.srcObject = stream;
          }
          stream.getTracks().forEach((track) => pc.addTrack(track, stream));
        } catch {
          setMediaWarning("Camera or microphone permission was unavailable. Audio/video is muted; in-call text chat remains active.");
        }
      } else {
        setMediaWarning("Media devices are not supported in this browser context; in-call text chat remains active.");
      }

      await sendSignal("join", { name: userName });
      if (sessionInfo?.role === "doctor") {
        try {
          const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true });
          await pc.setLocalDescription(offer);
          await sendSignal("offer", offer);
        } catch {
          // ignore if peer hasn't joined yet; will re-offer on join signal
        }
      }
    };

    void startWebRtc();

    const timerInterval = window.setInterval(() => {
      setCallSeconds((prev) => prev + 1);
    }, 1000);

    const pollInterval = window.setInterval(async () => {
      if (!active) return;
      try {
        const res = await apiFetch(
          `/appointments/${encodeURIComponent(appointmentId)}/rtc/signals?since=${sinceSeqRef.current}`,
        );
        if (!res.ok) return;
        const data = await res.json();
        if (typeof data?.serverSeq === "number") {
          sinceSeqRef.current = data.serverSeq;
        }
        if (data?.attendance) {
          setAttendance({
            doctorJoined: Boolean(data.attendance.doctorJoined),
            patientJoined: Boolean(data.attendance.patientJoined),
          });
        }
        const signals = Array.isArray(data?.signals) ? data.signals : [];
        const pc = pcRef.current;
        for (const sig of signals) {
          if (sig.type === "join" && pc && sessionInfo?.role === "doctor") {
            const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true });
            await pc.setLocalDescription(offer);
            await sendSignal("offer", offer);
          } else if (sig.type === "offer" && pc && sig.payload) {
            await pc.setRemoteDescription(new RTCSessionDescription(sig.payload));
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            await sendSignal("answer", answer);
            setPeerConnected(true);
          } else if (sig.type === "answer" && pc && sig.payload) {
            await pc.setRemoteDescription(new RTCSessionDescription(sig.payload));
            setPeerConnected(true);
          } else if (sig.type === "ice" && pc && sig.payload) {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(sig.payload));
            } catch {
              // ignore stale candidate
            }
          } else if (sig.type === "chat" && sig.payload?.text) {
            setChatMessages((prev) => [
              ...prev,
              {
                id: `${sig.seq}`,
                senderName: sig.senderName || "Peer",
                senderRole: sig.senderRole || "patient",
                text: String(sig.payload.text),
                time: new Date(sig.ts || Date.now()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
              },
            ]);
          } else if (sig.type === "leave") {
            setPeerConnected(false);
          }
        }
      } catch {
        // ignore transient poll error
      }
    }, 1200);

    return () => {
      active = false;
      window.clearInterval(timerInterval);
      window.clearInterval(pollInterval);
      void sendSignal("leave");
      cleanupCall();
    };
  }, [room, appointmentId, sendSignal, cleanupCall, sessionInfo?.role, userName]);

  const toggleMic = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !micEnabled;
    stream.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
    setMicEnabled(next);
  };

  const toggleCamera = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !camEnabled;
    stream.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
    setCamEnabled(next);
  };

  const endCall = async () => {
    await sendSignal("leave");
    cleanupCall();
    setAppointmentId("");
    setRoom(null);
    router.replace("/online");
  };

  const sendChatMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text) return;
    setChatInput("");
    setChatMessages((prev) => [
      ...prev,
      {
        id: `local-${Date.now()}`,
        senderName: userName,
        senderRole: sessionInfo?.role === "doctor" ? "doctor" : "patient",
        text,
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      },
    ]);
    await sendSignal("chat", { text });
  };

  const dashboardHref = sessionInfo ? ROLE_ROUTES[sessionInfo.role] || "/patient/dashboard" : "/login";
  const todayYmd = pakistanTodayYmd();
  const activeOnline = confirmedOnline.filter((a) => appointmentYmd(a.appointmentDate) >= todayYmd);
  const pastOnline = confirmedOnline.filter((a) => appointmentYmd(a.appointmentDate) < todayYmd);
  const bothConnected = attendance.doctorJoined && attendance.patientJoined;

  const completeConsultation = async () => {
    if (!appointmentId || completingCall) return;
    setCompletingCall(true);
    try {
      const res = await apiFetch(`/appointments/${encodeURIComponent(appointmentId)}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "Completed" }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.message || "Could not mark consultation completed.");
      setCompleteDialogOpen(false);
      setCompletionNotice("Consultation marked as Completed. The patient can now leave a review.");
      setConfirmedOnline((prev) => prev.filter((a) => a.id !== appointmentId));
      await sendSignal("leave");
      cleanupCall();
      setAppointmentId("");
      setRoom(null);
      router.replace("/online");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not complete consultation.");
    } finally {
      setCompletingCall(false);
    }
  };

  return (
    <Container maxWidth="xl" sx={{ py: { xs: 3, md: 4 }, flexGrow: 1 }}>
      <Paper
        elevation={0}
        sx={{
          p: { xs: 2.5, md: 4 },
          borderRadius: "24px",
          background: "linear-gradient(145deg, #ffffff, #f0fdfa)",
          border: "1px solid #dce8ed",
          boxShadow: "0 10px 30px rgba(7, 155, 145, 0.08)",
        }}
      >
        <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 2.5, flexWrap: "wrap", gap: 2 }}>
          <Button
            startIcon={<ArrowBackIcon />}
            onClick={() => (room ? endCall() : router.push(dashboardHref))}
            sx={{ color: "#507283", textTransform: "none", fontWeight: 600 }}
          >
            {room ? "Leave Room" : "Back"}
          </Button>
          <Chip
            icon={<ShieldOutlinedIcon />}
            label="Built-In Encrypted WebRTC Consultation"
            sx={{ bgcolor: "#CCFBF1", color: "#0F766E", fontWeight: 700 }}
          />
        </Stack>

        <Typography variant="h4" sx={{ fontWeight: 850, color: "#15384B", mb: 0.75 }}>
          Online Video Consultation
        </Typography>
        <Typography sx={{ color: "#64748B", mb: 3 }}>
          Zero-login, peer-to-peer consultation room built directly into MedBridge AI.
        </Typography>

        {loading && (
          <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", py: 4 }}>
            <CircularProgress size={22} sx={{ color: "#0D9488" }} />
            <Typography sx={{ color: "#475569" }}>Verifying appointment authorization...</Typography>
          </Stack>
        )}

        {completionNotice && (
          <Alert severity="success" onClose={() => setCompletionNotice("")} sx={{ borderRadius: "14px", mb: 2 }}>
            {completionNotice}
          </Alert>
        )}

        {error && (
          <Alert severity="error" sx={{ borderRadius: "14px", mb: 2 }}>
            {error}
          </Alert>
        )}

        {/* Executive Consultation Waiting Room when no room is active */}
        {!room && !loading && (
          <Paper
            elevation={0}
            sx={{
              p: { xs: 3, md: 4 },
              borderRadius: "20px",
              bgcolor: "#FFFFFF",
              border: "1px solid #E2E8F0",
            }}
          >
            {!sessionInfo ? (
              <Stack spacing={2.5} sx={{ alignItems: "flex-start" }}>
                <Chip label="CONSULTATION WAITING ROOM" size="small" sx={{ bgcolor: "#E6F7F5", color: "#07998F", fontWeight: 800 }} />
                <Typography variant="h5" sx={{ fontWeight: 800, color: "#15384B" }}>
                  Sign in to enter your private consultation room
                </Typography>
                <Typography sx={{ color: "#64748B", maxWidth: 620 }}>
                  Once your online appointment is confirmed by your doctor, you can launch the built-in video call directly from here or from your dashboard.
                </Typography>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                  <Button
                    component={Link}
                    href="/login?next=/online"
                    variant="contained"
                    startIcon={<LoginRoundedIcon />}
                    sx={{ bgcolor: "#07998F", "&:hover": { bgcolor: "#067D75" }, textTransform: "none", fontWeight: 700, borderRadius: "12px", px: 3 }}
                  >
                    Sign In to Join Consultation
                  </Button>
                  <Button
                    component={Link}
                    href="/finddoctor"
                    variant="outlined"
                    startIcon={<VideoCallIcon />}
                    sx={{ borderColor: "#07998F", color: "#07998F", textTransform: "none", fontWeight: 700, borderRadius: "12px", px: 3 }}
                  >
                    Book an Online Doctor
                  </Button>
                </Stack>
              </Stack>
            ) : (
              <Stack spacing={2.5}>
                <Stack direction={{ xs: "column", sm: "row" }} sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, gap: 2 }}>
                  <Box>
                    <Chip label="CONSULTATION WAITING ROOM" size="small" sx={{ bgcolor: "#E6F7F5", color: "#07998F", fontWeight: 800, mb: 1 }} />
                    <Typography variant="h5" sx={{ fontWeight: 800, color: "#15384B" }}>
                      Your Confirmed Online Consultations
                    </Typography>
                    <Typography sx={{ color: "#64748B", fontSize: 14 }}>
                      Select an upcoming confirmed online visit to start your live video &amp; audio session.
                    </Typography>
                  </Box>
                  <Button
                    component={Link}
                    href={dashboardHref}
                    variant="outlined"
                    startIcon={<DashboardRoundedIcon />}
                    sx={{ textTransform: "none", fontWeight: 700, borderRadius: "12px", borderColor: "#CBD5E1", color: "#15384B" }}
                  >
                    My Dashboard
                  </Button>
                </Stack>

                <Divider />

                {listLoading ? (
                  <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", py: 2 }}>
                    <CircularProgress size={20} sx={{ color: "#07998F" }} />
                    <Typography color="text.secondary">Loading your confirmed online appointments...</Typography>
                  </Stack>
                ) : activeOnline.length === 0 ? (
                  <Box sx={{ py: 3, textAlign: "center" }}>
                    <CalendarMonthRoundedIcon sx={{ fontSize: 44, color: "#8AADA9", mb: 1 }} />
                    <Typography sx={{ fontWeight: 700, color: "#15384B" }}>
                      No confirmed online consultations scheduled for today or upcoming dates
                    </Typography>
                    <Typography sx={{ color: "#64748B", fontSize: 14, mt: 0.5, mb: 2 }}>
                      Book an Online Video Consultation with a verified doctor or check your dashboard for pending requests.
                    </Typography>
                    <Stack direction="row" spacing={1.5} sx={{ justifyContent: "center" }}>
                      <Button
                        component={Link}
                        href="/finddoctor"
                        variant="contained"
                        sx={{ bgcolor: "#07998F", "&:hover": { bgcolor: "#067D75" }, textTransform: "none", fontWeight: 700, borderRadius: "12px" }}
                      >
                        Book an Online Doctor
                      </Button>
                      <Button component={Link} href={dashboardHref} variant="outlined" sx={{ textTransform: "none", borderRadius: "12px" }}>
                        View My Appointments
                      </Button>
                    </Stack>
                  </Box>
                ) : (
                  <Stack spacing={1.5}>
                    {activeOnline.map((appt) => (
                      <Paper
                        key={appt.id}
                        elevation={0}
                        sx={{
                          p: 2.2,
                          borderRadius: "16px",
                          border: "1px solid #CCFBF1",
                          bgcolor: "#F0FDFA",
                          display: "flex",
                          flexWrap: "wrap",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 2,
                        }}
                      >
                        <Stack direction="row" spacing={1.8} sx={{ alignItems: "center" }}>
                          <Avatar sx={{ bgcolor: "#07998F", color: "#fff", fontWeight: 800 }}>
                            {(appt.doctor?.name || appt.patient?.name || "C")[0]}
                          </Avatar>
                          <Box>
                            <Typography sx={{ fontWeight: 800, color: "#15384B" }}>
                              {sessionInfo.role === "doctor"
                                ? appt.patient?.name || "Patient"
                                : appt.doctor?.name || "Doctor"}
                              {appt.doctor?.specialization ? ` · ${appt.doctor.specialization}` : ""}
                            </Typography>
                            <Typography sx={{ fontSize: 13, color: "#0F766E" }}>
                              {appointmentYmd(appt.appointmentDate) === todayYmd ? "Today" : new Date(appt.appointmentDate).toLocaleDateString()} at {appt.slotTime} · Confirmed Online
                            </Typography>
                          </Box>
                        </Stack>
                        <Button
                          variant="contained"
                          startIcon={<VideoCallIcon />}
                          onClick={() => {
                            setAppointmentId(appt.id);
                            router.replace(`/online?appointmentId=${encodeURIComponent(appt.id)}`);
                          }}
                          sx={{ bgcolor: "#07998F", "&:hover": { bgcolor: "#067D75" }, textTransform: "none", fontWeight: 700, borderRadius: "12px", px: 2.5 }}
                        >
                          Enter Consultation Room
                        </Button>
                      </Paper>
                    ))}
                  </Stack>
                )}

                {pastOnline.length > 0 && (
                  <Box sx={{ mt: 1 }}>
                    <Button
                      size="small"
                      onClick={() => setShowPastMissed((v) => !v)}
                      endIcon={<ExpandMoreRoundedIcon sx={{ transform: showPastMissed ? "rotate(180deg)" : "none", transition: "0.2s" }} />}
                      sx={{ color: "#64748B", textTransform: "none", fontWeight: 600 }}
                    >
                      Past Missed Sessions ({pastOnline.length})
                    </Button>
                    <Collapse in={showPastMissed}>
                      <Stack spacing={1} sx={{ mt: 1 }}>
                        {pastOnline.map((appt) => (
                          <Paper
                            key={appt.id}
                            elevation={0}
                            sx={{
                              p: 1.75,
                              borderRadius: "14px",
                              border: "1px solid #E2E8F0",
                              bgcolor: "#F8FAFC",
                              display: "flex",
                              flexWrap: "wrap",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: 1.5,
                            }}
                          >
                            <Box>
                              <Typography sx={{ fontWeight: 700, fontSize: 13.5, color: "#475569" }}>
                                {sessionInfo.role === "doctor" ? appt.patient?.name || "Patient" : appt.doctor?.name || "Doctor"}
                              </Typography>
                              <Typography sx={{ fontSize: 12, color: "#64748B" }}>
                                {new Date(appt.appointmentDate).toLocaleDateString()} at {appt.slotTime} · Expired / Missed
                              </Typography>
                            </Box>
                            <Chip label="Past Session" size="small" variant="outlined" />
                          </Paper>
                        ))}
                      </Stack>
                    </Collapse>
                  </Box>
                )}
              </Stack>
            )}
          </Paper>
        )}

        {/* Active Native WebRTC Room */}
        {room && (
          <Box>
            {mediaWarning && (
              <Alert severity="warning" sx={{ mb: 2, borderRadius: "14px" }}>
                {mediaWarning}
              </Alert>
            )}
            <Paper elevation={0} sx={{ p: 2, mb: 2.5, borderRadius: "16px", bgcolor: "white", border: "1px solid #E2E8F0" }}>
              <Stack direction={{ xs: "column", sm: "row" }} sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, gap: 1.5 }}>
                <Box>
                  <Typography sx={{ fontWeight: 800, color: "#15384B", fontSize: "1.05rem" }}>
                    Dr. {room.doctorName} &amp; {room.patientName}
                  </Typography>
                  <Typography sx={{ color: "#64748B", fontSize: ".85rem" }}>
                    {new Date(room.appointmentDate).toLocaleDateString()} at {room.slotTime} · Room {room.roomName}
                  </Typography>
                </Box>
                <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }}>
                  <Chip
                    label={bothConnected || peerConnected ? "Both Doctor & Patient Connected" : "Waiting for other participant"}
                    color={bothConnected || peerConnected ? "success" : "warning"}
                    size="small"
                  />
                  <Chip label={`Call ${formatTimer(callSeconds)}`} size="small" variant="outlined" />
                  {sessionInfo?.role === "doctor" && (
                    <Button
                      variant="contained"
                      size="small"
                      startIcon={<TaskAltRoundedIcon />}
                      onClick={() => setCompleteDialogOpen(true)}
                      sx={{
                        bgcolor: "#059669",
                        "&:hover": { bgcolor: "#047857" },
                        textTransform: "none",
                        fontWeight: 700,
                        borderRadius: "10px",
                      }}
                    >
                      Finish &amp; Mark Completed
                    </Button>
                  )}
                </Stack>
              </Stack>
            </Paper>

            <Grid container spacing={2.5}>
              <Grid size={{ xs: 12, lg: 8 }}>
                <Box
                  sx={{
                    position: "relative",
                    width: "100%",
                    height: { xs: 360, md: 490 },
                    borderRadius: "20px",
                    overflow: "hidden",
                    bgcolor: "#0F172A",
                    border: "1px solid #334155",
                  }}
                >
                  <video
                    ref={remoteVideoRef}
                    autoPlay
                    playsInline
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                  {!peerConnected && (
                    <Stack
                      spacing={1.5}
                      sx={{
                        position: "absolute",
                        inset: 0,
                        alignItems: "center",
                        justifyContent: "center",
                        color: "#E2E8F0",
                        bgcolor: "rgba(15, 23, 42, 0.78)",
                        p: 3,
                        textAlign: "center",
                      }}
                    >
                      <Avatar sx={{ width: 68, height: 68, bgcolor: "#07998F", fontSize: 24, fontWeight: 800 }}>
                        {(sessionInfo?.role === "doctor" ? room.patientName : room.doctorName)[0]}
                      </Avatar>
                      <Typography sx={{ fontWeight: 700, fontSize: 17 }}>
                        Waiting for {sessionInfo?.role === "doctor" ? room.patientName : `Dr. ${room.doctorName}`} to join...
                      </Typography>
                      <Typography sx={{ fontSize: 13, color: "#94A3B8", maxWidth: 380 }}>
                        Your camera &amp; microphone are ready. Video and audio will connect automatically as soon as the other participant opens this room.
                      </Typography>
                    </Stack>
                  )}

                  {/* Local Video Picture-in-Picture */}
                  <Box
                    sx={{
                      position: "absolute",
                      right: 16,
                      bottom: 16,
                      width: { xs: 120, sm: 176 },
                      height: { xs: 90, sm: 132 },
                      borderRadius: "14px",
                      overflow: "hidden",
                      border: "2px solid rgba(255,255,255,0.45)",
                      bgcolor: "#1E293B",
                      boxShadow: "0 8px 24px rgba(0,0,0,0.4)",
                    }}
                  >
                    <video
                      ref={localVideoRef}
                      autoPlay
                      muted
                      playsInline
                      style={{ width: "100%", height: "100%", objectFit: "cover", transform: "scaleX(-1)" }}
                    />
                  </Box>
                </Box>

                {/* Controls Bar */}
                <Stack direction="row" spacing={1.5} sx={{ justifyContent: "center", mt: 2 }}>
                  <IconButton
                    onClick={toggleMic}
                    aria-label={micEnabled ? "Mute microphone" : "Unmute microphone"}
                    sx={{
                      bgcolor: micEnabled ? "#E2E8F0" : "#FEE2E2",
                      color: micEnabled ? "#0F172A" : "#DC2626",
                      width: 48,
                      height: 48,
                    }}
                  >
                    {micEnabled ? <MicIcon /> : <MicOffIcon />}
                  </IconButton>
                  <IconButton
                    onClick={toggleCamera}
                    aria-label={camEnabled ? "Turn camera off" : "Turn camera on"}
                    sx={{
                      bgcolor: camEnabled ? "#E2E8F0" : "#FEE2E2",
                      color: camEnabled ? "#0F172A" : "#DC2626",
                      width: 48,
                      height: 48,
                    }}
                  >
                    {camEnabled ? <VideocamIcon /> : <VideocamOffIcon />}
                  </IconButton>
                  <Button
                    variant="contained"
                    color="error"
                    startIcon={<CallEndIcon />}
                    onClick={endCall}
                    sx={{ borderRadius: "24px", px: 3, textTransform: "none", fontWeight: 700 }}
                  >
                    End Call
                  </Button>
                </Stack>
              </Grid>

              {/* In-Call Text Chat */}
              <Grid size={{ xs: 12, lg: 4 }}>
                <Paper
                  elevation={0}
                  sx={{
                    height: { xs: 340, md: 556 },
                    display: "flex",
                    flexDirection: "column",
                    borderRadius: "20px",
                    border: "1px solid #E2E8F0",
                    bgcolor: "white",
                    overflow: "hidden",
                  }}
                >
                  <Box sx={{ p: 2, borderBottom: "1px solid #E2E8F0", bgcolor: "#F8FAFC" }}>
                    <Typography sx={{ fontWeight: 800, color: "#15384B" }}>In-Call Chat</Typography>
                    <Typography sx={{ fontSize: 12, color: "#64748B" }}>
                      Private messages shared during this consultation
                    </Typography>
                  </Box>
                  <Box sx={{ flex: 1, overflowY: "auto", p: 2, display: "flex", flexDirection: "column", gap: 1.2 }}>
                    {chatMessages.length === 0 ? (
                      <Typography sx={{ color: "#94A3B8", fontSize: 13, textAlign: "center", mt: 4 }}>
                        No messages yet. Say hello or share notes!
                      </Typography>
                    ) : (
                      chatMessages.map((m) => (
                        <Box
                          key={m.id}
                          sx={{
                            p: 1.25,
                            borderRadius: "12px",
                            bgcolor: m.senderName === userName ? "#E6F7F5" : "#F1F5F9",
                            alignSelf: m.senderName === userName ? "flex-end" : "flex-start",
                            maxWidth: "88%",
                          }}
                        >
                          <Typography sx={{ fontSize: 11, fontWeight: 700, color: "#0F766E" }}>
                            {m.senderName} · {m.time}
                          </Typography>
                          <Typography sx={{ fontSize: 13.5, color: "#15384B" }}>{m.text}</Typography>
                        </Box>
                      ))
                    )}
                  </Box>
                  <Box
                    component="form"
                    onSubmit={sendChatMessage}
                    sx={{ p: 1.5, borderTop: "1px solid #E2E8F0", display: "flex", gap: 1 }}
                  >
                    <TextField
                      fullWidth
                      size="small"
                      placeholder="Type a message..."
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                    />
                    <IconButton
                      type="submit"
                      aria-label="Send chat message"
                      disabled={!chatInput.trim()}
                      sx={{ bgcolor: "#07998F", color: "#fff", "&:hover": { bgcolor: "#067D75" } }}
                    >
                      <SendIcon fontSize="small" />
                    </IconButton>
                  </Box>
                </Paper>
              </Grid>
            </Grid>
          </Box>
        )}
      </Paper>

      <Dialog open={completeDialogOpen} onClose={completingCall ? undefined : () => setCompleteDialogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Finish Consultation?</DialogTitle>
        <DialogContent>
          <Typography sx={{ fontSize: 14, color: "#475569" }}>
            Mark this consultation with <strong>{room?.patientName}</strong> as <strong>Completed</strong>? This will lock the video room and allow the patient to rate their experience.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button disabled={completingCall} onClick={() => setCompleteDialogOpen(false)}>
            Cancel
          </Button>
          <Button
            variant="contained"
            disabled={completingCall}
            onClick={completeConsultation}
            sx={{ bgcolor: "#059669", "&:hover": { bgcolor: "#047857" }, textTransform: "none", fontWeight: 700 }}
          >
            {completingCall ? "Completing..." : "Finish & Mark Completed"}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}

export default function OnlineConsultationPage() {
  return (
    <Box sx={{ minHeight: "100vh", display: "flex", flexDirection: "column", bgcolor: "#F8FAFC" }}>
      <Navbar />
      <Suspense fallback={<Box sx={{ p: 6, textAlign: "center" }}><CircularProgress /></Box>}>
        <ConsultationContent />
      </Suspense>
    </Box>
  );
}
