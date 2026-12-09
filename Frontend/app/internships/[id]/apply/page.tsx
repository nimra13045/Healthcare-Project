"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Alert, Box, Button, Chip, Container, LinearProgress, Paper, Stack, Typography } from "@mui/material";
import { motion, useReducedMotion } from "framer-motion";
import Navbar from "@/components/layout/Navbar";
import { useAuth } from "@/components/auth/AuthProvider";
import StudentApplicationForm from "@/components/internships/StudentApplicationDialog";
import { CompensationBadge, CompensationTermsCard } from "@/components/internships/CompensationBadge";
import { internshipsRequest, type InternshipRecord } from "@/lib/internships-api";
import { loginUrl } from "@/lib/auth-session";

function ApplicationPage({ id }: { id: string }) {
  const { session } = useAuth();
  const router = useRouter();
  const reduced = useReducedMotion();
  const [row, setRow] = useState<InternshipRecord | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  const [receipt, setReceipt] = useState<{ id: string; status: string } | null>(null);
  useEffect(() => {
    const abort = new AbortController();
    // Public details enforce approved/open eligibility; POST rechecks it transactionally.
    internshipsRequest<InternshipRecord>(`/internships/${id}`, { public: true, signal: abort.signal })
      .then(data => { if (!abort.signal.aborted) setRow(data); })
      .catch(e => { if (!abort.signal.aborted) setError(e.message); })
      .finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, [id, retry]);
  return <Box sx={{ minHeight: '100vh', bgcolor: '#F8FBFC', pb: 6 }}>
    <Navbar />
    <Container maxWidth="lg" sx={{ pt: { xs: 3, md: 5 } }}>
      <Button component={Link} href={`/internships/${id}`} sx={{ mb: 2 }}>Back to internship</Button>
      <Typography variant="h4" sx={{ fontWeight: 800, color: '#15384B', mb: 1 }}>Internship application</Typography>
      <Typography color="text.secondary" sx={{ mb: 4 }}>Review the opportunity, prepare your details and confirm your application.</Typography>
      {loading && <LinearProgress aria-label="Loading internship" />}
      {error && <Alert severity="error" action={<Button onClick={() => { setError(''); setLoading(true); setRetry(n => n + 1); }}>Retry</Button>}>{error}</Alert>}
      {!loading && !error && row && <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'minmax(0,2fr) minmax(0,1fr)' }, gap: 3, alignItems: 'start' }}>
        <Paper component={motion.div} initial={reduced ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} variant="outlined" sx={{ p: { xs: 2, sm: 4 }, borderRadius: 4, minWidth: 0 }}>
          {receipt ? <Stack spacing={2} role="status">
            <Alert severity="success">Application saved. Status: {receipt.status}</Alert>
            <Typography sx={{ overflowWrap: 'break-word' }}>Application ID: {receipt.id}</Typography>
            <Button component={Link} href="/student" variant="contained">My Applications</Button>
            <Button component={Link} href="/">Home</Button>
          </Stack> : !session ? <Alert severity="info" action={<Button component={Link} href={loginUrl(`/internships/${id}/apply`)}>Sign in</Button>}>Sign in with your student account to continue.</Alert>
            : session.role !== 'student' ? <Alert severity="warning">Only student accounts can apply.</Alert>
              : <StudentApplicationForm row={row} onClose={() => router.push(`/internships/${id}`)} onSaved={setReceipt} />}
        </Paper>
        <Paper variant="outlined" sx={{ p: 3, borderRadius: 4, bgcolor: '#eef9f7', position: { md: 'sticky' }, top: 24, minWidth: 0 }}>
          <Stack spacing={2}>
            <Typography variant="h6" sx={{ fontWeight: 800, color: '#15384B' }}>{row.title}</Typography>
            <Typography>{row.companyName}</Typography>
            <Typography color="text.secondary">{row.location}</Typography>
            <Chip sx={{ alignSelf: 'start', maxWidth: '100%' }} label={String(row.internshipType || 'Type not provided')} />
            <CompensationBadge row={row} />
            <CompensationTermsCard row={row} />
            <Typography>Deadline: {String(row.applicationDeadline || 'Not provided')}</Typography>
            <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'break-word' }}>{row.eligibleDegree || row.qualifications || row.description}</Typography>
            <Typography variant="caption">Applications are reviewed by this organization. Submission does not guarantee acceptance.</Typography>
          </Stack>
        </Paper>
      </Box>}
    </Container>
  </Box>;
}

export default function InternshipApplyPage() {
  const { id } = useParams<{ id: string }>();
  return <ApplicationPage key={id} id={id} />;
}
