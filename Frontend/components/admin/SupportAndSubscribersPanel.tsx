"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import SupportAgentRoundedIcon from "@mui/icons-material/SupportAgentRounded";
import MarkEmailReadRoundedIcon from "@mui/icons-material/MarkEmailReadRounded";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import ReplayRoundedIcon from "@mui/icons-material/ReplayRounded";
import { apiFetch } from "@/lib/auth-api";

interface SupportTicket {
  id: string;
  ticketCode: string;
  fullName: string;
  email: string;
  role: string;
  subject: string;
  message: string;
  status: "open" | "resolved";
  createdAt: string;
}

interface Subscriber {
  id: string;
  email: string;
  createdAt: string;
}

export default function SupportAndSubscribersPanel() {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [tRes, sRes] = await Promise.all([
        apiFetch("/admin/support-tickets"),
        apiFetch("/admin/newsletter-subscribers"),
      ]);
      if (tRes.ok) {
        const tData = await tRes.json();
        setTickets(Array.isArray(tData?.tickets) ? tData.tickets : []);
      }
      if (sRes.ok) {
        const sData = await sRes.json();
        setSubscribers(Array.isArray(sData?.subscribers) ? sData.subscribers : []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load support & subscriber records.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const toggleStatus = async (ticket: SupportTicket) => {
    const nextStatus = ticket.status === "resolved" ? "open" : "resolved";
    setBusyId(ticket.id);
    setError("");
    try {
      const res = await apiFetch(`/admin/support-tickets/${encodeURIComponent(ticket.id)}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) {
        setError("Failed to update ticket status.");
        return;
      }
      setTickets((prev) => prev.map((t) => (t.id === ticket.id ? { ...t, status: nextStatus } : t)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update ticket status.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Stack spacing={3}>
      {error && <Alert severity="error" onClose={() => setError("")}>{error}</Alert>}

      {/* 1. Support Tickets Inbox */}
      <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: "1px solid #E8EDF2" }}>
        <Stack direction="row" spacing={1.25} sx={{ alignItems: "center", justifyContent: "space-between", mb: 2, flexWrap: "wrap", gap: 1 }}>
          <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
            <SupportAgentRoundedIcon sx={{ color: "#079B91" }} />
            <Box>
              <Typography sx={{ fontWeight: 800, fontSize: 17, color: "#1A2B3C" }}>
                1. Support Tickets Inbox ({tickets.length})
              </Typography>
              <Typography sx={{ fontSize: 12.5, color: "#64748B" }}>
                Customer, patient, doctor, and hospital inquiries submitted from /contact
              </Typography>
            </Box>
          </Stack>
          <Chip
            label={`${tickets.filter((t) => t.status === "open").length} Open`}
            color="warning"
            size="small"
            sx={{ fontWeight: 700 }}
          />
        </Stack>

        {loading ? (
          <CircularProgress size={24} />
        ) : tickets.length === 0 ? (
          <Alert severity="info">No support tickets submitted yet.</Alert>
        ) : (
          <Stack spacing={1.75}>
            {tickets.map((t) => (
              <Paper
                key={t.id}
                variant="outlined"
                sx={{
                  p: 2.25,
                  borderRadius: 2.5,
                  bgcolor: t.status === "resolved" ? "#F8FAFC" : "#FFFFFF",
                }}
              >
                <Stack direction={{ xs: "column", md: "row" }} sx={{ justifyContent: "space-between", alignItems: { md: "flex-start" }, gap: 2 }}>
                  <Box sx={{ flex: 1 }}>
                    <Stack direction="row" spacing={1} sx={{ mb: 0.75, flexWrap: "wrap", alignItems: "center" }}>
                      <Chip label={`#${t.ticketCode}`} size="small" sx={{ fontWeight: 800, bgcolor: "#E6F7F4", color: "#067C74" }} />
                      <Chip label={t.role || "Visitor"} size="small" variant="outlined" sx={{ fontWeight: 700 }} />
                      <Chip
                        label={t.status === "resolved" ? "Resolved" : "Open"}
                        size="small"
                        color={t.status === "resolved" ? "success" : "warning"}
                        sx={{ fontWeight: 700 }}
                      />
                      <Typography sx={{ fontSize: 12, color: "#64748B" }}>
                        {new Date(t.createdAt).toLocaleString()}
                      </Typography>
                    </Stack>
                    <Typography sx={{ fontWeight: 800, fontSize: 15.5, color: "#1A2B3C" }}>
                      {t.subject}
                    </Typography>
                    <Typography sx={{ fontSize: 13, color: "#475569", mt: 0.25 }}>
                      From: <strong>{t.fullName}</strong> ({t.email})
                    </Typography>
                    <Typography sx={{ fontSize: 13.5, color: "#334155", mt: 1, whiteSpace: "pre-wrap", lineHeight: 1.6 }}>
                      {t.message}
                    </Typography>
                  </Box>
                  <Button
                    size="small"
                    variant={t.status === "resolved" ? "outlined" : "contained"}
                    disabled={busyId === t.id}
                    startIcon={t.status === "resolved" ? <ReplayRoundedIcon /> : <CheckCircleOutlineRoundedIcon />}
                    onClick={() => void toggleStatus(t)}
                    sx={{
                      flexShrink: 0,
                      textTransform: "none",
                      fontWeight: 700,
                      bgcolor: t.status === "resolved" ? undefined : "#079B91",
                      borderColor: "#079B91",
                      color: t.status === "resolved" ? "#079B91" : "#FFFFFF",
                    }}
                  >
                    {t.status === "resolved" ? "Reopen" : "Mark Resolved"}
                  </Button>
                </Stack>
              </Paper>
            ))}
          </Stack>
        )}
      </Paper>

      {/* 2. Newsletter Subscribers */}
      <Paper elevation={0} sx={{ p: 3, borderRadius: 3, border: "1px solid #E8EDF2" }}>
        <Stack direction="row" spacing={1.25} sx={{ alignItems: "center", justifyContent: "space-between", mb: 2, flexWrap: "wrap", gap: 1 }}>
          <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
            <MarkEmailReadRoundedIcon sx={{ color: "#079B91" }} />
            <Box>
              <Typography sx={{ fontWeight: 800, fontSize: 17, color: "#1A2B3C" }}>
                2. Newsletter Subscribers
              </Typography>
              <Typography sx={{ fontSize: 12.5, color: "#64748B" }}>
                Emails collected via the Footer &quot;Stay Updated&quot; subscription form
              </Typography>
            </Box>
          </Stack>
          <Chip label={`${subscribers.length} Total Subscribers`} color="primary" size="small" sx={{ fontWeight: 700, bgcolor: "#079B91" }} />
        </Stack>

        {loading ? (
          <CircularProgress size={24} />
        ) : subscribers.length === 0 ? (
          <Alert severity="info">No newsletter subscribers yet.</Alert>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 800 }}>Email Address</TableCell>
                  <TableCell sx={{ fontWeight: 800 }}>Subscribed Date</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {subscribers.map((sub) => (
                  <TableRow key={sub.id}>
                    <TableCell sx={{ fontWeight: 600 }}>{sub.email}</TableCell>
                    <TableCell sx={{ color: "#64748B" }}>{new Date(sub.createdAt).toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>
    </Stack>
  );
}
