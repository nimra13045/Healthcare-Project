"use client";
import { useEffect, useState } from "react";
import { Alert, Button, Stack, TextField, Typography } from "@mui/material";
import { internshipsRequest } from "@/lib/internships-api";
type Participation = {
  status: string | null;
  actualStartDate: string | null;
  completionDate: string | null;
  startConfirmedAt: string | null;
  acknowledgedAt: string | null;
  completedAt: string | null;
  scheduledStartDate?: string | null;
  scheduledEndDate?: string | null;
};
export default function ParticipationPanel({
  applicationId,
  role,
  defaultStartDate,
}: {
  applicationId: string;
  role: "student" | "organization";
  defaultStartDate?: string | null;
}) {
  const [data, setData] = useState<Participation | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [date, setDate] = useState(defaultStartDate || ""),
    [retry, setRetry] = useState(0);
  const path = `/internships/applications/${applicationId}/participation`;
  useEffect(() => {
    const abort = new AbortController();
    setData(null);
    setError("");
    internshipsRequest<Participation>(path, { signal: abort.signal })
      .then((v) => {
        if (!abort.signal.aborted) {
          setData(v);
          if (role === "organization" && !v.status) {
            setDate((prev) => prev || defaultStartDate || v.scheduledStartDate || "");
          }
        }
      })
      .catch((e) => {
        if (!abort.signal.aborted) setError(e.message);
      });
    return () => abort.abort();
  }, [path, retry, role, defaultStartDate]);
  const action =
    role === "organization" && !data?.status
      ? "confirm-start"
      : role === "student" && data?.status === "Start Confirmed"
        ? "acknowledge-start"
        : role === "organization" && data?.status === "In Progress"
          ? "complete"
          : null;
  async function save() {
    if (!action || busy) return;
    setBusy(true);
    setError("");
    try {
      setData(
        await internshipsRequest<Participation>(path, {
          method: "PATCH",
          body: { action, ...(action === "acknowledge-start" ? {} : { date }) },
        }),
      );
      setDate("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Stack spacing={1} sx={{ mt: 2 }}>
      {error && (
        <Alert
          severity="error"
          action={
            <Button disabled={busy} onClick={() => setRetry((v) => v + 1)}>
              Refresh
            </Button>
          }
        >
          {error}
        </Alert>
      )}
      {!data && !error && <Typography>Loading participation…</Typography>}
      {data && (
        <>
          <Typography>
            Participation: {data.status || "Accepted — start not confirmed"}
          </Typography>
          {data.actualStartDate && (
            <Typography variant="body2">
              Actual start: {data.actualStartDate}
            </Typography>
          )}
          {data.completionDate && (
            <Typography variant="body2">
              Completion: {data.completionDate} (organization-confirmed; not
              independently verified)
            </Typography>
          )}
          {action && (
            <>
              {action !== "acknowledge-start" && (
                <TextField
                  type="date"
                  label={
                    action === "complete"
                      ? "Actual completion date"
                      : "Actual start date"
                  }
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  slotProps={{ inputLabel: { shrink: true } }}
                />
              )}
              <Button
                disabled={busy || (action !== "acknowledge-start" && !date)}
                onClick={() => void save()}
              >
                {busy
                  ? "Saving…"
                  : action === "confirm-start"
                    ? "Confirm actual start"
                    : action === "complete"
                      ? "Confirm participation completed"
                      : "I acknowledge this actual start date"}
              </Button>
            </>
          )}
        </>
      )}
    </Stack>
  );
}
