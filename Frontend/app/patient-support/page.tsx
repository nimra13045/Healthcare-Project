"use client";

import React from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { motion, useReducedMotion } from "framer-motion";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Container,
  Grid,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import SupportAgentRoundedIcon from "@mui/icons-material/SupportAgentRounded";
import ReceiptLongRoundedIcon from "@mui/icons-material/ReceiptLongRounded";
import Footer from "@/components/layout/Footer";

const Navbar = dynamic(() => import("@/components/layout/Navbar"), { ssr: false });

const FAQS = [
  {
    q: "How do I book an Online vs. Pay-at-Clinic appointment?",
    a: "Go to Find a Doctor, select your specialist, and click Book Appointment. Choose Online Consultation (upload your JazzCash, EasyPaisa, or Bank Transfer receipt) or In-Clinic Visit (pay directly at the clinic reception).",
  },
  {
    q: "How are payment receipts verified?",
    a: "For Online Consultations, upload a clear JPG, PNG, or WebP screenshot of your transaction receipt. The doctor or partner clinic verifies the receipt directly from their Dashboard Wallet, and your appointment status updates automatically.",
  },
  {
    q: "Are all doctors on MedBridge AI verified?",
    a: "Yes. Every doctor profile undergoes PMDC registration and credential review by our Admin Console before appearing in public doctor search.",
  },
  {
    q: "Can I use the AI Health Assistant in Urdu?",
    a: "Yes! Our AI Health Assistant supports both English and Urdu health queries, helping you understand symptoms and find the right specialist.",
  },
];

export default function PatientSupportPage() {
  const reduced = useReducedMotion();

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "#F8FBFC", color: "#15384B" }}>
      <Navbar />

      <Box sx={{ background: "linear-gradient(135deg, #0F2F40 0%, #07998F 100%)", color: "#FFFFFF", py: { xs: 5, md: 7 } }}>
        <Container maxWidth="lg">
          <motion.div initial={reduced ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduced ? 0 : 0.4 }}>
            <Typography variant="h3" sx={{ fontWeight: 900, fontSize: { xs: 28, md: 40 } }}>
              Patient Support &amp; Help Center
            </Typography>
            <Typography sx={{ mt: 1, color: "rgba(240,253,250,0.88)", maxWidth: 660 }}>
              Guidance for appointment bookings, JazzCash / EasyPaisa / Bank receipt verification, and accessing your care portal.
            </Typography>
          </motion.div>
        </Container>
      </Box>

      <Container maxWidth="lg" sx={{ py: { xs: 4, md: 7 } }}>
        <Alert severity="warning" sx={{ mb: 4, borderRadius: 3, fontWeight: 600 }}>
          Medical Emergency Disclaimer: MedBridge AI and its AI Health Assistant are not for life-threatening emergencies. In case of severe chest pain, breathing difficulty, or trauma, call 1122 (Rescue) or visit your nearest hospital emergency room immediately.
        </Alert>

        <Grid container spacing={4}>
          <Grid size={{ xs: 12, md: 7 }}>
            <Typography variant="h5" sx={{ fontWeight: 800, mb: 2 }}>
              Frequently Asked Questions
            </Typography>
            <Stack spacing={1.5}>
              {FAQS.map((item) => (
                <Accordion key={item.q} elevation={0} sx={{ border: "1px solid #DCE8ED", borderRadius: "14px !important", "&:before": { display: "none" } }}>
                  <AccordionSummary expandIcon={<ExpandMoreRoundedIcon />}>
                    <Typography sx={{ fontWeight: 700, fontSize: 15 }}>{item.q}</Typography>
                  </AccordionSummary>
                  <AccordionDetails>
                    <Typography sx={{ fontSize: 14, color: "#475569", lineHeight: 1.65 }}>{item.a}</Typography>
                  </AccordionDetails>
                </Accordion>
              ))}
            </Stack>
          </Grid>

          <Grid size={{ xs: 12, md: 5 }}>
            <Stack spacing={2.5}>
              <Paper elevation={0} sx={{ p: 3, borderRadius: 4, border: "1px solid #DCE8ED", bgcolor: "#FFFFFF" }}>
                <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", mb: 1.5 }}>
                  <ReceiptLongRoundedIcon sx={{ color: "#07998F" }} />
                  <Typography sx={{ fontWeight: 800, fontSize: 16 }}>Payment Receipt Checklist</Typography>
                </Stack>
                <Typography sx={{ fontSize: 13.5, color: "#475569", lineHeight: 1.7 }}>
                  1. Transfer the exact consultation fee to the doctor&apos;s listed JazzCash, EasyPaisa, or Bank account.
                  <br />
                  2. Upload a clear screenshot showing the Transaction ID (TID), amount, and date.
                  <br />
                  3. Keep your booking reference handy if you contact support.
                </Typography>
              </Paper>

              <Paper elevation={0} sx={{ p: 3, borderRadius: 4, bgcolor: "#E6F7F4", border: "1px solid #CCFBF1" }}>
                <Typography sx={{ fontWeight: 800, fontSize: 16, mb: 1 }}>Need Personal Assistance?</Typography>
                <Typography sx={{ fontSize: 13.5, color: "#334155", mb: 2 }}>
                  Ask our AI Assistant for instant guidance or open a ticket with our Lahore support desk.
                </Typography>
                <Stack direction="row" spacing={1.5} sx={{ flexWrap: "wrap", gap: 1 }}>
                  <Button component={Link} href="/ai-assistant" variant="contained" startIcon={<AutoAwesomeRoundedIcon />} sx={{ bgcolor: "#07998F", textTransform: "none", fontWeight: 700 }}>
                    AI Assistant
                  </Button>
                  <Button component={Link} href="/contact" variant="outlined" startIcon={<SupportAgentRoundedIcon />} sx={{ borderColor: "#07998F", color: "#07998F", textTransform: "none", fontWeight: 700 }}>
                    Contact Support
                  </Button>
                </Stack>
              </Paper>
            </Stack>
          </Grid>
        </Grid>
      </Container>

      <Footer />
    </Box>
  );
}
