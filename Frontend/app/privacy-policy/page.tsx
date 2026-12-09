"use client";

import React from "react";
import dynamic from "next/dynamic";
import { motion, useReducedMotion } from "framer-motion";
import { Box, Container, Paper, Stack, Typography } from "@mui/material";
import Footer from "@/components/layout/Footer";

const Navbar = dynamic(() => import("@/components/layout/Navbar"), { ssr: false });

const SECTIONS = [
  {
    title: "1. Healthcare & Personal Data Collection",
    body: "MedBridge AI collects only the information needed to deliver verified medical appointments, student internship applications, and community education: your name, contact email, role credentials (such as PMDC registration for doctors or academic CV details for medical students), and appointment booking metadata.",
  },
  {
    title: "2. Payment Receipts & Financial Privacy",
    body: "Consultation and internship payment receipts uploaded for verification (JPG, PNG, or WebP) are stored strictly as secure server media references and are accessible only to the relevant patient/student, the receiving doctor or partner hospital, and authorized platform administrators for dispute resolution.",
  },
  {
    title: "3. AI Health Assistant & CV Processing",
    body: "Queries sent to the AI Health Assistant and student CV files analyzed by the AI Career Suite are processed solely to generate educational triage guidance or structured career recommendations. We do not sell personal health or academic data to third-party advertisers.",
  },
  {
    title: "4. Security & Data Retention",
    body: "All accounts use hashed credentials and role-based JWT access control. You may request account review or deletion of your uploaded media and community items at any time via our Lahore support desk at support@medbridge.pk.",
  },
];

export default function PrivacyPolicyPage() {
  const reduced = useReducedMotion();

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "#F8FBFC", color: "#15384B" }}>
      <Navbar />

      <Box sx={{ background: "linear-gradient(135deg, #0F2F40 0%, #07998F 100%)", color: "#FFFFFF", py: { xs: 5, md: 6 } }}>
        <Container maxWidth="md">
          <motion.div initial={reduced ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduced ? 0 : 0.35 }}>
            <Typography variant="h3" sx={{ fontWeight: 900, fontSize: { xs: 28, md: 38 } }}>
              Privacy Policy
            </Typography>
            <Typography sx={{ mt: 1, color: "rgba(240,253,250,0.86)" }}>
              Effective Date: January 2026 · MedBridge AI Pakistan
            </Typography>
          </motion.div>
        </Container>
      </Box>

      <Container maxWidth="md" sx={{ py: { xs: 4, md: 6 } }}>
        <Stack spacing={2.5}>
          {SECTIONS.map((s) => (
            <Paper key={s.title} elevation={0} sx={{ p: 3, borderRadius: 4, border: "1px solid #DCE8ED", bgcolor: "#FFFFFF" }}>
              <Typography sx={{ fontWeight: 800, fontSize: 17, mb: 1 }}>{s.title}</Typography>
              <Typography sx={{ fontSize: 14.5, color: "#475569", lineHeight: 1.75 }}>{s.body}</Typography>
            </Paper>
          ))}
        </Stack>
      </Container>

      <Footer />
    </Box>
  );
}
