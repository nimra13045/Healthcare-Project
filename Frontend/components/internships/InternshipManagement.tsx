"use client";
import ApplicationDetailsDialog from './ApplicationDetailsDialog';
import { useEffect, useState } from "react";
import Link from "next/link";
import ParticipationPanel from './ParticipationPanel';
import { CompensationBadge, CompensationTermsCard } from './CompensationBadge';
import { API_URL, apiFetch } from "@/lib/auth-api";
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogContent,
  DialogActions,
  DialogTitle,
  LinearProgress,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import {
  internshipLabels,
  internshipsRequest,
  type InternshipRecord,
} from "@/lib/internships-api";

export function InternshipDetails({ row }: { row: InternshipRecord }) {
  const groups = [
    ["About the opportunity", ["description", "responsibilities"]],
    ["Eligibility & skills", ["eligibleDegree", "eligibleSemester", "requiredSkills", "qualifications"]],
    ["Location & schedule", ["companyName", "organizationCategory", "department", "location", "internshipType", "duration", "hours", "seats", "startDate", "endDate", "applicationDeadline"]],
    ["Stipend & benefits", ["stipendType", "stipendAmount", "benefits"]],
    ["How to apply", ["applicationInstructions"]],
  ] as const;
  return (
    <Stack spacing={2}>
      <CompensationTermsCard row={row} />
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(2,minmax(0,1fr))" }, gap: 2 }}>
        {groups.map(([title, keys]) => <Paper key={title} variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 3, borderColor: "#E0EAEE", minWidth: 0 }}>
        <Typography variant="h6" sx={{ color: "#07998F", fontWeight: 700, mb: 2 }}>{title}</Typography>
        <Stack spacing={2}>{keys.filter(key => key !== "stipendAmount" || row.stipendType === "Paid").map((key) => (
          <Box key={key}>
            <Typography variant="caption" color="text.secondary">
              {internshipLabels[key]}
            </Typography>
            <Typography
              sx={{ whiteSpace: "pre-wrap", overflowWrap: "break-word" }}
            >
              {String(row[key] ?? "").trim() || "Not provided"}
            </Typography>
          </Box>
        ))}</Stack></Paper>)}
      </Box>
    </Stack>
  );
}
type Applicant = {
  id: string;
  status: string;
  appliedAt?: string;
  student: { name: string | null; email: string } | null;
};
type OrgApplicationRow = {
  id: string;
  status: string;
  appliedAt: string;
  participationStatus?: string | null;
  actualStartDate?: string | null;
  completionDate?: string | null;
  internshipId: string;
  internshipTitle: string;
  companyName: string;
  internshipStartDate?: string | null;
  internshipEndDate?: string | null;
  studentId: string;
  studentName: string;
  studentEmail: string;
  phone?: string | null;
  university?: string | null;
  degree?: string | null;
  semester?: string | null;
  motivation?: string | null;
  hasCv?: boolean;
  paymentId?: string | null;
  paymentMethod?: string | null;
  paymentTransactionId?: string | null;
  paymentAmountPkr?: number | null;
  paymentStatus?: string | null;
  paymentReceiptUrl?: string | null;
};

