export const RECEIPT_REJECT_MSG =
  "Please upload a valid mobile payment receipt screenshot (JazzCash, EasyPaisa, or Bank transfer), not a regular photo.";

export async function validateReceiptImageFile(file: File): Promise<string | null> {
  if (!file || file.size === 0) {
    return "Please select a non-empty JPG, PNG, or WebP receipt screenshot.";
  }
  if (file.size > 5 * 1024 * 1024) {
    return "Screenshot must be 5 MiB or smaller.";
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const dims = await new Promise<{ width: number; height: number }>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
      img.onerror = () => reject(new Error("Invalid image"));
      img.src = objectUrl;
    });
    if (dims.width < 120 || dims.height < 120) {
      return "Receipt image is too small (minimum 120x120px). Please upload a clear full payment screenshot.";
    }
    const ratio = dims.width / Math.max(1, dims.height);
    if ((ratio >= 0.85 && ratio <= 1.18) || ratio > 6 || ratio < 0.16) {
      return RECEIPT_REJECT_MSG;
    }
    return null;
  } catch {
    return "Invalid or corrupted image file. Please upload a genuine JPG, PNG, or WebP receipt screenshot.";
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
