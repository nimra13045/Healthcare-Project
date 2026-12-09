import { BadRequestException } from '@nestjs/common';
import { requestObject } from '../security/validation.js';

export const CV_LIMIT = 5 * 1024 * 1024;
export type CvUpload = { buffer: Buffer; size: number; mimetype: string; originalname: string };
export function applicationInput(input: unknown) {
  const body = requestObject(input);
  const limits = { phone: 32, degree: 200, university: 200, semester: 80, motivation: 3000 };
  if (Object.keys(body).some(k => !Object.hasOwn(limits, k))) throw new BadRequestException('Unsupported application field.');
  const result: Record<keyof typeof limits, string> = { phone: '', degree: '', university: '', semester: '', motivation: '' };
  for (const key of Object.keys(limits) as (keyof typeof limits)[]) {
    const value = body[key] ?? '';
    if (typeof value !== 'string' || value.length > limits[key] || (key !== 'motivation' && !value.trim()) || Array.from(value).some(char => char.charCodeAt(0) < 32 && ![9, 10, 13].includes(char.charCodeAt(0))))
      throw new BadRequestException(`${key} is required and must be at most ${limits[key]} characters (motivation is optional).`);
    result[key] = value.trim();
  }
  if (!/^[+\d][\d ()-]{6,31}$/.test(result.phone)) throw new BadRequestException('phone must be a valid contact number.');
  return result;
}
export function validateCv(file?: CvUpload) {
  if (!file || !Buffer.isBuffer(file.buffer) || file.size !== file.buffer.length || file.size < 12 || file.size > CV_LIMIT)
    throw new BadRequestException('A PDF CV up to 5 MiB is required.');
  if (file.mimetype !== 'application/pdf' || !/\.pdf$/i.test(file.originalname) ||
      !/^%PDF-(1\.[0-7]|2\.0)\b/.test(file.buffer.subarray(0, 12).toString('ascii')) ||
      !/%%EOF\s*$/.test(file.buffer.subarray(-1024).toString('ascii')))
    throw new BadRequestException('CV must be a valid PDF file.');
  // Signature checks are only the first layer; private storage also requires qpdf + malware scanning.
}

// qpdf expands compressed object dictionaries before this check. Never inspect PDF bytes with a JS-only regex.
export function validatePdfObjects(json: string) {
  const parsed: unknown = JSON.parse(json);
  if (!parsed || typeof parsed !== 'object' || !Array.isArray((parsed as { qpdf?: unknown }).qpdf)) throw new Error('Invalid PDF inspection result.');
  const blocked = new Set(['/JavaScript', '/JS', '/AA', '/OpenAction', '/Launch', '/EmbeddedFiles', '/Filespec', '/RichMedia', '/XFA', '/AcroForm', '/Encrypt']);
  const pending: unknown[] = [parsed]; let visited = 0;
  while (pending.length) {
    if (++visited > 100000) throw new Error('PDF structure is too complex.');
    const value = pending.pop();
    if (typeof value === 'string' && blocked.has(value.replace(/#([0-9a-f]{2})/gi, (_, hex: string) => String.fromCharCode(parseInt(hex, 16))))) throw new Error('Active PDF content is unsupported.');
    if (value && typeof value === 'object') for (const [key, child] of Object.entries(value)) pending.push(key, child);
  }
}
