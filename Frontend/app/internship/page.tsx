"use client";

import React, { useMemo, useState, useEffect } from "react";
import Image from "next/image";
import Footer from "@/components/layout/Footer";
import { motion } from "framer-motion";
import {
  Alert,
  Skeleton,
  Box,
  Container,
  Typography,
  Button,
  Paper,
  Stack,
  Chip,
  TextField,
  FormControl,
  Select,
  MenuItem,
  IconButton,
  Avatar,
  Divider,
} from "@mui/material";
import Grid from "@mui/material/Grid";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import LocationOnOutlinedIcon from "@mui/icons-material/LocationOnOutlined";
import CalendarTodayOutlinedIcon from "@mui/icons-material/CalendarTodayOutlined";
import PersonOutlineOutlinedIcon from "@mui/icons-material/PersonOutlineOutlined";
import WorkOutlineOutlinedIcon from "@mui/icons-material/WorkOutlineOutlined";
import SchoolOutlinedIcon from "@mui/icons-material/SchoolOutlined";
import BusinessOutlinedIcon from "@mui/icons-material/BusinessOutlined";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import FavoriteBorderOutlinedIcon from "@mui/icons-material/FavoriteBorderOutlined";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import TrendingUpOutlinedIcon from "@mui/icons-material/TrendingUpOutlined";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import LocalHospitalOutlinedIcon from "@mui/icons-material/LocalHospitalOutlined";
import MedicalInformationOutlinedIcon from "@mui/icons-material/MedicalInformationOutlined";
import PsychologyOutlinedIcon from "@mui/icons-material/PsychologyOutlined";
import ScienceOutlinedIcon from "@mui/icons-material/ScienceOutlined";
import HealthAndSafetyOutlinedIcon from "@mui/icons-material/HealthAndSafetyOutlined";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import FacebookIcon from "@mui/icons-material/Facebook";
import LinkedInIcon from "@mui/icons-material/LinkedIn";
import InstagramIcon from "@mui/icons-material/Instagram";
import XIcon from "@mui/icons-material/X";
import YouTubeIcon from "@mui/icons-material/YouTube";
import Navbar from "@/components/layout/Navbar";
import Link from "next/link";
import { ORGANIZATION_CATEGORIES } from "@/lib/organization-category";
import SearchOption from "@/components/doctors/SearchOption";
import { PAKISTANI_CITIES } from "@/lib/doctor-search";
import { internshipsRequest, type InternshipRecord } from "@/lib/internships-api";
import { portalInternships, filterPortalInternships, portalOptions, HEALTHCARE_FIELDS, canonicalField, canonicalInternshipType } from "@/lib/internship-portal";
import { useAuth } from "@/components/auth/AuthProvider";
import { loginUrl, ROLE_ROUTES } from "@/lib/auth-session";
import { BookmarkButton, BookmarkStatus, useInternshipBookmarks } from '@/components/internships/Bookmarks';
import AiCareerTools from "@/components/internships/AiCareerTools";
import { API_URL } from "@/lib/auth-api";
import { downloadFormattedCvPdf } from "@/lib/cv-pdf";
import { Collapse, LinearProgress } from "@mui/material";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import PictureAsPdfRoundedIcon from "@mui/icons-material/PictureAsPdfRounded";

const sectionTitleSx = { fontWeight: 800, color: "#102A43" };
const linkSx = { color: "inherit", textDecoration: "none", cursor: "pointer" };

