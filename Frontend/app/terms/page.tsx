"use client";

import React from "react";
import dynamic from "next/dynamic";
import { motion, useReducedMotion } from "framer-motion";
import { Box, Container, Paper, Stack, Typography } from "@mui/material";
import Footer from "@/components/layout/Footer";

const Navbar = dynamic(() => import("@/components/layout/Navbar"), { ssr: false });

const TERMS = [
  {
    title: "1. AI Medical Disclaimer (Pakistan)",
    body: "The MedBridge AI Assistant, Health Education summaries, and Community Stories provide informational and educational guidance only and do not constitute a formal medical diagnosis or emergency prescription. Always consult a PMDC-registered physician for clinical decisions, and call 1122 in medical emergencies.",
  },
  {
    title: "2. PMDC Doctor & Organization Verification",
    body: "Doctors must provide accurate PMDC registration details, specialization, and clinic hours. Partner hospitals and clinics are responsible for verifying internship eligibility and clinical supervision standards.",
  },
  {
    title: "3. Transparent Consultation & Internship Fee Splits",
    body: "MedBridge AI enforces transparent revenue governance: Independent Doctors receive 90% net share with a 10% platform fee; Organization-affiliated Doctors follow the 75% Doctor / 15% Organization / 10% Platform split; and paid Hospital Internship training fees follow the 90% Organization / 10% Platform split.",
  },
  {
    title: "4. Role-Based Platform Conduct",
    body: "AI CV Builder and Internship Applications are restricted to Student accounts. Publishing 24-hour Health Stories and Community Discussion Posts is restricted to verified Doctors, Partner Organizations, and Platform Admins. Misrepresentation, fake receipts, or spam may result in account suspension.",
  },
];

export default function TermsPage() {
  const reduced = useReducedMotion();

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "#F8FBFC", color: "#15384B" }}>
      <Navbar />

      <Box sx={{ background: "linear-gradient(135deg, #0F2F40 0%, #07998F 100%)", color: "#FFFFFF", py: { xs: 5, md: 6 } }}>
        <Container maxWidth="md">
          <motion.div initial={reduced ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduced ? 0 : 0.35 }}>
            <Typography variant="h3" sx={{ fontWeight: 900, fontSize: { xs: 28, md: 38 } }}>
              Terms &amp; Conditions
            </Typography>
            <Typography sx={{ mt: 1, color: "rgba(240,253,250,0.86)" }}>
              Platform Governance, PMDC Compliance &amp; Fee Transparency · 2026
            </Typography>
          </motion.div>
        </Container>
      </Box>

      <Container maxWidth="md" sx={{ py: { xs: 4, md: 6 } }}>
        <Stack spacing={2.5}>
          {TERMS.map((t) => (
            <Paper key={t.title} elevation={0} sx={{ p: 3, borderRadius: 4, border: "1px solid #DCE8ED", bgcolor: "#FFFFFF" }}>
              <Typography sx={{ fontWeight: 800, fontSize: 17, mb: 1 }}>{t.title}</Typography>
              <Typography sx={{ fontSize: 14.5, color: "#475569", lineHeight: 1.75 }}>{t.body}</Typography>
            </Paper>
          ))}
        </Stack>
      </Container>

      <Footer />
    </Box>
  );
}
