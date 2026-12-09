"use client";
import { Box, Chip, Paper, Stack, Typography } from "@mui/material";

export type CompensationMode = "Free" | "Paid Stipend" | "Training Fee";

export type CompensationInput = {
  feeMode?: unknown;
  feeAmountPkr?: unknown;
  stipendType?: unknown;
  stipendAmount?: unknown;
  paymentInstructions?: unknown;
  [key: string]: unknown;
};

export function resolveCompensation(row: CompensationInput) {
  const rawMode = String(row.feeMode || "").trim();
  let mode: CompensationMode = "Free";
  if (rawMode === "Training Fee") {
    mode = "Training Fee";
  } else if (rawMode === "Paid Stipend" || (rawMode !== "Free" && String(row.stipendType || "") === "Paid")) {
    mode = "Paid Stipend";
  }
  const amount = Number(
    mode === "Paid Stipend"
      ? row.feeAmountPkr || row.stipendAmount || 0
      : row.feeAmountPkr || 0,
  );
  const paymentInstructions = String(row.paymentInstructions || "").trim();
  return { mode, amount: Number.isFinite(amount) && amount > 0 ? amount : 0, paymentInstructions };
}

export function CompensationBadge({
  row,
  size = "small",
}: {
  row: CompensationInput;
  size?: "small" | "medium";
}) {
  const { mode, amount } = resolveCompensation(row);
  const chipWrapSx = {
    maxWidth: "100%",
    height: "auto",
    "& .MuiChip-label": { whiteSpace: "normal", py: 0.6, display: "block" },
  };
  if (mode === "Paid Stipend") {
    return (
      <Chip
        size={size}
        label={amount > 0 ? `Stipend: PKR ${amount.toLocaleString()}/mo (Paid to Student)` : "Stipend Provided (Paid to Student)"}
        sx={{ ...chipWrapSx, bgcolor: "#DCFCE7", color: "#166534", fontWeight: 700, border: "1px solid #86EFAC" }}
      />
    );
  }
  if (mode === "Training Fee") {
    return (
      <Chip
        size={size}
        label={amount > 0 ? `Fee Required: PKR ${amount.toLocaleString()} (Payable by Student)` : "Training Fee Required (Payable by Student)"}
        sx={{ ...chipWrapSx, bgcolor: "#FEF3C7", color: "#92400E", fontWeight: 700, border: "1px solid #FCD34D" }}
      />
    );
  }
  return (
    <Chip
      size={size}
      label="Unpaid · Free Placement"
      sx={{ ...chipWrapSx, bgcolor: "#F0FDFA", color: "#0F766E", fontWeight: 700, border: "1px solid #99F6E4" }}
    />
  );
}

export function CompensationTermsCard({
  row,
}: {
  row: CompensationInput;
}) {
  const { mode, amount, paymentInstructions } = resolveCompensation(row);
  const borderColor = mode === "Paid Stipend" ? "#86EFAC" : mode === "Training Fee" ? "#FCD34D" : "#99F6E4";
  const bgcolor = mode === "Paid Stipend" ? "#F0FDF4" : mode === "Training Fee" ? "#FFFBEB" : "#F0FDFA";
  const titleColor = mode === "Paid Stipend" ? "#166534" : mode === "Training Fee" ? "#92400E" : "#0F766E";

  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3, borderColor, bgcolor }}>
      <Stack spacing={1.5} sx={{ alignItems: "flex-start" }}>
        <Box sx={{ width: "100%" }}>
          <Typography variant="subtitle1" sx={{ color: titleColor, fontWeight: 800 }}>
            Compensation &amp; Fee Terms
          </Typography>
          <Box sx={{ mt: 1 }}>
            <CompensationBadge row={row} />
          </Box>
          {mode === "Paid Stipend" ? (
            <>
              <Typography variant="body2" sx={{ color: "#15384B", mt: 0.5, fontWeight: 600 }}>
                Organization pays student: {amount > 0 ? `PKR ${amount.toLocaleString()} / month` : "Monthly stipend provided by the organization"}. No training fee is charged to the student.
              </Typography>
              <Typography variant="caption" sx={{ color: "#166534", display: "block", mt: 0.4 }}>
                اس انٹرن شپ میں ادارہ طالب علم کو ماہانہ وظیفہ (اسٹائپنڈ) ادا کرے گا۔ طالب علم سے کوئی فیس نہیں لی جائے گی۔
              </Typography>
            </>
          ) : mode === "Training Fee" ? (
            <>
              <Typography variant="body2" sx={{ color: "#15384B", mt: 0.5, fontWeight: 600 }}>
                Student pays organization: {amount > 0 ? `PKR ${amount.toLocaleString()} internship / training fee` : "Training fee required by the organization"}. No monthly stipend is paid.
              </Typography>
              <Typography variant="caption" sx={{ color: "#92400E", display: "block", mt: 0.4 }}>
                اس تربیتی پروگرام میں طالب علم کو ادارے کو مقررہ ٹریننگ فیس ادا کرنی ہوگی۔
              </Typography>
              {paymentInstructions && (
                <Typography variant="caption" sx={{ color: "#475569", display: "block", mt: 0.75, fontWeight: 600 }}>
                  Payment / Account Instructions: {paymentInstructions}
                </Typography>
              )}
            </>
          ) : (
            <>
              <Typography variant="body2" sx={{ color: "#15384B", mt: 0.5, fontWeight: 600 }}>
                Free clinical placement: Neither party pays. There is no training fee and no monthly stipend.
              </Typography>
              <Typography variant="caption" sx={{ color: "#0F766E", display: "block", mt: 0.4 }}>
                یہ مفت کلینیکل پلیسمنٹ ہے؛ نہ کوئی فیس لی جائے گی اور نہ ماہانہ وظیفہ دیا جائے گا۔
              </Typography>
            </>
          )}
        </Box>
      </Stack>
    </Paper>
  );
}