export default function InternshipPortalPage() {
  const {session}=useAuth();
  const bookmarks = useInternshipBookmarks();
  const [cvFileName, setCvFileName] = useState("");
  const [cvFileSize, setCvFileSize] = useState(0);
  const [cvText, setCvText] = useState("");
  const [cvNotes, setCvNotes] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [aiResult, setAiResult] = useState<{
    atsScore: number;
    improvedSummary: string;
    bulletSuggestions: string[];
    enhancedDraft?: string;
    matches: Array<{
      internshipId: string;
      title: string;
      companyName: string;
      location: string;
      matchScore: number;
      matchedSkills: string[];
      missingKeywords: string[];
    }>;
  } | null>(null);

  async function handlePublicCvUpload(file?: File) {
    if (!file) return;
    setAiError("");
    setAiBusy(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch(`${API_URL}/ai/extract-cv-text`, {
        method: "POST",
        body: form,
        signal: AbortSignal.timeout(60000),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.message || "Could not extract CV text.");
      setCvFileName(file.name);
      setCvFileSize(file.size);
      setCvText(String(data?.text || "").trim());
    } catch (e) {
      setAiError(e instanceof Error ? e.message : "Failed to read CV file.");
    } finally {
      setAiBusy(false);
    }
  }

  async function runPublicCvAnalyze() {
    setAiError("");
    const combined = [cvText.trim(), cvNotes.trim()].filter(Boolean).join("\n\n");
    if (!combined) {
      setAiError("Please attach a PDF, DOCX, or TXT CV file (or type/paste notes) first.");
      return;
    }
    setAiBusy(true);
    try {
      const res = await fetch(`${API_URL}/ai/public-cv-analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cvText: combined }),
        signal: AbortSignal.timeout(60000),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.message || "AI analysis failed.");
      setAiResult(data);
    } catch (e) {
      setAiError(e instanceof Error ? e.message : "AI analysis failed.");
    } finally {
      setAiBusy(false);
    }
  }
  const [records,setRecords]=useState<InternshipRecord[]>([]);
  const [loading,setLoading]=useState(true),[error,setError]=useState(''),[retry,setRetry]=useState(0);
  useEffect(()=>{
    const abort=new AbortController();setLoading(true);setError('');setRecords([]);
    (async()=>{
      const capability=await internshipsRequest<{workflowReady:boolean}>('/internships/capabilities',{public:true,signal:abort.signal});
      if(capability.workflowReady!==true)throw new Error('Approved internship publishing is not available yet.');
      const rows=await internshipsRequest<InternshipRecord[]>('/internships',{public:true,signal:abort.signal});
      if(!Array.isArray(rows))throw new Error('Internships could not be loaded. Please retry.');
      if(!abort.signal.aborted)setRecords(rows);
    })().catch(e=>{if(!abort.signal.aborted)setError(e instanceof Error?e.message:'Unable to load opportunities.');})
      .finally(()=>{if(!abort.signal.aborted)setLoading(false);});
    return()=>abort.abort();
  },[retry]);
  const internships=useMemo(()=>portalInternships(records).map((row,index)=>({...row,
    bgColor:['#EFF6FF','#E6FFFA','#F5F3FF','#FFF1F2','#F0FDFA','#FAF5FF'][index%6],
    iconColor:['#2563EB','#0D9488','#7C3AED','#E11D48','#0F766E','#9333EA'][index%6],
    icon:<WorkOutlineOutlinedIcon/>,
  })),[records]);
  const fieldOptions=portalOptions([...HEALTHCARE_FIELDS,...internships.map(row=>canonicalField(row.field))]);
  const cityOptions=PAKISTANI_CITIES;
  const typeOptions=portalOptions(['On-site','Remote','Hybrid',...internships.map(row=>canonicalInternshipType(row.type)).filter(type=>!['full-time','part-time','full time','part time'].includes(type.toLowerCase()))]);
  const [selectedCategory,setSelectedCategory]=useState('');
  const [search,setSearch]=useState('');
  const [selectedField, setSelectedField] = useState("All Fields");
  const [selectedCity, setSelectedCity] = useState("All Cities");
  const [selectedType, setSelectedType] = useState("All Types");

  const filteredInternships = useMemo(() => filterPortalInternships(internships,selectedField,selectedCity,selectedType,"All Organizations",search,selectedCategory), [internships,selectedField,selectedCity,selectedType,search,selectedCategory]);

  const selectSx = { borderRadius: "12px", bgcolor: "#F8FAFC" };
  const filterLabelSx = { fontWeight: 700, color: "#526579", mb: 0.5, display: "block" };

  return (
    <Box sx={{ bgcolor: "#F8FAFC", minHeight: "100vh", color: "#102A43" }}>
      {/* NAVBAR */}
      <Navbar/>

      {/* HERO */}
      <Box sx={{ bgcolor: "#F0FDFA", background: "radial-gradient(circle at 80% 20%, #CCFBF1 0%, #F0FDFA 60%, #FFFFFF 100%)", py: { xs: 6, md: 8 }, position: "relative", overflow: "hidden" }}>
        <Container maxWidth="xl">
          <Grid container spacing={4} sx={{alignItems:"center"}}>
            <Grid size={{ xs: 12, md: 7 }}>
              <Chip icon={<SchoolOutlinedIcon sx={{ color: "#0F766E !important" }} />} label="For Healthcare Students" sx={{ mb: 2.5, bgcolor: "#CCFBF1", color: "#0F766E", fontWeight: 700, borderRadius: "10px" }} />
              <Typography component="h1" sx={{ fontWeight: 900, fontSize: { xs: "2.3rem", sm: "3.2rem", md: "3.8rem" }, lineHeight: 1.15, letterSpacing: "-1px", color: "#102A43" }}>
                Find Your Next <br />Healthcare <Box component="span" sx={{ color: "#0D9488" }}>Internship</Box>
              </Typography>
              <Typography sx={{ mt: 2, color: "#526579", fontSize: { xs: "1rem", md: "1.1rem" }, maxWidth: 580, lineHeight: 1.7 }}>Gain real-world experience, build your skills and take the next step in your healthcare career.</Typography>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ mt: 4, flexWrap: "wrap" }}>
                {[
                  { icon: <BusinessOutlinedIcon sx={{ color: "#0D9488", fontSize: 20 }} />, label: "Trusted Organizations" },
                  { icon: <WorkOutlineOutlinedIcon sx={{ color: "#0D9488", fontSize: 20 }} />, label: "Multiple Specialties" },
                  { icon: <AutoAwesomeOutlinedIcon sx={{ color: "#0D9488", fontSize: 20 }} />, label: "AI-Powered Recommendations" },
                ].map((item) => <Paper key={item.label} elevation={0} sx={{ px: 2, py: 1.2, borderRadius: "12px", bgcolor: "#FFFFFF", border: "1px solid #E2E8F0", display: "flex", alignItems: "center", gap: 1.5 }}>{item.icon}<Typography variant="body2" sx={{ fontWeight: 700, color: "#102A43" }}>{item.label}</Typography></Paper>)}
              </Stack>
            </Grid>
            <Grid size={{ xs: 12, md: 5 }}>
              <Box sx={{ position: "relative", display: "flex", justifyContent: "center", px: { xs: 1, sm: 2 } }}>
                <Box sx={{ position: "relative", width: "100%", maxWidth: 360, height: 380, borderRadius: "32px", overflow: "hidden", bgcolor: "#CCFBF1", boxShadow: "0 20px 40px rgba(13, 148, 136, 0.15)" }}>
                  <Image src="/images/doc5.png" alt="Healthcare student intern" fill sizes="(max-width: 600px) 90vw, 360px" style={{ objectFit: "cover", objectPosition: "center" }} />
                </Box>
                <Stack spacing={1.5} sx={{ position: "absolute", right: { xs: 0, md: -10 }, top: 40, display: { xs: "none", sm: "flex" } }}>
                  {[{ icon: <WorkOutlineOutlinedIcon fontSize="small" />, count: loading ? "..." : error ? "Unavailable" : String(internships.length), label: "Active Opportunities", bg: "#E6FFFA", color: "#0D9488" }, { icon: <BusinessOutlinedIcon fontSize="small" />, count: loading ? "..." : error ? "Unavailable" : String(new Set(internships.map(row=>row.organization)).size), label: "Organizations Listed", bg: "#EFF6FF", color: "#2563EB" }].map((item) => <Paper key={item.label} elevation={0} sx={{ p: 1.8, borderRadius: "16px", bgcolor: "#FFFFFF", boxShadow: "0 10px 25px rgba(16, 42, 67, 0.08)", display: "flex", alignItems: "center", gap: 1.5, minWidth: 170 }}><Box sx={{ width: 38, height: 38, borderRadius: "10px", bgcolor: item.bg, color: item.color, display: "grid", placeItems: "center" }}>{item.icon}</Box><Box><Typography sx={{ fontWeight: 900, fontSize: "1.1rem", lineHeight: 1 }}>{item.count}</Typography><Typography variant="caption" sx={{ color: "#64748B" }}>{item.label}</Typography></Box></Paper>)}
                </Stack>
              </Box>
            </Grid>
          </Grid>
        </Container>
      </Box>

      {/* FILTER BAR */}
      <Container maxWidth="xl" sx={{ mt: { xs: 3, md: -4 }, position: "relative", zIndex: 10 }}>
        <Paper elevation={0} sx={{ p: 2.5, borderRadius: "22px", bgcolor: "#FFFFFF", boxShadow: "0 15px 35px rgba(16, 42, 67, 0.08)", border: "1px solid #E2E8F0" }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 800, color: "#102A43", mb: 2 }}>Search Internships</Typography>
          <Stack direction={{xs:"column",sm:"row"}} spacing={1.5} sx={{mb:2}}><TextField fullWidth size="small" label="Search title, organization or location" value={search} onChange={e=>setSearch(e.target.value)} slotProps={{ htmlInput: { suppressHydrationWarning: true } }} sx={{"& .MuiOutlinedInput-root":selectSx}}/><Button suppressHydrationWarning onClick={()=>{setSearch('');setSelectedCategory('');setSelectedField("All Fields");setSelectedCity("All Cities");setSelectedType("All Types");}} sx={{flexShrink:0}}>Reset Filters</Button></Stack>
          <Grid container spacing={2} sx={{alignItems:"center"}}>
            <Grid size={{ xs: 12, sm: 6, md: 2.4 }}><Typography variant="caption" sx={filterLabelSx}>Field of Study</Typography><SearchOption options={fieldOptions} value={selectedField==="All Fields"?'':selectedField} onChange={value=>setSelectedField(value||"All Fields")} label="Field of Study" allLabel="All Fields" widePopup hideLongValueHint externalLabel sx={{'& .MuiOutlinedInput-root':selectSx}} /></Grid>
            <Grid size={{ xs: 12, sm: 6, md: 2.4 }}><Typography variant="caption" sx={filterLabelSx}>City</Typography><SearchOption options={cityOptions} value={selectedCity==="All Cities"?'':selectedCity} onChange={value=>setSelectedCity(value||"All Cities")} label="City" allLabel="All Cities" widePopup hideLongValueHint externalLabel sx={{'& .MuiOutlinedInput-root':selectSx}} /></Grid>
            <Grid size={{ xs: 12, sm: 6, md: 2.2 }}><Typography variant="caption" sx={filterLabelSx}>Internship Type</Typography><SearchOption options={typeOptions} value={selectedType==="All Types"?'':selectedType} onChange={value=>setSelectedType(value||"All Types")} label="Internship Type" allLabel="All Types" widePopup hideLongValueHint externalLabel sx={{'& .MuiOutlinedInput-root':selectSx}} /></Grid>
            <Grid size={{ xs: 12, sm: 6, md: 2.5 }}><Typography variant="caption" sx={filterLabelSx}>Organization Type</Typography><SearchOption options={ORGANIZATION_CATEGORIES} value={selectedCategory} onChange={setSelectedCategory} label="Organization Type" allLabel="Any Organization" disabled={loading||!!error} widePopup hideLongValueHint externalLabel sx={{'& .MuiOutlinedInput-root':selectSx}} /></Grid>
            <Grid size={{ xs: 12, md: 2.5 }}><Button variant="contained" fullWidth startIcon={<SearchRoundedIcon />} onClick={() => document.getElementById("internship-results")?.scrollIntoView({ behavior: "smooth" })} sx={{ mt: { xs: 0, md: 2.2 }, py: 1.2, borderRadius: "12px", bgcolor: "#102A43", color: "#FFFFFF", fontWeight: 700, textTransform: "none", "&:hover": { bgcolor: "#0D9488" } }}>Search</Button></Grid>
          </Grid>
        </Paper>
      </Container>

      {/* OPPORTUNITIES */}
      <Container id="internship-results" maxWidth="xl" sx={{ py: 6 }}>
        <Grid container spacing={4}>
          <Grid size={{ xs: 12, md: 8.5 }}>
            <Box sx={{ mb: 3 }}><Typography variant="h5" sx={sectionTitleSx}>Featured Internship Opportunities</Typography><Typography variant="body2" sx={{ color: "#64748B", mt: 0.5 }}>Explore the latest internships in healthcare and kickstart your career.</Typography></Box>
            <BookmarkStatus model={bookmarks} />{loading ? <Grid container spacing={3}>{[0,1].map(key=><Grid key={key} size={{xs:12,sm:6}}><Skeleton variant="rounded" height={280} sx={{borderRadius:'22px'}} /></Grid>)}</Grid> : error ? <Paper elevation={0} sx={{p:4,borderRadius:'22px',border:'1px solid #E2E8F0'}}><Alert severity="info">{error}</Alert><Button onClick={()=>setRetry(n=>n+1)} sx={{mt:2}}>Retry opportunities</Button></Paper> : filteredInternships.length === 0 ? <Paper elevation={0} sx={{ p: 4, borderRadius: "22px", border: "1px solid #E2E8F0", textAlign: "center" }}><Typography sx={{ fontWeight: 700 }}>{internships.length ? "No matching internships" : "New opportunities are on their way"}</Typography><Typography variant="body2" sx={{ color: "#64748B", mt: 1 }}>{internships.length ? "Try changing your filters to explore available opportunities." : "No approved, open internships are available right now. Explore the career resources below and check back soon."}</Typography><Button onClick={() => { setSearch('');setSelectedCategory(''); setSelectedField("All Fields"); setSelectedCity("All Cities"); setSelectedType("All Types");  }} sx={{ mt: 2, textTransform: "none" }}>Clear filters</Button></Paper> : <Grid container spacing={3}>{filteredInternships.map((item) => <Grid size={{ xs: 12, sm: 6 }} key={item.id}>
              <Paper elevation={0} sx={{ p: 3, borderRadius: "22px", border: "1px solid #E2E8F0", bgcolor: "#FFFFFF", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", transition: "all 0.3s ease", "&:hover": { transform: "translateY(-4px)", boxShadow: "0 15px 30px rgba(16, 42, 67, 0.08)", borderColor: "#99F6E4" } }}>
                <Box><Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", mb: 2 }}><Box sx={{ width: 48, height: 48, borderRadius: "14px", bgcolor: item.bgColor, color: item.iconColor, display: "grid", placeItems: "center" }}>{item.icon}</Box><Chip label={item.badge} size="small" sx={{ bgcolor: item.bgColor, color: item.iconColor, fontWeight: 700, borderRadius: "8px", fontSize: "0.75rem" }} /></Box>
                  <Typography variant="h6" sx={{ fontWeight: 800, color: "#102A43", lineHeight: 1.3 }}>{item.title}</Typography>
                  <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap", mt: 0.5, mb: 2 }}>
                    <Typography variant="body2" sx={{ color: "#64748B", fontWeight: 600 }}>{item.organization}</Typography>
                    {item.organizationReviewCount > 0 && item.organizationRating != null ? (
                      <Chip
                        size="small"
                        label={`★ ${item.organizationRating.toFixed(1)} (${item.organizationReviewCount})`}
                        sx={{ height: 22, fontSize: "0.72rem", fontWeight: 700, bgcolor: "#FEF3C7", color: "#92400E" }}
                      />
                    ) : (
                      <Chip
                        size="small"
                        label="★ New"
                        sx={{ height: 22, fontSize: "0.72rem", fontWeight: 600, bgcolor: "#F1F5F9", color: "#64748B" }}
                      />
                    )}
                  </Stack>
                  <Stack spacing={1} sx={{ mb: 2 }}><Box sx={{ display: "flex", alignItems: "center", gap: 1, color: "#526579", flexWrap: "wrap" }}><LocationOnOutlinedIcon sx={{ fontSize: 18 }} /><Typography variant="body2" sx={{ fontSize: "0.85rem" }}>{item.location}</Typography><Typography variant="body2" sx={{ mx: 0.5 }}>•</Typography><WorkOutlineOutlinedIcon sx={{ fontSize: 18 }} /><Typography variant="body2" sx={{ fontSize: "0.85rem" }}>{item.type}</Typography></Box>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1, color: "#526579" }}><CalendarTodayOutlinedIcon sx={{ fontSize: 18 }} /><Typography variant="body2" sx={{ fontSize: "0.85rem" }}>Deadline: {item.deadline}</Typography></Box>
                    <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1, color: "#526579" }}><PersonOutlineOutlinedIcon sx={{ fontSize: 18, mt: 0.2 }} /><Typography variant="body2" sx={{ fontSize: "0.85rem" }}>Eligibility: {item.eligibility}</Typography></Box>
                  </Stack></Box>
                <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, pt: 2, borderTop: "1px solid #F1F5F9" }}><Button variant="contained" endIcon={<ArrowForwardRoundedIcon />} component={Link} href={`/internships/${item.id}`} sx={{ borderRadius: "10px", bgcolor: "#102A43", color: "#FFFFFF", fontWeight: 700, textTransform: "none", fontSize: "0.85rem", py: 0.8, px: 2, "&:hover": { bgcolor: "#0D9488" } }}>View Details</Button><BookmarkButton id={item.id} model={bookmarks} /></Box>
              </Paper>
            </Grid>)}</Grid>}
          </Grid>
          <Grid size={{ xs: 12, md: 3.5 }}><Stack spacing={3}>
            <Paper elevation={0} sx={{ p: 3, borderRadius: "22px", bgcolor: "#FFFFFF", border: "1px solid #E2E8F0" }}><Typography variant="h6" sx={{ fontWeight: 800, color: "#102A43", mb: 2.5 }}>Why Choose MedBridge AI for Internships?</Typography><Stack spacing={2.5}>
              {[
                { icon: <FavoriteBorderOutlinedIcon fontSize="small" />, title: "Wide Range of Opportunities", body: "From top hospitals, clinics and healthcare organizations.", bg: "#CCFBF1", color: "#0F766E" },
                { icon: <AutoAwesomeOutlinedIcon fontSize="small" />, title: "AI-Powered Matching", body: "Get personalized recommendations based on your field and interests.", bg: "#EFF6FF", color: "#2563EB" },
                { icon: <GroupsOutlinedIcon fontSize="small" />, title: "Build Your Network", body: "Connect with professionals and industry experts.", bg: "#F5F3FF", color: "#7C3AED" },
                { icon: <TrendingUpOutlinedIcon fontSize="small" />, title: "Career Growth", body: "Gain hands-on experience and boost your resume.", bg: "#E6FFFA", color: "#0D9488" },
              ].map((item) => <Stack key={item.title} direction="row" spacing={2}  sx={{alignItems:"flex-start"}}><Box sx={{ width: 38, height: 38, borderRadius: "10px", bgcolor: item.bg, color: item.color, display: "grid", placeItems: "center", flexShrink: 0 }}>{item.icon}</Box><Box><Typography variant="subtitle2" sx={{ fontWeight: 800, color: "#102A43" }}>{item.title}</Typography><Typography variant="body2" sx={{ color: "#64748B", fontSize: "0.82rem", mt: 0.3 }}>{item.body}</Typography></Box></Stack>)}
            </Stack></Paper>
            <Paper elevation={0} sx={{ p: 3, borderRadius: "22px", bgcolor: "#E6FFFA", border: "1px solid #CCFBF1", textAlign: "center" }}><Box sx={{ width: 50, height: 50, borderRadius: "16px", bgcolor: "#0D9488", color: "#FFFFFF", display: "grid", placeItems: "center", mx: "auto", mb: 2 }}><LockOutlinedIcon /></Box><Typography variant="h6" sx={{ fontWeight: 800, color: "#102A43" }}>Apply to Internships</Typography><Typography variant="body2" sx={{ color: "#526579", mt: 1, mb: 3, fontSize: "0.88rem" }}>{session?.role === "student" ? "Open an opportunity to view details and apply with your student account." : "AI CV Builder & Internship Applications are exclusively available for Student accounts."}</Typography><Button component="a" href={session ? ROLE_ROUTES[session.role] : loginUrl("/internships")} variant="contained" fullWidth endIcon={<ArrowForwardRoundedIcon />} sx={{ borderRadius: "12px", bgcolor: "#102A43", color: "#FFFFFF", fontWeight: 800, py: 1.2, textTransform: "none", "&:hover": { bgcolor: "#0D9488" } }}>{session ? "My Dashboard" : "Login as Student"}</Button></Paper>
          </Stack></Grid>
        </Grid>
      </Container>

      {/* IMPACT BANNER */}
      <Container maxWidth="xl" sx={{ pb: 8 }}><Paper elevation={0} sx={{ p: { xs: 3, md: 5 }, borderRadius: "32px", bgcolor: "#F0FDFA", border: "1px solid #CCFBF1", overflow: "hidden" }}><Grid container spacing={4} sx={{alignItems:"center"}}>
        <Grid size={{ xs: 12, md: 5 }}><Box sx={{ position: "relative", width: "100%", height: 240, borderRadius: "24px", overflow: "hidden" }}><Image src="/images/image1.png" alt="Medical team" fill sizes="(max-width: 600px) 90vw, 500px" style={{ objectFit: "cover" }} /></Box></Grid>
        <Grid size={{ xs: 12, md: 7 }}><Typography variant="h4" sx={{ fontWeight: 900, color: "#102A43" }}>Your Skills. Real Impact.</Typography><Typography sx={{ color: "#526579", mt: 1.5, mb: 4, lineHeight: 1.7 }}>Internships don't just build your resume — they help you make a difference. Gain practical experience, learn from experts and shape your future in healthcare.</Typography><Grid container spacing={2}>{[
          { icon: <SchoolOutlinedIcon fontSize="small" />, label: "Learn from Experts", bg: "#CCFBF1", color: "#0F766E" },
          { icon: <TrendingUpOutlinedIcon fontSize="small" />, label: "Gain Practical Experience", bg: "#EFF6FF", color: "#2563EB" },
          { icon: <GroupsOutlinedIcon fontSize="small" />, label: "Build Your Network", bg: "#F5F3FF", color: "#7C3AED" },
        ].map((item) => <Grid key={item.label} size={{ xs: 12, sm: 4 }}><Stack direction="row" spacing={1.5} sx={{alignItems:"center"}}><Box sx={{ width: 36, height: 36, borderRadius: "10px", bgcolor: item.bg, color: item.color, display: "grid", placeItems: "center", flexShrink: 0 }}>{item.icon}</Box><Typography variant="body2" sx={{ fontWeight: 700, color: "#102A43" }}>{item.label}</Typography></Stack></Grid>)}</Grid></Grid>
      </Grid></Paper></Container>

      {/* ANIMATED SECTION: AI RESUME ENHANCER & SMART MATCHER */}
      <Container maxWidth="xl" sx={{ pb: 8 }}>
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 0.6, ease: "easeOut" }}
        >
          <Paper 
            elevation={0} 
            sx={{ 
              p: { xs: 3, md: 6 }, 
              borderRadius: "32px", 
              bgcolor: "#FFFFFF", 
              border: "1px solid #E2E8F0",
              boxShadow: "0 20px 40px rgba(16, 42, 67, 0.05)",
              transition: "box-shadow 0.3s ease-in-out",
              "&:hover": {
                boxShadow: "0 25px 50px rgba(13, 148, 136, 0.12)"
              }
            }}
          >
            {session?.role === "student" ? (
              <Box sx={{ mt: 2 }}>
                <Chip
                  icon={<AutoAwesomeOutlinedIcon sx={{ color: "#0D9488 !important" }} />}
                  label="AI Career Suite"
                  sx={{ mb: 1.5, bgcolor: "#E6FFFA", color: "#0D9488", fontWeight: 700, borderRadius: "10px" }}
                />
                <Typography variant="h4" sx={{ fontWeight: 900, color: "#102A43", mb: 1 }}>
                  AI Resume Enhancer &amp; Smart Matcher
                </Typography>
                <Typography sx={{ color: "#526579", mb: 3 }}>
                  Create an executive PDF CV (via text or Urdu/English voice), enhance your existing CV with interactive gap-filling, or match against open internships.
                </Typography>
                <AiCareerTools />
              </Box>
            ) : (
            <Grid container spacing={4} sx={{ alignItems: "center" }}>
              <Grid size={{ xs: 12, md: 7 }}>
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5, delay: 0.2 }}
                >
                  <Chip 
                    icon={<AutoAwesomeOutlinedIcon sx={{ color: "#0D9488 !important" }} />} 
                    label="AI Career Assistant" 
                    sx={{ mb: 2, bgcolor: "#E6FFFA", color: "#0D9488", fontWeight: 700, borderRadius: "10px" }} 
                  />
                  <Typography variant="h4" sx={{ fontWeight: 900, color: "#102A43", mb: 2 }}>
                    AI Resume Enhancer & Smart Matcher
                  </Typography>
                  <Typography sx={{ color: "#526579", mb: 3, lineHeight: 1.8 }}>
                    Upload your CV or academic profile, and our AI will automatically optimize your descriptions with high-impact medical keywords, format it professionally, and match you with the best-suited internships tailored to your skills.
                  </Typography>
                  <Stack spacing={2} sx={{ mb: 4 }}>
                    {[
                      { title: "Smart CV Enhancement", desc: "Instantly highlights your clinical skills, lab experience, and academic standing." },
                      { title: "Automated Internship Matching", desc: "Recommends open roles at top hospitals and healthcare centers based on your CV score." },
                    ].map((feature, idx) => (
                      <motion.div
                        key={idx}
                        initial={{ opacity: 0, x: -15 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.4, delay: 0.3 + idx * 0.15 }}
                      >
                        <Box sx={{ display: "flex", gap: 2, alignItems: "flex-start" }}>
                          <Box sx={{ width: 28, height: 28, borderRadius: "8px", bgcolor: "#CCFBF1", color: "#0F766E", display: "grid", placeItems: "center", fontWeight: 800, mt: 0.5, flexShrink: 0 }}>
                            {idx + 1}
                          </Box>
                          <Box>
                            <Typography variant="subtitle2" sx={{ fontWeight: 800, color: "#102A43" }}>{feature.title}</Typography>
                            <Typography variant="body2" sx={{ color: "#64748B", mt: 0.3 }}>{feature.desc}</Typography>
                          </Box>
                        </Box>
                      </motion.div>
                    ))}
                  </Stack>
                  {!session ? (
                    <Paper variant="outlined" sx={{ p: 2.5, borderRadius: "16px", bgcolor: "#F8FAFC", borderColor: "#CBD5E1" }}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 800, color: "#102A43", mb: 0.5 }}>
                        Sign in to unlock AI CV Tools
                      </Typography>
                      <Typography variant="body2" sx={{ color: "#64748B", mb: 2 }}>
                        AI CV Builder &amp; Internship Applications are exclusively available for Student accounts.
                      </Typography>
                      <Stack direction="row" spacing={1.5} sx={{ flexWrap: "wrap" }}>
                        <Button
                          component={Link}
                          href={loginUrl("/internships")}
                          variant="contained"
                          sx={{ bgcolor: "#0D9488", textTransform: "none", fontWeight: 700, borderRadius: "10px" }}
                        >
                          Login to Use AI CV Tools
                        </Button>
                        <Button
                          component={Link}
                          href="/register?role=student"
                          variant="outlined"
                          sx={{ borderColor: "#0D9488", color: "#0D9488", textTransform: "none", fontWeight: 700, borderRadius: "10px" }}
                        >
                          Create Student Account
                        </Button>
                      </Stack>
                    </Paper>
                  ) : (
                    <Alert severity="info" sx={{ borderRadius: "14px" }}>
                      AI CV Builder &amp; Internship Applications are exclusively available for Student accounts.
                    </Alert>
                  )}
                </motion.div>
              </Grid>
              
              <Grid size={{ xs: 12, md: 5 }}>
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5, delay: 0.3 }}
                  whileHover={{ y: -5 }}
                >
                  <Paper 
                    elevation={0} 
                    sx={{ 
                      p: 4, 
                      borderRadius: "24px", 
                      bgcolor: "#F8FAFC", 
                      border: "2px dashed #CBD5E1", 
                      textAlign: "center",
                      opacity: 0.72,
                      transition: "all 0.3s ease",
                    }}
                  >
                    <motion.div
                      animate={{ y: [0, -8, 0] }}
                      transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
                    >
                      <Box sx={{ width: 60, height: 60, borderRadius: "20px", bgcolor: "#CCFBF1", color: "#0D9488", display: "grid", placeItems: "center", mx: "auto", mb: 2 }}>
                        <LockOutlinedIcon fontSize="large" />
                      </Box>
                    </motion.div>
                    <Typography variant="h6" sx={{ fontWeight: 800, color: "#102A43", mb: 1 }}>
                      Student Account Required
                    </Typography>
                    <Typography variant="body2" sx={{ color: "#64748B", mb: 2 }}>
                      AI CV Builder &amp; Internship Applications are exclusively available for Student accounts.
                    </Typography>
                    {false ? (
                      <>
                        {cvFileName && (
                          <Paper
                            variant="outlined"
                            sx={{
                              p: 1.5,
                              mb: 2,
                              borderRadius: "12px",
                              bgcolor: "#F0FDFA",
                              borderColor: "#99F6E4",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              textAlign: "left",
                              gap: 1,
                            }}
                          >
                            <Stack direction="row" spacing={1.2} sx={{ alignItems: "center", minWidth: 0 }}>
                              <PictureAsPdfRoundedIcon sx={{ color: "#0F766E" }} />
                              <Box sx={{ minWidth: 0 }}>
                                <Typography sx={{ fontWeight: 700, fontSize: 13, color: "#102A43" }} noWrap>
                                  {cvFileName}
                                </Typography>
                                <Typography variant="caption" sx={{ color: "#0F766E" }}>
                                  {(cvFileSize / 1024).toFixed(1)} KB · Ready
                                </Typography>
                              </Box>
                            </Stack>
                            <IconButton
                              size="small"
                              aria-label="Remove CV"
                              onClick={() => {
                                setCvFileName("");
                                setCvFileSize(0);
                                setCvText("");
                              }}
                            >
                              <CloseRoundedIcon fontSize="small" />
                            </IconButton>
                          </Paper>
                        )}
                        <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                          <Button 
                            variant="outlined" 
                            component="label"
                            disabled={aiBusy}
                            sx={{ 
                              borderRadius: "10px", 
                              borderColor: "#0D9488", 
                              color: "#0D9488", 
                              fontWeight: 700, 
                              textTransform: "none",
                              "&:hover": { borderColor: "#102A43", bgcolor: "rgba(13, 148, 136, 0.04)" }
                            }}
                          >
                            {cvFileName ? "Replace File" : "Browse File"}
                            <input type="file" hidden accept=".pdf,.docx,.txt" onChange={(e) => void handlePublicCvUpload(e.target.files?.[0])} />
                          </Button>
                        </motion.div>
                        <TextField
                          fullWidth
                          size="small"
                          multiline
                          minRows={2}
                          placeholder="Or type/paste notes (optional)..."
                          value={cvNotes}
                          onChange={(e) => setCvNotes(e.target.value)}
                          sx={{ mt: 2, bgcolor: "#FFFFFF", borderRadius: 2 }}
                        />
                      </>
                    ) : (
                      <Button
                        component={Link}
                        href={loginUrl("/internships")}
                        variant="outlined"
                        sx={{ borderRadius: "10px", borderColor: "#0D9488", color: "#0D9488", fontWeight: 700, textTransform: "none" }}
                      >
                        Login to Unlock Upload
                      </Button>
                    )}
                  </Paper>
                </motion.div>
              </Grid>
            </Grid>
            )}
            {aiError && <Alert severity="error" sx={{ mt: 3 }}>{aiError}</Alert>}
            {aiBusy && <LinearProgress sx={{ mt: 3 }} />}
            {aiResult && (
              <Box sx={{ mt: 4, p: 3, borderRadius: "20px", bgcolor: "#F8FAFC", border: "1px solid #CBD5E1" }}>
                <Stack direction={{ xs: "column", sm: "row" }} sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, gap: 1, mb: 2 }}>
                  <Typography variant="h6" sx={{ fontWeight: 800, color: "#102A43" }}>
                    ATS / Clinical Readiness Score: {aiResult.atsScore}%
                  </Typography>
                  <Chip label="Enhanced CV + Smart Matches" color="success" size="small" sx={{ fontWeight: 700 }} />
                </Stack>
                <LinearProgress variant="determinate" value={aiResult.atsScore} sx={{ height: 8, borderRadius: 4, mb: 2.5 }} />

                {aiResult.enhancedDraft && (
                  <Paper variant="outlined" sx={{ p: 2, mb: 2.5, borderRadius: 3, bgcolor: "#FFFFFF", borderColor: "#99F6E4" }}>
                    <Stack direction={{ xs: "column", sm: "row" }} sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, gap: 1.5 }}>
                      <Stack direction="row" spacing={1.2} sx={{ alignItems: "center" }}>
                        <PictureAsPdfRoundedIcon sx={{ color: "#0F766E" }} />
                        <Box>
                          <Typography sx={{ fontWeight: 800, color: "#102A43", fontSize: 14.5 }}>
                            {(session?.email?.split("@")[0] || "Student").replace(/[^a-zA-Z0-9_-]+/g, "_")}_Enhanced_CV.pdf
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            Ready-to-apply ATS-optimized healthcare resume
                          </Typography>
                        </Box>
                      </Stack>
                      <Stack direction="row" spacing={1}>
                        <Button
                          size="small"
                          variant="contained"
                          startIcon={<PictureAsPdfRoundedIcon />}
                          onClick={() =>
                            downloadFormattedCvPdf({
                              fileName: `${(session?.email?.split("@")[0] || "Student").replace(/[^a-zA-Z0-9_-]+/g, "_")}_Enhanced_CV.pdf`,
                              fullName: session?.email?.split("@")[0] || "Enhanced Healthcare CV",
                              headline: "Healthcare Internship Candidate",
                              formattedText: aiResult.enhancedDraft || aiResult.improvedSummary,
                            })
                          }
                          sx={{ bgcolor: "#0D9488", textTransform: "none", fontWeight: 700 }}
                        >
                          Download Enhanced PDF
                        </Button>
                        <Button size="small" onClick={() => setPreviewOpen((v) => !v)} sx={{ textTransform: "none" }}>
                          {previewOpen ? "Hide Preview" : "Preview"}
                        </Button>
                      </Stack>
                    </Stack>
                    <Collapse in={previewOpen}>
                      <Typography component="pre" sx={{ mt: 2, p: 1.5, bgcolor: "#F8FAFC", borderRadius: 2, whiteSpace: "pre-wrap", fontFamily: "inherit", fontSize: 12.5, color: "#1E293B" }}>
                        {aiResult.enhancedDraft}
                      </Typography>
                    </Collapse>
                  </Paper>
                )}

                <Typography variant="subtitle2" sx={{ fontWeight: 800, color: "#0F766E" }}>Enhanced Summary</Typography>
                <Typography variant="body2" sx={{ color: "#334155", mb: 2 }}>{aiResult.improvedSummary}</Typography>
                {aiResult.bulletSuggestions.length > 0 && (
                  <Stack spacing={0.5} sx={{ mb: 2.5 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: "#102A43" }}>Key Improvements</Typography>
                    {aiResult.bulletSuggestions.map((b, i) => (
                      <Typography key={i} variant="body2" sx={{ color: "#475569" }}>• {b}</Typography>
                    ))}
                  </Stack>
                )}
                <Typography variant="subtitle2" sx={{ fontWeight: 800, color: "#102A43", mb: 1.5 }}>
                  Matched Open Internships (Ranked by Match Score)
                </Typography>
                <Stack spacing={1.5}>
                  {aiResult.matches.map((m) => (
                    <Paper key={m.internshipId} variant="outlined" sx={{ p: 2, borderRadius: 3, bgcolor: "#FFFFFF" }}>
                      <Stack direction={{ xs: "column", sm: "row" }} sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, gap: 1.5 }}>
                        <Box>
                          <Typography sx={{ fontWeight: 800, color: "#102A43" }}>{m.title}</Typography>
                          <Typography variant="caption" color="text.secondary">{m.companyName} · {m.location}</Typography>
                          {Array.isArray(m.matchedSkills) && m.matchedSkills.length > 0 && (
                            <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: "wrap", mt: 0.75 }}>
                              {m.matchedSkills.slice(0, 4).map((s) => (
                                <Chip key={s} label={s} size="small" color="success" variant="outlined" />
                              ))}
                            </Stack>
                          )}
                        </Box>
                        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                          <Chip label={`${m.matchScore}% Match`} color="primary" size="small" sx={{ fontWeight: 700 }} />
                          <Button component={Link} href={`/internships/${m.internshipId}/apply`} size="small" variant="contained" sx={{ bgcolor: "#0D9488", textTransform: "none" }}>
                            1-Click Apply
                          </Button>
                        </Stack>
                      </Stack>
                    </Paper>
                  ))}
                </Stack>
              </Box>
            )}
          </Paper>
        </motion.div>
      </Container>

      <Footer />
    </Box>
  );
}
