import { BadRequestException, Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { DataSource } from 'typeorm';
import { GoogleGenAI } from '@google/genai';
import mammoth from 'mammoth';
import { PDFParse } from 'pdf-parse';
import PDFDocument from 'pdfkit';
import { availableSlots, BOOKING_TIMEZONE } from '../appointments/booking-policy.js';
import { PrivateCvStorage } from '../internships/private-cv.storage.js';

export interface AiSlotSuggestion {
  doctorId: string;
  doctorName: string;
  specialization: string | null;
  consultationFee: number | null;
  consultationTypes: string[];
  date: string;
  slotTime: string;
}

export interface AiAppointmentReply {
  reply: string;
  suggestions: AiSlotSuggestion[];
  fallbackUsed: boolean;
}

export interface CvMatchResult {
  internshipId: string;
  internshipTitle: string;
  companyName: string;
  matchScore: number;
  matchedSkills: string[];
  missingRequirements: string[];
  summary: string;
  disclaimer: string;
  fallbackUsed: boolean;
  domainMismatch?: string;
  rankedMatches?: Array<{
    internshipId: string;
    title: string;
    companyName: string;
    location: string;
    matchScore: number;
    matchedSkills: string[];
    missingKeywords: string[];
    domainMismatch?: string;
  }>;
}

export interface CvEnhanceResult {
  improvedSummary: string;
  bulletSuggestions: string[];
  formattingTips: string[];
  missingDetails: string[];
  enhancedDraft: string;
  disclaimer: string;
  fallbackUsed: boolean;
}

export const CV_MATCH_DISCLAIMER =
  'Advisory estimate only: this score reflects keyword and requirement alignment and is not a hiring guarantee.';

const CV_ENHANCE_DISCLAIMER =
  'Advisory wording & formatting suggestions only. Verify that all factual details, dates, and qualifications remain accurate.';

const STOP_WORDS = new Set([
  'about', 'ability', 'after', 'all', 'also', 'and', 'any', 'apply', 'are', 'assist',
  'available', 'based', 'been', 'being', 'build', 'candidate', 'center', 'clinic',
  'clinical', 'degree', 'develop', 'excellent', 'experience', 'experiences', 'field',
  'focused', 'for', 'from', 'full', 'gain', 'good', 'have', 'health', 'healthcare',
  'help', 'hospital', 'hybrid', 'intern', 'internship', 'internships', 'into', 'join',
  'knowledge', 'learn', 'learning', 'looking', 'months', 'more', 'must', 'need',
  'onsite', 'on-site', 'opportunity', 'our', 'part', 'polish', 'position', 'preferred',
  'program', 'real', 'regular', 'remote', 'required', 'responsible', 'role', 'seeking',
  'semester', 'skill', 'skills', 'strong', 'student', 'students', 'support', 'team',
  'that', 'the', 'their', 'this', 'time', 'understanding', 'using', 'weeks', 'will',
  'with', 'work', 'working', 'years', 'you', 'your',
]);

const DOMAIN_SKILL_PATTERNS: Array<[RegExp, string]> = [
  [/\bbscs\b|computer\s*science|بی\s*ایس\s*سی\s*ایس/i, 'BSCS / Computer Science'],
  [/software\s*engineering|سافٹ\s*ویئر/i, 'Software Engineering'],
  [/react\.?js|\breact\b|ری\s*ایکٹ/i, 'React.js'],
  [/next\.?js|nextjs/i, 'Next.js'],
  [/typescript/i, 'TypeScript'],
  [/javascript|\bjs\b/i, 'JavaScript'],
  [/python|پائتھن|پائیتھن/i, 'Python'],
  [/machine\s*learning|deep\s*learning|\bai\b|artificial\s*intelligence|اے\s*آئی/i, 'AI / Machine Learning'],
  [/frontend|front-end|فرنٹ\s*اینڈ/i, 'Frontend Development'],
  [/backend|back-end|بیک\s*اینڈ/i, 'Backend Development'],
  [/\bsql\b|postgres|mysql|database/i, 'SQL / Databases'],
  [/node\.?js|nestjs|express/i, 'Node.js'],
  [/\bhtml\b|\bcss\b|tailwind/i, 'HTML / CSS'],
  [/nursing|bs\s*nursing|bsn|نرسنگ/i, 'BS Nursing'],
  [/\bmbbs\b|medicine|house\s*job/i, 'MBBS / Medicine'],
  [/\bdpt\b|physiotherapy|physical\s*therapy|rehabilitation/i, 'DPT / Physiotherapy'],
  [/pharm-?d|pharm\.?d|pharmacy|pharmacology/i, 'Pharm-D / Pharmacy'],
  [/\bhnd\b|bs\s*hnd|human\s*nutrition|nutrition|dietetics|dietitian/i, 'Human Nutrition & Dietetics'],
  [/\bmlt\b|medical\s*lab(?:oratory)?\s*tech/i, 'MLT / Medical Laboratory Technology'],
  [/\bbds\b|dental\s*surgery|dentistry/i, 'BDS / Dental Surgery'],
  [/patient\s*triage|triage/i, 'Patient Triage'],
  [/vital\s*signs|vitals/i, 'Vital Signs Monitoring'],
  [/clinical\s*documentation|\bemr\b|\behr\b/i, 'Clinical Documentation / EMR'],
  [/\bbls\b|\bacls\b|\bcpr\b|first\s*aid/i, 'BLS / CPR'],
  [/ward\s*rotation|inpatient|outpatient|\bopd\b|\bicu\b/i, 'Ward Rotation / OPD'],
  [/\becg\b|phlebotomy|cannulation|injection/i, 'Clinical Procedures'],
  [/diet\s*plan|meal\s*plan|counseling/i, 'Nutritional Counseling'],
];

function expandDegreeSynonyms(text: string): string {
  let out = text || '';
  if (/\bhnd\b|bs\s*hnd/i.test(out)) out += ' Human Nutrition Dietetics clinical nutritionist';
  if (/\bdpt\b/i.test(out)) out += ' Physiotherapy Physical Therapy Rehabilitation';
  if (/\bbsn\b/i.test(out)) out += ' BS Nursing Clinical Healthcare';
  if (/\bmbbs\b/i.test(out)) out += ' Medicine Clinical Doctor House Job';
  if (/\bbds\b/i.test(out)) out += ' Dental Surgery Dentistry Clinical';
  if (/pharm-?d|pharm\.?d/i.test(out)) out += ' Pharmacy Pharmacology Clinical';
  if (/\bmlt\b/i.test(out)) out += ' Medical Laboratory Technology Clinical';
  if (/\bbscs\b/i.test(out)) out += ' Computer Science Software';
  return out;
}

function detectDomainProfile(text: string): { domain: 'tech' | 'medical' | 'general'; label: string } {
  const t = expandDegreeSynonyms(text || '');
  const isTech =
    /computer\s*science|\bbscs\b|\bbsit\b|\bbsse\b|software|developer|programming|python|react|next\.?js|typescript|javascript|machine\s*learning|data\s*science|artificial\s*intelligence|\bai\b|frontend|فرنٹ\s*اینڈ|ری\s*ایکٹ|پائتھن|اے\s*آئی|بی\s*ایس\s*سی\s*ایس|کمپیوٹر|سافٹ\s*ویئر|پروگرامنگ|ڈیولپر|ویب\s*سائٹ/i.test(
      t,
    );
  const isNursing = /\bnursing\b|\bbsn\b|نرسنگ/i.test(t);
  const isNutrition = /\bhnd\b|bs\s*hnd|nutrition|dietetics|dietitian/i.test(t);
  const isPhysio = /\bdpt\b|physio|physical\s*therapy|rehab/i.test(t);
  const isPharma = /pharm-?d|pharm\.?d|pharmacy|pharmacology/i.test(t);
  const isDental = /\bbds\b|dental\s*surgery|dentistry/i.test(t);
  const isLab = /\bmlt\b|medical\s*lab/i.test(t);
  const isMedical =
    !isTech &&
    (isNursing ||
      isNutrition ||
      isPhysio ||
      isPharma ||
      isDental ||
      isLab ||
      /mbbs|clinical|hospital|patient|ward|medical|allied\s*health|میڈیکل|ہسپتال|کلینیکل/i.test(t));

  if (isTech) return { domain: 'tech', label: 'Computer Science & AI' };
  if (isNursing) return { domain: 'medical', label: 'Nursing / Clinical Healthcare' };
  if (isNutrition) return { domain: 'medical', label: 'Human Nutrition & Dietetics' };
  if (isPhysio) return { domain: 'medical', label: 'Physiotherapy & Rehabilitation' };
  if (isPharma) return { domain: 'medical', label: 'Pharmacy & Pharmacology' };
  if (isDental) return { domain: 'medical', label: 'Dental Surgery & Clinical Care' };
  if (isLab) return { domain: 'medical', label: 'Medical Laboratory Technology (MLT)' };
  if (isMedical) return { domain: 'medical', label: 'Medical & Allied Healthcare' };
  return { domain: 'general', label: 'General Academic' };
}

function extractDomainSkills(text: string): string[] {
  const expanded = expandDegreeSynonyms(text);
  const found: string[] = [];
  for (const [pattern, label] of DOMAIN_SKILL_PATTERNS) {
    if (pattern.test(expanded) && !found.includes(label)) {
      found.push(label);
    }
  }
  return found;
}

function normalizeEnhancedDraft(draft: string): string {
  const lines = draft.split(/\r?\n/);
  const out: string[] = [];
  let prevHeading = '';
  let inHeader = true;
  for (const raw of lines) {
    const trimmed = raw.trim();
    const isHeading = /^[A-Z][A-Z0-9 &/\-]{3,55}$/.test(trimmed);
    if (isHeading) {
      inHeader = false;
      if (trimmed === prevHeading) continue;
      prevHeading = trimmed;
      out.push(trimmed);
      continue;
    }
    if (trimmed) {
      prevHeading = '';
      if (inHeader) {
        // Never wrap candidate name / email / phone header lines in bullet points
        out.push(trimmed.replace(/^[•\-*]\s+/, ''));
      } else {
        out.push(raw);
      }
    } else {
      out.push('');
    }
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function normalizePakistaniInstitutions(text?: string): string {
  if (!text) return '';
  return text
    .replace(/\bUniversity\s+of\s+West\s*law\b/gi, 'The University of Faisalabad')
    .replace(/\bWest\s*law\s+University\b/gi, 'The University of Faisalabad')
    .replace(/\bShaukat\s+Khanam\b/gi, 'Shaukat Khanum Memorial Cancer Hospital')
    .replace(/\bFatima\s+Mamorial\b/gi, 'Fatima Memorial Hospital');
}

function parseBilingualCvDetails(combined: string) {
  const gpaMatch = combined.match(/(\d(?:\.\d{1,2})?)\s*(?:gpa|cgpa|جی\s*پی\s*اے)/i) ||
    combined.match(/(?:gpa|cgpa|جی\s*پی\s*اے)\s*[:\-]?\s*(\d(?:\.\d{1,2})?)/i);
  const gpa = gpaMatch ? gpaMatch[1] : '';

  const semUrduMatch = combined.match(/(\d{1,2})\s*(?:واں|ویں|st|nd|rd|th)?\s*(?:سمسٹر|semester)/i);
  const semNum = semUrduMatch ? Number(semUrduMatch[1]) : 0;
  const semSuffix = semNum === 1 ? 'st' : semNum === 2 ? 'nd' : semNum === 3 ? 'rd' : 'th';
  const semester = semNum ? `${semNum}${semSuffix} Semester` : '';

  const degree = /بی\s*ایس\s*سی\s*ایس|\bbscs\b|bs\s*computer\s*science/i.test(combined)
    ? 'BS Computer Science (BSCS)'
    : /software\s*engineering/i.test(combined)
      ? 'BS Software Engineering'
      : /bs\s*nursing|\bbsn\b|نرسنگ/i.test(combined)
        ? 'BS Nursing'
        : /\bmbbs\b/i.test(combined)
          ? 'MBBS'
          : /\bdpt\b|physiotherapy/i.test(combined)
            ? 'Doctor of Physical Therapy (DPT)'
            : '';

  const projects: string[] = [];
  if (/portfolio|پورٹ\s*فولیو/i.test(combined)) {
    projects.push('Designed and built a responsive Personal Portfolio Website using modern frontend technologies.');
  }
  if (/tic[\s-]*tac[\s-]*toe|ٹک\s*ٹاک\s*ٹو/i.test(combined)) {
    projects.push('Developed an interactive Tic-Tac-Toe Game with game-state logic and responsive UI.');
  }
  if (/trained\s*ai|ai\s*model|ٹرینڈ\s*اے\s*آئی|اے\s*آئی\s*ماڈل/i.test(combined)) {
    projects.push('Built and trained an AI / Machine Learning model using Python.');
  }
  if (/react|ری\s*ایکٹ/i.test(combined) && !projects.some((p) => /react/i.test(p))) {
    projects.push('Built interactive Frontend Web Applications with React.js.');
  }

  return { gpa, semester, degree, projects };
}

const SYMPTOM_SPECIALTY_HINTS: Array<[RegExp, string[]]> = [
  [/heart|chest|cardio|bp|blood pressure|palpitation/i, ['cardio', 'heart']],
  [/skin|rash|acne|eczema|derma|hair/i, ['derma', 'skin']],
  [/child|kid|baby|pediatric|fever|infant/i, ['pediat', 'child']],
  [/tooth|teeth|dental|gum|jaw/i, ['dent']],
  [/eye|vision|blur|ophthalm/i, ['ophthalm', 'eye']],
  [/bone|joint|back|knee|physio|rehab|pain|muscle|dpt/i, ['ortho', 'physio', 'rehab']],
  [/mind|stress|anxiety|depress|sleep|psych/i, ['psych']],
  [/stomach|gut|digest|gastro|liver/i, ['gastro', 'internal', 'general']],
];

function extractTokens(text: string): string[] {
  const words = text.toLowerCase().match(/[a-z][a-z0-9+#.-]{2,}/g) || [];
  return [...new Set(words.filter((w) => !STOP_WORDS.has(w)))];
}

function safePdfText(buffer: Buffer): string {
  const raw = buffer.toString('latin1');
  const matches = raw.match(/\(([^()\\]{3,200})\)/g) || [];
  const extracted = matches
    .map((m) => m.slice(1, -1).replace(/[^\x20-\x7E]/g, ' ').trim())
    .filter((s) => /[a-zA-Z]{2,}/.test(s))
    .join(' ');
  return extracted.slice(0, 10000).trim();
}

function parseJsonBlock<T>(raw: string): T | null {
  const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

const ROMAN_URDU_DAY_MAP: Array<[RegExp, string]> = [
  [/\b(sunday|itwar|atwar)\b/i, 'Sunday'],
  [/\b(monday|pir|peer)\b/i, 'Monday'],
  [/\b(tuesday|mangal)\b/i, 'Tuesday'],
  [/\b(wednesday|budh)\b/i, 'Wednesday'],
  [/\b(thursday|jumeraat|jumerat)\b/i, 'Thursday'],
  [/\b(friday|jummah|jumma)\b/i, 'Friday'],
  [/\b(saturday|hafta)\b/i, 'Saturday'],
];

type LiveDoctorContext = {
  id: string;
  name: string;
  specialization: string | null;
  clinicName: string | null;
  city: string | null;
  consultationFee: number | null;
  consultationTypes: string[];
  experienceYears: number | null;
  isTopDoctor: boolean;
  averageRating: number | null;
  reviewCount: number;
  schedules: Array<{ dayOfWeek: string; startTime: string; endTime: string }>;
  openSlots7Days: Array<{ date: string; dayOfWeek: string; slots: string[] }>;
};

type LiveOrgContext = {
  id: string;
  name: string;
  city: string | null;
  organizationCategory: string | null;
  approvalStatus: 'approved' | 'pending' | 'rejected';
  internshipCount: number;
};

type LiveInternshipContext = {
  id: string;
  title: string;
  companyName: string;
  location: string;
  internshipType: string | null;
  stipendAmount: number | null;
  stipendType: string | null;
  applicationDeadline: string | null;
  department: string | null;
};

function formatDeadlineYmd(raw: unknown): string | null {
  if (!raw) return null;
  if (raw instanceof Date && Number.isFinite(raw.getTime())) {
    return raw.toISOString().slice(0, 10);
  }
  const s = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const parsed = new Date(s);
  return Number.isFinite(parsed.getTime()) ? parsed.toISOString().slice(0, 10) : s;
}

function readEnvFileValue(filePath: string, key: string): string | undefined {
  try {
    if (!fs.existsSync(filePath)) return undefined;
    const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && m[1] === key) {
        return m[2].replace(/^['"]|['"]$/g, '').trim() || undefined;
      }
    }
  } catch {
    return undefined;
  }
  return undefined;
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private readonly apiKey: string | undefined;
  private readonly ai: GoogleGenAI | undefined;
  private readonly preferredModel: string;

  constructor(
    private readonly db: DataSource,
    @Optional() private readonly cvStorage?: PrivateCvStorage,
  ) {
    const candidateFiles = [
      path.join(process.cwd(), '.temp', 'demo', 'backend', '.env'),
      path.join(process.cwd(), '.temp', 'demo', '.env'),
      path.join(process.cwd(), '.env'),
      path.join(process.cwd(), 'Backend', '.env'),
      path.resolve(process.cwd(), '..', '.env'),
    ];
    const key =
      process.env.GEMINI_API_KEY?.trim() ||
      candidateFiles.map((f) => readEnvFileValue(f, 'GEMINI_API_KEY')).find(Boolean);
    this.preferredModel =
      process.env.GEMINI_MODEL?.trim() ||
      candidateFiles.map((f) => readEnvFileValue(f, 'GEMINI_MODEL')).find(Boolean) ||
      'gemini-2.5-flash';
    if (key) {
      this.apiKey = key;
      this.ai = new GoogleGenAI({ apiKey: key });
    }
  }

  private async callGeminiRest(
    payload: {
      systemInstruction?: { parts: Array<{ text: string }> };
      contents: Array<{
        role: 'user' | 'model';
        parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }>;
      }>;
      generationConfig?: Record<string, unknown>;
    },
    timeoutMs = 18000,
  ): Promise<string> {
    if (!this.apiKey) throw new Error('Gemini API key unavailable');
    const models = [
      ...new Set([
        'gemini-3.5-flash-lite',
        'gemini-3-flash-preview',
        'gemini-3.5-flash',
        this.preferredModel,
        'gemini-2.5-flash',
        'gemini-flash-latest',
      ]),
    ];
    let lastError: unknown;
    for (let i = 0; i < models.length; i++) {
      const model = models[i];
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(this.apiKey)}`;
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(timeoutMs),
          body: JSON.stringify(payload),
        });
        const rawText = await res.text();
        if (!res.ok) {
          if ((res.status === 429 || res.status === 503) && i < models.length - 1) {
            this.logger.warn(`Gemini REST rate/capacity (${res.status}) on model=${model}; retrying next model...`);
            await new Promise((r) => setTimeout(r, 600));
          }
          throw new Error(`HTTP ${res.status}: ${rawText.slice(0, 260)}`);
        }
        const parsed = JSON.parse(rawText) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = parsed?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim();
        if (!text) throw new Error(`Empty Gemini (${model}) response`);
        return text;
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        this.logger.warn(`Gemini REST failed for model=${model}: ${msg}`);
      }
    }
    throw lastError instanceof Error ? lastError : new Error('All Gemini models failed');
  }

  private async generateWithTimeout(prompt: string, timeoutMs = 15000, jsonMode = false): Promise<string> {
    return this.callGeminiRest(
      {
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        ...(jsonMode ? { generationConfig: { responseMimeType: 'application/json', temperature: 0.35 } } : {}),
      },
      timeoutMs,
    );
  }

  private detectDay(query: string): string | null {
    for (const [re, day] of ROMAN_URDU_DAY_MAP) {
      if (re.test(query)) return day;
    }
    if (/\b(today|aaj)\b/i.test(query)) {
      const d = new Date().toLocaleDateString('en-US', { weekday: 'long', timeZone: BOOKING_TIMEZONE });
      return d;
    }
    if (/\b(tomorrow|kal)\b/i.test(query)) {
      const d = new Date(Date.now() + 86400000).toLocaleDateString('en-US', { weekday: 'long', timeZone: BOOKING_TIMEZONE });
      return d;
    }
    return null;
  }

  private scoreDoctor(query: string, doc: { name: string; specialization: string | null; city: string | null }): number {
    const q = query.toLowerCase();
    let score = 0;
    const spec = (doc.specialization || '').toLowerCase();
    const name = (doc.name || '').toLowerCase();
    const city = (doc.city || '').toLowerCase();
    if (spec && q.includes(spec)) score += 12;
    if (name) {
      if (q.includes(name)) score += 15;
      else {
        const parts = name.replace(/^dr\.?\s*/i, '').split(/\s+/).filter((p) => p.length >= 3);
        for (const p of parts) {
          if (q.includes(p)) score += 10;
        }
      }
    }
    if (city && q.includes(city)) score += 4;
    for (const [pattern, hints] of SYMPTOM_SPECIALTY_HINTS) {
      if (pattern.test(q) && hints.some((h) => spec.includes(h))) score += 8;
    }
    return score;
  }

  private async loadLivePlatformContext() {
    const doctorsRaw: Array<{
      id: string;
      name: string;
      specialization: string | null;
      clinicName: string | null;
      city: string | null;
      consultationFee: string | number | null;
      consultationTypes: string[] | null;
      experienceYears: number | null;
      isTopDoctor: boolean;
      isVerified: boolean;
      verificationRejectedAt: Date | null;
    }> = await this.db.query(`
      SELECT id, name, specialization, "clinicName", city, "consultationFee",
             "consultationTypes", "experienceYears", "isTopDoctor",
             "isVerified", "verificationRejectedAt"
      FROM public.users
      WHERE role = 'doctor' AND name IS NOT NULL AND btrim(name) <> ''
      ORDER BY "isTopDoctor" DESC, name ASC
    `);

    const verifiedRaw = doctorsRaw.filter((d) => d.isVerified && !d.verificationRejectedAt);
    const inactiveDoctors = doctorsRaw
      .filter((d) => !d.isVerified || !!d.verificationRejectedAt)
      .map((d) => ({
        name: d.name.trim(),
        specialization: d.specialization,
        status: d.verificationRejectedAt ? 'Rejected / Revoked' : 'Pending Verification (Not Active)',
      }));

    const verifiedIds = verifiedRaw.map((d) => d.id);
    const schedules: Array<{ doctorId: string; dayOfWeek: string; startTime: string; endTime: string; isAvailable: boolean }> =
      verifiedIds.length
        ? await this.db.query(
            `SELECT "doctorId", "dayOfWeek", "startTime", "endTime", "isAvailable"
             FROM public.doctor_schedules
             WHERE "doctorId" = ANY($1::uuid[]) AND "isAvailable" = true`,
            [verifiedIds],
          )
        : [];

    const occupiedRows: Array<{ doctorId: string; dateStr: string; slotTime: string }> =
      verifiedIds.length
        ? await this.db.query(
            `SELECT "doctorId", to_char("appointmentDate" AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS "dateStr", "slotTime"
             FROM public.appointments
             WHERE "doctorId" = ANY($1::uuid[])
               AND status <> 'Cancelled'
               AND "appointmentDate" >= (CURRENT_DATE - INTERVAL '1 day')`,
            [verifiedIds],
          )
        : [];

    const ratingMap = new Map<string, { avg: number | null; count: number }>();
    if (verifiedIds.length) {
      try {
        const revRows: Array<{ doctorId: string; avg: number; count: number }> = await this.db.query(
          `SELECT "doctorId", ROUND(AVG(rating)::numeric, 1)::float AS avg, COUNT(*)::int AS count
           FROM public.doctor_reviews
           WHERE "doctorId" = ANY($1::uuid[])
           GROUP BY "doctorId"`,
          [verifiedIds],
        );
        for (const r of revRows) ratingMap.set(r.doctorId, { avg: Number(r.avg), count: Number(r.count) });
      } catch {
        // doctor_reviews optional in unit test mocks
      }
    }

    const now = Date.now();
    const verifiedDoctors: LiveDoctorContext[] = verifiedRaw.map((doc) => {
      const docSchedules = schedules.filter((s) => s.doctorId === doc.id);
      const openSlots7Days: Array<{ date: string; dayOfWeek: string; slots: string[] }> = [];
      if (docSchedules.length) {
        for (let offset = 0; offset < 7; offset++) {
          const dt = new Date(now + offset * 86400000);
          const dateStr = dt.toLocaleDateString('en-CA', { timeZone: BOOKING_TIMEZONE });
          const dayOfWeek = dt.toLocaleDateString('en-US', { weekday: 'long', timeZone: BOOKING_TIMEZONE });
          const occupied = occupiedRows
            .filter((o) => o.doctorId === doc.id && o.dateStr === dateStr)
            .map((o) => o.slotTime);
          const slots = availableSlots(dateStr, docSchedules, occupied);
          if (slots.length) openSlots7Days.push({ date: dateStr, dayOfWeek, slots });
        }
      }
      const rev = ratingMap.get(doc.id);
      return {
        id: doc.id,
        name: doc.name.trim(),
        specialization: doc.specialization,
        clinicName: doc.clinicName,
        city: doc.city,
        consultationFee: doc.consultationFee == null ? null : Number(doc.consultationFee),
        consultationTypes: Array.isArray(doc.consultationTypes) ? doc.consultationTypes : [],
        experienceYears: doc.experienceYears,
        isTopDoctor: !!doc.isTopDoctor,
        averageRating: rev?.avg ?? null,
        reviewCount: rev?.count ?? 0,
        schedules: docSchedules.map((s) => ({ dayOfWeek: s.dayOfWeek, startTime: s.startTime, endTime: s.endTime })),
        openSlots7Days,
      };
    });

    const todayStr = new Date().toLocaleDateString('en-CA', { timeZone: BOOKING_TIMEZONE });
    let internships: LiveInternshipContext[] = [];
    try {
      const intRows: Array<any> = await this.db.query(
        `SELECT i.id, i.title, i."companyName", i.location, i."internshipType", i."stipendAmount",
                i."stipendType", i."applicationDeadline", i.department,
                COALESCE(NULLIF(btrim(o.name), ''), i."companyName") AS "orgName"
         FROM public.internships i
         LEFT JOIN public.users o ON o.id = i."organizationId"
         WHERE i."moderationStatus" = 'Approved' AND i."isActive" = true AND (i."applicationDeadline" IS NULL OR i."applicationDeadline" >= $1)
         ORDER BY i."createdAt" DESC
         LIMIT 50`,
        [todayStr],
      );
      internships = intRows.map((i) => ({
        id: i.id,
        title: i.title,
        companyName: i.orgName || i.companyName,
        location: i.location,
        internshipType: i.internshipType,
        stipendAmount: i.stipendAmount == null ? null : Number(i.stipendAmount),
        stipendType: i.stipendType,
        applicationDeadline: formatDeadlineYmd(i.applicationDeadline),
        department: i.department,
      }));
    } catch {
      internships = [];
    }

    let organizations: LiveOrgContext[] = [];
    try {
      const orgRows: Array<any> = await this.db.query(`
        SELECT u.id, COALESCE(NULLIF(btrim(u.name), ''), u.email) AS name, u.city,
               u."organizationCategory", u."isVerified", u."verificationRejectedAt",
               COUNT(i.id)::int AS "internshipCount"
        FROM public.users u
        LEFT JOIN public.internships i ON i."organizationId" = u.id AND i."moderationStatus" = 'Approved' AND i."isActive" = true
        WHERE u.role = 'organization'
        GROUP BY u.id
        ORDER BY name ASC
      `);
      organizations = orgRows.map((o) => ({
        id: o.id,
        name: o.name,
        city: o.city,
        organizationCategory: o.organizationCategory,
        approvalStatus: o.verificationRejectedAt ? 'rejected' : o.isVerified ? 'approved' : 'pending',
        internshipCount: Number(o.internshipCount || 0),
      }));
    } catch {
      organizations = [];
    }

    return { verifiedDoctors, inactiveDoctors, internships, organizations };
  }

  private extractNamedDoctorQuery(query: string): string | null {
    const m = query.match(/\bdr\.?\s+([a-z]{2,}(?:\s+[a-z]{2,})?)/i);
    if (!m) return null;
    const stopWords = new Set([
      'ka', 'ki', 'ke', 'ko', 'se', 'mein', 'me', 'kaun', 'kon', 'hain', 'hai', 'ho',
      'today', 'aaj', 'aj', 'kal', 'timing', 'timings', 'hours', 'schedule', 'fee', 'fees',
      'slot', 'solt', 'slots', 'appointment', 'apoinment', 'book', 'available',
    ]);
    const tokens = m[1]
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length >= 2 && !stopWords.has(t));
    return tokens.length ? tokens.join(' ') : null;
  }

  private isTimeOrDateQuery(query: string): boolean {
    return (
      /\b(what time|current time|kia time|kya time|time hua|waqt hua|kitna baja|kitne baje|today'?s date|kya date|kia date)\b/i.test(query) &&
      !/\b(doctor|dr\.|timing|timings|schedule|slot|appointment)\b/i.test(query)
    );
  }

  private isScheduleOnlyQuery(query: string): boolean {
    return /\b(timing|timings|hours|working hours|schedule|kab|waqt|available days)\b/i.test(query) &&
      !/\b(book|apoinment|appointment|reserve|slot\s+book)\b/i.test(query);
  }

  private isOrgInquiry(query: string): boolean {
    return /\b(hospital|organization|org|coordinate|partner|registered|affiliated|company)\b/i.test(query) &&
      !/\b(dr\.?\s+[a-z]{2,})\b/i.test(query);
  }

  private isEmergencyQuery(query: string): boolean {
    return /\b(chest pain|heart pain|pain in (?:my |the )?heart|dil mein dard|dil ka dard|seene mein dard|severe pain|difficulty breathing|can't breathe|cannot breathe|shortness of breath|saans|sans|bleeding|fainting|unconscious|heart attack|emergency|1122)\b/i.test(
      query,
    );
  }

  private isPlatformOrStudentQuery(query: string): boolean {
    const q = query.toLowerCase();
    const mentionsPlatform = /\b(student|students|internship|internships|stipend|intern|purpose|platform|MedBridge|how does|kya hai|kya karta|cv|resume|organization|organizations|review|reviews)\b/i.test(q);
    const explicitlyAsksDoctor = /\b(doctor|dr\.|cardiologist|pediatrician|dermatologist|dentist|orthopedic|slot|book appointment|appointment book)\b/i.test(q);
    return mentionsPlatform && !explicitlyAsksDoctor;
  }

  private detectRequestedSpecialty(query: string): string | null {
    const map: Array<[RegExp, string]> = [
      [/\b(pediatrician|pediatric|paediatric|child specialist|bachon)\b/i, 'Pediatrician'],
      [/\b(dermatologist|dermatology|skin|rash|acne)\b/i, 'Dermatologist'],
      [/\b(dentist|dental|tooth|teeth)\b/i, 'Dentist'],
      [/\b(cardiologist|cardiology|heart|cardio)\b/i, 'Cardiologist'],
      [/\b(orthopedic|ortho|bone|joint|physio|physiotherapist)\b/i, 'Orthopedic / Physiotherapy'],
      [/\b(psychiatrist|psychologist|mental|anxiety|depression)\b/i, 'Psychiatrist'],
      [/\b(gynecologist|gynae|gyne|women)\b/i, 'Gynecologist'],
      [/\b(ophthalmologist|eye specialist|vision)\b/i, 'Ophthalmologist'],
      [/\b(neurologist|neuro|brain|migraine)\b/i, 'Neurologist'],
    ];
    for (const [re, label] of map) {
      if (re.test(query)) return label;
    }
    return null;
  }

  private selectMatchingSuggestions(
    userQuery: string,
    verifiedDoctors: LiveDoctorContext[],
    inactiveDoctors: Array<{ name: string; specialization: string | null; status: string }>,
  ): AiSlotSuggestion[] {
    if (this.isEmergencyQuery(userQuery)) return [];
    if (this.isTimeOrDateQuery(userQuery)) return [];
    if (this.isPlatformOrStudentQuery(userQuery)) return [];
    const q = userQuery.toLowerCase();
    const isInternshipQuery = /\b(internship|internships|stipend|intern)\b/i.test(q) &&
      !/\b(doctor|dr\.|appointment|apoinment|slot|solt|book)\b/i.test(q);
    if (isInternshipQuery || this.isOrgInquiry(userQuery) || this.isScheduleOnlyQuery(userQuery)) return [];

    // Do not dump doctor booking cards for general greetings / unrelated questions
    const asksForCareOrSlot = /\b(doctor|dr\.|appointment|apoinment|slot|solt|book|consult|specialist|pain|fever|cough|rash|headache|stomach|cardiologist|pediatrician|dermatologist|dentist|orthopedic|earliest|available)\b/i.test(q);
    if (!asksForCareOrSlot) return [];

    // If user asked for a specific specialty that no verified doctor has, return [] (never mismatch!)
    const reqSpec = this.detectRequestedSpecialty(userQuery);
    if (reqSpec) {
      const hasSpecMatch = verifiedDoctors.some((d) => this.scoreDoctor(userQuery, d) > 0);
      if (!hasSpecMatch) return [];
    }

    // If user asked about a specific "Dr <name>" that doesn't match ANY verified doctor, return []
    const namedDoc = this.extractNamedDoctorQuery(userQuery);
    if (namedDoc) {
      const tokens = namedDoc.split(/\s+/).filter((p) => p.length >= 3);
      const matchesAnyVerified = verifiedDoctors.some((d) => {
        const dn = d.name.toLowerCase();
        return dn.includes(namedDoc) || tokens.some((t) => dn.includes(t));
      });
      if (!matchesAnyVerified) return [];
    }

    const matchesVerifiedName = verifiedDoctors.some((d) => {
      const parts = d.name.toLowerCase().replace(/^dr\.?\s*/i, '').split(/\s+/).filter((p) => p.length >= 3);
      return q.includes(d.name.toLowerCase()) || parts.some((p) => q.includes(p));
    });
    const mentionedInactive = !matchesVerifiedName && inactiveDoctors.some((d) => {
      const parts = d.name.toLowerCase().replace(/^dr\.?\s*/i, '').split(/\s+/).filter((p) => p.length >= 3);
      return parts.some((p) => q.includes(p));
    });
    if (mentionedInactive) return [];

    const requestedDay = this.detectDay(userQuery);
    const scored = verifiedDoctors.map((d) => ({ doc: d, score: this.scoreDoctor(userQuery, d) }));
    const hasSpecificMatch = scored.some((s) => s.score > 0);
    const ranked = (hasSpecificMatch ? scored.filter((s) => s.score > 0) : scored)
      .sort((a, b) => b.score - a.score || Number(b.doc.isTopDoctor) - Number(a.doc.isTopDoctor))
      .map((s) => s.doc);

    const suggestions: AiSlotSuggestion[] = [];
    for (const doc of ranked) {
      if (requestedDay) {
        const dayEntry = doc.openSlots7Days.find((d) => d.dayOfWeek.toLowerCase() === requestedDay.toLowerCase());
        if (!dayEntry || !dayEntry.slots.length) continue;
        suggestions.push({
          doctorId: doc.id,
          doctorName: doc.name,
          specialization: doc.specialization,
          consultationFee: doc.consultationFee,
          consultationTypes: doc.consultationTypes,
          date: dayEntry.date,
          slotTime: dayEntry.slots[0],
        });
      } else {
        const firstDay = doc.openSlots7Days[0];
        if (!firstDay || !firstDay.slots.length) continue;
        suggestions.push({
          doctorId: doc.id,
          doctorName: doc.name,
          specialization: doc.specialization,
          consultationFee: doc.consultationFee,
          consultationTypes: doc.consultationTypes,
          date: firstDay.date,
          slotTime: firstDay.slots[0],
        });
      }
      if (suggestions.length >= 3) break;
    }
    return suggestions;
  }

  private buildSmartFallbackReply(
    userQuery: string,
    ctx: {
      verifiedDoctors: LiveDoctorContext[];
      inactiveDoctors: Array<{ name: string; specialization: string | null; status: string }>;
      internships: LiveInternshipContext[];
      organizations: LiveOrgContext[];
      messages?: Array<{ role: 'user' | 'assistant'; text: string }>;
    },
    suggestions: AiSlotSuggestion[],
  ): string {
    if (this.isEmergencyQuery(userQuery)) {
      return 'If you or someone nearby is experiencing **chest pain, heart pain, difficulty breathing (saans lene mein takleef), severe bleeding, or fainting**, please seek **urgent emergency medical care immediately** — call **1122** or go to the nearest hospital emergency room right away. Do not wait for an online appointment.';
    }

    if (this.isTimeOrDateQuery(userQuery)) {
      const nowStr = new Intl.DateTimeFormat('en-US', {
        timeZone: BOOKING_TIMEZONE,
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }).format(new Date());
      return `Abhi Pakistan Standard Time ke mutabiq **${nowStr}** ho rahe hain.`;
    }

    const q = userQuery.toLowerCase();
    const requestedDay = this.detectDay(userQuery);
    const historyContextText = (ctx.messages || []).slice(-4).map((m) => m.text).join(' ');
    const findDocInText = (txt: string) =>
      ctx.verifiedDoctors.find((d) => {
        const lower = txt.toLowerCase();
        const parts = d.name.toLowerCase().replace(/^dr\.?\s*/i, '').split(/\s+/).filter((p) => p.length >= 3);
        return lower.includes(d.name.toLowerCase()) || parts.some((p) => lower.includes(p));
      });
    const matchedDoc = findDocInText(userQuery) || (/\b(unki|unke|unka|their|his|her|fee|fees|charges|timing)\b/i.test(q) ? findDocInText(historyContextText) : undefined);

    // Follow-up fee question
    if (matchedDoc && /\b(fee|fees|charges|kitni|price|cost)\b/i.test(q)) {
      return `**${matchedDoc.name}** (${matchedDoc.specialization || 'Verified Doctor'}) charges **PKR ${matchedDoc.consultationFee != null ? matchedDoc.consultationFee.toLocaleString() : 'Not specified'}** per consultation.`;
    }

    // Specialty mismatch guard (e.g., Pediatrician requested, none available)
    const reqSpec = this.detectRequestedSpecialty(userQuery);
    if (reqSpec && !ctx.verifiedDoctors.some((d) => this.scoreDoctor(userQuery, d) > 0)) {
      const availableSpecs = [...new Set(ctx.verifiedDoctors.map((d) => d.specialization).filter(Boolean))];
      return `We currently do not have a verified **${reqSpec}** registered on MedBridge AI.${availableSpecs.length ? ` Available verified specialties right now: **${availableSpecs.join(', ')}**.` : ''}`;
    }

    // 1. Named doctor explicitly asked ("who is Dr nimra") but not found
    const namedDoc = this.extractNamedDoctorQuery(userQuery);
    const inactiveMatch = !matchedDoc
      ? ctx.inactiveDoctors.find((d) => {
          const parts = d.name.toLowerCase().replace(/^dr\.?\s*/i, '').split(/\s+/).filter((p) => p.length >= 3);
          return parts.some((p) => q.includes(p));
        })
      : undefined;
    if (inactiveMatch) {
      return `Dr. ${inactiveMatch.name}${inactiveMatch.specialization ? ` (${inactiveMatch.specialization})` : ''} is currently **${inactiveMatch.status}** on MedBridge AI and is not available for booking right now.`;
    }
    if (namedDoc && !matchedDoc) {
      return `No verified doctor named **Dr. ${namedDoc.replace(/\b\w/g, (c) => c.toUpperCase())}** is currently registered on MedBridge AI. You can ask me to list our available verified specialists if you'd like.`;
    }

    // 2. Organization / Hospital inquiry
    if (this.isOrgInquiry(userQuery)) {
      const matchedOrg = ctx.organizations.find((o) => q.includes(o.name.toLowerCase())) ||
        ctx.internships.find((i) => q.includes(i.companyName.toLowerCase()));
      if (matchedOrg) {
        if ('approvalStatus' in matchedOrg) {
          return `Yes, **${matchedOrg.name}** (${matchedOrg.city || 'Pakistan'}) is registered on MedBridge AI (status: **${matchedOrg.approvalStatus}**) with **${matchedOrg.internshipCount}** active internship(s).`;
        }
        return `Yes, **${matchedOrg.companyName}** (${matchedOrg.location}) currently partners with MedBridge AI with an active **${matchedOrg.title}** opportunity.`;
      }
      const listedOrgs = [...new Set([...ctx.organizations.filter((o) => o.approvalStatus === 'approved').map((o) => o.name), ...ctx.internships.map((i) => i.companyName)])];
      return `No partnered hospital or organization matching your query was found in our live database.${listedOrgs.length ? ` Currently partnered organizations: **${listedOrgs.join(', ')}**.` : ''}`;
    }

    // 3. Internship / Student / Platform Purpose inquiry
    if (/\b(internship|internships|stipend|intern|student|students|cv|resume)\b/i.test(q)) {
      const studentGuide = 'On **MedBridge AI**, medical and allied-health students can browse verified hospital internships on the **Internships** page, apply with their CV, use the **AI CV Matcher & Enhancer** in the Student Dashboard, and rate partner organizations.';
      if (!ctx.internships.length) {
        return `${studentGuide}\n\nThere are currently **no open approved internships** listed in our live database. Please check the Internships page again soon.`;
      }
      const lines = ctx.internships.slice(0, 6).map((i, idx) => {
        const stipend = i.stipendAmount ? `PKR ${i.stipendAmount.toLocaleString()}` : i.stipendType || 'Unpaid';
        return `${idx + 1}. **${i.title}** at **${i.companyName}** (${i.location} · ${i.internshipType || 'On-site'}) — Stipend: ${stipend}, Deadline: ${i.applicationDeadline || 'Open'}`;
      });
      return `${studentGuide}\n\nHere are the currently active approved internships in our live database:\n\n${lines.join('\n')}`;
    }

    if (this.isPlatformOrStudentQuery(userQuery)) {
      return `**MedBridge AI** is an integrated healthcare & medical career platform:\n• **Patients:** Find verified doctors, check real-time weekly schedules and open slots, book Online or In-Clinic consultations with JazzCash/EasyPaisa/Bank Transfer or Pay at Clinic, and leave doctor reviews.\n• **Students:** Browse approved hospital internships, apply with a CV, use AI CV matching/enhancement tools, and rate organizations.\n• **Doctors & Hospitals:** Manage admin-verified profiles, weekly schedules, payout accounts, appointments, and student internships.`;
    }

    // 4. Specific doctor + working hours / day-of-week schedule inquiry
    if (matchedDoc && (requestedDay || this.isScheduleOnlyQuery(userQuery))) {
      const activeSummary = matchedDoc.schedules.length
        ? matchedDoc.schedules.map((s) => `${s.dayOfWeek}: ${s.startTime}–${s.endTime}`).join('\n• ')
        : 'No working hours set yet';
      if (requestedDay) {
        const daySched = matchedDoc.schedules.find((s) => s.dayOfWeek.toLowerCase() === requestedDay.toLowerCase());
        if (!daySched) {
          return `**${matchedDoc.name}** (${matchedDoc.specialization || 'Doctor'}) does **not** have working hours on **${requestedDay}**.\n\nSaved schedule:\n• ${activeSummary}`;
        }
        const openForDay = matchedDoc.openSlots7Days.find((d) => d.dayOfWeek.toLowerCase() === requestedDay.toLowerCase());
        return `**${matchedDoc.name}** is available on **${requestedDay}** from **${daySched.startTime} to ${daySched.endTime}**.${openForDay ? ` Earliest open slot: **${openForDay.date} at ${openForDay.slots[0]}**.` : ' All upcoming slots on that day are currently booked.'}`;
      }
      return `**${matchedDoc.name}** (${matchedDoc.specialization || 'Verified Doctor'}) exact saved working hours:\n• ${activeSummary}`;
    }

    if (!matchedDoc && this.isScheduleOnlyQuery(userQuery)) {
      const todayDayName = new Intl.DateTimeFormat('en-US', {
        timeZone: BOOKING_TIMEZONE,
        weekday: 'long',
      }).format(new Date());
      const lines = ctx.verifiedDoctors.map((d) => {
        const todaySched = d.schedules.find((s) => s.dayOfWeek.toLowerCase() === todayDayName.toLowerCase());
        return todaySched
          ? `• **${d.name}** (${d.specialization || 'Doctor'}): **${todaySched.startTime} – ${todaySched.endTime}** (${todayDayName})`
          : `• **${d.name}** (${d.specialization || 'Doctor'}): Off / No hours scheduled on ${todayDayName}`;
      });
      return lines.length
        ? `Today (**${todayDayName}**) verified doctor timings:\n\n${lines.join('\n')}`
        : 'No verified doctors are currently listed.';
    }

    if (matchedDoc && !suggestions.length) {
      const activeSummary = matchedDoc.schedules.length
        ? matchedDoc.schedules.map((s) => `${s.dayOfWeek} (${s.startTime}–${s.endTime})`).join(', ')
        : 'No working hours set yet';
      return `**${matchedDoc.name}** (${matchedDoc.specialization || 'Verified Doctor'}, Fee: PKR ${matchedDoc.consultationFee ?? 'N/A'}) currently has no open slots in the next 7 days. Saved schedule: ${activeSummary}.`;
    }

    if (!suggestions.length) {
      if (requestedDay) {
        return `No verified doctors currently have open slots on **${requestedDay}** in the next 7 days. Please browse Find a Doctor to see all weekly schedules.`;
      }
      return 'I could not find matching open appointment slots in the next 7 days. Please browse Find a Doctor to explore all verified specialists and schedules.';
    }

    const lines = suggestions.map((s, idx) => {
      const doc = ctx.verifiedDoctors.find((d) => d.id === s.doctorId);
      const spec = s.specialization ? ` (${s.specialization})` : '';
      const fee = s.consultationFee != null ? ` · PKR ${s.consultationFee.toLocaleString()}` : '';
      const rating = doc?.averageRating != null ? ` · ★ ${doc.averageRating} (${doc.reviewCount})` : '';
      return `${idx + 1}. **${s.doctorName}**${spec}${rating}${fee} — Next open slot: **${s.date} at ${s.slotTime}**`;
    });
    if (matchedDoc) {
      return `**${matchedDoc.name}** (${matchedDoc.specialization || 'Verified Doctor'}) has an open slot available for booking:\n\n${lines.join('\n')}\n\nClick **"Confirm & Book"** below to reserve your appointment.`;
    }
    return `Here are the matching verified doctors and real open slots from our database:\n\n${lines.join('\n')}\n\nClick **"Confirm & Book"** on your preferred option below to reserve.`;
  }

  private chatSessionsReady = false;

  private async ensureChatSessionsTable() {
    if (this.chatSessionsReady) return;
    await this.db.query(`
      CREATE TABLE IF NOT EXISTS public.ai_chat_sessions (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "userId" uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
        title varchar(200) NOT NULL DEFAULT 'New Chat',
        "messagesJson" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "updatedAt" timestamptz NOT NULL DEFAULT now()
      )
    `);
    this.chatSessionsReady = true;
  }

  async listChatSessions(userId: string) {
    await this.ensureChatSessionsTable();
    return this.db.query(
      `SELECT id, title, "messagesJson" AS messages, "updatedAt"
       FROM public.ai_chat_sessions
       WHERE "userId" = $1
       ORDER BY "updatedAt" DESC
       LIMIT 30`,
      [userId],
    );
  }

  async saveChatSession(
    userId: string,
    payload: { id?: string; title: string; messages: unknown[] },
  ) {
    await this.ensureChatSessionsTable();
    const cleanTitle = payload.title.trim().slice(0, 200) || 'New Chat';
    const cleanMessages = JSON.stringify(payload.messages.slice(-40));
    if (payload.id) {
      const [upserted] = await this.db.query(
        `INSERT INTO public.ai_chat_sessions (id, "userId", title, "messagesJson", "updatedAt")
         VALUES ($1::uuid, $2, $3, $4::jsonb, now())
         ON CONFLICT (id)
         DO UPDATE SET
           title = EXCLUDED.title,
           "messagesJson" = EXCLUDED."messagesJson",
           "updatedAt" = now()
         WHERE public.ai_chat_sessions."userId" = EXCLUDED."userId"
         RETURNING id, title, "messagesJson" AS messages, "updatedAt"`,
        [payload.id, userId, cleanTitle, cleanMessages],
      );
      if (upserted) return { ...upserted, session: upserted };
    }
    const [created] = await this.db.query(
      `INSERT INTO public.ai_chat_sessions ("userId", title, "messagesJson", "updatedAt")
       VALUES ($1, $2, $3::jsonb, now())
       RETURNING id, title, "messagesJson" AS messages, "updatedAt"`,
      [userId, cleanTitle, cleanMessages],
    );
    return { ...created, session: created };
  }

  async deleteChatSession(userId: string, id: string) {
    await this.ensureChatSessionsTable();
    await this.db.query(
      `DELETE FROM public.ai_chat_sessions WHERE id = $1 AND "userId" = $2`,
      [id, userId],
    );
    return { deleted: true, id };
  }

 async getAppointmentResponse(
    userQuery: string,
    messages: Array<{ role: 'user' | 'assistant'; text: string }> = [],
    image?: { base64: string; mimeType: string },
  ): Promise<AiAppointmentReply> {
    const ctx = await this.loadLivePlatformContext();
    const fallbackSuggestions = this.selectMatchingSuggestions(userQuery, ctx.verifiedDoctors, ctx.inactiveDoctors);

    if (!this.apiKey) {
      return {
        reply: this.buildSmartFallbackReply(userQuery, { ...ctx, messages }, fallbackSuggestions),
        suggestions: fallbackSuggestions,
        fallbackUsed: true,
      };
    }

    try {
      const nowKarachi = new Intl.DateTimeFormat('en-US', {
        timeZone: BOOKING_TIMEZONE,
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }).format(new Date());
      const slotLookup = new Map<string, AiSlotSuggestion>();

      const verifiedContext = ctx.verifiedDoctors.length
        ? ctx.verifiedDoctors
            .map((d) => {
              const sched = d.schedules.length
                ? d.schedules.map((s) => `${s.dayOfWeek} ${s.startTime}-${s.endTime}`).join(', ')
                : 'No working hours configured';
              const nextOpen = d.openSlots7Days.length
                ? d.openSlots7Days
                    .slice(0, 4)
                    .map((o) => {
                      const slotIds = o.slots.slice(0, 4).map((slotTime) => {
                        const slotId = `${d.id}::${o.date}::${slotTime}`;
                        slotLookup.set(slotId, {
                          doctorId: d.id,
                          doctorName: d.name,
                          specialization: d.specialization,
                          consultationFee: d.consultationFee,
                          consultationTypes: d.consultationTypes,
                          date: o.date,
                          slotTime,
                        });
                        return `${slotTime} (slotId: "${slotId}")`;
                      });
                      return `${o.date} (${o.dayOfWeek}): [${slotIds.join(', ')}]`;
                    })
                    .join('; ')
                : 'None in next 7 days';
              const rating = d.averageRating != null ? `${d.averageRating}/5 (${d.reviewCount} reviews)` : 'No reviews yet';
              return `- ${d.name} | Specialty: ${d.specialization || 'General'} | Clinic: ${d.clinicName || 'N/A'}, ${d.city || 'N/A'} | Fee: PKR ${d.consultationFee ?? 'N/A'} | Exp: ${d.experienceYears ?? 'N/A'} yrs | Rating: ${rating} | Weekly Schedule: ${sched} | Open Slots: ${nextOpen}`;
            })
            .join('\n')
        : 'None';

      const inactiveContext = ctx.inactiveDoctors.length
        ? ctx.inactiveDoctors.map((d) => `- ${d.name} (${d.specialization || 'Doctor'}): ${d.status}`).join('\n')
        : 'None';

      const orgContext = ctx.organizations.length
        ? ctx.organizations.map((o) => `- ${o.name} | City: ${o.city || 'N/A'} | Category: ${o.organizationCategory || 'N/A'} | Status: ${o.approvalStatus} | Active Internships: ${o.internshipCount}`).join('\n')
        : 'None';

      const internshipContext = ctx.internships.length
        ? ctx.internships
            .map((i) => `- ${i.title} at ${i.companyName} | Location: ${i.location} | Type: ${i.internshipType || 'N/A'} | Stipend: ${i.stipendAmount != null ? `PKR ${i.stipendAmount}` : i.stipendType || 'N/A'} | Deadline: ${i.applicationDeadline || 'N/A'}`)
            .join('\n')
        : 'None';

      const systemPrompt = [
        'You are MedBridge AI, a warm, natural, database-grounded assistant for the entire MedBridge AI platform.',
        `CURRENT PAKISTAN TIME (Asia/Karachi): ${nowKarachi}`,
        'PLATFORM KNOWLEDGE:',
        '- Patients can search verified doctors, check real-time weekly schedules (`doctor_schedules`) and open slots, book Online or In-Clinic consultations (completing visit mode & JazzCash/EasyPaisa/Bank Transfer TID or Pay at Clinic in the booking checkout), and submit verified reviews.',
        '- Medical & allied-health Students can browse approved internships on `/internships`, submit applications with their CV, use the Student Dashboard AI CV Matcher & AI CV Enhancer, bookmark opportunities, and rate partner organizations.',
        '- Verified Health Education Videos (`/health-education`): Doctors, Partner Organizations, and Admins publish medically curated YouTube health education videos with bilingual English/Urdu summaries for patients and students.',
        '- 24-Hour Verified Stories & Community Discussions (`/community`): Verified Doctors, Partner Organizations, and Admins publish 24-hour health awareness stories (text, photo, audio, video with direct CTAs) and pinned clinical discussion guides.',
        '- Doctors & Partner Organizations/Hospitals undergo admin verification, manage weekly working hours, consultation fees, payout accounts, appointments, and internships.',
        'STRICT RULES:',
        '- Respond naturally and conversationally in the user\'s language (English, Urdu, or Roman Urdu). Resolve pronouns like "Unki fee" or "unke slots" from conversation history.',
        '- ONLY use the real-time PostgreSQL facts provided below for doctors, hospitals, schedules, slots, fees, and internships. NEVER invent any entity.',
        '- When the user asks for the current time or date (e.g., "abi kia time hua ha"), answer naturally using CURRENT PAKISTAN TIME above and return "recommendedSlotIds": [].',
        '- When the user asks about today\'s timings (e.g., "today timing"), state today\'s exact schedule hours for verified doctors from LIVE VERIFIED DOCTORS even if slots are booked/closed.',
        '- When the user asks about platform purpose, student features, internships, or hospitals without requesting a doctor appointment, answer clearly and return "recommendedSlotIds": [].',
        '- EMERGENCY SAFETY FIRST: If the user reports acute chest/heart pain ("pain in my heart"), difficulty breathing (saans lene mein takleef), severe bleeding, or fainting, immediately advise calling 1122 or visiting the nearest ER, never prescribe medication, and return "recommendedSlotIds": [].',
        '- IMAGE ANALYSIS RULE: When an image is attached (such as a lab report, prescription, or photo), clearly explain what is visible in simple terms, never give a final diagnosis, advise consulting a verified specialist (recommending matching verified doctor slots if relevant), and apply the 1122/ER rule if urgent warning signs appear.',
        '- STRICT SPECIALTY ACCURACY: Never recommend a Cardiologist if the user asks for a Pediatrician, Dermatologist, Dentist, etc. If that specialty is not in LIVE VERIFIED DOCTORS, politely say so, mention available specialties, and return "recommendedSlotIds": [].',
        '- If asked about a doctor NOT in LIVE VERIFIED DOCTORS (e.g., "who is Dr nimra"), clearly state that no verified doctor by that name is registered and return "recommendedSlotIds": [].',
        '- If asked about an organization/hospital (e.g., "Fatima Memorial" or "Children Hospital"), check LIVE ORGANIZATIONS and LIVE ACTIVE INTERNSHIPS and use each internship\'s exact organization/company name without ever substituting another hospital name.',
        '- Return ONLY valid JSON: { "reply": string, "recommendedSlotIds": string[] }.',
        '- Use a warm, friendly, professional MedBridge AI tone in clean plain text. Do NOT wrap doctor names, clinic names, or words in raw markdown asterisks (** or *).',
        '- Only include 1 to 3 exact slotId strings from Open Slots below in "recommendedSlotIds" when the user wants to book or see available slots for a matching verified doctor.',
        '',
        'LIVE VERIFIED DOCTORS:',
        verifiedContext,
        '',
        'INACTIVE / UNVERIFIED DOCTORS (Do NOT recommend for booking):',
        inactiveContext,
        '',
        'LIVE ORGANIZATIONS / HOSPITALS:',
        orgContext,
        '',
        'LIVE ACTIVE INTERNSHIPS:',
        internshipContext,
      ].join('\n');

      type GeminiPart =
        | { text: string }
        | { inlineData: { mimeType: string; data: string } };

      const contents: Array<{ role: 'user' | 'model'; parts: GeminiPart[] }> = messages
        .slice(-10)
        .map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.text }],
        }));

      const currentParts: GeminiPart[] = [{ text: userQuery }];
      if (image?.base64 && image?.mimeType) {
        currentParts.push({
          inlineData: {
            mimeType: image.mimeType,
            data: image.base64,
          },
        });
      }
      contents.push({ role: 'user', parts: currentParts });

      const raw = await this.callGeminiRest({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: { temperature: 0.45, responseMimeType: 'application/json' },
      });

      const parsed = parseJsonBlock<{ reply?: string; recommendedSlotIds?: string[] }>(raw);
      if (!parsed || typeof parsed.reply !== 'string' || !parsed.reply.trim()) {
        throw new Error('Invalid Gemini JSON payload');
      }

      const suggestions: AiSlotSuggestion[] = [];
      if (Array.isArray(parsed.recommendedSlotIds) && !this.isEmergencyQuery(userQuery)) {
        for (const sid of parsed.recommendedSlotIds) {
          const found = typeof sid === 'string' ? slotLookup.get(sid.trim()) : undefined;
          if (found && !suggestions.some((s) => s.doctorId === found.doctorId && s.date === found.date && s.slotTime === found.slotTime)) {
            suggestions.push(found);
          }
          if (suggestions.length >= 3) break;
        }
      }

      const cleanReply = parsed.reply.trim().replace(/\*\*([^*]+)\*\*/g, '$1');
      return { reply: cleanReply, suggestions, fallbackUsed: false };
    } catch {
      const cleanFallback = this.buildSmartFallbackReply(userQuery, { ...ctx, messages }, fallbackSuggestions)
        .replace(/\*\*([^*]+)\*\*/g, '$1');
      return {
        reply: cleanFallback,
        suggestions: fallbackSuggestions,
        fallbackUsed: true,
      };
    }
  }

  async matchInternshipAndReviewCv(
    studentId: string,
    input: { internshipId: string; cvText?: string; applicationId?: string },
  ): Promise<CvMatchResult> {
    const [internship]: Array<{
      id: string;
      title: string;
      description: string;
      companyName: string;
      location: string;
      department: string | null;
      internshipType: string | null;
      eligibleDegree: string | null;
      eligibleSemester: string | null;
      moderationStatus: string;
      isActive: boolean;
    }> = await this.db.query(
      `SELECT id, title, description, "companyName", location, department, "internshipType",
              "eligibleDegree", "eligibleSemester", "moderationStatus", "isActive"
       FROM public.internships
       WHERE id = $1`,
      [input.internshipId],
    );
    if (!internship || internship.moderationStatus !== 'Approved' || !internship.isActive) {
      throw new NotFoundException('Open internship not found.');
    }

    let cvText = input.cvText?.trim() || '';
    if (!cvText && input.applicationId) {
      if (!this.cvStorage) {
        throw new BadRequestException('Private CV reading is unavailable; paste your CV text instead.');
      }
      const [file]: Array<{ storageKey: string; byteSize: number; sha256: string }> = await this.db.query(
        `SELECT f."storageKey", f."byteSize", f.sha256
         FROM public.applications a
         JOIN public.application_details d ON d."applicationId" = a.id
         JOIN public.private_files f ON f.id = d."cvFileId"
         WHERE a.id = $1 AND a."studentId" = $2 AND f."ownerId" = $2`,
        [input.applicationId, studentId],
      );
      if (!file) throw new NotFoundException('Saved CV not found for this application.');
      const pdfBuf = await this.cvStorage.read(file.storageKey, file.byteSize, file.sha256);
      cvText = safePdfText(pdfBuf);
      if (!cvText) {
        throw new BadRequestException('Could not extract readable text from the saved PDF. Please paste your CV text.');
      }
    }

    const reqText = [
      internship.title,
      internship.department || '',
      internship.internshipType || '',
      internship.eligibleDegree || '',
      internship.eligibleSemester || '',
      internship.description,
    ].join(' ');
    const candidateProfile = detectDomainProfile(cvText);
    const internshipProfile = detectDomainProfile(reqText);
    const domainAligned =
      candidateProfile.domain === internshipProfile.domain &&
      (candidateProfile.domain !== 'medical' || candidateProfile.label === internshipProfile.label);

    const reqDomainSkills = extractDomainSkills(reqText);
    const cvDomainSkills = extractDomainSkills(cvText);
    const reqTokens = reqDomainSkills.length ? reqDomainSkills : extractTokens(reqText);
    const cvLower = cvText.toLowerCase();
    const matchedSkills = reqTokens
      .filter((t) => cvDomainSkills.includes(t) || cvLower.includes(t.toLowerCase()))
      .slice(0, 12);
    const missingRequirements = reqTokens
      .filter((t) => !matchedSkills.includes(t))
      .slice(0, 10);
    const ratio = reqTokens.length ? matchedSkills.length / reqTokens.length : 0;
    const heuristicScore = domainAligned
      ? Math.min(98, Math.round(ratio * 100))
      : Math.min(25, Math.round(ratio * 40));

    const domainMismatch =
      heuristicScore < 40 && candidateProfile.label !== internshipProfile.label
        ? `Your background is in ${candidateProfile.label}, while this internship requires ${internshipProfile.label}.`
        : undefined;

    const heuristicSummary = domainMismatch
      ? `Field / Domain Mismatch: ${domainMismatch}`
      : matchedSkills.length
        ? `Your CV aligns with ${matchedSkills.length} domain qualification(s) for ${internship.title} at ${internship.companyName}.`
        : `Your CV currently shows limited domain qualification overlap with ${internship.title} at ${internship.companyName}. Highlight relevant degree coursework and domain-specific skills.`;

    if (!this.ai) {
      const ranked = await this.computeOpenInternshipMatches(cvText).catch(() => []);
      return {
        internshipId: internship.id,
        internshipTitle: internship.title,
        companyName: internship.companyName,
        matchScore: heuristicScore,
        matchedSkills,
        missingRequirements: domainMismatch ? [] : missingRequirements,
        summary: heuristicSummary,
        disclaimer: CV_MATCH_DISCLAIMER,
        fallbackUsed: true,
        domainMismatch,
        rankedMatches: ranked,
      };
    }

    try {
      const prompt = [
        'You are an objective internship CV matcher. Compare the student CV against the real internship posting below.',
        'STRICT RULES:',
        '- NEVER include generic filler or stop-words (such as on-site, learn, real, experiences, gain, polish, skills, intern, internship, apply, work, team, regular, responsible, focused, help) in matchedSkills or missingRequirements.',
        '- ONLY compare real domain qualifications, degrees, clinical procedures, or technical stacks (e.g., BSCS, React.js, Python, Machine Learning vs. BS Nursing, Human Nutrition & Dietetics, Patient Triage).',
        '- If the candidate field does not match the internship domain (score < 40), set domainMismatch to a clear 1-sentence explanation (e.g., "Your background is in Computer Science & AI, while this internship requires Nursing / Clinical Healthcare.") and keep missingRequirements focused strictly on domain credentials.',
        '- Return ONLY valid JSON with keys: matchScore (integer 0-100), matchedSkills (string[]), missingRequirements (string[]), domainMismatch (string or empty), summary (string).',
        '- Do NOT invent qualifications or promise hiring.',
        `Internship: ${internship.title} at ${internship.companyName} (${internship.location})`,
        `Department: ${internship.department || 'N/A'} | Type: ${internship.internshipType || 'N/A'} | Eligible Degree: ${internship.eligibleDegree || 'N/A'} | Eligible Semester: ${internship.eligibleSemester || 'N/A'}`,
        `Description: ${internship.description}`,
        `Student CV:\n${cvText}`,
      ].join('\n');
      const raw = await this.generateWithTimeout(prompt);
      const parsed = parseJsonBlock<{
        matchScore?: number;
        matchedSkills?: string[];
        missingRequirements?: string[];
        domainMismatch?: string;
        summary?: string;
      }>(raw);
      if (!parsed || typeof parsed.summary !== 'string') throw new Error('Invalid AI JSON');
      const score = Number.isFinite(parsed.matchScore)
        ? Math.max(0, Math.min(100, Math.round(parsed.matchScore!)))
        : heuristicScore;
      const cleanList = (arr?: string[]) =>
        (Array.isArray(arr) ? arr : [])
          .map((s) => String(s).trim())
          .filter((s) => s && !STOP_WORDS.has(s.toLowerCase()));
      const ranked = await this.computeOpenInternshipMatches(cvText);
      const resolvedMismatch =
        parsed.domainMismatch?.trim() || (score < 40 ? domainMismatch : undefined);
      return {
        internshipId: internship.id,
        internshipTitle: internship.title,
        companyName: internship.companyName,
        matchScore: score,
        matchedSkills: cleanList(parsed.matchedSkills).slice(0, 12),
        missingRequirements: cleanList(parsed.missingRequirements).slice(0, 10),
        summary: parsed.summary.trim(),
        disclaimer: CV_MATCH_DISCLAIMER,
        fallbackUsed: false,
        domainMismatch: resolvedMismatch,
        rankedMatches: ranked,
      };
    } catch {
      const ranked = await this.computeOpenInternshipMatches(cvText).catch(() => []);
      return {
        internshipId: internship.id,
        internshipTitle: internship.title,
        companyName: internship.companyName,
        matchScore: heuristicScore,
        matchedSkills,
        missingRequirements: domainMismatch ? [] : missingRequirements,
        summary: heuristicSummary,
        disclaimer: CV_MATCH_DISCLAIMER,
        fallbackUsed: true,
        domainMismatch,
        rankedMatches: ranked,
      };
    }
  }

  private async computeOpenInternshipMatches(cvText: string) {
    const openInternships: Array<{
      id: string;
      title: string;
      companyName: string;
      orgName?: string | null;
      location: string;
      description: string;
      requiredSkills: string | null;
      eligibleDegree: string | null;
    }> = await this.db.query(
      `SELECT i.id, i.title, i."companyName",
              COALESCE(NULLIF(btrim(o.name), ''), i."companyName") AS "orgName",
              i.location, i.description, i."requiredSkills", i."eligibleDegree"
       FROM public.internships i
       LEFT JOIN public.users o ON o.id = i."organizationId"
       WHERE i."moderationStatus" = 'Approved' AND i."isActive" = true
       ORDER BY i."createdAt" DESC
       LIMIT 20`,
    );
    const expandedCv = expandDegreeSynonyms(cvText);
    const cvLower = expandedCv.toLowerCase();
    const candidateProfile = detectDomainProfile(cvText);
    const cvDomainSkills = extractDomainSkills(cvText);

    return openInternships
      .map((intr) => {
        const reqText = `${intr.title} ${intr.requiredSkills || ''} ${intr.eligibleDegree || ''} ${intr.description || ''}`;
        const internshipProfile = detectDomainProfile(reqText);
        const domainSkills = extractDomainSkills(reqText);
        const tokens = domainSkills.length ? domainSkills : extractTokens(reqText);
        const unique = Array.from(new Set(tokens)).slice(0, 14);
        const matched = unique.filter(
          (w) => cvDomainSkills.includes(w) || cvLower.includes(w.toLowerCase()),
        );
        const missing = unique.filter((w) => !matched.includes(w)).slice(0, 5);
        const domainAligned =
          candidateProfile.domain === internshipProfile.domain &&
          (candidateProfile.domain !== 'medical' || candidateProfile.label === internshipProfile.label);
        const rawRatio = unique.length ? matched.length / unique.length : 0;
        const score = domainAligned
          ? Math.max(72, Math.min(98, Math.round(rawRatio * 100)))
          : Math.min(25, Math.round(rawRatio * 40));
        const domainMismatch =
          score < 40 && candidateProfile.label !== internshipProfile.label
            ? `Your background is in ${candidateProfile.label}, while this internship requires ${internshipProfile.label}.`
            : undefined;
        return {
          internshipId: intr.id,
          title: intr.title,
          companyName: intr.orgName || intr.companyName,
          location: intr.location,
          matchScore: score,
          matchedSkills: matched.slice(0, 6),
          missingKeywords: domainMismatch ? [] : missing,
          domainMismatch,
        };
      })
      .sort((a, b) => b.matchScore - a.matchScore);
  }

  async enhanceCv(input: { cvText: string; targetRole?: string; additionalDetails?: string }): Promise<CvEnhanceResult> {
    const combinedCv = input.additionalDetails?.trim()
      ? `${input.cvText.trim()}\n\nADDITIONAL CANDIDATE DETAILS:\n${input.additionalDetails.trim()}`
      : input.cvText.trim();
    const domainProfile = detectDomainProfile(`${combinedCv} ${input.targetRole || ''}`);
    const isTech = domainProfile.domain === 'tech';
    const isMedical = domainProfile.domain === 'medical';

    const lines = combinedCv
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const roleLabel = input.targetRole ? ` for ${input.targetRole}` : '';
    const fallbackSummary = `Structured your ${domainProfile.label} CV${roleLabel} into clear, action-oriented sections while preserving all original facts.`;

    // Intelligently extract metadata (GPA, GitHub, email, phone, languages) so it never leaks into project bullets
    const gpaMatch = combinedCv.match(/(?:cgpa|gpa|جی\s*پی\s*اے)\s*[:\-]?\s*(\d(?:\.\d{1,2})?)/i) ||
      combinedCv.match(/\b([23]\.\d{1,2}|4\.0{1,2})\b/);
    const extractedGpa = gpaMatch ? `${gpaMatch[1]} / 4.0` : '';
    const githubRaw = combinedCv.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/([a-zA-Z0-9_-]+)/i) ||
      combinedCv.match(/\b([a-zA-Z0-9_-]+)github\.com\b/i);
    const githubUrl = githubRaw ? `github.com/${githubRaw[1]}` : '';
    const emailMatch = combinedCv.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
    const langLine = lines.find((l) => /^(?:english|urdu|punjabi|arabic)(?:\s*,\s*(?:english|urdu|punjabi|arabic))+$/i.test(l));

    const isMetadataLine = (l: string) => {
      const clean = l.replace(/^[•\-*]\s*/, '').trim();
      if (/^[A-Z][A-Z0-9 &/\-]{3,50}$/.test(clean)) return true;
      if (/^ADDITIONAL CANDIDATE DETAILS:?$/i.test(clean)) return true;
      if (/^\d(?:\.\d{1,2})?$/.test(clean)) return true;
      if (/^(?:cgpa|gpa)\s*[:\-]?\s*\d(?:\.\d{1,2})?$/i.test(clean)) return true;
      if (/github\.com/i.test(clean) && clean.length < 60) return true;
      if (langLine && clean === langLine) return true;
      if (emailMatch && clean === emailMatch[0]) return true;
      if (/^(?:bs\s+computer\s+science|bs\s+nursing|mbbs|dpt).*program$/i.test(clean)) return true;
      if (/CGPA:|Semester/i.test(clean) && clean.length < 80) return true;
      if (/^Relevant Technical Coursework/i.test(clean)) return true;
      return false;
    };

    // Parse section-aware lines from the input CV so summary/education/skills don't leak into projects
    let currentSec = 'HEADER';
    const secMap: Record<string, string[]> = { HEADER: [], SUMMARY: [], EDUCATION: [], PROJECTS: [], SKILLS: [], CERTS: [], OTHER: [] };
    for (const rawL of lines) {
      const clean = rawL.trim();
      if (/^PROFESSIONAL (?:CAREER )?SUMMARY$/i.test(clean)) { currentSec = 'SUMMARY'; continue; }
      if (/^EDUCATION/i.test(clean)) { currentSec = 'EDUCATION'; continue; }
      if (/^(?:PROJECTS|TECHNICAL & ACADEMIC PROJECTS|CLINICAL ROTATIONS|EXPERIENCE)/i.test(clean)) { currentSec = 'PROJECTS'; continue; }
      if (/^(?:TECHNICAL SKILLS|CORE CLINICAL|CORE SKILLS|SKILLS)/i.test(clean)) { currentSec = 'SKILLS'; continue; }
      if (/^(?:COURSES|CERTIFICATIONS)/i.test(clean)) { currentSec = 'CERTS'; continue; }
      if (/^LANGUAGES$/i.test(clean)) { currentSec = 'OTHER'; continue; }
      if (/^ADDITIONAL CANDIDATE DETAILS:?$/i.test(clean)) { currentSec = 'OTHER'; continue; }
      if (!isMetadataLine(clean)) {
        secMap[currentSec]?.push(clean);
      }
    }

    const candidateName = (secMap.HEADER[0] || 'Candidate').replace(/^[•\-*]\s+/, '');
    const contactParts = [emailMatch?.[0], githubUrl].filter(Boolean);
    const headerLines = [
      candidateName,
      ...(contactParts.length ? [contactParts.join(' · ')] : []),
    ];
    const projectSource = secMap.PROJECTS.length ? secMap.PROJECTS : secMap.OTHER;
    const bodyLines = projectSource
      .slice(0, 12)
      .map((l) => `- ${l.replace(/^[•\-*]\s*/, '')}`);
    const fallbackBullets = bodyLines.slice(0, 5).map((line) => `• ${line.replace(/^[•\-*]\s*/, '')}`);
    const fallbackTips = [
      `Group content under clean single headings: Header, Professional Summary, Education, ${isTech ? 'Projects & Technical Experience' : isMedical ? 'Clinical Rotations & Experience' : 'Experience'}, and Skills.`,
      'Start each project or experience bullet with a strong action verb and measurable outcome.',
      'Place GPA under Education and GitHub/Contact links in the Header—never as project bullets.',
    ];
    const fallbackMissing = isTech
      ? [
          'GitHub repository links or live deployed project URLs',
          'Current CGPA / academic standing and expected graduation year',
          'Relevant technical certifications or hackathon achievements',
        ]
      : isMedical
        ? [
            'Total clinical rotation hours and hospital department names',
            'Current CGPA / academic standing and expected graduation year',
            'Certifications such as BLS, ACLS, CPR, or PMDC/PNC registration',
          ]
        : [
            'Current CGPA / academic standing and expected graduation year',
            'Quantifiable outcomes or metrics from projects/internships',
            'Relevant certifications or coursework',
          ];

    const eduLine = [
      isTech ? 'BS Computer Science (BSCS)' : isMedical ? domainProfile.label : 'Undergraduate Degree Program',
      extractedGpa ? `CGPA: ${extractedGpa}` : '',
    ]
      .filter(Boolean)
      .join(' | ');

    const fallbackDraft = normalizeEnhancedDraft(
      [
        ...headerLines,
        '',
        'PROFESSIONAL SUMMARY',
        isTech
          ? `Motivated ${domainProfile.label} candidate${roleLabel}${extractedGpa ? ` (${extractedGpa} CGPA)` : ''} with hands-on software engineering and AI project experience.`
          : isMedical
            ? `Dedicated ${domainProfile.label} candidate${roleLabel}${extractedGpa ? ` (${extractedGpa} CGPA)` : ''} with structured clinical training and patient-care readiness.`
            : `Motivated candidate${roleLabel} with strong academic foundation and practical project experience.`,
        '',
        'EDUCATION',
        eduLine,
        '',
        isTech ? 'PROJECTS & TECHNICAL EXPERIENCE' : isMedical ? 'CLINICAL ROTATIONS & EXPERIENCE' : 'EXPERIENCE & PROJECTS',
        ...(bodyLines.length ? bodyLines : ['- Highlight key projects, coursework, and technical/practical achievements.']),
        '',
        'LANGUAGES',
        langLine || 'English, Urdu',
      ].join('\n'),
    );

    try {
      const prompt = [
        `You are an executive resume editor specializing in ${domainProfile.label}.`,
        'STRICT RULES:',
        `- Preserve the candidate's true domain (${domainProfile.label}). NEVER rewrite a Computer Science, Software, or AI CV into a "Health Sciences" or medical resume.`,
        '- Elevate every project, rotation, and skill into rich, quantified, ATS-ready prose with strong action verbs.',
        '- Intelligently categorize all candidate details AND additionalDetails:',
        '  * Place GPA / CGPA (e.g., "3.7" -> "CGPA: 3.7 / 4.0") inside the EDUCATION section—NEVER as a project bullet.',
        '  * Place GitHub/LinkedIn/Email/Phone (e.g., "nimra4075github.com" -> "github.com/nimra4075") inside the top HEADER / CONTACT line—NEVER as a project bullet and NEVER wrapped in "-" bullets.',
        '  * Place Languages (e.g., "English, Urdu") inside the LANGUAGES section—NEVER as a project bullet.',
        '- NEVER duplicate section headers (e.g. never output PROFESSIONAL SUMMARY twice).',
        '- NEVER leave blank placeholders like [Insert X here] or [Add dates] in enhancedDraft.',
        '- STRICTLY preserve all factual details; NEVER invent degrees, companies, hospitals, GPAs, or certifications not provided.',
        '- Identify 3–5 specific missing details relevant to the candidate domain and list them in missingDetails.',
        '- Return ONLY valid JSON with keys: improvedSummary (string), bulletSuggestions (string[]), formattingTips (string[]), missingDetails (string[]), enhancedDraft (string).',
        input.targetRole ? `Target role: ${input.targetRole}` : '',
        input.additionalDetails?.trim() ? `New details provided by candidate to merge seamlessly into the right sections:\n${input.additionalDetails.trim()}` : '',
        `Original CV:\n${input.cvText}`,
      ]
        .filter(Boolean)
        .join('\n');
      const raw = await this.generateWithTimeout(prompt, 35000, true);
      const parsed = parseJsonBlock<{
        improvedSummary?: string;
        bulletSuggestions?: string[];
        formattingTips?: string[];
        missingDetails?: string[];
        enhancedDraft?: string;
      }>(raw);
      if (!parsed || typeof parsed.enhancedDraft !== 'string' || !parsed.enhancedDraft.trim()) {
        throw new Error('Invalid AI JSON');
      }
      return {
        improvedSummary: parsed.improvedSummary?.trim() || fallbackSummary,
        bulletSuggestions: Array.isArray(parsed.bulletSuggestions)
          ? parsed.bulletSuggestions.slice(0, 8)
          : fallbackBullets,
        formattingTips: Array.isArray(parsed.formattingTips)
          ? parsed.formattingTips.slice(0, 6)
          : fallbackTips,
        missingDetails: Array.isArray(parsed.missingDetails) && parsed.missingDetails.length
          ? parsed.missingDetails.slice(0, 6)
          : fallbackMissing,
        enhancedDraft: normalizeEnhancedDraft(parsed.enhancedDraft),
        disclaimer: CV_ENHANCE_DISCLAIMER,
        fallbackUsed: false,
      };
    } catch {
      return {
        improvedSummary: fallbackSummary,
        bulletSuggestions: fallbackBullets,
        formattingTips: fallbackTips,
        missingDetails: fallbackMissing,
        enhancedDraft: fallbackDraft,
        disclaimer: CV_ENHANCE_DISCLAIMER,
        fallbackUsed: true,
      };
    }
  }

  private extractDocxText(buffer: Buffer): string {
    // Minimal ZIP central-directory/local-header scanner for word/document.xml using Node zlib
    let offset = 0;
    while (offset + 30 < buffer.length) {
      if (buffer.readUInt32LE(offset) !== 0x04034b50) {
        offset++;
        continue;
      }
      const compression = buffer.readUInt16LE(offset + 8);
      const compressedSize = buffer.readUInt32LE(offset + 18);
      const fileNameLen = buffer.readUInt16LE(offset + 26);
      const extraLen = buffer.readUInt16LE(offset + 28);
      const nameStart = offset + 30;
      const dataStart = nameStart + fileNameLen + extraLen;
      const fileName = buffer.toString('utf8', nameStart, nameStart + fileNameLen);
      if (fileName === 'word/document.xml' && compressedSize > 0 && dataStart + compressedSize <= buffer.length) {
        const compressed = buffer.subarray(dataStart, dataStart + compressedSize);
        const xmlBuf = compression === 8 ? zlib.inflateRawSync(compressed) : compressed;
        const xml = xmlBuf.toString('utf8');
        return xml
          .replace(/<\/w:p>/g, '\n')
          .replace(/<[^>]+>/g, ' ')
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/\s+\n/g, '\n')
          .replace(/[ \t]{2,}/g, ' ')
          .trim();
      }
      offset = Math.max(offset + 1, dataStart + compressedSize);
    }
    return '';
  }

  private extractPdfText(buffer: Buffer): string {
    const raw = buffer.toString('latin1');
    const chunks: string[] = [];
    const decodePdfString = (s: string) =>
      s
        .replace(/\\n/g, '\n')
        .replace(/\\r/g, ' ')
        .replace(/\\t/g, ' ')
        .replace(/\\\(/g, '(')
        .replace(/\\\)/g, ')')
        .replace(/\\\\/g, '\\')
        .replace(/[^\x20-\x7E\n]/g, ' ');

    // Decompress FlateDecode streams
    const streamRegex = /stream[\r\n]+([\s\S]*?)[\r\n]*endstream/g;
    let match: RegExpExecArray | null;
    const textSources: string[] = [raw];
    while ((match = streamRegex.exec(raw)) !== null) {
      const streamBuf = Buffer.from(match[1], 'latin1');
      try {
        const inflated = zlib.inflateSync(streamBuf).toString('latin1');
        textSources.push(inflated);
      } catch {
        // Not deflate or partial stream; ignore
      }
    }

    for (const src of textSources) {
      const tjRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g;
      let m: RegExpExecArray | null;
      while ((m = tjRegex.exec(src)) !== null) {
        const t = decodePdfString(m[1]).trim();
        if (t) chunks.push(t);
      }
      const tjArrRegex = /\[(.*?)\]\s*TJ/gs;
      while ((m = tjArrRegex.exec(src)) !== null) {
        const inner = m[1];
        const partRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)/g;
        let pm: RegExpExecArray | null;
        const parts: string[] = [];
        while ((pm = partRegex.exec(inner)) !== null) {
          parts.push(decodePdfString(pm[1]));
        }
        const joined = parts.join('').trim();
        if (joined) chunks.push(joined);
      }
    }

    const combined = chunks.join(' ').replace(/\s{2,}/g, ' ').trim();
    if (combined.length >= 20) return combined;

    // Fallback: extract readable ASCII lines outside PDF dictionary tokens
    return raw
      .replace(/[^\x20-\x7E\r\n]/g, ' ')
      .replace(/\b(endobj|endstream|stream|xref|trailer|startxref|obj)\b/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  private sanitizeExtractedText(rawText: string): string {
    return rawText
      .replace(/%PDF-\d\.\d[\s\S]{0,80}/g, ' ')
      .replace(/\/(FlateDecode|Type|Catalog|Pages|Font|XObject|Filter|Length|Subtype|BaseFont|Encoding|Resources|ProcSet|MediaBox|Parent|Kids|Count|Root|Info)\b/g, ' ')
      .replace(/\b(endobj|endstream|stream|xref|trailer|startxref|obj)\b/g, ' ')
      .replace(/[^\x20-\x7E\r\n]/g, ' ')
      .replace(/\s+\n/g, '\n')
      .replace(/[ \t]{2,}/g, ' ')
      .trim();
  }

  private looksLikePdfGarbage(text: string): boolean {
    if (!text || text.length < 25) return true;
    return /%PDF-|\/FlateDecode|\bendobj\b|\bxref\b|\bstartxref\b|Carlito/i.test(text);
  }

  async extractCvText(file?: { originalname?: string; mimetype?: string; buffer?: Buffer }) {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new BadRequestException('Please select a non-empty .pdf, .docx, or .txt CV file.');
    }
    if (file.buffer.length > 5 * 1024 * 1024) {
      throw new BadRequestException('CV file must be 5 MiB or smaller.');
    }
    const name = String(file.originalname || 'cv').toLowerCase();
    let extracted = '';

    if (name.endsWith('.txt')) {
      extracted = file.buffer.toString('utf8');
    } else if (name.endsWith('.docx')) {
      try {
        const res = await mammoth.extractRawText({ buffer: file.buffer });
        extracted = res?.value || '';
      } catch {
        extracted = '';
      }
      if (!extracted.trim()) {
        extracted = this.extractDocxText(file.buffer);
      }
    } else if (name.endsWith('.pdf') || file.buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
      // Prioritize Gemini multimodal extraction for clean, structured human-readable resume text
      try {
        const geminiText = await this.callGeminiRest({
          contents: [
            {
              role: 'user',
              parts: [
                { text: 'Extract ONLY the clean, human-readable resume/CV text from this PDF, preserving section headings and bullet points. Do not include any commentary or PDF metadata.' },
                { inlineData: { mimeType: 'application/pdf', data: file.buffer.toString('base64') } } as unknown as { text: string },
              ],
            },
          ],
          generationConfig: { temperature: 0.1 },
        });
        if (geminiText && !this.looksLikePdfGarbage(geminiText)) {
          extracted = geminiText;
        }
      } catch {
        // Fallback to local pdf-parse / stream extraction
      }
      if (this.looksLikePdfGarbage(extracted)) {
        try {
          const parser = new PDFParse({ data: file.buffer });
          const parsed = await parser.getText();
          if (parsed?.text && !this.looksLikePdfGarbage(parsed.text)) {
            extracted = parsed.text;
          }
        } catch {
          // Ignore and try stream extractor
        }
      }
      if (this.looksLikePdfGarbage(extracted)) {
        const streamText = this.extractPdfText(file.buffer);
        if (!this.looksLikePdfGarbage(streamText)) {
          extracted = streamText;
        }
      }
    } else {
      throw new BadRequestException('Unsupported file type. Upload a .pdf, .docx, or .txt file.');
    }

    const clean = this.sanitizeExtractedText(extracted).slice(0, 10000);
    if (!clean || this.looksLikePdfGarbage(clean)) {
      throw new BadRequestException('Could not extract readable text from this file. Please upload a text-based PDF, DOCX, or TXT CV.');
    }
    return {
      fileName: file.originalname || 'cv',
      charCount: clean.length,
      text: clean,
    };
  }

  async screenAndCaptionHealthVideo(input: {
    title: string;
    category: string;
    youtubeUrl?: string;
    youtubeTitle?: string;
    youtubeChannel?: string;
    youtubeDescription?: string;
    notes?: string;
    summaryEn?: string;
    summaryUr?: string;
  }): Promise<{
    safe: boolean;
    medicalRelevant: boolean;
    reason?: string;
    polishedTitle: string;
    summaryEn: string;
    summaryUr: string;
  }> {
    const ytTitle = (input.youtubeTitle || '').trim();
    const ytChannel = (input.youtubeChannel || '').trim();
    const ytDesc = (input.youtubeDescription || '').trim();
    const combined = `${input.title} ${ytTitle} ${ytChannel} ${ytDesc} ${input.notes || ''} ${input.summaryEn || ''} ${input.summaryUr || ''}`.trim();

    const unsafePattern =
      /\b(drink\s+bleach|bleach\s+cure|mms\s+cure|miracle\s+cure\s+for\s+cancer|cure\s+cancer\s+overnight|stop\s+taking\s+insulin|stop\s+chemotherapy|suicide|self-?harm|kill\s+yourself|overdose\s+on|drink\s+kerosene|inject\s+disinfectant|vaccines?\s+kill)\b/i;
    if (unsafePattern.test(combined)) {
      return {
        safe: false,
        medicalRelevant: true,
        reason: 'Safety Alert: This video cannot be published because it may contain unsafe or unverified medical claims.',
        polishedTitle: input.title.trim(),
        summaryEn: input.summaryEn?.trim() || '',
        summaryUr: input.summaryUr?.trim() || '',
      };
    }

    const ytMeta = `${ytTitle} ${ytChannel} ${ytDesc}`.trim();
    const nonMedicalPattern =
      /koo\s*koo\s*tv|urdu\s+stories|kahani|cartoon|nursery\s+rhyme|kids\s+stor|official\s+music\s+video|gameplay|gaming|prank|comedy\s+skit|movie\s+trailer|horror|scary|ghost|haunted|bhoot|thriller|برف\s+کی\s+چائے|کہانی|کارٹون/i;
    const medicalTermPattern =
      /\b(doctor|physician|medical|clinical|health|exercise|physiotherapy|physio|posture|nutrition|diet|mental\s+wellness|anxiety|depression|preventive|blood\s+pressure|diabetes|cardio|rehab|therapy|hospital|clinic|medicine|anatomy|stretching|mobility|yoga|workout|sleep|hygiene|immunity)\b/i;

    if (nonMedicalPattern.test(`${input.title} ${ytMeta}`) && !medicalTermPattern.test(`${input.title} ${ytMeta}`)) {
      const label = ytTitle ? `"${ytTitle}"${ytChannel ? ` (${ytChannel})` : ''}` : `"${input.title.trim()}"`;
      return {
        safe: false,
        medicalRelevant: false,
        reason: `Rejected: Non-medical / entertainment content (${label}) cannot be published to Health Education.`,
        polishedTitle: input.title.trim(),
        summaryEn: input.summaryEn?.trim() || '',
        summaryUr: input.summaryUr?.trim() || '',
      };
    }

    const fallbackSummaryEn =
      input.summaryEn?.trim() ||
      `Physician-curated ${input.category.toLowerCase()} guidance covering ${ytTitle || input.title.trim()} with practical, evidence-based self-care steps.`;
    const fallbackSummaryUr =
      input.summaryUr?.trim() ||
      `${ytTitle || input.title.trim()} کے حوالے سے مستند ڈاکٹر کی جانب سے ${input.category} کی محفوظ اور عملی رہنمائی۔`;

    try {
      const prompt = [
        'You are a Medical Domain & Safety Reviewer and Bilingual Clinical Copywriter for MedBridge AI.',
        'Inspect BOTH the doctor form input AND the fetched real YouTube metadata (youtubeTitle, youtubeChannel, youtubeDescription):',
        '1. MEDICAL DOMAIN CHECK: Confirm the actual YouTube video is genuinely about medical care, clinical health, nutrition, exercise, physiotherapy, mental wellness, or preventive health. REJECT entertainment, kids cartoon stories (e.g., "Koo Koo TV", "برف کی چائے"), music, or gaming videos with medicalRelevant=false even if the doctor typed a medical title!',
        '2. CLINICAL SAFETY & ETHICS CHECK: Reject dangerous health misinformation, unsafe miracle cures, stopping prescribed life-saving medication, self-harm, or life-threatening advice with safe=false.',
        '3. BILINGUAL CAPTIONS: Only when BOTH medicalRelevant=true and safe=true, polish the title and generate accurate English (2 sentences) and Urdu (2 sentences) summaries grounded in the actual video content.',
        'Return ONLY valid JSON with keys: medicalRelevant (boolean), safe (boolean), reason (string, naming detected YouTube title/channel if rejected), polishedTitle (string), summaryEn (string), summaryUr (string).',
        JSON.stringify(input),
      ].join('\n');
      const raw = await this.generateWithTimeout(prompt, 25000, true);
      const parsed = parseJsonBlock<{
        medicalRelevant?: boolean;
        safe?: boolean;
        reason?: string;
        polishedTitle?: string;
        summaryEn?: string;
        summaryUr?: string;
      }>(raw);
      if (parsed && parsed.medicalRelevant === false) {
        const label = ytTitle ? `"${ytTitle}"${ytChannel ? ` (${ytChannel})` : ''}` : 'this YouTube video';
        return {
          safe: false,
          medicalRelevant: false,
          reason:
            parsed.reason?.trim() ||
            `Non-medical content rejected: YouTube video ${label} is not medical/health education content.`,
          polishedTitle: input.title.trim(),
          summaryEn: fallbackSummaryEn,
          summaryUr: fallbackSummaryUr,
        };
      }
      if (parsed && parsed.safe === false) {
        return {
          safe: false,
          medicalRelevant: true,
          reason:
            parsed.reason?.trim() ||
            'Safety Alert: This video cannot be published because it may contain unsafe or unverified medical claims.',
          polishedTitle: input.title.trim(),
          summaryEn: fallbackSummaryEn,
          summaryUr: fallbackSummaryUr,
        };
      }
      return {
        safe: true,
        medicalRelevant: true,
        polishedTitle: parsed?.polishedTitle?.trim() || input.title.trim(),
        summaryEn: parsed?.summaryEn?.trim() || fallbackSummaryEn,
        summaryUr: parsed?.summaryUr?.trim() || fallbackSummaryUr,
      };
    } catch {
      return {
        safe: true,
        medicalRelevant: true,
        polishedTitle: input.title.trim(),
        summaryEn: fallbackSummaryEn,
        summaryUr: fallbackSummaryUr,
      };
    }
  }

  async polishCommunityStory(input: { title: string; content: string }): Promise<{
    title: string;
    content: string;
  }> {
    const rawTitle = (input.title || '').trim();
    const rawContent = (input.content || '').trim();
    const fallback = {
      title: rawTitle || 'Health Awareness Update',
      content: rawContent,
    };
    try {
      const prompt = [
        'You are a medical communications editor for MedBridge AI.',
        'Polish this short 24-hour Verified Health Story into a clear, empathetic, accurate headline and 2–3 sentence awareness tip without inventing any facts.',
        'Return ONLY valid JSON with keys: title (string), content (string).',
        JSON.stringify({ title: rawTitle, content: rawContent }),
      ].join('\n');
      const raw = await this.generateWithTimeout(prompt, 18000, true);
      const parsed = parseJsonBlock<{ title?: string; content?: string }>(raw);
      return {
        title: parsed?.title?.trim() || fallback.title,
        content: parsed?.content?.trim() || fallback.content,
      };
    } catch {
      return fallback;
    }
  }

  async generateCv(input: {
    studentId?: string;
    fullName?: string;
    email?: string;
    phone?: string;
    city?: string;
    degree?: string;
    university?: string;
    semester?: string;
    clinicalRotations?: string;
    skills?: string;
    objective?: string;
    voiceTranscript?: string;
    sourceCvText?: string;
  }) {
    let resolvedName = input.fullName?.trim() || '';
    let resolvedEmail = input.email?.trim() || '';
    let resolvedCity = input.city?.trim() || '';
    if ((!resolvedName || !resolvedEmail) && input.studentId) {
      try {
        const [u]: Array<{ name?: string; email?: string; city?: string }> = await this.db.query(
          `SELECT name, email, city FROM public.users WHERE id = $1 LIMIT 1`,
          [input.studentId],
        );
        if (u) {
          if (!resolvedName && u.name) resolvedName = u.name.trim();
          if (!resolvedEmail && u.email) resolvedEmail = u.email.trim();
          if (!resolvedCity && u.city) resolvedCity = u.city.trim();
        }
      } catch {
        // Ignore user lookup errors
      }
    }

    const normInput = {
      ...input,
      university: normalizePakistaniInstitutions(input.university),
      clinicalRotations: normalizePakistaniInstitutions(input.clinicalRotations),
      voiceTranscript: normalizePakistaniInstitutions(input.voiceTranscript),
      objective: normalizePakistaniInstitutions(input.objective),
      sourceCvText: normalizePakistaniInstitutions(input.sourceCvText),
    };

    const combinedContext = [
      normInput.degree,
      normInput.university,
      normInput.semester,
      normInput.clinicalRotations,
      normInput.skills,
      normInput.objective,
      normInput.voiceTranscript,
      normInput.sourceCvText,
    ]
      .filter(Boolean)
      .join(' ');
    const domainProfile = detectDomainProfile(combinedContext);
    const isTechDomain = domainProfile.domain === 'tech';
    const isMedicalDomain = domainProfile.domain === 'medical';

    const fullName = resolvedName || 'Student Applicant';
    const contactLine = [resolvedEmail, input.phone, resolvedCity].filter(Boolean).join(' · ');
    const cleanEnglish = (txt?: string) =>
      (txt || '')
        .replace(/[\u0600-\u06FF]+/g, ' ')
        .replace(/\s{2,}/g, ' ')
        .trim();

    const bilingual = parseBilingualCvDetails(combinedContext);
    const resolvedDegree = normInput.degree?.trim() || bilingual.degree;
    const resolvedSemester = [normInput.semester?.trim() || bilingual.semester, bilingual.gpa ? `CGPA: ${bilingual.gpa}` : '']
      .filter(Boolean)
      .join(' | ');
    const educationLine = [resolvedDegree, normInput.university?.trim(), resolvedSemester].filter(Boolean).join(' — ');

    const extractedSkills = extractDomainSkills(combinedContext);
    const rawCleanSkills = cleanEnglish(input.skills);
    const resolvedSkillsList = [
      ...new Set([
        ...(rawCleanSkills ? rawCleanSkills.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean) : []),
        ...extractedSkills,
      ]),
    ];

    const rawEnglishExp = cleanEnglish(normInput.clinicalRotations) || cleanEnglish(normInput.voiceTranscript);
    const meaningfulEnglishExp = rawEnglishExp && !/^\d(?:\.\d{1,2})?$/.test(rawEnglishExp) ? rawEnglishExp : '';

    const experienceBullets = bilingual.projects.length
      ? bilingual.projects
      : meaningfulEnglishExp
        ? [meaningfulEnglishExp]
        : [
            isTechDomain
              ? 'Built academic and full-stack software/AI projects demonstrating strong problem-solving and engineering fundamentals.'
              : isMedicalDomain
                ? 'Completed supervised clinical coursework and ward observation.'
                : 'Completed academic coursework and hands-on practical projects.',
          ];

    const domainHeadline = resolvedDegree
      ? `${resolvedDegree} Candidate`
      : isTechDomain
        ? 'Computer Science & AI Candidate'
        : isMedicalDomain
          ? 'Healthcare Internship Candidate'
          : 'Internship Candidate';

    const expHeading = isTechDomain
      ? 'PROJECTS & PRACTICAL EXPERIENCE'
      : isMedicalDomain
        ? 'CLINICAL ROTATIONS & HOSPITAL EXPERIENCE'
        : 'EXPERIENCE & PROJECTS';
    const skillsHeading = isTechDomain
      ? 'TECHNICAL SKILLS'
      : isMedicalDomain
        ? 'CLINICAL & TECHNICAL SKILLS'
        : 'CORE SKILLS & COMPETENCIES';

    const defaultSummary = isTechDomain
      ? `Motivated ${resolvedDegree || 'Computer Science & AI'} student${bilingual.semester ? ` (${bilingual.semester})` : ''}${bilingual.gpa ? ` with a ${bilingual.gpa} GPA` : ''}, experienced in ${resolvedSkillsList.slice(0, 4).join(', ') || 'software development and AI'}.`
      : isMedicalDomain
        ? 'Dedicated healthcare student seeking a supervised clinical internship to apply patient care, triage, and clinical documentation skills.'
        : 'Motivated student seeking an internship opportunity to apply academic knowledge and practical skills.';

    const defaultSkills = isTechDomain
      ? 'Software Development, Problem Solving, Algorithms, Web & AI Systems'
      : isMedicalDomain
        ? 'Patient Vitals, Clinical Documentation, Patient Communication, Triage Support'
        : 'Communication, Teamwork, Analytical Problem Solving, Documentation';

    const fallbackFormatted = [
      fullName.toUpperCase(),
      domainHeadline,
      contactLine,
      '',
      'PROFESSIONAL SUMMARY',
      cleanEnglish(input.objective) || defaultSummary,
      '',
      'EDUCATION',
      educationLine || (isTechDomain ? 'BS Computer Science Program' : isMedicalDomain ? 'Healthcare / Allied Health Degree Program' : 'Undergraduate Degree Program'),
      '',
      expHeading,
      ...experienceBullets.map((b) => `- ${b.replace(/^[•\-*]\s*/, '')}`),
      '',
      skillsHeading,
      resolvedSkillsList.length ? resolvedSkillsList.join(', ') : defaultSkills,
      '',
      'COURSES & CERTIFICATIONS',
      isTechDomain ? 'Relevant Technical Coursework & Project Certifications' : 'Relevant Training & Certifications (as applicable)',
      '',
      'LANGUAGES',
      'English, Urdu',
    ]
      .filter((l) => l !== undefined)
      .join('\n');

    const fallback = {
      fullName,
      headline: domainHeadline,
      contactLine,
      summary: cleanEnglish(input.objective) || defaultSummary,
      education: educationLine ? [educationLine] : [],
      clinicalExperience: experienceBullets,
      skills: resolvedSkillsList.length
        ? resolvedSkillsList
        : defaultSkills.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean),
      certifications: [] as string[],
      languages: ['English', 'Urdu'],
      formattedText: fallbackFormatted,
      fallbackUsed: true,
    };

    try {
      const prompt = [
        'You are an executive multilingual CV writer for MedBridge AI.',
        'The candidate input may contain Urdu script, Roman Urdu, or English (e.g., "SAMRA, BSCS 7th Semester, 3.7 GPA, React, JavaScript, Portfolio Website, Tic-Tac-Toe game, Python, trained ML model" or Urdu speech).',
        'STRICT RULES:',
        '- Translate and expand ALL spoken/written details into an executive, deeply informative, publication-grade ENGLISH CV.',
        '- Preserve exact user-stated credentials, metrics, and acronyms verbatim (e.g., "250+ clinical rotation hours", "3.65 CGPA", "HACCP").',
        '- Auto-correct phonetic voice-to-text misrecognitions of Pakistani universities/hospitals (e.g., "University of Westlaw" -> "The University of Faisalabad") when phonetic context matches Pakistani institutions; NEVER invent foreign university names.',
        `- Use the candidate's real name ("${fullName}") and contact info ("${contactLine}") in the header—NEVER output "CANDIDATE".`,
        `- Adapt the CV domain strictly to the student's actual field (${domainProfile.label}). NEVER force "Health Sciences" or medical terms onto Computer Science/Engineering/AI students.`,
        '- NEVER invent degrees, GPAs, companies, or hospitals not mentioned.',
        '- formattedText MUST include these cleanly structured English sections:',
        '  1. Header: Candidate Name, Target Role Headline, Contact/GitHub Line (no "-" bullets)',
        '  2. PROFESSIONAL SUMMARY: 3–4 impactful, tailored sentences highlighting semester, GPA, core stack/clinical skills, and internship goal.',
        '  3. EDUCATION: Degree program, current semester, and Cumulative GPA (e.g., 3.7 / 4.0).',
        isTechDomain
          ? '  4. TECHNICAL & ACADEMIC PROJECTS: Detailed 2-line action-oriented descriptions for EVERY mentioned project (tools, architecture, outcomes).'
          : '  4. CLINICAL ROTATIONS & PRACTICAL EXPERIENCE: Detailed 2-line action-oriented descriptions for every rotation/project.',
        isTechDomain
          ? '  5. TECHNICAL SKILLS: Grouped cleanly by category (Frontend: ..., Programming & AI: ..., Tools & Workflows: ...).'
          : '  5. CLINICAL & TECHNICAL SKILLS: Grouped cleanly by category.',
        '  6. COURSES & CERTIFICATIONS',
        '  7. LANGUAGES',
        'Return ONLY valid JSON with keys: fullName (string), headline (string), contactLine (string), summary (string), education (string[]), clinicalExperience (string[]), skills (string[]), certifications (string[]), languages (string[]), formattedText (string).',
        JSON.stringify({ ...normInput, fullName, email: resolvedEmail, city: resolvedCity }),
      ].join('\n');
      const raw = await this.generateWithTimeout(prompt, 35000, true);
      const parsed = parseJsonBlock<typeof fallback>(raw);
      if (!parsed || typeof parsed.formattedText !== 'string' || !parsed.formattedText.trim()) {
        throw new Error('Invalid AI CV JSON');
      }
      return {
        fullName: parsed.fullName?.trim() || fallback.fullName,
        headline: parsed.headline?.trim() || fallback.headline,
        contactLine: parsed.contactLine?.trim() || fallback.contactLine,
        summary: parsed.summary?.trim() || fallback.summary,
        education: Array.isArray(parsed.education) ? parsed.education : fallback.education,
        clinicalExperience: Array.isArray(parsed.clinicalExperience) ? parsed.clinicalExperience : fallback.clinicalExperience,
        skills: Array.isArray(parsed.skills) ? parsed.skills : fallback.skills,
        certifications: Array.isArray(parsed.certifications) ? parsed.certifications : fallback.certifications,
        languages: Array.isArray(parsed.languages) && parsed.languages.length ? parsed.languages : fallback.languages,
        formattedText: parsed.formattedText.trim(),
        fallbackUsed: false,
      };
    } catch {
      return fallback;
    }
  }

  async generateCvPdf(input: {
    fullName?: string;
    headline?: string;
    contactLine?: string;
    formattedText: string;
  }): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: 48 });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const name = (input.fullName || 'Healthcare Student CV').trim();
      doc.fillColor('#0F766E').fontSize(20).font('Helvetica-Bold').text(name);
      if (input.headline?.trim()) {
        doc.moveDown(0.2);
        doc.fillColor('#15384B').fontSize(11).font('Helvetica-Bold').text(input.headline.trim());
      }
      if (input.contactLine?.trim()) {
        doc.moveDown(0.15);
        doc.fillColor('#475569').fontSize(9.5).font('Helvetica').text(input.contactLine.trim());
      }
      doc.moveDown(0.6);
      doc.strokeColor('#0F766E').lineWidth(1.5).moveTo(48, doc.y).lineTo(547, doc.y).stroke();
      doc.moveDown(0.8);

      const lines = input.formattedText.split(/\r?\n/);
      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line) {
          doc.moveDown(0.45);
          continue;
        }
        const isHeading =
          /^[A-Z0-9 &/\-]{4,60}$/.test(line) ||
          /^(PROFESSIONAL CAREER SUMMARY|EDUCATION|CLINICAL ROTATIONS|CORE CLINICAL|CERTIFICATIONS|LANGUAGES|SUMMARY|EXPERIENCE|SKILLS)/i.test(line);
        if (isHeading) {
          doc.moveDown(0.4);
          doc.fillColor('#0F766E').fontSize(11.5).font('Helvetica-Bold').text(line);
          doc.moveDown(0.2);
        } else {
          doc.fillColor('#1E293B').fontSize(10).font('Helvetica').text(line, { lineGap: 2 });
        }
      }

      doc.end();
    });
  }

  async publicAnalyzeCv(cvText: string) {
    const cleanCv = cvText.trim().slice(0, 10000);
    if (!cleanCv) {
      throw new BadRequestException('Please upload a CV file or paste CV text first.');
    }
    const openInternships: Array<{
      id: string;
      title: string;
      companyName: string;
      location: string;
      description: string;
      requiredSkills: string | null;
      eligibleDegree: string | null;
    }> = await this.db.query(
      `SELECT id, title, "companyName", location, description, "requiredSkills", "eligibleDegree"
       FROM public.internships
       WHERE "moderationStatus" = 'Approved' AND "isActive" = true
       ORDER BY "createdAt" DESC
       LIMIT 20`,
    );

    const fallbackMatches = await this.computeOpenInternshipMatches(cleanCv);

    const fallback = {
      atsScore: Math.min(92, Math.max(58, Math.round(cleanCv.length / 45) + 45)),
      improvedSummary: 'Healthcare candidate with structured academic foundation and clinical readiness; highlight measurable rotation outcomes and relevant medical terminology.',
      bulletSuggestions: [
        'Lead each rotation bullet with an action verb (Assisted, Monitored, Documented, Coordinated).',
        'Include specific clinical tools, patient vitals, or EMR documentation workflows used.',
      ],
      enhancedDraft: [
        'PROFESSIONAL SUMMARY',
        'Motivated healthcare candidate with clinical coursework and supervised patient care experience.',
        '',
        'CORE CLINICAL EXPERIENCE & SKILLS',
        ...cleanCv.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 10).map((l) => `- ${l.replace(/^[•\-*]\s*/, '')}`),
      ].join('\n'),
      matches: fallbackMatches,
      fallbackUsed: true,
    };

    try {
      const prompt = [
        'You are an executive healthcare career advisor and CV writer.',
        'Rewrite and elevate the CV into a polished, ATS-ready healthcare resume draft (enhancedDraft) AND rank how well it matches the open internships below. NEVER invent credentials.',
        'Return ONLY valid JSON with keys: atsScore (number 0-100), improvedSummary (string), bulletSuggestions (string[]), enhancedDraft (string), matches (array of { internshipId, title, companyName, location, matchScore, matchedSkills, missingKeywords }).',
        `Open internships:\n${JSON.stringify(openInternships)}`,
        `CV Text:\n${cleanCv}`,
      ].join('\n');
      const raw = await this.generateWithTimeout(prompt, 22000);
      const parsed = parseJsonBlock<typeof fallback>(raw);
      if (!parsed || typeof parsed.atsScore !== 'number' || !Array.isArray(parsed.matches)) {
        throw new Error('Invalid AI analysis JSON');
      }
      return {
        atsScore: Math.max(0, Math.min(100, Math.round(parsed.atsScore))),
        improvedSummary: parsed.improvedSummary?.trim() || fallback.improvedSummary,
        bulletSuggestions: Array.isArray(parsed.bulletSuggestions) ? parsed.bulletSuggestions.slice(0, 6) : fallback.bulletSuggestions,
        enhancedDraft: typeof parsed.enhancedDraft === 'string' && parsed.enhancedDraft.trim() ? parsed.enhancedDraft.trim() : fallback.enhancedDraft,
        matches: parsed.matches.length ? parsed.matches.slice(0, 5) : fallbackMatches,
        fallbackUsed: false,
      };
    } catch {
      return fallback;
    }
  }
}
