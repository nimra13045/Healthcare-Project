"use client";

import React, { useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { motion, useReducedMotion } from "framer-motion";
import {
  Box,
  Button,
  Chip,
  Container,
  Grid,
  Paper,
  Stack,
  Tab,
  Tabs,
  Typography,
} from "@mui/material";
import PersonRoundedIcon from "@mui/icons-material/PersonRounded";
import MedicalServicesRoundedIcon from "@mui/icons-material/MedicalServicesRounded";
import LocalHospitalRoundedIcon from "@mui/icons-material/LocalHospitalRounded";
import SchoolRoundedIcon from "@mui/icons-material/SchoolRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import Footer from "@/components/layout/Footer";

const Navbar = dynamic(() => import("@/components/layout/Navbar"), { ssr: false });

const WORKFLOWS = [
  {
    role: "Patients",
    icon: <PersonRoundedIcon />,
    ctaLabel: "Find a Verified Doctor",
    ctaHref: "/finddoctor",
    steps: [
      { title: "1. Search PMDC-Verified Specialists", desc: "Filter doctors by specialty, city, gender, fee range, and Online or In-Clinic availability." },
      { title: "2. Book Online or Pay-at-Clinic", desc: "Pick an available slot, upload a JazzCash/EasyPaisa/Bank transfer receipt for Online consultations, or pay at the clinic." },
      { title: "3. Consult & Track Care", desc: "Join your appointment, review consultation status in your Patient Portal, and ask the bilingual AI Health Assistant anytime." },
    ],
  },
  {
    role: "Doctors",
    icon: <MedicalServicesRoundedIcon />,
    ctaLabel: "Open Doctor Workspace",
    ctaHref: "/doctor-dashboard",
    steps: [
      { title: "1. Complete PMDC Verification", desc: "Submit your specialization, PMDC credentials, consultation fee, and weekly availability schedule." },
      { title: "2. Manage Appointments & Wallet", desc: "Confirm visits, verify online transfer receipts, and track transparent 90% (independent) or 75% (hospital-affiliated) net earnings." },
      { title: "3. Publish Stories & Education", desc: "Share 24-hour verified health stories, discussion guides, and curated health education videos." },
    ],
  },
  {
    role: "Partner Hospitals",
    icon: <LocalHospitalRoundedIcon />,
    ctaLabel: "Open Organization Dashboard",
    ctaHref: "/organization-dashboard",
    steps: [
      { title: "1. Onboard Affiliated Specialists", desc: "Link your hospital's verified doctors and configure clinic schedules under one unified Organization Dashboard." },
      { title: "2. Track Partitioned Revenue", desc: "Monitor 15% Organization Share on affiliated doctor consultations separately from 90% Internship Training Fees." },
      { title: "3. Run Clinical Internships", desc: "Publish structured hospital rotations, review student applications, and share 24-hour announcements with direct Apply CTAs." },
    ],
  },
  {
    role: "Medical Students",
    icon: <SchoolRoundedIcon />,
    ctaLabel: "Explore Internships & AI CV",
    ctaHref: "/internships",
    steps: [
      { title: "1. Build or Enhance Your CV with AI", desc: "Use the Student-only AI CV Maker & Enhancer (English or Urdu voice/text) to structure your clinical resume." },
      { title: "2. Match & Apply to Internships", desc: "View AI match scores against approved hospital rotations and submit your application with PDF CV upload." },
      { title: "3. Track Rotations & Community", desc: "Monitor application status, submit training fee receipts where applicable, and learn from verified doctors in Community." },
    ],
  },
];

export default function HowItWorksPage() {
  const reduced = useReducedMotion();
  const [tab, setTab] = useState(0);
  const current = WORKFLOWS[tab] || WORKFLOWS[0];

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "#F8FBFC", color: "#15384B" }}>
      <Navbar />

      <Box sx={{ background: "linear-gradient(135deg, #0F2F40 0%, #07998F 100%)", color: "#FFFFFF", py: { xs: 5, md: 7 } }}>
        <Container maxWidth="lg">
          <motion.div initial={reduced ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduced ? 0 : 0.4 }}>
            <Chip label="Role-Based Workflows" sx={{ mb: 1.5, bgcolor: "rgba(255,255,255,0.14)", color: "#F0FDFA", fontWeight: 700 }} />
            <Typography variant="h3" sx={{ fontWeight: 900, fontSize: { xs: 28, md: 40 } }}>
              How MedBridge AI Works
            </Typography>
            <Typography sx={{ mt: 1, color: "rgba(240,253,250,0.88)", maxWidth: 660 }}>
              Select a role below to explore step-by-step workflows for Patients, Doctors, Partner Hospitals, and Medical Students.
            </Typography>
          </motion.div>
        </Container>
      </Box>

      <Container maxWidth="lg" sx={{ py: { xs: 4, md: 7 } }}>
        <Paper elevation={0} sx={{ p: 1.5, mb: 4, borderRadius: 3.5, border: "1px solid #DCE8ED", bgcolor: "#FFFFFF" }}>
          <Tabs
            value={tab}
            onChange={(_e, v) => setTab(v)}
            variant="scrollable"
            scrollButtons="auto"
            sx={{ "& .MuiTab-root": { textTransform: "none", fontWeight: 800, minHeight: 48 } }}
          >
            {WORKFLOWS.map((wf) => (
              <Tab key={wf.role} label={wf.role} icon={wf.icon} iconPosition="start" />
            ))}
          </Tabs>
        </Paper>

        <motion.div
          key={current.role}
          initial={reduced ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduced ? 0 : 0.3 }}
        >
          <Grid container spacing={3}>
            {current.steps.map((step) => (
              <Grid key={step.title} size={{ xs: 12, md: 4 }}>
                <Paper elevation={0} sx={{ p: 3, height: "100%", borderRadius: 4, border: "1px solid #DCE8ED", bgcolor: "#FFFFFF" }}>
                  <Typography sx={{ fontWeight: 800, fontSize: 17, color: "#07998F", mb: 1 }}>
                    {step.title}
                  </Typography>
                  <Typography sx={{ fontSize: 14, color: "#475569", lineHeight: 1.65 }}>
                    {step.desc}
                  </Typography>
                </Paper>
              </Grid>
            ))}
          </Grid>

          <Box sx={{ mt: 4, display: "flex", justifyContent: "center" }}>
            <Button
              component={Link}
              href={current.ctaHref}
              variant="contained"
              size="large"
              endIcon={<ArrowForwardRoundedIcon />}
              sx={{ bgcolor: "#07998F", "&:hover": { bgcolor: "#067E76" }, textTransform: "none", fontWeight: 800, borderRadius: 3, px: 4, py: 1.3 }}
            >
              {current.ctaLabel}
            </Button>
          </Box>
        </motion.div>
      </Container>

      <Footer />
    </Box>
  );
}