function InlineCvPreview({ applicationId, hasCv }: { applicationId: string; hasCv?: boolean }) {
  const [cvUrl, setCvUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!hasCv) {
      setCvUrl(null);
      setError("");
      return;
    }
    let active = true;
    let objectUrl: string | null = null;
    setLoading(true);
    setError("");
    apiFetch(`/internships/applications/${applicationId}/cv`)
      .then(async (res) => {
        if (!res.ok) throw new Error("CV preview is unavailable or access was denied.");
        const blob = await res.blob();
        const pdfBlob = new Blob([blob], { type: "application/pdf" });
        objectUrl = URL.createObjectURL(pdfBlob);
        if (active) setCvUrl(objectUrl);
      })
      .catch((e) => {
        if (active) setError(e instanceof Error ? e.message : "Unable to load CV preview.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [applicationId, hasCv]);

  if (!hasCv) {
    return <Alert severity="info">No PDF CV was uploaded with this application.</Alert>;
  }

  return (
    <Stack spacing={1.5} sx={{ mt: 2 }}>
      <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 1 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 800, color: "#15384B" }}>
          Uploaded Student CV (Inline PDF Preview)
        </Typography>
        {cvUrl && (
          <Stack direction="row" spacing={1}>
            <Button size="small" variant="outlined" component="a" href={cvUrl} target="_blank" rel="noopener noreferrer">
              Open in New Tab
            </Button>
            <Button size="small" variant="outlined" component="a" href={cvUrl} download="student-cv.pdf">
              Download PDF
            </Button>
          </Stack>
        )}
      </Stack>
      {loading && <LinearProgress />}
      {error && <Alert severity="warning">{error}</Alert>}
      {cvUrl && (
        <Box sx={{ border: "1px solid #CBD5E1", borderRadius: 2.5, overflow: "hidden", bgcolor: "#F8FAFC" }}>
          <iframe
            src={cvUrl}
            title="Student CV Preview"
            style={{ width: "100%", height: 520, border: "none", display: "block" }}
          />
        </Box>
      )}
    </Stack>
  );
}

export default function InternshipManagement({
  admin = false,
  mode = "internships",
  initialInternshipId = "",
  onViewApplications,
}: {
  admin?: boolean;
  mode?: "internships" | "applications";
  initialInternshipId?: string;
  onViewApplications?: (internship: InternshipRecord) => void;
}) {
  const [rows, setRows] = useState<InternshipRecord[]>([]),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [retry, setRetry] = useState(0),
    [filter, setFilter] = useState("Pending");
  const [orgApps, setOrgApps] = useState<OrgApplicationRow[]>([]);
  const [appInternshipFilter, setAppInternshipFilter] = useState<string>(initialInternshipId || "All");
  const [appStatusFilter, setAppStatusFilter] = useState<string>("All");
  const [selectedOrgApp, setSelectedOrgApp] = useState<OrgApplicationRow | null>(null);
  const [selected, setSelected] = useState<InternshipRecord | null>(null),
    [reason, setReason] = useState(""),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(""),
    [applicants, setApplicants] = useState<Applicant[] | null>(null),
    [applicantsInternship, setApplicantsInternship] = useState<InternshipRecord | null>(null),
    [applicantsError, setApplicantsError] = useState("");
  const [viewApplicant, setViewApplicant] = useState<Applicant | null>(null);
  const [decision, setDecision] = useState<{ applicant: Applicant; status: string } | null>(null);
  const [deleteInternshipTarget, setDeleteInternshipTarget] = useState<InternshipRecord | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [viewFeeReceiptUrl, setViewFeeReceiptUrl] = useState<string | null>(null);

  useEffect(() => {
    if (initialInternshipId) setAppInternshipFilter(initialInternshipId);
  }, [initialInternshipId]);

  useEffect(() => {
    const abort = new AbortController();
    setLoading(true);
    setError("");
    if (!admin && mode === "applications") {
      internshipsRequest<OrgApplicationRow[]>("/internships/org/applications", { signal: abort.signal })
        .then((data) => {
          if (!abort.signal.aborted) {
            setOrgApps(data);
            setSelectedOrgApp((prev) =>
              prev ? data.find((a) => a.id === prev.id) || data[0] || null : data[0] || null,
            );
          }
        })
        .catch((e) => {
          if (!abort.signal.aborted) setError(e.message);
        })
        .finally(() => {
          if (!abort.signal.aborted) setLoading(false);
        });
    } else {
      internshipsRequest<InternshipRecord[]>(
        admin ? `/admin/internships?status=${filter}` : "/internships/mine",
        { signal: abort.signal },
      )
        .then((data) => {
          if (!abort.signal.aborted) setRows(data);
        })
        .catch((e) => {
          if (!abort.signal.aborted) setError(e.message);
        })
        .finally(() => {
          if (!abort.signal.aborted) setLoading(false);
        });
    }
    return () => abort.abort();
  }, [admin, mode, filter, retry]);
  async function action(status: string) {
    if (!selected) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await internshipsRequest(
        admin
          ? `/admin/internships/${selected.id}/review`
          : `/internships/${selected.id}/submit`,
        {
          method: admin ? "PATCH" : "POST",
          body: {
            revision: selected.revision,
            ...(admin ? { status, reason } : {}),
          },
        },
      );
      setSelected(null);
      setRetry((n) => n + 1);
      setNotice(
        admin ? `Decision saved: ${status}.` : "Submitted for admin review.",
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed.");
    } finally {
      setBusy(false);
    }
  }
  async function loadApplicants(row: InternshipRecord) {
    setApplicantsInternship(row);
    setApplicants(null);
    setApplicantsError("");
    setBusy(true);
    try {
      setApplicants(
        await internshipsRequest<Applicant[]>(
          `/internships/${row.id}/applicants`,
        ),
      );
    } catch (e) {
      setApplicantsError(
        e instanceof Error ? e.message : "Applicants could not be loaded.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function updateApplicant(id: string, status: string) {
    if (busy) return;
    setBusy(true);
    setApplicantsError("");
    try {
      await internshipsRequest(`/internships/applications/${id}/status`, {
        method: "PATCH",
        body: { status },
      });
      setApplicants(
        (current) =>
          current?.map((a) => (a.id === id ? { ...a, status } : a)) || [],
      );
      setOrgApps((current) =>
        current.map((a) => (a.id === id ? { ...a, status } : a)),
      );
      setSelectedOrgApp((current) =>
        current && current.id === id ? { ...current, status } : current,
      );
      setDecision(null);
      setNotice(`Application decision saved: ${status}.`);
      if (applicantsInternship) await loadApplicants(applicantsInternship);
    } catch (e) {
      setApplicantsError(
        e instanceof Error ? e.message : "Status could not be saved.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function confirmDeleteInternship() {
    if (!deleteInternshipTarget || deleteBusy) return;
    setDeleteBusy(true);
    setError("");
    try {
      await internshipsRequest(`/internships/${deleteInternshipTarget.id}`, {
        method: "DELETE",
      });
      setRows((prev) => prev.filter((r) => r.id !== deleteInternshipTarget.id));
      setNotice(`Internship "${deleteInternshipTarget.title}" removed.`);
      setDeleteInternshipTarget(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not remove internship.");
    } finally {
      setDeleteBusy(false);
    }
  }
  if (!admin && mode === "applications") {
    const internshipOptions = Array.from(
      new Map(orgApps.map((a) => [a.internshipId, a.internshipTitle])).entries(),
    );
    const filteredApps = orgApps.filter((a) => {
      if (appInternshipFilter !== "All" && a.internshipId !== appInternshipFilter) return false;
      if (appStatusFilter !== "All" && a.status !== appStatusFilter) return false;
      return true;
    });

    return (
      <Stack spacing={2.5}>
        <Stack direction="row" sx={{ gap: 2, justifyContent: "space-between", flexWrap: "wrap", alignItems: "center" }}>
          <Typography variant="h5" sx={{ fontWeight: 800 }}>
            Student Applications
          </Typography>
          <Button onClick={() => setRetry((n) => n + 1)}>Refresh</Button>
        </Stack>

        <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
          <TextField
            select
            size="small"
            label="Filter by Internship"
            value={appInternshipFilter}
            onChange={(e) => setAppInternshipFilter(e.target.value)}
            sx={{ minWidth: 240 }}
          >
            <MenuItem value="All">All Internships ({orgApps.length})</MenuItem>
            {internshipOptions.map(([id, title]) => (
              <MenuItem key={id} value={id}>
                {title}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="Filter by Status"
            value={appStatusFilter}
            onChange={(e) => setAppStatusFilter(e.target.value)}
            sx={{ minWidth: 180 }}
          >
            {["All", "Pending", "Shortlisted", "Accepted", "Rejected"].map((s) => (
              <MenuItem key={s} value={s}>
                {s}
              </MenuItem>
            ))}
          </TextField>
        </Stack>

        {loading && <LinearProgress />}
        {error && <Alert severity="error">{error}</Alert>}
        {notice && <Alert severity="success">{notice}</Alert>}
        {!loading && !error && !filteredApps.length && (
          <Alert severity="info">No student applications match the selected filters.</Alert>
        )}

        {!loading && !error && filteredApps.length > 0 && (
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", lg: "minmax(0, 1fr) minmax(0, 1.35fr)" }, gap: 2.5, alignItems: "start" }}>
            <Stack spacing={1.5}>
              {filteredApps.map((app) => {
                const isSelected = selectedOrgApp?.id === app.id;
                return (
                  <Paper
                    key={app.id}
                    variant="outlined"
                    onClick={() => setSelectedOrgApp(app)}
                    sx={{
                      p: 2,
                      borderRadius: 3,
                      cursor: "pointer",
                      borderColor: isSelected ? "#07998F" : "#E0EAEE",
                      bgcolor: isSelected ? "#F0FDFA" : "#FFFFFF",
                      transition: "all 0.15s ease",
                      "&:hover": { borderColor: "#07998F" },
                    }}
                  >
                    <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "flex-start", gap: 1 }}>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 700, color: "#15384B" }}>{app.studentName}</Typography>
                        <Typography variant="body2" color="text.secondary" noWrap>
                          {app.internshipTitle}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {app.studentEmail} · {new Date(app.appliedAt).toLocaleDateString()}
                        </Typography>
                      </Box>
                      <Chip
                        label={app.status}
                        size="small"
                        color={app.status === "Accepted" ? "success" : app.status === "Rejected" ? "error" : app.status === "Shortlisted" ? "info" : "warning"}
                      />
                    </Stack>
                  </Paper>
                );
              })}
            </Stack>

            {selectedOrgApp && (
              <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 3, borderColor: "#CBD5E1" }}>
                <Stack spacing={2}>
                  <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "flex-start", gap: 1, flexWrap: "wrap" }}>
                    <Box>
                      <Typography variant="h6" sx={{ fontWeight: 800, color: "#15384B" }}>
                        {selectedOrgApp.studentName}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Applied for <strong>{selectedOrgApp.internshipTitle}</strong> · {new Date(selectedOrgApp.appliedAt).toLocaleDateString()}
                      </Typography>
                    </Box>
                    <Chip
                      label={selectedOrgApp.status}
                      color={selectedOrgApp.status === "Accepted" ? "success" : selectedOrgApp.status === "Rejected" ? "error" : selectedOrgApp.status === "Shortlisted" ? "info" : "warning"}
                    />
                  </Stack>

                  {applicantsError && <Alert severity="error">{applicantsError}</Alert>}

                  <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" }, gap: 1.5, bgcolor: "#F8FAFC", p: 2, borderRadius: 2 }}>
                    <Box>
                      <Typography variant="caption" color="text.secondary">Email</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{selectedOrgApp.studentEmail}</Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" color="text.secondary">Phone</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{selectedOrgApp.phone || "Not provided"}</Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" color="text.secondary">University / Institute</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{selectedOrgApp.university || "Not provided"}</Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" color="text.secondary">Degree / Field</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{selectedOrgApp.degree || "Not provided"}</Typography>
                    </Box>
                    <Box>
                      <Typography variant="caption" color="text.secondary">Semester</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{selectedOrgApp.semester || "Not provided"}</Typography>
                    </Box>
                  </Box>

                  <Box>
                    <Typography variant="caption" color="text.secondary">Motivation Statement</Typography>
                    <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", mt: 0.4 }}>
                      {selectedOrgApp.motivation || "Not provided"}
                    </Typography>
                  </Box>

                  {selectedOrgApp.paymentTransactionId && (
                    <Box sx={{ p: 2, borderRadius: 2.5, bgcolor: "#FFFBEB", border: "1px solid #FCD34D" }}>
                      <Stack direction={{ xs: "column", sm: "row" }} sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, gap: 1 }}>
                        <Box>
                          <Typography variant="subtitle2" sx={{ fontWeight: 800, color: "#92400E" }}>
                            Fee Receipt / TID Submitted
                          </Typography>
                          <Typography variant="body2" sx={{ color: "#78350F", mt: 0.3 }}>
                            TID: <strong>{selectedOrgApp.paymentTransactionId}</strong> · {selectedOrgApp.paymentMethod || "JazzCash"} · PKR {Number(selectedOrgApp.paymentAmountPkr || 0).toLocaleString()}
                          </Typography>
                        </Box>
                        <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }}>
                          {selectedOrgApp.paymentReceiptUrl && (
                            <Button
                              size="small"
                              variant="outlined"
                              onClick={() => setViewFeeReceiptUrl(selectedOrgApp.paymentReceiptUrl!)}
                              sx={{ textTransform: "none" }}
                            >
                              View Fee Screenshot
                            </Button>
                          )}
                          <Chip
                            size="small"
                            label={selectedOrgApp.paymentStatus === "VERIFIED" ? "Fee Verified" : "Pending Verification"}
                            color={selectedOrgApp.paymentStatus === "VERIFIED" ? "success" : "warning"}
                            sx={{ fontWeight: 700 }}
                          />
                          {selectedOrgApp.paymentId && selectedOrgApp.paymentStatus !== "VERIFIED" && (
                            <Button
                              size="small"
                              variant="contained"
                              color="success"
                              disabled={busy}
                              onClick={async () => {
                                setBusy(true);
                                try {
                                  const res = await apiFetch(`/internships/org/payments/${encodeURIComponent(selectedOrgApp.paymentId!)}/verify`, { method: "PATCH" });
                                  if (res.ok) {
                                    setOrgApps((prev) => prev.map((a) => (a.id === selectedOrgApp.id ? { ...a, paymentStatus: "VERIFIED" } : a)));
                                    setSelectedOrgApp((prev) => (prev ? { ...prev, paymentStatus: "VERIFIED" } : prev));
                                    setNotice("Student fee receipt verified.");
                                  }
                                } finally {
                                  setBusy(false);
                                }
                              }}
                            >
                              Verify Fee Receipt
                            </Button>
                          )}
                        </Stack>
                      </Stack>
                    </Box>
                  )}

                  {["Pending", "Shortlisted"].includes(selectedOrgApp.status) && (
                    <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap" }}>
                      {selectedOrgApp.status === "Pending" && (
                        <Button
                          size="small"
                          variant="outlined"
                          disabled={busy}
                          onClick={() =>
                            setDecision({
                              applicant: { id: selectedOrgApp.id, status: selectedOrgApp.status, student: { name: selectedOrgApp.studentName, email: selectedOrgApp.studentEmail } },
                              status: "Shortlisted",
                            })
                          }
                        >
                          Shortlist
                        </Button>
                      )}
                      <Button
                        size="small"
                        variant="contained"
                        color="success"
                        disabled={busy}
                        onClick={() =>
                          setDecision({
                            applicant: { id: selectedOrgApp.id, status: selectedOrgApp.status, student: { name: selectedOrgApp.studentName, email: selectedOrgApp.studentEmail } },
                            status: "Accepted",
                          })
                        }
                      >
                        Accept
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        color="error"
                        disabled={busy}
                        onClick={() =>
                          setDecision({
                            applicant: { id: selectedOrgApp.id, status: selectedOrgApp.status, student: { name: selectedOrgApp.studentName, email: selectedOrgApp.studentEmail } },
                            status: "Rejected",
                          })
                        }
                      >
                        Reject
                      </Button>
                    </Stack>
                  )}

                  {selectedOrgApp.status === "Accepted" && (
                    <ParticipationPanel
                      applicationId={selectedOrgApp.id}
                      role="organization"
                      defaultStartDate={selectedOrgApp.internshipStartDate}
                    />
                  )}

                  <InlineCvPreview applicationId={selectedOrgApp.id} hasCv={selectedOrgApp.hasCv} />
                </Stack>
              </Paper>
            )}
          </Box>
        )}

        <Dialog open={!!viewFeeReceiptUrl} onClose={() => setViewFeeReceiptUrl(null)} maxWidth="sm" fullWidth>
          <DialogTitle sx={{ fontWeight: 800 }}>Fee Receipt Screenshot</DialogTitle>
          <DialogContent dividers>
            {viewFeeReceiptUrl && (
              <Box sx={{ textAlign: "center" }}>
                <img
                  src={`${API_URL}${viewFeeReceiptUrl}`}
                  alt="Student Fee Receipt"
                  style={{ maxWidth: "100%", maxHeight: 500, borderRadius: 8 }}
                />
              </Box>
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setViewFeeReceiptUrl(null)}>Close</Button>
          </DialogActions>
        </Dialog>

        <Dialog open={!!decision} onClose={() => { if (!busy) setDecision(null); }} fullWidth maxWidth="sm">
          <DialogTitle>Confirm application decision</DialogTitle>
          <DialogContent>
            <Typography>
              Mark the application from {decision?.applicant.student?.name || "this student"} as {decision?.status}?
            </Typography>
            {applicantsError && <Alert severity="error" sx={{ mt: 2 }}>{applicantsError}</Alert>}
          </DialogContent>
          <DialogActions>
            <Button disabled={busy} onClick={() => setDecision(null)}>Cancel</Button>
            <Button variant="contained" disabled={busy} onClick={() => decision && void updateApplicant(decision.applicant.id, decision.status)}>
              {busy ? "Saving..." : "Confirm decision"}
            </Button>
          </DialogActions>
        </Dialog>
      </Stack>
    );
  }

  return (
    <Stack spacing={2}>
      <Stack
        direction="row"
        sx={{ gap: 2, justifyContent: "space-between", flexWrap: "wrap" }}
      >
        <Typography variant="h5" sx={{ fontWeight: 800 }}>
          {admin ? "Internship review" : "My internships & applicants"}
        </Typography>
        {!admin && (
          <Button
            component={Link}
            href="/organization-dashboard/internships/new"
            variant="contained"
            sx={{ bgcolor: "#07998F" }}
          >
            Create internship
          </Button>
        )}
        <Button onClick={() => setRetry((n) => n + 1)}>Refresh</Button>
      </Stack>
      {admin && (
        <TextField
          select
          label="Status"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          {["Pending", "Approved", "Rejected", "Draft"].map((v) => (
            <MenuItem key={v} value={v}>
              {v}
            </MenuItem>
          ))}
        </TextField>
      )}
      {loading ? (
        <LinearProgress />
      ) : error ? (
        <Alert severity="error">{error}</Alert>
      ) : !rows.length ? (
        <Alert severity="info">No internships found.</Alert>
      ) : null}
      {notice && <Alert severity="success">{notice}</Alert>}
      {!loading &&
        !error &&
        rows.map((row) => (
          <Paper key={row.id} variant="outlined" sx={{ p: 3, borderRadius: 3 }}>
            <Stack spacing={1}>
              <Typography variant="h6">{row.title}</Typography>
              <Typography>
                {row.companyName} · {row.location}
              </Typography>
              <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", alignItems: "center" }}>
                <Chip
                  label={row.moderationStatus}
                  size="small"
                />
                <CompensationBadge row={row} />
                {!admin && (
                  <Chip
                    size="small"
                    clickable
                    onClick={() => onViewApplications ? onViewApplications(row) : void loadApplicants(row)}
                    label={`${Number(row.applicantCount || 0)} Applicant${Number(row.applicantCount || 0) === 1 ? "" : "s"}`}
                    sx={{ bgcolor: "#E0F2FE", color: "#0369A1", fontWeight: 700, cursor: "pointer" }}
                  />
                )}
              </Stack>
              {row.rejectionReason && (
                <Alert severity="warning">{row.rejectionReason}</Alert>
              )}
              <Stack direction="row" sx={{ gap: 1, flexWrap: "wrap", alignItems: "center" }}>
                <Button
                  size="small"
                  variant="outlined"
                  onClick={() => {
                    setSelected(row);
                    setReason("");
                  }}
                >
                  View details
                </Button>
                {!admin &&
                  ["Draft", "Rejected"].includes(
                    row.moderationStatus || "",
                  ) && (
                    <Button
                      size="small"
                      component={Link}
                      href={`/organization-dashboard/internships/new?id=${row.id}`}
                    >
                      Edit draft / resubmit
                    </Button>
                  )}
                {!admin && (
                  <Button size="small" variant="contained" sx={{ bgcolor: "#07998F" }} onClick={() => void loadApplicants(row)}>
                    Applicants
                  </Button>
                )}
                <Button
                  size="small"
                  color="error"
                  variant="outlined"
                  onClick={() => setDeleteInternshipTarget(row)}
                >
                  Remove Internship
                </Button>
              </Stack>
            </Stack>
          </Paper>
        ))}
      <Dialog
        open={!!selected}
        onClose={() => {
          if (!busy) setSelected(null);
        }}
        fullWidth
        maxWidth="md"
      >
        <DialogTitle>{selected?.title}</DialogTitle>
        <DialogContent>
          <Stack spacing={2}>
            {error && <Alert severity="error">{error}</Alert>}
            {applicantsError && (
              <Alert
                severity="error"
                action={
                  <Button
                    disabled={busy}
                    onClick={() => selected && void loadApplicants(selected)}
                  >
                    Retry
                  </Button>
                }
              >
                {applicantsError}
              </Alert>
            )}
            {busy && <LinearProgress />}
            {selected && <InternshipDetails row={selected} />}
            {admin && selected?.moderationStatus === "Pending" && (
              <>
                <TextField
                  label="Rejection reason"
                  multiline
                  minRows={2}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  slotProps={{ htmlInput: { maxLength: 2000 } }}
                />
                <Stack direction="row">
                  <Button
                    disabled={busy}
                    onClick={() => void action("Approved")}
                  >
                    Approve
                  </Button>
                  <Button
                    color="error"
                    disabled={busy || !reason.trim()}
                    onClick={() => void action("Rejected")}
                  >
                    Reject
                  </Button>
                </Stack>
              </>
            )}
            {!admin &&
              selected &&
              ["Draft", "Rejected"].includes(
                selected.moderationStatus || "",
              ) && (
                <Button disabled={busy} onClick={() => void action("Pending")}>
                  Submit for approval
                </Button>
              )}
            <Button disabled={busy} onClick={() => setSelected(null)}>
              Close
            </Button>
          </Stack>
        </DialogContent>
      </Dialog>
      {/* Dedicated Applicants Review Modal */}
      <Dialog
        open={!!applicantsInternship}
        onClose={() => {
          if (!busy) setApplicantsInternship(null);
        }}
        fullWidth
        maxWidth="md"
      >
        <DialogTitle>
          Applicants – {applicantsInternship?.title}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {busy && <LinearProgress />}
            {applicantsError && (
              <Alert
                severity="error"
                action={
                  <Button
                    disabled={busy}
                    onClick={() => applicantsInternship && void loadApplicants(applicantsInternship)}
                  >
                    Retry
                  </Button>
                }
              >
                {applicantsError}
              </Alert>
            )}
            {applicants && !applicants.length && (
              <Alert severity="info">No applications submitted for this internship yet.</Alert>
            )}
            {applicants?.map((a) => (
              <Paper key={a.id} variant="outlined" sx={{ p: 2.2, borderRadius: 2.5 }}>
                <Stack direction={{ xs: "column", sm: "row" }} sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, gap: 1.5 }}>
                  <Box>
                    <Typography sx={{ fontWeight: 700, color: "#15384B" }}>
                      {a.student?.name || "Name not provided"}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {a.student?.email}
                      {a.appliedAt ? ` · Applied ${new Date(a.appliedAt).toLocaleDateString()}` : ""}
                    </Typography>
                  </Box>
                  <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", alignItems: "center" }}>
                    <Chip
                      label={a.status}
                      size="small"
                      color={a.status === "Accepted" ? "success" : a.status === "Rejected" ? "error" : a.status === "Shortlisted" ? "info" : "warning"}
                    />
                    <Button size="small" variant="outlined" onClick={() => setViewApplicant(a)}>
                      View Details &amp; CV
                    </Button>
                  </Stack>
                </Stack>
                {a.status === "Accepted" && (
                  <Box sx={{ mt: 1.5 }}>
                    <ParticipationPanel
                      applicationId={a.id}
                      role="organization"
                      defaultStartDate={applicantsInternship?.startDate ? String(applicantsInternship.startDate) : undefined}
                    />
                  </Box>
                )}
                {["Pending", "Shortlisted"].includes(a.status) && (
                  <Stack direction="row" spacing={1} sx={{ mt: 1.5, flexWrap: "wrap" }}>
                    {a.status === "Pending" && (
                      <Button
                        size="small"
                        variant="outlined"
                        disabled={busy}
                        onClick={() => setDecision({ applicant: a, status: "Shortlisted" })}
                      >
                        Shortlist
                      </Button>
                    )}
                    <Button
                      size="small"
                      variant="contained"
                      color="success"
                      disabled={busy}
                      onClick={() => setDecision({ applicant: a, status: "Accepted" })}
                    >
                      Accept
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      color="error"
                      disabled={busy}
                      onClick={() => setDecision({ applicant: a, status: "Rejected" })}
                    >
                      Reject
                    </Button>
                  </Stack>
                )}
              </Paper>
            ))}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={() => setApplicantsInternship(null)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Confirm Remove Internship */}
      <Dialog
        open={!!deleteInternshipTarget}
        onClose={() => {
          if (!deleteBusy) setDeleteInternshipTarget(null);
        }}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Remove Internship?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            Permanently remove <strong>{deleteInternshipTarget?.title}</strong> and its dependent applications and bookmarks?
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button disabled={deleteBusy} onClick={() => setDeleteInternshipTarget(null)}>Cancel</Button>
          <Button color="error" variant="contained" disabled={deleteBusy} onClick={() => void confirmDeleteInternship()}>
            {deleteBusy ? "Removing..." : "Remove Internship"}
          </Button>
        </DialogActions>
      </Dialog>

      {viewApplicant && <ApplicationDetailsDialog key={viewApplicant.id} id={viewApplicant.id} onClose={() => setViewApplicant(null)} />}
      <Dialog open={!!decision} onClose={() => { if (!busy) setDecision(null); }} fullWidth maxWidth="sm">
        <DialogTitle>Confirm application decision</DialogTitle>
        <DialogContent><Typography>Mark the application from {decision?.applicant.student?.name || "this student"} as {decision?.status}? This decision cannot be reopened here.</Typography>
          {applicantsError && <Alert severity="error" sx={{ mt: 2 }}>{applicantsError}</Alert>}
        </DialogContent>
        <DialogActions><Button disabled={busy} onClick={() => setDecision(null)}>Cancel</Button><Button variant="contained" disabled={busy} onClick={() => decision && void updateApplicant(decision.applicant.id, decision.status)}>{busy ? "Saving..." : "Confirm decision"}</Button></DialogActions>
      </Dialog>
    </Stack>
  );
}
