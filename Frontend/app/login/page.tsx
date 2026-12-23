"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { API_URL, authFetch } from "@/lib/auth-api";
import { clearSession, loginDestination, saveSession, storedToken, tokenClaims } from "@/lib/auth-session";
import {
  Alert, Box, Button, Checkbox, CircularProgress, Container, Dialog,
  DialogActions, DialogContent, DialogTitle, FormControlLabel, IconButton,
  InputAdornment, Paper, Stack, TextField, Typography,
} from "@mui/material";
import Grid from "@mui/material/Grid";
import { motion, useReducedMotion } from "framer-motion";
import VisibilityRoundedIcon from "@mui/icons-material/VisibilityRounded";
import VisibilityOffRoundedIcon from "@mui/icons-material/VisibilityOffRounded";
import LockRoundedIcon from "@mui/icons-material/LockRounded";
import EmailRoundedIcon from "@mui/icons-material/EmailRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import VerifiedRoundedIcon from "@mui/icons-material/VerifiedRounded";
import SecurityRoundedIcon from "@mui/icons-material/SecurityRounded";
import HealthAndSafetyRoundedIcon from "@mui/icons-material/HealthAndSafetyRounded";
import MarkEmailReadRoundedIcon from "@mui/icons-material/MarkEmailReadRounded";
import FavoriteRoundedIcon from "@mui/icons-material/FavoriteRounded";

type ApiPayload = { message?: string | string[]; access_token?: string; role?: string };

function getMessage(data: ApiPayload, fallback: string): string {
  if (Array.isArray(data.message)) return data.message.join(", ");
  return typeof data.message === "string" && data.message.trim()
    ? data.message
    : fallback;
}

async function readPayload(response: Response): Promise<ApiPayload> {
  try {
    const data: unknown = await response.json();
    return data && typeof data === "object" ? (data as ApiPayload) : {};
  } catch {
    return {};
  }
}

