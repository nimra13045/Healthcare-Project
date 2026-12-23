"use client";

import { API_URL, authFetch } from "@/lib/auth-api";
import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { Alert, Box, Button, Container, Paper, Stack, TextField, Typography } from "@mui/material";
import MarkEmailReadRoundedIcon from "@mui/icons-material/MarkEmailReadRounded";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [demoResetUrl, setDemoResetUrl] = useState("");
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  useEffect(() => {
    if (!cooldownSeconds) return;
    const timer = window.setTimeout(() => setCooldownSeconds((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldownSeconds]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const normalized = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (cooldownSeconds) return;
    setLoading(true);
    setError("");
    setDemoResetUrl("");
    try {
      const res = await authFetch(`${API_URL}/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: normalized }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 429) {
          setCooldownSeconds(60);
          setError("Too many reset requests. Please wait one minute before trying again.");
        } else {
          setError(data?.message || "Password reset request failed. Please try again.");
        }
        return;
      }
      setSent(true);
      setCooldownSeconds(60);
      if (typeof data?.demoResetUrl === "string") {
        setDemoResetUrl(data.demoResetUrl);
      }
    } catch {
      setError("Cannot reach the server. Please try again later.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ minHeight: "100vh", display: "grid", placeItems: "center", bgcolor: "#F5FAFA", py: 6 }}>
      <Container maxWidth="xs">
        <Paper sx={{ p: 4, borderRadius: "24px", border: "1px solid #E2E8F0" }} elevation={0}>
          <Typography variant="h5" sx={{ fontWeight: 800, mb: 1, color: "#15384B" }}>
            Forgot Password
          </Typography>
          <Typography sx={{ color: "#607A88", fontSize: 14, mb: 3 }}>
            Enter your registered MedBridge AI email address to receive a password reset link.
          </Typography>

          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
          {sent ? (
            <Alert severity="success" icon={<MarkEmailReadRoundedIcon />} sx={{ borderRadius: "12px", mb: 2 }}>
              If your account exists, reset instructions have been sent.
              {cooldownSeconds > 0 && <Box component="span" sx={{ display: "block", mt: 0.5 }}>You can request another link in {cooldownSeconds}s.</Box>}
              {demoResetUrl && (
                <Box sx={{ mt: 1 }}>
                  <Link href={demoResetUrl} style={{ color: "#07998F", fontWeight: 700, textDecoration: "underline" }}>
                    Open Reset Password Page (Local Demo)
                  </Link>
                </Box>
              )}
            </Alert>
          ) : (
            <form onSubmit={handleSubmit}>
              <Stack spacing={2}>
                <TextField
                  fullWidth
                  label="Email address"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={loading || cooldownSeconds > 0}
                />
                <Button
                  type="submit"
                  variant="contained"
                  fullWidth
                  disabled={loading}
                  sx={{ bgcolor: "#07998F", py: 1.4, borderRadius: "12px", fontWeight: 800, textTransform: "none" }}
                >
                  {loading ? "Sending..." : cooldownSeconds ? `Try again in ${cooldownSeconds}s` : "Send Reset Link"}
                </Button>
              </Stack>
            </form>
          )}

          <Box sx={{ mt: 3, textAlign: "center" }}>
            <Link href="/login" style={{ color: "#07998F", fontWeight: 700, textDecoration: "none", fontSize: 14 }}>
              Back to Sign In
            </Link>
          </Box>
        </Paper>
      </Container>
    </Box>
  );
}
