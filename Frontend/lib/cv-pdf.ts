import { apiFetch } from "./auth-api";

export async function downloadFormattedCvPdf(options: {
  fileName: string;
  fullName?: string;
  headline?: string;
  contactLine?: string;
  formattedText: string;
}) {
  const res = await apiFetch(
    "/ai/generate-cv-pdf",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: options.fullName || "Healthcare Student",
        headline: options.headline || "",
        contactLine: options.contactLine || "",
        formattedText: options.formattedText,
      }),
    },
    60000,
  );
  if (!res.ok) {
    throw new Error("Could not generate PDF file.");
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(new Blob([blob], { type: "application/pdf" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = options.fileName.endsWith(".pdf") ? options.fileName : `${options.fileName}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