export default function LoginPage() {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [doctorLoginPrompt, setDoctorLoginPrompt] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roleParam = params.get("role");
    const emailParam = params.get("email");
    if (roleParam === "doctor") {
      setDoctorLoginPrompt(true);
      if (emailParam) {
        setEmail(emailParam);
      }
      const existingToken = storedToken();
      const existingClaims = existingToken ? tokenClaims(existingToken) : null;
      if (existingClaims && existingClaims.role === "organization") {
        clearSession(false);
      }
    }
  }, []);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState("");
  const [resetSent, setResetSent] = useState(false);
  const [demoResetUrl, setDemoResetUrl] = useState("");
  const [resetCooldownSeconds, setResetCooldownSeconds] = useState(0);

  useEffect(() => {
    if (!resetCooldownSeconds) return;
    const timer = window.setTimeout(() => setResetCooldownSeconds((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [resetCooldownSeconds]);

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading) return;
    setError("");
    setSuccess("");

    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!password) {
      setError("Please enter your password.");
      return;
    }

    setLoading(true);
    try {
      const response = await authFetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: normalizedEmail, password }),
      });
      const data = await readPayload(response);

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          setError("Invalid email or password. Please check your credentials.");
        } else if (response.status === 429) {
          setError("Too many login attempts. Please try again later.");
        } else {
          setError(getMessage(data, `Login failed (HTTP ${response.status}). Please try again.`));
        }
        return;
      }

      const session = saveSession(data.access_token, data.role, rememberMe);
      const params = new URLSearchParams(window.location.search);
      const requested = params.get("redirect") || params.get("next");
      const dashboard =
        session.role === "doctor"
          ? "/doctor-dashboard"
          : loginDestination(requested, session.role);

      setSuccess("Signed in successfully! Opening your dashboard...");
      router.replace(dashboard);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Unable to connect to the authentication server. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (resetLoading || resetCooldownSeconds) return;
    setResetError("");
    const normalizedEmail = resetEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setResetError("Enter a valid email address.");
      return;
    }
    setResetLoading(true);
    try {
      const response = await authFetch(`${API_URL}/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: normalizedEmail }),
      });
      const data = await readPayload(response);
      if (!response.ok) {
        if (response.status === 429) {
          setResetCooldownSeconds(60);
          setResetError("Too many reset requests. Please wait one minute before trying again.");
        } else {
          setResetError(getMessage(data, "Password reset request failed. Please try again."));
        }
        return;
      }
      setResetSent(true);
      setResetCooldownSeconds(60);
      if (data && typeof data === "object" && "demoResetUrl" in data && typeof data.demoResetUrl === "string") {
        setDemoResetUrl(data.demoResetUrl);
      } else {
        setDemoResetUrl("");
      }
    } catch {
      setResetError("Cannot reach the server. Please try again later.");
    } finally {
      setResetLoading(false);
    }
  };

  const openReset = () => {
    setResetEmail(email);
    setResetError("");
    setResetSent(false);
    setDemoResetUrl("");
    setForgotOpen(true);
  };

  const motionProps = (delay = 0) => ({
    initial: reduceMotion ? false : { opacity: 0, y: 25 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: reduceMotion ? 0 : 0.65, delay },
  });

  return (
    <Box sx={{ minHeight: "100vh", display: "flex", alignItems: "center", bgcolor: "#F5FAFA", position: "relative", overflow: "hidden", py: { xs: 5, md: 8 } }}>
      <Box component={motion.div} aria-hidden="true"
        animate={reduceMotion ? {} : { y: [0, -24, 0], x: [0, 16, 0] }}
        transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
        sx={{ position: "absolute", width: { xs: 260, md: 510 }, height: { xs: 260, md: 510 }, borderRadius: "50%", top: "-15%", right: "-9%", background: "radial-gradient(circle, #A9EAE1 0%, rgba(169,234,225,0) 70%)", filter: "blur(18px)", pointerEvents: "none" }} />
      <Box component={motion.div} aria-hidden="true"
        animate={reduceMotion ? {} : { y: [0, 25, 0], x: [0, -20, 0] }}
        transition={{ duration: 11, repeat: Infinity, ease: "easeInOut" }}
        sx={{ position: "absolute", width: 430, height: 430, borderRadius: "50%", bottom: "-25%", left: "-10%", background: "radial-gradient(circle, #D9E9FA 0%, rgba(217,233,250,0) 70%)", filter: "blur(20px)", pointerEvents: "none" }} />

      <Container maxWidth="lg" sx={{ position: "relative", zIndex: 1 }}>
        <Grid container spacing={{ xs: 3, md: 5 }} sx={{ alignItems: "center", justifyContent: "center" }}>
          <Grid size={{ xs: 12, md: 6 }} sx={{ display: { xs: "none", md: "block" } }}>
            <motion.div {...motionProps(0.05)}>
              <Box sx={{ position: "relative", overflow: "hidden", p: { md: 4, lg: 6 }, borderRadius: "32px", background: "linear-gradient(145deg, #0A766E, #07998F 55%, #12465B)", color: "white", boxShadow: "0 30px 65px rgba(7,153,143,0.23)" }}>
                <Box component={motion.div} aria-hidden="true"
                  animate={reduceMotion ? {} : { rotate: 360 }}
                  transition={{ duration: 35, repeat: Infinity, ease: "linear" }}
                  sx={{ position: "absolute", width: 280, height: 280, border: "1px solid rgba(255,255,255,.18)", borderRadius: "50%", top: -120, right: -100 }} />
                <Box component={motion.div} aria-hidden="true"
                  animate={reduceMotion ? {} : { y: [0, -12, 0] }}
                  transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                  sx={{ display: "inline-flex", p: 2, bgcolor: "rgba(255,255,255,.14)", border: "1px solid rgba(255,255,255,.22)", borderRadius: "18px", mb: 4 }}>
                  <HealthAndSafetyRoundedIcon sx={{ fontSize: 38, color: "#D5FFF7" }} />
                </Box>
                <Typography variant="h3" sx={{ fontWeight: 900, lineHeight: 1.18, fontSize: { md: "2.5rem", lg: "3rem" }, mb: 2 }}>
                  Welcome back to <Box component="span" sx={{ color: "#B8FFF0" }}>MedBridge AI</Box>
                </Typography>
                <Typography sx={{ color: "#D2F6F0", lineHeight: 1.85, mb: 4, maxWidth: 410 }}>
                  One connected space for appointments, healthcare professionals, and student opportunities.
                </Typography>
                <Stack spacing={2}>
                  {[
                    { icon: <SecurityRoundedIcon />, title: "Secure account access", desc: "Sign in with your registered credentials" },
                    { icon: <VerifiedRoundedIcon />, title: "Connected care", desc: "Explore doctors and manage appointments" },
                    { icon: <FavoriteRoundedIcon />, title: "Your healthcare journey", desc: "Continue from your personal dashboard" },
                  ].map((item, index) => (
                    <Box key={item.title} component={motion.div}
                      initial={reduceMotion ? false : { opacity: 0, x: -18 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.2 + index * 0.13 }}
                      whileHover={reduceMotion ? undefined : { x: 6, scale: 1.01 }}
                      sx={{ display: "flex", alignItems: "center", gap: 2, p: 2, bgcolor: "rgba(255,255,255,.10)", border: "1px solid rgba(255,255,255,.16)", borderRadius: "18px", backdropFilter: "blur(10px)" }}>
                      <Box sx={{ display: "grid", placeItems: "center", width: 44, height: 44, borderRadius: "13px", bgcolor: "rgba(255,255,255,.14)", flexShrink: 0 }}>{item.icon}</Box>
                      <Box>
                        <Typography sx={{ fontWeight: 800, fontSize: 14 }}>{item.title}</Typography>
                        <Typography sx={{ color: "#D2F6F0", fontSize: 12 }}>{item.desc}</Typography>
                      </Box>
                    </Box>
                  ))}
                </Stack>
              </Box>
            </motion.div>
          </Grid>

          <Grid size={{ xs: 12, md: 6 }}>
            <motion.div {...motionProps(0.15)}>
              <Paper elevation={0} sx={{ p: { xs: 3, sm: 5 }, borderRadius: "30px", border: "1px solid #E1EEED", bgcolor: "rgba(255,255,255,.97)", boxShadow: "0 25px 65px rgba(21,56,75,.09)" }}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 3, color: "#07998F" }}>
                  <HealthAndSafetyRoundedIcon />
                  <Typography sx={{ fontWeight: 900, letterSpacing: ".01em" }}>MedBridge AI</Typography>
                </Box>
                <Typography variant="h4" sx={{ color: "#15384B", fontWeight: 900, mb: 1 }}>Sign in to your account</Typography>
                <Typography sx={{ color: "#607A88", fontSize: 14, mb: 3 }}>
                  New here? <Link href="/register" style={{ color: "#07998F", fontWeight: 800, textDecoration: "none" }}>Create an account</Link>
                </Typography>

                {doctorLoginPrompt && (
                  <Alert severity="info" sx={{ mb: 2, borderRadius: "12px" }}>
                    Sign in with this doctor&apos;s credentials to access their Doctor Dashboard.
                  </Alert>
                )}
                {error && <Alert severity="error" onClose={() => setError("")} sx={{ mb: 2, borderRadius: "12px" }}>{error}</Alert>}
                {success && <Alert severity="success" sx={{ mb: 2, borderRadius: "12px" }}>{success}</Alert>}

                <Box component="form" onSubmit={handleLogin} noValidate>
                  <Stack spacing={2.5}>
                    <TextField
                      fullWidth
                      required
                      type="email"
                      label="Email address"
                      autoComplete="email"
                      value={email}
                      suppressHydrationWarning
                      onChange={(event) => { setEmail(event.target.value); if (error) setError(""); }}
                      disabled={loading}
                      slotProps={{
                        htmlInput: { suppressHydrationWarning: true },
                        input: {
                          suppressHydrationWarning: true,
                          startAdornment: <InputAdornment position="start"><EmailRoundedIcon sx={{ color: "#07998F" }} /></InputAdornment>,
                        },
                      }}
                      sx={{ "& .MuiOutlinedInput-root": { borderRadius: "14px" } }}
                    />
                    <TextField
                      fullWidth
                      required
                      label="Password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      value={password}
                      suppressHydrationWarning
                      onChange={(event) => { setPassword(event.target.value); if (error) setError(""); }}
                      disabled={loading}
                      slotProps={{
                        htmlInput: { suppressHydrationWarning: true },
                        input: {
                          suppressHydrationWarning: true,
                          startAdornment: <InputAdornment position="start"><LockRoundedIcon sx={{ color: "#07998F" }} /></InputAdornment>,
                          endAdornment: (
                            <InputAdornment position="end">
                              <IconButton
                                aria-label={showPassword ? "Hide password" : "Show password"}
                                onClick={() => setShowPassword((current) => !current)}
                                edge="end"
                                suppressHydrationWarning
                              >
                                {showPassword ? <VisibilityOffRoundedIcon /> : <VisibilityRoundedIcon />}
                              </IconButton>
                            </InputAdornment>
                          ),
                        },
                      }}
                      sx={{ "& .MuiOutlinedInput-root": { borderRadius: "14px" } }}
                    />
                    <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 1 }}>
                      <FormControlLabel
                        control={
                          <Checkbox
                            checked={rememberMe}
                            onChange={(event) => setRememberMe(event.target.checked)}
                            suppressHydrationWarning
                            sx={{ color: "#07998F", "&.Mui-checked": { color: "#07998F" } }}
                          />
                        }
                        label={<Typography sx={{ fontSize: 13, color: "#507283" }}>Remember me</Typography>}
                      />
                      <Button
                        type="button"
                        onClick={openReset}
                        suppressHydrationWarning
                        sx={{ color: "#07998F", fontWeight: 800, textTransform: "none" }}
                      >
                        Forgot password?
                      </Button>
                    </Box>
                    <Box component={motion.div} whileHover={reduceMotion ? undefined : { scale: 1.015 }} whileTap={reduceMotion ? undefined : { scale: 0.985 }}>
                      <Button
                        fullWidth
                        type="submit"
                        variant="contained"
                        disabled={loading}
                        suppressHydrationWarning
                        endIcon={loading ? <CircularProgress size={18} color="inherit" /> : <ArrowForwardRoundedIcon />}
                        sx={{ bgcolor: "#07998F", py: 1.7, borderRadius: "14px", fontWeight: 800, textTransform: "none", fontSize: 16, boxShadow: "0 12px 26px rgba(7,153,143,.25)", "&:hover": { bgcolor: "#087D77" } }}
                      >
                        {loading ? "Signing in..." : "Sign in securely"}
                      </Button>
                    </Box>
                  </Stack>
                </Box>
                <Typography sx={{ textAlign: "center", color: "#78919C", fontSize: 12, mt: 3 }}>
                  Your account access is protected by your authentication credentials.
                </Typography>
              </Paper>
            </motion.div>
          </Grid>
        </Grid>
      </Container>

      <Dialog
        open={forgotOpen}
        onClose={() => { if (!resetLoading) setForgotOpen(false); }}
        fullWidth
        maxWidth="xs"
        slotProps={{ paper: { sx: { borderRadius: "24px", p: 1 } } }}
      >
        <DialogTitle sx={{ fontWeight: 900, color: "#15384B" }}>Reset your password</DialogTitle>
        <DialogContent>
          <Typography sx={{ color: "#607A88", fontSize: 14, mb: 3 }}>Enter your registered email to request password reset instructions.</Typography>
          {resetError && <Alert severity="error" sx={{ mb: 2 }}>{resetError}</Alert>}
          {resetSent ? (
            <Alert severity="success" icon={<MarkEmailReadRoundedIcon />} sx={{ borderRadius: "12px" }}>
              If your account exists, please check your email for reset instructions.
              {resetCooldownSeconds > 0 && <Box component="span" sx={{ display: "block", mt: 0.5 }}>For security, you can request another link in {resetCooldownSeconds}s.</Box>}
              {demoResetUrl && (
                <Box sx={{ mt: 1 }}>
                  <Link href={demoResetUrl} style={{ color: "#07998F", fontWeight: 700, textDecoration: "underline" }}>
                    Open Reset Password Page (Local Demo)
                  </Link>
                </Box>
              )}
            </Alert>
          ) : (
            <Box component="form" id="reset-form" onSubmit={handleReset} noValidate>
              <TextField
                fullWidth
                required
                type="email"
                label="Email address"
                autoComplete="email"
                value={resetEmail}
                suppressHydrationWarning
                onChange={(event) => setResetEmail(event.target.value)}
                disabled={resetLoading}
                slotProps={{ htmlInput: { suppressHydrationWarning: true } }}
                sx={{ "& .MuiOutlinedInput-root": { borderRadius: "12px" } }}
              />
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button disabled={resetLoading} onClick={() => setForgotOpen(false)} sx={{ color: "#607A88", textTransform: "none" }}>{resetSent ? "Done" : "Cancel"}</Button>
          {!resetSent && (
            <Button
              type="submit"
              form="reset-form"
              variant="contained"
              disabled={resetLoading || resetCooldownSeconds > 0}
              suppressHydrationWarning
              sx={{ bgcolor: "#07998F", borderRadius: "10px", textTransform: "none", "&:hover": { bgcolor: "#087D77" } }}
            >
              {resetLoading ? "Sending..." : resetCooldownSeconds ? `Try again in ${resetCooldownSeconds}s` : "Send reset link"}
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </Box>
  );
}
