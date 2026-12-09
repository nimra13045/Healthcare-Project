"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import { motion, useReducedMotion } from "framer-motion";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Container,
  Grid,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import LocationOnRoundedIcon from "@mui/icons-material/LocationOnRounded";
import EmailRoundedIcon from "@mui/icons-material/EmailRounded";
import SupportAgentRoundedIcon from "@mui/icons-material/SupportAgentRounded";
import SendRoundedIcon from "@mui/icons-material/SendRounded";
import Footer from "@/components/layout/Footer";
import { API_URL } from "@/lib/auth-api";

const Navbar = dynamic(() => import("@/components/layout/Navbar"), { ssr: false });

export default function ContactPage() {
  const reduced = useReducedMotion();
  const [form, setForm] = useState({
    name: "",
    email: "",
    role: "Patient",
    subject: "",
    message: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setBusy(true);
    try {
      const res = await fetch(`${API_URL}/support/tickets`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: form.name,
          email: form.email,
          role: form.role,
          subject: form.subject,
          message: form.message,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(Array.isArray(data?.message) ? data.message.join(", ") : data?.message || "Could not submit your message.");
        return;
      }
      setSuccess(data?.message || "Your support ticket has been received.");
      setForm({ name: "", email: "", role: "Patient", subject: "", message: "" });
    } catch {
      setError("Cannot reach the support server right now. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "#F8FBFC", color: "#15384B" }}>
      <Navbar />

      <Box sx={{ background: "linear-gradient(135deg, #0F2F40 0%, #07998F 100%)", color: "#FFFFFF", py: { xs: 5, md: 7 } }}>
        <Container maxWidth="lg">
          <motion.div initial={reduced ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduced ? 0 : 0.4 }}>
            <Typography variant="h3" sx={{ fontWeight: 900, fontSize: { xs: 28, md: 40 } }}>
              Contact &amp; Support Desk
            </Typography>
            <Typography sx={{ mt: 1, color: "rgba(240,253,250,0.88)", maxWidth: 640 }}>
              Reach our Lahore support team for appointment help, PMDC doctor verification, hospital onboarding, or student internship inquiries.
            </Typography>
          </motion.div>
        </Container>
      </Box>

      <Container maxWidth="lg" sx={{ py: { xs: 4, md: 7 } }}>
        <Grid container spacing={4}>
          <Grid size={{ xs: 12, md: 5 }}>
            <Stack spacing={2.5}>
              {[
                {
                  icon: <LocationOnRoundedIcon sx={{ color: "#07998F" }} />,
                  title: "Lahore Support Office",
                  body: "Gulberg III, Lahore, Punjab, Pakistan · Serving patients, doctors, and hospitals nationwide.",
                },
                {
                  icon: <EmailRoundedIcon sx={{ color: "#0284C7" }} />,
                  title: "Support Email",
                  body: "support@medbridge.pk · Response within 24 business hours.",
                },
                {
                  icon: <SupportAgentRoundedIcon sx={{ color: "#0F766E" }} />,
                  title: "Verification & Billing Help",
                  body: "Include your appointment ID or JazzCash / EasyPaisa receipt reference for faster resolution.",
                },
              ].map((card) => (
                <Paper key={card.title} elevation={0} sx={{ p: 3, borderRadius: 4, border: "1px solid #DCE8ED", bgcolor: "#FFFFFF" }}>
                  <Stack direction="row" spacing={2} sx={{ alignItems: "flex-start" }}>
                    <Box sx={{ width: 42, height: 42, borderRadius: 2.5, bgcolor: "#F0FDFA", display: "grid", placeItems: "center", flexShrink: 0 }}>
                      {card.icon}
                    </Box>
                    <Box>
                      <Typography sx={{ fontWeight: 800, fontSize: 16 }}>{card.title}</Typography>
                      <Typography sx={{ fontSize: 13.5, color: "#475569", mt: 0.5, lineHeight: 1.6 }}>{card.body}</Typography>
                    </Box>
                  </Stack>
                </Paper>
              ))}
            </Stack>
          </Grid>

          <Grid size={{ xs: 12, md: 7 }}>
            <Paper elevation={0} sx={{ p: { xs: 3, md: 4 }, borderRadius: 4, border: "1px solid #DCE8ED", bgcolor: "#FFFFFF" }}>
              <Typography sx={{ fontWeight: 800, fontSize: 20, mb: 2 }}>
                Send a Support Ticket
              </Typography>
              {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError("")}>{error}</Alert>}
              {success && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess("")}>{success}</Alert>}
              <Box component="form" onSubmit={handleSubmit}>
                <Stack spacing={2}>
                  <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                    <TextField
                      fullWidth
                      required
                      label="Full Name"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                    />
                    <TextField
                      fullWidth
                      required
                      type="email"
                      label="Email Address"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                    />
                  </Stack>
                  <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                    <TextField
                      select
                      fullWidth
                      label="Your Role"
                      value={form.role}
                      onChange={(e) => setForm({ ...form, role: e.target.value })}
                    >
                      {["Patient", "Student", "Doctor", "Hospital / Organization", "Visitor"].map((r) => (
                        <MenuItem key={r} value={r}>{r}</MenuItem>
                      ))}
                    </TextField>
                    <TextField
                      fullWidth
                      required
                      label="Subject"
                      value={form.subject}
                      onChange={(e) => setForm({ ...form, subject: e.target.value })}
                    />
                  </Stack>
                  <TextField
                    fullWidth
                    required
                    multiline
                    minRows={4}
                    label="Message"
                    placeholder="Describe your question, booking reference, or verification request..."
                    value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                  />
                  <Button
                    type="submit"
                    variant="contained"
                    disabled={busy}
                    startIcon={busy ? <CircularProgress size={18} color="inherit" /> : <SendRoundedIcon />}
                    sx={{ alignSelf: "flex-start", bgcolor: "#07998F", "&:hover": { bgcolor: "#067E76" }, textTransform: "none", fontWeight: 700, borderRadius: 2.5, px: 3.5, py: 1.2 }}
                  >
                    {busy ? "Submitting..." : "Submit Ticket"}
                  </Button>
                </Stack>
              </Box>
            </Paper>
          </Grid>
        </Grid>
      </Container>

      <Footer />
    </Box>
  );
}
