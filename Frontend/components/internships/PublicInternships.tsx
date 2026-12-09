"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import Link from "next/link";
import {
  Alert,
  Box,
  Button,
  Chip,
  Container,
  LinearProgress,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import Navbar from "@/components/layout/Navbar";
import { useAuth } from "@/components/auth/AuthProvider";
import { loginUrl } from "@/lib/auth-session";
import {
  internshipsRequest,
  type InternshipRecord,
} from "@/lib/internships-api";
import { InternshipDetails } from "./InternshipManagement";
import { BookmarkButton, BookmarkStatus, useInternshipBookmarks } from './Bookmarks';
import { CompensationBadge } from './CompensationBadge';

export default function PublicInternships({ id }: { id?: string }) {
  const { session } = useAuth();
  const params = useSearchParams();
  const bookmarks = useInternshipBookmarks();
  const [rows, setRows] = useState<InternshipRecord[]>([]),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [retry, setRetry] = useState(0),
    [search, setSearch] = useState(() => params.get("q") || "");
  useEffect(() => {
    const abort = new AbortController();
    internshipsRequest<InternshipRecord | InternshipRecord[]>(
      id ? `/internships/${id}` : "/internships",
      { public: true, signal: abort.signal },
    )
      .then((data) => {
        if (!abort.signal.aborted) setRows(Array.isArray(data) ? data : [data]);
      })
      .catch((e) => {
        if (!abort.signal.aborted) setError(e.message);
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoading(false);
      });
    return () => abort.abort();
  }, [id, retry]);
  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "#F8FBFC" }}>
      <Navbar />
      <Container maxWidth="lg" sx={{ py: 5 }}>
        <Typography
          variant="h4"
          sx={{ fontWeight: 800, color: "#15384B", mb: 2 }}
        >
          {id ? "Internship details" : "Healthcare internships"}
        </Typography>
        <Typography sx={{ mb: 3 }}>
          Explore approved opportunities and apply with your student account.
        </Typography>
        {loading && <LinearProgress />}
        <BookmarkStatus model={bookmarks} />
        {error && (
          <Alert
            severity="error"
            action={
              <Button onClick={() => { setLoading(true); setError(''); setRetry((n) => n + 1); }}>Retry</Button>
            }
          >
            {error}
          </Alert>
        )}
        {!id && (
          <TextField
            fullWidth
            label="Search title, organization or location"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ my: 3 }}
          />
        )}
        {!loading && !error && !rows.length && (
          <Alert severity="info">
            No approved, open internships are available.
          </Alert>
        )}
        {!loading &&
          !error &&
          rows
            .filter(
              (r) =>
                id ||
                `${r.title} ${r.companyName} ${r.location}`
                  .toLowerCase()
                  .includes(search.toLowerCase()),
            )
            .map((row) => (
              <Paper
                component={motion.div}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                key={row.id}
                variant="outlined"
                sx={{ p: { xs: 2, md: 4 }, mb: 2, borderRadius: 4 }}
              >
                <Typography variant="h5" sx={{ fontWeight: 700 }}>
                  {row.title}
                </Typography>
                <Typography sx={{ my: 1 }}>
                  {row.companyName} · {row.location}
                </Typography>
                <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", alignItems: "center", mb: 1 }}>
                  <Chip
                    label={String(row.internshipType || "Type not provided")}
                  />
                  <CompensationBadge row={row} />
                  <BookmarkButton id={row.id} model={bookmarks} />
                </Stack>
                {id ? (
                  <>
                    <Box sx={{ my: 3 }}>
                      <InternshipDetails row={row} />
                    </Box>
                    {!session ? (
                      <Button
                        component={Link}
                        href={loginUrl(`/internships/${id}/apply`)}
                      >
                        Sign in to apply
                      </Button>
                    ) : session.role !== "student" ? (
                      <Alert severity="info">
                        Only student accounts can apply.
                      </Alert>
                    ) : (
                      <Button
                        variant="contained"
                        component={Link}
                        href={`/internships/${row.id}/apply`}
                        sx={{ bgcolor: "#07998F" }}
                      >
                        Apply Now
                      </Button>
                    )}
                    <Button component={Link} href="/internships">
                      All internships
                    </Button>
                  </>
                ) : (
                  <Stack sx={{ mt: 2, gap: 1 }}>
                    <Typography>
                      Deadline:{" "}
                      {String(row.applicationDeadline || "Not provided")}
                    </Typography>
                    <Typography>{row.description}</Typography>
                    <Button
                      component={Link}
                      href={`/internships/${row.id}`}
                      sx={{ alignSelf: "flex-start" }}
                    >
                      View Details
                    </Button>
                  </Stack>
                )}
              </Paper>
            ))}
        {!id &&
          !loading &&
          !error &&
          rows.length > 0 &&
          !rows.some((r) =>
            `${r.title} ${r.companyName} ${r.location}`
              .toLowerCase()
              .includes(search.toLowerCase()),
          ) && (
            <Alert severity="info">
              No matching internships.{" "}
              <Button onClick={() => setSearch("")}>Clear search</Button>
            </Alert>
          )}
      </Container>
    </Box>
  );
}
