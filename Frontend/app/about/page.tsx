"use client";

import React from "react";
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
  Typography,
} from "@mui/material";
import VerifiedRoundedIcon from "@mui/icons-material/VerifiedRounded";
import LocalHospitalRoundedIcon from "@mui/icons-material/LocalHospitalRounded";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import SchoolRoundedIcon from "@mui/icons-material/SchoolRounded";
import OndemandVideoRoundedIcon from "@mui/icons-material/OndemandVideoRounded";
import CalendarMonthRoundedIcon from "@mui/icons-material/CalendarMonthRounded";
import Footer from "@/components/layout/Footer";

const Navbar = dynamic(() => import("@/components/layout/Navbar"), { ssr: false });

const PILLARS = [
  {
    icon: <VerifiedRoundedIcon sx={{ color: "#07998F" }} />,
    title: "PMDC-Verified Doctors",
    desc: "Every specialist profile is reviewed against PMDC registration before appearing in search or accepting patient appointments.",
  },
  {
    icon: <CalendarMonthRoundedIcon sx={{ color: "#0284C7" }} />,
    title: "Online & Pay-at-Clinic Appointments",
    desc: "Seamless booking for video consultations (via JazzCash, EasyPaisa, or Bank Transfer) and physical clinic visits across Pakistan.",
  },
  {
    icon: <AutoAwesomeRoundedIcon sx={{ color: "#7C3AED" }} />,
    title: "AI Health Assistant & Bilingual CV Suite",
    desc: "24/7 clinical triage guidance in English & Urdu, plus AI-powered CV creation, enhancement, and internship matching for medical students.",
  },
  {
    icon: <LocalHospitalRoundedIcon sx={{ color: "#0F766E" }} />,
    title: "Partner Hospital & Clinic Internships",
    desc: "Teaching hospitals and clinics publish verified clinical rotations with transparent revenue sharing and structured student evaluation.",
  },
  {
    icon: <OndemandVideoRoundedIcon sx={{ color: "#D97706" }} />,
    title: "Verified Health Education & Stories",
    desc: "Doctor-curated educational videos with bilingual English/Urdu summaries and 24-hour verified health awareness stories.",
  },
  {
    icon: <SchoolRoundedIcon sx={{ color: "#059669" }} />,
    title: "Transparent Revenue Governance",
    desc: "Clear 90/10 independent doctor split, 75/15/10 hospital-affiliated split, and 90/10 internship training fee ledger.",
  },
];

export default function AboutPage() {
  const reduced = useReducedMotion();

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "#F8FBFC", color: "#15384B" }}>
      <Navbar />

      <Box
        sx={{
          background: "linear-gradient(135deg, #0F2F40 0%, #0D4B54 48%, #07998F 100%)",
          color: "#FFFFFF",
          py: { xs: 6, md: 9 },
        }}
      >
        <Container maxWidth="lg">
          <motion.div
            initial={reduced ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduced ? 0 : 0.45 }}
          >
            <Chip
              icon={<VerifiedRoundedIcon sx={{ color: "#2DD4BF !important" }} />}
              label="Pakistan's Unified Healthcare & Medical Career Ecosystem"
              sx={{ mb: 2, bgcolor: "rgba(255,255,255,0.14)", color: "#F0FDFA", fontWeight: 700 }}
            />
            <Typography variant="h2" sx={{ fontWeight: 900, fontSize: { xs: 30, md: 46 }, lineHeight: 1.15, maxWidth: 820 }}>
              About MedBridge AI
            </Typography>
            <Typography sx={{ mt: 2, fontSize: { xs: 15, md: 17.5 }, color: "rgba(240,253,250,0.88)", maxWidth: 740, lineHeight: 1.7 }}>
              Built in Lahore for Pakistan&apos;s healthcare ecosystem, MedBridge AI connects patients with PMDC-verified specialists, empowers hospitals with digital consultation &amp; internship workflows, and guides medical students with bilingual AI career tools.
            </Typography>
            <Stack direction="row" spacing={1.5} sx={{ mt: 3.5, flexWrap: "wrap", gap: 1.5 }}>
              <Button component={Link} href="/finddoctor" variant="contained" sx={{ bgcolor: "#F0FDFA", color: "#0F2F40", fontWeight: 800, textTransform: "none", borderRadius: 2.5, px: 3, py: 1.2 }}>
                Find a Verified Doctor
              </Button>
              <Button component={Link} href="/how-it-works" variant="outlined" sx={{ borderColor: "rgba(255,255,255,0.45)", color: "#FFFFFF", fontWeight: 700, textTransform: "none", borderRadius: 2.5, px: 3, py: 1.2 }}>
                See How It Works
              </Button>
            </Stack>
          </motion.div>
        </Container>
      </Box>

      <Container maxWidth="lg" sx={{ py: { xs: 5, md: 8 } }}>
        <Typography variant="h4" sx={{ fontWeight: 900, mb: 1 }}>
          2026 Platform Architecture
        </Typography>
        <Typography sx={{ color: "#526B78", mb: 4, maxWidth: 680 }}>
          Six integrated pillars uniting clinical care, hospital operations, and student career readiness.
        </Typography>

        <Grid container spacing={3}>
          {PILLARS.map((pillar, idx) => (
            <Grid key={pillar.title} size={{ xs: 12, sm: 6, md: 4 }}>
              <motion.div
                initial={reduced ? false : { opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: reduced ? 0 : 0.35, delay: reduced ? 0 : idx * 0.05 }}
                style={{ height: "100%" }}
              >
                <Paper elevation={0} sx={{ p: 3, height: "100%", borderRadius: 4, border: "1px solid #DCE8ED", bgcolor: "#FFFFFF" }}>
                  <Box sx={{ width: 44, height: 44, borderRadius: 2.5, bgcolor: "#F0FDFA", display: "grid", placeItems: "center", mb: 2 }}>
                    {pillar.icon}
                  </Box>
                  <Typography sx={{ fontWeight: 800, fontSize: 17, mb: 1 }}>{pillar.title}</Typography>
                  <Typography sx={{ fontSize: 14, color: "#475569", lineHeight: 1.65 }}>{pillar.desc}</Typography>
                </Paper>
              </motion.div>
            </Grid>
          ))}
        </Grid>
      </Container>

      <Footer />
    </Box>
  );
}
