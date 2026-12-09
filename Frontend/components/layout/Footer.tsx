"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Box,
  CircularProgress,
  Container,
  Grid,
  Typography,
  TextField,
  Button,
  IconButton,
  Snackbar,
  Alert,
} from "@mui/material";
import { API_URL } from "@/lib/auth-api";

import FavoriteIcon from "@mui/icons-material/Favorite";
import FacebookIcon from "@mui/icons-material/Facebook";
import TwitterIcon from "@mui/icons-material/Twitter";
import InstagramIcon from "@mui/icons-material/Instagram";
import LinkedInIcon from "@mui/icons-material/LinkedIn";
import YouTubeIcon from "@mui/icons-material/YouTube";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";

export default function Footer() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [socialToast, setSocialToast] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [error, setError] = useState("");

  const handleSubscribe = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      setError("Please enter your email address.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    setError("");
    setSuccessMsg("");
    setSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/newsletter/subscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmedEmail }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.message || "Could not subscribe right now. Please try again.");
        return;
      }
      setSuccessMsg(data?.message || "Subscribed! You'll receive verified health updates from MedBridge AI.");
      setSubscribed(true);
      setEmail("");
    } catch {
      setError("Cannot reach the newsletter service right now. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const quickLinks = [
    "Home",
    "Find a Doctor",
    "Internships",
    "Community",
    "AI Assistant",
    "About",
  ];

  const userLinks = [
    "Patient Support",
    "How It Works",
    "Privacy Policy",
    "Terms & Conditions",
    "Contact Us",
  ];

  const getHref = (label: string) => {
    const hrefs: Record<string, string> = {
      Home: "/",
      "Find a Doctor": "/finddoctor",
      Internships: "/internships",
      Community: "/community",
      "AI Assistant": "/ai-assistant",
      About: "/about",
      "Patient Support": "/patient-support",
      "How It Works": "/how-it-works",
      "Privacy Policy": "/privacy-policy",
      "Terms & Conditions": "/terms",
      "Contact Us": "/contact",
    };

    return hrefs[label] ?? "/";
  };

  const socialLinks = [
    { label: "Facebook", icon: <FacebookIcon /> },
    { label: "Twitter", icon: <TwitterIcon /> },
    { label: "Instagram", icon: <InstagramIcon /> },
    { label: "LinkedIn", icon: <LinkedInIcon /> },
    { label: "YouTube", icon: <YouTubeIcon /> },
  ];

  return (
    <Box
      component="footer"
      sx={{
        backgroundColor: "#0B2331",
        color: "#FFFFFF",
        pt: { xs: 6, md: 8 },
        pb: 4,
      }}
    >
      <Container maxWidth="lg">
        <Grid container spacing={{ xs: 4, md: 6 }} sx={{ mb: 6 }}>
          {/* Brand Info */}
          <Grid size={{ xs: 12, md: 4 }}>
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1.5,
                mb: 2,
              }}
            >
              <Box
                sx={{
                  backgroundColor: "#07998F",
                  borderRadius: "50%",
                  width: 36,
                  height: 36,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#FFFFFF",
                  flexShrink: 0,
                }}
              >
                <FavoriteIcon fontSize="small" />
              </Box>

              <Typography
                variant="h6"
                sx={{ fontWeight: 800, color: "#FFFFFF" }}
              >
                MedBridge AI
              </Typography>
            </Box>

            <Typography
              variant="body2"
              sx={{
                color: "#94A3B8",
                mb: 3,
                lineHeight: 1.8,
              }}
            >
              Connecting people with healthcare professionals, creating
              opportunities for future healthcare heroes, and building a
              healthier community.
            </Typography>

            <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
              {socialLinks.map((social) => (
                <IconButton
                  key={social.label}
                  type="button"
                  onClick={() => setSocialToast(true)}
                  aria-label={social.label}
                  suppressHydrationWarning
                  sx={{
                    color: "#94A3B8",
                    transition: "all 0.2s ease",
                    "&:hover": { color: "#07998F", transform: "translateY(-2px)" },
                  }}
                >
                  {social.icon}
                </IconButton>
              ))}
            </Box>
          </Grid>

          {/* Quick Links */}
          <Grid size={{ xs: 6, md: 2 }}>
            <Typography
              variant="subtitle1"
              sx={{ fontWeight: 700, color: "#FFFFFF", mb: 2 }}
            >
              Quick Links
            </Typography>

            <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
              {quickLinks.map((link) => (
                <Typography
                  key={link}
                  component={Link}
                  href={getHref(link)}
                  sx={{
                    color: "#94A3B8",
                    textDecoration: "none",
                    fontSize: "0.9rem",
                    "&:hover": { color: "#07998F" },
                  }}
                >
                  {link}
                </Typography>
              ))}
            </Box>
          </Grid>

          {/* For Users */}
          <Grid size={{ xs: 6, md: 2 }}>
            <Typography
              variant="subtitle1"
              sx={{ fontWeight: 700, color: "#FFFFFF", mb: 2 }}
            >
              For Users
            </Typography>

            <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
              {userLinks.map((item) => (
                <Typography
                  key={item}
                  component={Link}
                  href={getHref(item)}
                  sx={{
                    color: "#94A3B8",
                    textDecoration: "none",
                    fontSize: "0.9rem",
                    "&:hover": { color: "#07998F" },
                  }}
                >
                  {item}
                </Typography>
              ))}
            </Box>
          </Grid>

          {/* Newsletter */}
          <Grid size={{ xs: 12, md: 4 }}>
            <Typography
              variant="subtitle1"
              sx={{ fontWeight: 700, color: "#FFFFFF", mb: 2 }}
            >
              Stay Updated
            </Typography>

            <Typography
              variant="body2"
              sx={{ color: "#94A3B8", mb: 2, lineHeight: 1.7 }}
            >
              Get the latest updates, health tips and opportunities directly
              in your inbox.
            </Typography>

            <Box
              component="form"
              onSubmit={handleSubscribe}
              sx={{ display: "flex", gap: 1 }}
            >
              <TextField
                fullWidth
                size="small"
                type="email"
                required
                value={email}
                placeholder="Enter your email"
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError("");
                }}
                error={Boolean(error)}
                helperText={error}
                slotProps={{
                  htmlInput: {
                    "aria-label": "Email address for newsletter",
                    suppressHydrationWarning: true,
                  },
                }}
                sx={{
                  backgroundColor: "rgba(255,255,255,0.05)",
                  borderRadius: "12px",
                  input: { color: "#FFFFFF" },
                  "& .MuiOutlinedInput-root": {
                    "& fieldset": {
                      borderColor: "rgba(255,255,255,0.2)",
                    },
                    "&:hover fieldset": {
                      borderColor: "#07998F",
                    },
                  },
                  "& .MuiFormHelperText-root": {
                    mx: 0,
                  },
                }}
              />

              <Button
                type="submit"
                disabled={submitting}
                aria-label="Subscribe to newsletter"
                variant="contained"
                suppressHydrationWarning
                sx={{
                  backgroundColor: "#07998F",
                  borderRadius: "12px",
                  px: 2,
                  minWidth: 50,
                  alignSelf: "flex-start",
                  "&:hover": { backgroundColor: "#056F67" },
                }}
              >
                {submitting ? <CircularProgress size={18} color="inherit" /> : <ArrowForwardIcon />}
              </Button>
            </Box>
            {successMsg && (
              <Typography sx={{ fontSize: 12.5, color: "#2DD4BF", fontWeight: 600, mt: 1 }}>
                {successMsg}
              </Typography>
            )}
          </Grid>
        </Grid>

        {/* Bottom Bar */}
        <Box
          sx={{
            borderTop: "1px solid rgba(255,255,255,0.1)",
            pt: 3,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 2,
          }}
        >
          <Typography variant="body2" sx={{ color: "#94A3B8" }}>
            © 2026 MedBridge AI. All rights reserved.
          </Typography>

          <Typography variant="body2" sx={{ color: "#94A3B8" }}>
            Better Care, Together. ❤️
          </Typography>
        </Box>
      </Container>

      {/* Newsletter Feedback */}
      <Snackbar
        open={subscribed}
        autoHideDuration={4000}
        onClose={() => setSubscribed(false)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert
          onClose={() => setSubscribed(false)}
          severity="success"
          sx={{
            backgroundColor: "#07998F",
            color: "#FFFFFF",
            fontWeight: 600,
          }}
        >
          {successMsg || "Subscribed! You'll receive verified health updates from MedBridge AI."}
        </Alert>
      </Snackbar>

      {/* Social Coming-Soon Toast */}
      <Snackbar
        open={socialToast}
        autoHideDuration={3500}
        onClose={() => setSocialToast(false)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert
          onClose={() => setSocialToast(false)}
          severity="info"
          sx={{
            backgroundColor: "#15384B",
            color: "#FFFFFF",
            fontWeight: 600,
          }}
        >
          MedBridge AI official social handles are coming soon!
        </Alert>
      </Snackbar>
    </Box>
  );
}
