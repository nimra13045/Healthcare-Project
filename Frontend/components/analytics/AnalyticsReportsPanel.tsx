"use client";

import { Box, Button, LinearProgress, Paper, Stack, Typography } from "@mui/material";
import DownloadRoundedIcon from "@mui/icons-material/DownloadRounded";
import PrintRoundedIcon from "@mui/icons-material/PrintRounded";
import InsightsRoundedIcon from "@mui/icons-material/InsightsRounded";

export type AnalyticsBarItem = {
  label: string;
  value: number;
  total: number;
  displayValue?: string;
  color?: string;
};

export type AnalyticsMetric = {
  label: string;
  value: string | number;
  sublabel?: string;
  color?: string;
};

function escapeCsvCell(v: string | number) {
  const s = String(v ?? "");
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function escapeHtml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export default function AnalyticsReportsPanel({
  title,
  subtitle,
  csvFileName,
  metrics,
  bars,
}: {
  title: string;
  subtitle: string;
  csvFileName: string;
  metrics: AnalyticsMetric[];
  bars: AnalyticsBarItem[];
}) {
  const handleExportCsv = () => {
    const rows = [
      ["Section", "Metric", "Value", "Detail"],
      ...metrics.map((m) => ["Summary", m.label, m.value, m.sublabel || ""]),
      ...bars.map((b) => [
        "Breakdown",
        b.label,
        b.displayValue || String(b.value),
        `${Math.round((b.value / Math.max(1, b.total)) * 100)}% of ${b.total}`,
      ]),
    ];
    const csv = rows.map((r) => r.map(escapeCsvCell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = csvFileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handlePrintPdf = () => {
    const win = window.open("", "_blank", "width=860,height=900");
    if (!win) {
      window.print();
      return;
    }
    const metricHtml = metrics
      .map(
        (m) => `<div style="border:1px solid #cbd5e1;border-radius:8px;padding:12px;">
          <div style="font-size:12px;color:#64748b;">${escapeHtml(m.label)}</div>
          <div style="font-size:20px;font-weight:800;color:#0f172a;margin-top:4px;">${escapeHtml(String(m.value))}</div>
          ${m.sublabel ? `<div style="font-size:11px;color:#64748b;margin-top:2px;">${escapeHtml(m.sublabel)}</div>` : ""}
        </div>`,
      )
      .join("");
    const barRows = bars
      .map((b) => {
        const pct = Math.min(100, Math.round((b.value / Math.max(1, b.total)) * 100));
        return `<tr>
          <td style="padding:8px;border:1px solid #cbd5e1;font-weight:600;">${escapeHtml(b.label)}</td>
          <td style="padding:8px;border:1px solid #cbd5e1;">${escapeHtml(b.displayValue || String(b.value))}</td>
          <td style="padding:8px;border:1px solid #cbd5e1;">${pct}%</td>
        </tr>`;
      })
      .join("");
    win.document.write(`<!doctype html>
<html>
<head>
  <title>${escapeHtml(title)} — MedBridge AI</title>
  <style>
    body { font-family: Arial, sans-serif; color: #0f172a; margin: 32px; line-height: 1.5; }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin: 18px 0; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; }
    th { background: #f1f5f9; text-align: left; padding: 8px; border: 1px solid #cbd5e1; }
  </style>
</head>
<body>
  <h2 style="color:#07998F;margin:0;">MedBridge AI — ${escapeHtml(title)}</h2>
  <p style="color:#475569;margin-top:4px;">${escapeHtml(subtitle)} · Generated ${new Date().toLocaleString()}</p>
  <div class="grid">${metricHtml}</div>
  <h3>Detailed Breakdown</h3>
  <table>
    <thead><tr><th>Category</th><th>Value</th><th>Share</th></tr></thead>
    <tbody>${barRows}</tbody>
  </table>
</body>
</html>`);
    win.document.close();
    win.focus();
    win.print();
  };

  return (
    <Stack spacing={3}>
      <Paper
        elevation={0}
        sx={{
          p: { xs: 2.5, md: 3 },
          borderRadius: 4,
          border: "1px solid #E5EEF0",
          bgcolor: "#FFFFFF",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 2,
        }}
      >
        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
          <Box
            sx={{
              width: 44,
              height: 44,
              borderRadius: 2.5,
              bgcolor: "#E8F7F5",
              color: "#07998F",
              display: "grid",
              placeItems: "center",
            }}
          >
            <InsightsRoundedIcon />
          </Box>
          <Box>
            <Typography sx={{ fontWeight: 800, fontSize: 18, color: "#15384B" }}>{title}</Typography>
            <Typography sx={{ fontSize: 13, color: "#64748B" }}>{subtitle}</Typography>
          </Box>
        </Stack>

        <Stack direction="row" spacing={1.2}>
          <Button
            size="small"
            variant="outlined"
            startIcon={<DownloadRoundedIcon />}
            onClick={handleExportCsv}
            sx={{ textTransform: "none", fontWeight: 700, borderRadius: 2 }}
          >
            Export CSV
          </Button>
          <Button
            size="small"
            variant="contained"
            startIcon={<PrintRoundedIcon />}
            onClick={handlePrintPdf}
            sx={{ bgcolor: "#07998F", textTransform: "none", fontWeight: 700, borderRadius: 2 }}
          >
            Print / Save PDF Report
          </Button>
        </Stack>
      </Paper>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", lg: "repeat(4, 1fr)" },
          gap: 2,
        }}
      >
        {metrics.map((m) => (
          <Paper
            key={m.label}
            elevation={0}
            sx={{ p: 2.5, borderRadius: 3.5, border: "1px solid #E5EEF0", bgcolor: "#FFFFFF" }}
          >
            <Typography sx={{ fontSize: 12.5, fontWeight: 600, color: "#64748B" }}>{m.label}</Typography>
            <Typography sx={{ fontSize: 24, fontWeight: 800, color: m.color || "#15384B", mt: 0.6 }}>
              {m.value}
            </Typography>
            {m.sublabel && (
              <Typography sx={{ fontSize: 12, color: "#94A3B8", mt: 0.4 }}>{m.sublabel}</Typography>
            )}
          </Paper>
        ))}
      </Box>

      <Paper
        elevation={0}
        sx={{ p: { xs: 2.5, md: 3 }, borderRadius: 4, border: "1px solid #E5EEF0", bgcolor: "#FFFFFF" }}
      >
        <Typography sx={{ fontWeight: 800, fontSize: 16, color: "#15384B", mb: 2.5 }}>
          Live Performance &amp; Distribution
        </Typography>
        <Stack spacing={2.2}>
          {bars.map((bar) => {
            const pct = Math.min(100, Math.max(0, Math.round((bar.value / Math.max(1, bar.total)) * 100)));
            return (
              <Box key={bar.label}>
                <Stack direction="row" sx={{ justifyContent: "space-between", mb: 0.6 }}>
                  <Typography sx={{ fontSize: 13.5, fontWeight: 600, color: "#1E293B" }}>
                    {bar.label}
                  </Typography>
                  <Typography sx={{ fontSize: 13.5, fontWeight: 700, color: "#0F766E" }}>
                    {bar.displayValue || bar.value} ({pct}%)
                  </Typography>
                </Stack>
                <LinearProgress
                  variant="determinate"
                  value={pct}
                  sx={{
                    height: 9,
                    borderRadius: 5,
                    bgcolor: "#F1F5F9",
                    "& .MuiLinearProgress-bar": {
                      borderRadius: 5,
                      bgcolor: bar.color || "#07998F",
                    },
                  }}
                />
              </Box>
            );
          })}
        </Stack>
      </Paper>
    </Stack>
  );
}
