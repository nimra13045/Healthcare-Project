"use client";

import { API_URL, authFetch } from "@/lib/auth-api";

import { Suspense, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Box, Container, Typography, TextField, Button, Paper, Alert, Stack } from "@mui/material";



function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token");

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      setError("Invalid or missing reset token.");
      return;
    }

    if (newPassword.length < 8 || new TextEncoder().encode(newPassword).length > 72) {
      setError("Use at least 8 characters and no more than 72 bytes for your password.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    setError("");

    try {
      const res = await authFetch(`${API_URL}/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok) {
        setMessage("Password reset successful! Redirecting to login...");
        setTimeout(() => router.replace("/login"), 2000);
      } else {
        setError(data.message || "Failed to reset password.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ minHeight: "100vh", display: "grid", placeItems: "center", bgcolor: "#F8FAFC" }}>
      <Container maxWidth="xs">
        <Paper sx={{ p: 4, borderRadius: "24px" }}>
          <Typography variant="h5" sx={{ fontWeight: 800, mb: 2, color: "#102A43" }}>
            Set New Password
          </Typography>

          {!token && <Alert severity="error" sx={{ mb: 2 }}>This reset link is missing its token. Request a new link from the login page.</Alert>}
          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
          {message && <Alert severity="success" sx={{ mb: 2 }}>{message}</Alert>}

          <form onSubmit={handleSubmit}>
            <Stack spacing={2}>
              <TextField
                fullWidth
                label="New Password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                required
                disabled={loading || Boolean(message) || !token}
              />
              <TextField
                fullWidth
                label="Confirm New Password"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                disabled={loading || Boolean(message) || !token}
              />
              <Button
                type="submit"
                variant="contained"
                fullWidth
                disabled={loading || Boolean(message) || !token}
                sx={{ bgcolor: "#0D9488", py: 1.5, fontWeight: 800 }}
              >
                {loading ? "Updating..." : "Update Password"}
              </Button>
            </Stack>
          </form>
          <Button href="/login" sx={{ mt: 2 }}>Back to login</Button>
        </Paper>
      </Container>
    </Box>
  );
}
export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<Box sx={{ p: 4 }}>Loading password reset...</Box>}>
      <ResetPasswordForm />
    </Suspense>
  );
}
