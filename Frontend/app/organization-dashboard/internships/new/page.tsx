"use client";

import { useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  internshipsRequest,
  type InternshipRecord,
} from "@/lib/internships-api";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Alert,
  Box,
  Button,
  Chip,
  Container,
  Divider,
  MenuItem,
  Paper,
  Stack,
  Step,
  StepLabel,
  Stepper,
  TextField,
  Typography,
} from "@mui/material";
import ArrowBackRounded from "@mui/icons-material/ArrowBackRounded";
import AccountProfile, {
  useAccountProfile,
} from "@/components/auth/AccountProfile";
import { pakistanToday } from "@/lib/appointment-utils";
import { WORK_ARRANGEMENTS, COMMITMENTS, internshipFieldErrors, internshipWorkFields, readInternshipSchedule } from "@/lib/internship-form";

const sections = [
  {
    title: "Basic information",
    description: "Help students understand the opportunity.",
    fields: [
      ["title", "Internship title"],
      ["department", "Department / field"],
      ["companyName", "Organization name"],
      ["location", "City / location"],
      ["type", "Work arrangement"],
      ["commitment", "Time commitment"],
    ],
  },
  {
    title: "The opportunity",
    description: "Describe meaningful work and learning outcomes.",
    fields: [
      ["description", "Overview"],
      ["responsibilities", "Responsibilities"],
    ],
  },
  {
    title: "Who can apply",
    description: "State clear, inclusive eligibility requirements.",
    fields: [
      ["eligibleDegree", "Eligible degree / field"],
      ["skills", "Required skills"],
      ["qualifications", "Qualifications"],
      ["semester", "Eligible semester / year"],
    ],
  },
  {
    title: "Logistics",
    description: "Set expectations before students apply.",
    fields: [
      ["duration", "Duration"],
      ["seats", "Number of seats"],
      ["startDate", "Start date"],
      ["endDate", "End date"],
      ["deadline", "Application deadline"],
      ["hours", "Hours / schedule"],
      ["feeMode", "Compensation & Fee Type"],
      ["feeAmountPkr", "Amount (PKR)"],
      ["paymentInstructions", "Payment / Account Instructions (Optional)"],
    ],
  },
  {
    title: "Benefits & application",
    description: "Explain what students will learn and how to apply.",
    fields: [
      ["benefits", "Benefits"],
      ["instructions", "Application instructions"],
    ],
  },
];
const feeModeChoices = [
  { value: "Free", label: "Unpaid (No Fee / No Stipend) — Free clinical placement; neither party pays" },
  { value: "Paid Stipend", label: "Stipend Provided (Organization Pays Student)" },
  { value: "Training Fee", label: "Training Fee Required (Student Pays Organization)" },
];
const choices: Record<string, string[]> = {
  type: WORK_ARRANGEMENTS,
  commitment: COMMITMENTS,
  feeMode: feeModeChoices.map((c) => c.value),
};
const multiline = new Set([
  "description",
  "responsibilities",
  "skills",
  "qualifications",
  "benefits",
  "instructions",
  "paymentInstructions",
]);
const required = new Set([
  "title",
  "department",
  "companyName",
  "location",
  "type",
  "description",
  "responsibilities",
  "eligibleDegree",
  "duration",
  "seats",
  "startDate",
  "endDate",
  "deadline",
  "hours",
  "feeMode",
]);
const labels = Object.fromEntries(sections.flatMap((s) => s.fields));

function InternshipComposer() {
  const account = useAccountProfile();
  const params = useSearchParams(),
    router = useRouter(),
    requestedId = params.get("id");
  const [saved, setSaved] = useState<InternshipRecord | null>(null),
    [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [apiError, setApiError] = useState(""),
    [notice, setNotice] = useState(""),
    [reload, setReload] = useState(0);
  const saving = useRef(false);
  const mapping: Record<string, string> = {
    type: "internshipType",
    skills: "requiredSkills",
    semester: "eligibleSemester",
    deadline: "applicationDeadline",
    instructions: "applicationInstructions",
  };
  useEffect(() => {
    const abort = new AbortController();
    setReady(false);
    setApiError("");
    (async () => {
      await internshipsRequest("/internships/capabilities", {
        public: true,
        signal: abort.signal,
      });
      if (requestedId) {
        const row = await internshipsRequest<InternshipRecord>(
          "/internships/mine/" + requestedId,
          { signal: abort.signal },
        );
        if (abort.signal.aborted) return;
        if (!["Draft", "Rejected"].includes(row.moderationStatus || ""))
          throw new Error("Only drafts and rejected postings can be edited.");
        setSaved(row);
        const data: Record<string, string> = {};
        for (const section of sections)
          for (const [key] of section.fields)
            data[key] = String(row[mapping[key] || key] ?? "");
        const resolvedFeeMode = String(
          row.feeMode || (row.stipendType === "Paid" ? "Paid Stipend" : "Free"),
        );
        const resolvedFeeAmount = String(
          row.feeAmountPkr || row.stipendAmount || "",
        );
        data.feeMode = resolvedFeeMode;
        data.feeAmountPkr = resolvedFeeAmount === "0" ? "" : resolvedFeeAmount;
        data.paymentInstructions = String(row.paymentInstructions ?? "");
        setValues({ ...data, ...readInternshipSchedule(data.hours) });
      }
      if (!abort.signal.aborted) setReady(true);
    })().catch((e) => {
      if (!abort.signal.aborted) setApiError(e.message);
    });
    return () => abort.abort();
    // The route identifies the saved draft; edits remain local until Save.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedId, reload]);
  async function persist(submit = false) {
    if (!ready || saving.current) return;
    if (!values.title?.trim()) {
      setErrors({ title: "Title is required to save a draft." });
      return;
    }
    const invalidFields = internshipFieldErrors(values);
    if (Object.keys(invalidFields).length) {
      setErrors(invalidFields);
      setPreview(false);
      return;
    }
    saving.current = true;
    setBusy(true);
    setApiError("");
    setNotice("");
    try {
      const body: Record<string, unknown> = {};
      for (const section of sections)
        for (const [key] of section.fields) {
          if (key === "commitment" || key === "feeMode" || key === "feeAmountPkr" || key === "paymentInstructions") continue;
          const v = values[key] || "";
          body[mapping[key] || key] = key === "seats"
            ? v.trim()
              ? Number(v)
              : null
            : v;
        }
      const feeMode = values.feeMode || "Free";
      const feeAmountNum = values.feeAmountPkr?.trim() ? Number(values.feeAmountPkr) : 0;
      body.feeMode = feeMode;
      body.feeAmountPkr = feeMode === "Free" ? 0 : feeAmountNum;
      body.paymentInstructions = feeMode === "Training Fee" ? (values.paymentInstructions || "").trim() : "";
      body.stipendType = feeMode === "Paid Stipend" ? "Paid" : "Unpaid";
      body.stipendAmount = feeMode === "Paid Stipend" && feeAmountNum > 0 ? feeAmountNum : null;
      Object.assign(body, internshipWorkFields(values));
      const row = await internshipsRequest<InternshipRecord>(
        saved ? "/internships/" + saved.id : "/internships",
        {
          method: saved ? "PATCH" : "POST",
          body: { ...body, ...(saved ? { revision: saved.revision } : {}) },
        },
      );
      setSaved(row);
      window.history.replaceState(
        null,
        "",
        "?id=" + encodeURIComponent(row.id),
      );
      setNotice("Draft saved.");
      if (submit) {
        const submitted = await internshipsRequest<InternshipRecord>(
          "/internships/" + row.id + "/submit",
          { method: "POST", body: { revision: row.revision } },
        );
        setSaved(submitted);
        setReady(false);
        setNotice(
          "Submitted for admin review. This internship is not public until approved.",
        );
        router.push("/organization-dashboard/internships");
      }
    } catch (e) {
      setApiError(
        e instanceof Error
          ? e.message
          : "Could not save. If the connection was interrupted, check My Internships before retrying a new draft.",
      );
    } finally {
      setBusy(false);
      saving.current = false;
    }
  }
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState(false);
  const update = (key: string, value: string) => {
    setValues((old) => ({
      ...old,
      [key]: value,
      ...(key === "feeMode" && value === "Free"
        ? { feeAmountPkr: "", paymentInstructions: "" }
        : key === "feeMode" && value === "Paid Stipend"
          ? { paymentInstructions: "" }
          : {}),
    }));
    setErrors((old) => ({ ...old, [key]: "" }));
  };
  function review() {
    const invalid: Record<string, string> = internshipFieldErrors(values);
    if (!choices.type.includes(values.type)) invalid.type = "Choose On-site, Remote or Hybrid.";
    required.forEach((key) => {
      if (!values[key]?.trim()) invalid[key] = `${labels[key]} is required.`;
    });
    for (const [key, value] of Object.entries(values))
      if (value.length > (multiline.has(key) ? 10000 : 200))
        invalid[key] = "Please shorten this field.";
    if (
      !/^\d+$/.test(values.seats || "") ||
      Number(values.seats) < 1 ||
      Number(values.seats) > 10000
    )
      invalid.seats = "Enter 1–10,000 seats.";
    if (values.deadline && values.deadline < pakistanToday())
      invalid.deadline = "Choose today or a future date.";
    if (values.startDate && values.startDate < pakistanToday())
      invalid.startDate = "Choose today or a future date.";
    if (
      values.deadline &&
      values.startDate &&
      values.deadline > values.startDate
    )
      invalid.deadline = "Deadline must be on or before the start date.";
    if (
      (values.feeMode === "Paid Stipend" || values.feeMode === "Training Fee") &&
      (!values.feeAmountPkr?.trim() ||
        !Number.isFinite(Number(values.feeAmountPkr)) ||
        Number(values.feeAmountPkr) <= 0)
    )
      invalid.feeAmountPkr =
        values.feeMode === "Paid Stipend"
          ? "Enter a positive monthly stipend amount in PKR."
          : "Enter a positive training fee amount in PKR.";
    if (values.endDate && values.startDate && values.endDate < values.startDate)
      invalid.endDate = "End date must not precede start date.";
    setErrors(invalid);
    if (!Object.keys(invalid).length) {
      setPreview(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }
  return (
    <Box
      sx={{
        minHeight: "100vh",
        bgcolor: "#F8FBFC",
        py: { xs: 3, md: 5 },
        color: "#15384B",
      }}
    >
      <Container maxWidth="md">
        <Button
          component={Link}
          href="/organization-dashboard"
          startIcon={<ArrowBackRounded />}
          sx={{ mb: 2, color: "#15384B" }}
        >
          Organization dashboard
        </Button>
        <Stack
          direction="row"
          sx={{
            justifyContent: "space-between",
            gap: 2,
            alignItems: "center",
            flexWrap: "wrap",
            mb: 2,
          }}
        >
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 800 }}>
              Create an internship
            </Typography>
            <Typography sx={{ mt: 1, color: "text.secondary" }}>
              Prepared by {account.name || "your organization account"}
            </Typography>
          </Box>
          <Chip
            label={
              saved
                ? saved.moderationStatus + " - saved record"
                : "Unsaved draft"
            }
            sx={{ bgcolor: "#E7F7F5", color: "#07998F", fontWeight: 700 }}
          />
        </Stack>
        <Alert severity="info" sx={{ mb: 3 }}>
          Save a draft at any time. Submission requires complete details and
          admin approval before public listing. Unsaved changes are lost when
          leaving.
        </Alert>
        {apiError && (
          <Alert
            severity="error"
            sx={{ mb: 2 }}
            action={
              <Button disabled={busy} onClick={() => setReload((n) => n + 1)}>
                Reload saved draft
              </Button>
            }
          >
            {apiError}
          </Alert>
        )}
        {notice && (
          <Alert severity="success" sx={{ mb: 2 }}>
            {notice}
          </Alert>
        )}
        <Button component={Link} href="/organization-dashboard/internships">
          My internships
        </Button>
        <Stepper activeStep={preview ? 1 : 0} alternativeLabel sx={{ mb: 4 }}>
          <Step>
            <StepLabel>Prepare opportunity</StepLabel>
          </Step>
          <Step>
            <StepLabel>Preview & submit</StepLabel>
          </Step>
        </Stepper>
        <Box
          component={motion.div}
          key={preview ? "preview" : "edit"}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
        >
          {Object.keys(errors).some((k) => errors[k]) && !preview && (
            <Alert severity="error" sx={{ mb: 2 }}>
              Please correct the marked fields before previewing.
            </Alert>
          )}
          <Box
            component="form"
            onSubmit={(e) => {
              e.preventDefault();
              review();
            }}
            noValidate
          >
            {sections.map((section, index) => (
              <Paper
                key={section.title}
                elevation={0}
                sx={{
                  p: { xs: 2.5, sm: 4 },
                  mb: 2.5,
                  borderRadius: 4,
                  border: "1px solid #E0EAEE",
                }}
              >
                <Typography
                  variant="overline"
                  sx={{ color: "#07998F", fontWeight: 800 }}
                >
                  Section {index + 1}
                </Typography>
                <Typography variant="h6" sx={{ fontWeight: 800 }}>
                  {section.title}
                </Typography>
                <Typography
                  variant="body2"
                  sx={{ color: "text.secondary", mb: 3 }}
                >
                  {section.description}
                </Typography>
                <Box
                  sx={{
                    display: "grid",
                    gridTemplateColumns: {
                      xs: "1fr",
                      sm: "repeat(2,minmax(0,1fr))",
                    },
                    gap: 2.5,
                  }}
                >
                  {section.fields
                    .filter(([key]) => {
                      if (key === "feeAmountPkr") {
                        return values.feeMode === "Paid Stipend" || values.feeMode === "Training Fee";
                      }
                      if (key === "paymentInstructions") {
                        return values.feeMode === "Training Fee";
                      }
                      return true;
                    })
                    .map(([key, label]) => {
                      const dynamicLabel =
                        key === "feeAmountPkr"
                          ? values.feeMode === "Training Fee"
                            ? "Internship / Training Fee (PKR)"
                            : "Monthly Stipend Amount (PKR)"
                          : label;
                      const dynamicHelper =
                        errors[key] ||
                        (key === "type"
                          ? "Where the internship takes place."
                          : key === "commitment"
                            ? "Optional. Saved with your working schedule."
                            : key === "feeMode"
                              ? values.feeMode === "Paid Stipend"
                                ? "Organization pays student a monthly stipend."
                                : values.feeMode === "Training Fee"
                                  ? "Student pays organization a training/registration fee."
                                  : "Free clinical placement; neither party pays."
                              : key === "feeAmountPkr"
                                ? values.feeMode === "Training Fee"
                                  ? "e.g., 5000 (PKR fee payable by student)"
                                  : "e.g., 15000 (PKR / month paid to student)"
                                : key === "paymentInstructions"
                                  ? "JazzCash / EasyPaisa / Bank account details for student fee submission."
                                  : undefined);
                      return (
                      <Box
                        key={key}
                        sx={{
                          minWidth: 0,
                          gridColumn: multiline.has(key) || key === "feeMode" ? "1 / -1" : undefined,
                        }}
                      >
                        {preview ? (
                          <>
                            <Typography
                              variant="caption"
                              sx={{ color: "text.secondary" }}
                            >
                              {dynamicLabel}
                            </Typography>
                            <Typography
                              sx={{
                                whiteSpace: "pre-wrap",
                                overflowWrap: "break-word",
                              }}
                            >
                              {key === "feeMode"
                                ? feeModeChoices.find((c) => c.value === values.feeMode)?.label || "Unpaid (No Fee / No Stipend)"
                                : values[key]?.trim() || "Not provided"}
                            </Typography>
                          </>
                        ) : (
                          <TextField
                            fullWidth
                            label={dynamicLabel}
                            value={values[key] || ""}
                            onChange={(e) => update(key, e.target.value)}
                            required={
                              required.has(key) ||
                              (key === "feeAmountPkr" &&
                                (values.feeMode === "Paid Stipend" || values.feeMode === "Training Fee"))
                            }
                            error={!!errors[key]}
                            helperText={dynamicHelper}
                            select={!!choices[key]}
                            type={
                              ["startDate", "endDate", "deadline"].includes(key)
                                ? "date"
                                : ["seats", "feeAmountPkr"].includes(key)
                                  ? "number"
                                  : "text"
                            }
                            multiline={multiline.has(key)}
                            minRows={multiline.has(key) ? 3 : undefined}
                            slotProps={{
                              inputLabel: [
                                "startDate",
                                "endDate",
                                "deadline",
                              ].includes(key)
                                ? { shrink: true }
                                : undefined,
                              htmlInput: {
                                maxLength: multiline.has(key) ? 10000 : 200,
                                ...([
                                  "startDate",
                                  "endDate",
                                  "deadline",
                                ].includes(key)
                                  ? { min: pakistanToday() }
                                  : {}),
                              },
                            }}
                            sx={{
                              "& .MuiOutlinedInput-root": { borderRadius: 2.5 },
                            }}
                          >
                            {key === "commitment" && <MenuItem value="">Not specified</MenuItem>}
                            {key === "feeMode"
                              ? feeModeChoices.map((choice) => (
                                  <MenuItem key={choice.value} value={choice.value}>
                                    {choice.label}
                                  </MenuItem>
                                ))
                              : choices[key]?.map((choice) => (
                                  <MenuItem key={choice} value={choice}>
                                    {choice}
                                  </MenuItem>
                                ))}
                          </TextField>
                        )}
                      </Box>
                      );
                    })}
                </Box>
              </Paper>
            ))}
            <Divider sx={{ my: 3 }} />
            <Stack
              direction={{ xs: "column", sm: "row" }}
              sx={{ justifyContent: "space-between", gap: 2 }}
            >
              <Button
                disabled={!ready || busy}
                onClick={() => void persist(false)}
                variant="outlined"
              >
                {busy ? "Saving..." : "Save Draft"}
              </Button>
              {preview ? (
                <Button onClick={() => setPreview(false)}>
                  Continue editing
                </Button>
              ) : (
                <Button component={Link} href="/organization-dashboard">
                  Cancel (discard preview)
                </Button>
              )}
              {preview ? (
                <Button
                  variant="contained"
                  disabled={!ready || busy}
                  onClick={() => void persist(true)}
                >
                  Submit for admin review
                </Button>
              ) : (
                <Button
                  type="submit"
                  variant="contained"
                  sx={{ bgcolor: "#07998F", borderRadius: 2.5, px: 4, py: 1.5 }}
                >
                  Preview internship
                </Button>
              )}
            </Stack>
          </Box>
        </Box>
      </Container>
    </Box>
  );
}
export default function CreateInternshipPage() {
  return (
    <AccountProfile>
      <Suspense fallback={<Typography>Loading draft...</Typography>}>
        <InternshipComposer />
      </Suspense>
    </AccountProfile>
  );
}
