
"use client";
import ApplicationDetailsDialog from '@/components/internships/ApplicationDetailsDialog';
import AiCareerTools from '@/components/internships/AiCareerTools';
import { BookmarkButton, BookmarkStatus, useInternshipBookmarks } from '@/components/internships/Bookmarks';
import { CompensationBadge } from '@/components/internships/CompensationBadge';
import ParticipationPanel from '@/components/internships/ParticipationPanel';
import AccountProfile, { useAccountProfile, useProfileActions } from "@/components/auth/AccountProfile";

import { logout } from "@/lib/auth-session";
import { getVideoCallWindowState } from "@/lib/appointment-window";
import { ViewPrescriptionDialog } from "@/components/appointments/PrescriptionModals";

import { useState, useEffect } from "react";
import { apiFetch } from "@/lib/auth-api";
import Link from "next/link";
import HomeRoundedIcon from "@mui/icons-material/HomeRounded";
import { useRouter } from "next/navigation";
import {
  Alert,
  Avatar,
  Badge,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Drawer,
  IconButton,
  LinearProgress,
  List,
  ListItemButton,
  ListItemIcon,
  Menu,
  MenuItem,
  Popover,
  Snackbar,
  ListItemText,
  Rating,
  Stack,
  TextField,
  Typography,
} from "@mui/material";

import DashboardRoundedIcon from "@mui/icons-material/DashboardRounded";
import WorkOutlineRoundedIcon from "@mui/icons-material/WorkOutlineRounded";
import AssignmentOutlinedIcon from "@mui/icons-material/AssignmentOutlined";
import BookmarkBorderRoundedIcon from "@mui/icons-material/BookmarkBorderRounded";
import CalendarMonthRoundedIcon from "@mui/icons-material/CalendarMonthRounded";
import PersonOutlineRoundedIcon from "@mui/icons-material/PersonOutlineRounded";
import NotificationsNoneRoundedIcon from "@mui/icons-material/NotificationsNoneRounded";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import MenuRoundedIcon from "@mui/icons-material/MenuRounded";
import LogoutRoundedIcon from "@mui/icons-material/LogoutRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import SchoolRoundedIcon from "@mui/icons-material/SchoolRounded";
import TrendingUpRoundedIcon from "@mui/icons-material/TrendingUpRounded";
import EventAvailableRoundedIcon from "@mui/icons-material/EventAvailableRounded";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";

import { motion } from "framer-motion";

type Section =
  | "Overview"
  | "Find Internships"
  | "My Applications"
  | "Saved Internships"
  | "AI Career Tools"
  | "Appointments"
  | "My Profile"
  | "Notifications"
  | "Settings";

const navigation: {
  label: Section;
  icon: React.ReactNode;
}[] = [
  { label: "Overview", icon: <DashboardRoundedIcon /> },
  { label: "Find Internships", icon: <WorkOutlineRoundedIcon /> },
  { label: "My Applications", icon: <AssignmentOutlinedIcon /> },
  { label: "Saved Internships", icon: <BookmarkBorderRoundedIcon /> },
  { label: "AI Career Tools", icon: <AutoAwesomeRoundedIcon /> },
  { label: "Appointments", icon: <CalendarMonthRoundedIcon /> },
  { label: "My Profile", icon: <PersonOutlineRoundedIcon /> },
  { label: "Notifications", icon: <NotificationsNoneRoundedIcon /> },
  { label: "Settings", icon: <SettingsOutlinedIcon /> },
];

type SavedApplication = {id:string;status:string;appliedAt:string;internship: {id?:string;title:string;companyName:string;location:string;organization?:{id:string}|null} | null};



function StudentDashboard() {
  const [viewApplication, setViewApplication] = useState<string | null>(null);
  const account = useAccountProfile();
  const [applicationRows, setApplicationRows] = useState<SavedApplication[]>([]);
  const [applicationError, setApplicationError] = useState('');
  const [applicationsLoading, setApplicationsLoading] = useState(true);
  const [applicationRetry, setApplicationRetry] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    setApplicationsLoading(true); setApplicationError('');
    apiFetch('/internships/my-applications', {signal: abort.signal}).then(r => r.json()).then(rows => {
      if (!abort.signal.aborted) setApplicationRows(rows);
    }).catch(e => { if (!abort.signal.aborted) setApplicationError(e.message); })
      .finally(() => { if (!abort.signal.aborted) setApplicationsLoading(false); });
    return () => abort.abort();
  }, [account.id, applicationRetry]);
  const [rateOrg, setRateOrg] = useState<{ organizationId: string; company: string } | null>(null);
  const [orgRating, setOrgRating] = useState<number>(5);
  const [orgComment, setOrgComment] = useState("");
  const [orgBusy, setOrgBusy] = useState(false);
  const [orgError, setOrgError] = useState("");
  const [rxAppointmentId, setRxAppointmentId] = useState<string | null>(null);
  const [rateDoctorTarget, setRateDoctorTarget] = useState<{ doctorId: string; doctorName: string } | null>(null);
  const [docRating, setDocRating] = useState<number>(5);
  const [docComment, setDocComment] = useState("");
  const [docBusy, setDocBusy] = useState(false);
  const [docError, setDocError] = useState("");
  const applications = applicationRows.map(a => ({id:a.id,organizationId:a.internship?.organization?.id || null,company:a.internship?.companyName || 'Organization unavailable',position:a.internship?.title || 'Internship unavailable',category:a.internship?.location || '',status:a.status,date:new Date(a.appliedAt).toLocaleDateString(),color:'#E7F7F5'}));
  const { edit: editAccountProfile, refresh: refreshAccount } = useProfileActions();
  const appointments=(account.appointments || []).map(a=>{
    const extra = a as typeof a & { visitType?: string; consultationType?: string; videoCallUrl?: string; hasPrescription?: boolean };
    return {
      id: a.id,
      doctorId: a.doctor?.id || '',
      doctor: a.doctor?.name || 'Name not provided',
      specialty: a.doctor?.specialization || 'Not provided',
      date: new Date(a.appointmentDate).toLocaleDateString(),
      rawDate: a.appointmentDate,
      time: a.slotTime || 'Not provided',
      status: a.status,
      visitType: extra.visitType || extra.consultationType || (extra.videoCallUrl ? 'Online' : 'In-Clinic'),
      videoCallUrl: extra.videoCallUrl || '',
      hasPrescription: Boolean(extra.hasPrescription),
    };
  });
  const router = useRouter();

  const [activeSection, setActiveSection] =
    useState<Section>("Overview");

  const [mobileOpen, setMobileOpen] = useState(false);

  const [notice, setNotice] = useState("");
  const [notifAnchor, setNotifAnchor] = useState<HTMLElement | null>(null);
  const [profileAnchor, setProfileAnchor] = useState<HTMLElement | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState("");

  const [profile, setProfile] = useState({
    name: account.name || "",
    email: account.email,
    phone: "",
    university: "",
    degree: "",
    semester: "",
    city: "",
    skills: "",
    bio: "",
  });

  useEffect(() => {
    let active = true;
    setProfileLoading(true);
    apiFetch("/students/me/profile")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setProfile({
          name: data.name || account.name || "",
          email: data.email || account.email,
          phone: data.phone || "",
          university: data.university || "",
          degree: data.degree || "",
          semester: data.semester || "",
          city: data.city || "",
          skills: data.skills || "",
          bio: data.bio || "",
        });
      })
      .catch(() => {
        try {
          const cached = window.localStorage.getItem("hc_student_profile_v1");
          if (cached && active) {
            const parsed = JSON.parse(cached);
            setProfile((p) => ({ ...p, ...parsed, name: parsed.name || account.name || p.name, email: account.email }));
          }
        } catch {}
      })
      .finally(() => {
        if (active) setProfileLoading(false);
      });
    return () => {
      active = false;
    };
  }, [account.name, account.email]);

  async function saveStudentProfile() {
    if (profileSaving) return;
    setProfileSaving(true);
    setProfileError("");
    try {
      const payload = {
        name: profile.name.trim(),
        phone: profile.phone.trim(),
        university: profile.university.trim(),
        degree: profile.degree.trim(),
        semester: profile.semester.trim(),
        city: profile.city.trim(),
        skills: profile.skills.trim(),
        bio: profile.bio.trim(),
      };
      const res = await apiFetch("/students/me/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.message || "Could not save student profile.");
      const updated = {
        name: data?.name ?? payload.name,
        email: data?.email ?? profile.email,
        phone: data?.phone ?? payload.phone,
        university: data?.university ?? payload.university,
        degree: data?.degree ?? payload.degree,
        semester: data?.semester ?? payload.semester,
        city: data?.city ?? payload.city,
        skills: data?.skills ?? payload.skills,
        bio: data?.bio ?? payload.bio,
      };
      setProfile(updated);
      try {
        window.localStorage.setItem("hc_student_profile_v1", JSON.stringify(updated));
      } catch {}
      setNotice("Student profile saved successfully.");
      await refreshAccount().catch(() => {});
    } catch (e) {
      setProfileError(e instanceof Error ? e.message : "Could not save student profile.");
    } finally {
      setProfileSaving(false);
    }
  }

  const profileCompletionPct = Math.round(
    ([
      profile.name,
      profile.phone,
      profile.university,
      profile.degree,
      profile.semester,
      profile.city,
      profile.skills,
      profile.bio,
    ].filter((v) => String(v || "").trim().length > 0).length /
      8) *
      100,
  );

  const bookmarks = useInternshipBookmarks();
  const savedItems = bookmarks.items;

  const navigateTo = (section: Section) => {
    setMobileOpen(false);
    setNotice("");

    if (section === "Find Internships") {
      router.push("/internship");
      return;
    }

    if (section === "My Applications") {
      setActiveSection("My Applications");
      return;
    }

    setActiveSection(section);
  };

  const handleLogout = logout;

  const statusColor = (status: string) => {
    if (status === "Shortlisted" || status === "Confirmed") {
      return {
        bgcolor: "#E4F6ED",
        color: "#168052",
      };
    }

    if (status === "Under Review") {
      return {
        bgcolor: "#E8F0FF",
        color: "#315CCB",
      };
    }

    return {
      bgcolor: "#FFF2DF",
      color: "#A76512",
    };
  };

  const SidebarContent = () => (
    <Stack
      sx={{
        height: "100%",
        p: 2.5,
        bgcolor: "#FFFFFF",
        overflow: "hidden",
      }}
    >
      <Stack
        direction="row"
        spacing={1.5}
        sx={{
          alignItems: "center",
          mb: 3,
          px: 1,
          flexShrink: 0,
        }}
      >
        <Box
          sx={{
            width: 44,
            height: 44,
            borderRadius: "14px",
            bgcolor: "#07998F",
            color: "#FFFFFF",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <SchoolRoundedIcon />
        </Box>

        <Box>
          <Typography
            sx={{
              fontWeight: 800,
              fontSize: 18,
              color: "#15384B",
            }}
          >
            MedBridge
          </Typography>

          <Typography
            sx={{
              fontSize: 11,
              color: "#07998F",
              fontWeight: 700,
              letterSpacing: 1,
            }}
          >
            STUDENT PORTAL
          </Typography>
        </Box>
      </Stack>

      <Typography
        sx={{
          px: 1.5,
          mb: 1.5,
          fontSize: 11,
          fontWeight: 800,
          color: "#8A9BA5",
          letterSpacing: 1.2,
        }}
      >
        WORKSPACE
      </Typography>

      <List
        disablePadding
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
          gap: 0.5,
          pr: 0.5,
        }}
      >
        {navigation.map((item) => (
          <ListItemButton
            key={item.label}
            onClick={() => navigateTo(item.label)}
            selected={activeSection === item.label}
            sx={{
              borderRadius: "12px",
              py: 1.2,
              px: 1.5,
              color:
                activeSection === item.label
                  ? "#07998F"
                  : "#637987",
              "&.Mui-selected": {
                bgcolor: "#E7F7F5",
                color: "#07998F",
              },
              "&.Mui-selected:hover": {
                bgcolor: "#DDF2EF",
              },
              "&:hover": {
                bgcolor: "#F4F9FA",
              },
              transition: "all 0.2s ease",
            }}
          >
            <ListItemIcon
              sx={{
                minWidth: 38,
                color: "inherit",
              }}
            >
              {item.icon}
            </ListItemIcon>

           <ListItemText
  primary={item.label}
  slotProps={{
    primary: {
      sx: {
        fontSize: 13,
        fontWeight:
          activeSection === item.label ? 700 : 500,
      },
    },
  }}
/>
          </ListItemButton>
        ))}
      </List>

      <Box sx={{ flexShrink: 0, pt: 1.5 }}>
      <Card
        elevation={0}
        sx={{
          mb: 1.5,
          borderRadius: "16px",
          bgcolor: "#EAF7F5",
          border: "1px solid #D7EFEB",
        }}
      >
        <CardContent sx={{ p: 2 }}>
          <AutoAwesomeRoundedIcon
            sx={{
              color: "#07998F",
              mb: 1,
            }}
          />

          <Typography
            sx={{
              fontWeight: 800,
              fontSize: 13,
              color: "#15384B",
              mb: 0.5,
            }}
          >
            Build your future
          </Typography>

          <Typography
            sx={{
              fontSize: 11,
              color: "#507283",
              mb: 1.5,
              lineHeight: 1.6,
            }}
          >
            Explore opportunities and grow your healthcare career.
          </Typography>

          <Button
            fullWidth
            size="small"
            variant="contained"
            onClick={() => navigateTo("Find Internships")}
            endIcon={<ArrowForwardRoundedIcon />}
            sx={{
              textTransform: "none",
              bgcolor: "#07998F",
              borderRadius: "9px",
              boxShadow: "none",
              "&:hover": {
                bgcolor: "#067D75",
                boxShadow: "none",
              },
            }}
          >
            Explore
          </Button>
        </CardContent>
      </Card>

      <Divider sx={{ mb: 1.5 }} />

      <ListItemButton
        component={Link}
        href="/"
        sx={{
          borderRadius: "12px",
          color: "#526979",
          py: 1.1,
          mb: 0.5,
        }}
      >
        <ListItemIcon sx={{ minWidth: 38, color: "inherit" }}>
          <HomeRoundedIcon />
        </ListItemIcon>
        <ListItemText
          primary="Back to Website"
          slotProps={{ primary: { sx: { fontSize: 13, fontWeight: 600 } } }}
        />
      </ListItemButton>

      <ListItemButton
        onClick={handleLogout}
        sx={{
          borderRadius: "12px",
          color: "#D14C4C",
          py: 1.2,
        }}
      >
        <ListItemIcon
          sx={{
            minWidth: 38,
            color: "inherit",
          }}
        >
          <LogoutRoundedIcon />
        </ListItemIcon>

        <ListItemText
  primary="Logout"
  slotProps={{
    primary: {
      sx: {
        fontSize: 13,
        fontWeight: 600,
      },
    },
  }}
/>
      </ListItemButton>
      </Box>
    </Stack>
  );

  const StatCard = ({
    title,
    value,
    subtitle,
    icon,
    color,
    onClick,
  }: {
    title: string;
    value: string;
    subtitle: string;
    icon: React.ReactNode;
    color: string;
    onClick?: () => void;
  }) => (
    <Card
      elevation={0}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      sx={{
        height: "100%",
        borderRadius: "18px",
        border: "1px solid #E7EEF1",
        cursor: onClick ? "pointer" : "default",
        transition: "transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease",
        "&:hover": {
          transform: "translateY(-4px)",
          boxShadow: "0 12px 30px rgba(21,56,75,0.08)",
          ...(onClick ? { borderColor: "#07998F" } : {}),
        },
      }}
    >
      <CardContent sx={{ p: 2.5 }}>
        <Stack
          direction="row"
          sx={{
            alignItems: "center",
            justifyContent: "space-between",
            mb: 2,
          }}
        >
          <Typography
            sx={{
              color: "#6E8490",
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            {title}
          </Typography>

          <Box
            sx={{
              width: 42,
              height: 42,
              borderRadius: "13px",
              bgcolor: color,
              color: "#FFFFFF",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {icon}
          </Box>
        </Stack>

        <Typography
          sx={{
            fontSize: 30,
            fontWeight: 800,
            color: "#15384B",
            lineHeight: 1.2,
          }}
        >
          {value}
        </Typography>

        <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mt: 1 }}>
          <Typography
            sx={{
              color: "#81939C",
              fontSize: 11,
            }}
          >
            {subtitle}
          </Typography>
          {onClick && (
            <Typography sx={{ color: "#07998F", fontSize: 11.5, fontWeight: 700 }}>
              View →
            </Typography>
          )}
        </Stack>
      </CardContent>
    </Card>
  );

  const SectionHeading = ({
    title,
    subtitle,
  }: {
    title: string;
    subtitle: string;
  }) => (
    <Box sx={{ mb: 3 }}>
      <Typography
        sx={{
          fontSize: { xs: 22, md: 27 },
          fontWeight: 800,
          color: "#15384B",
          mb: 0.5,
        }}
      >
        {title}
      </Typography>

      <Typography
        sx={{
          fontSize: 13,
          color: "#718692",
        }}
      >
        {subtitle}
      </Typography>
    </Box>
  );

  const renderApplications = () => (
    <Card
      elevation={0}
      sx={{
        border: "1px solid #E7EEF1",
        borderRadius: "18px",
      }}
    >
      <CardContent sx={{ p: { xs: 2, md: 3 } }}>
        <Stack
          direction="row"
          sx={{
            alignItems: "center",
            justifyContent: "space-between",
            mb: 2.5,
            gap: 1,
          }}
        >
          <Typography
            sx={{
              fontSize: 17,
              fontWeight: 800,
              color: "#15384B",
            }}
          >
            My Applications
          </Typography>

          <Chip
            label={applicationsLoading ? 'Loading applications' : applicationError ? 'Applications unavailable' : `${applications.length} applications`}
            size="small"
            sx={{
              bgcolor: "#E7F7F5",
              color: "#07877F",
              fontWeight: 700,
            }}
          />
        </Stack>

        <Stack spacing={1.5}>
          {applicationsLoading ? <LinearProgress aria-label="Loading applications" /> : applicationError ? <Alert severity="error" action={<Button onClick={() => setApplicationRetry(n => n + 1)}>Retry</Button>}>{applicationError}</Alert> : !applications.length ? <Alert severity="info">No applications submitted yet.</Alert> : null}
          {!applicationsLoading && !applicationError && applications.map((application) => (
            <Box
              key={application.id}
              sx={{
                p: 2,
                border: "1px solid #EDF1F3",
                borderRadius: "14px",
              }}
            >
              <Stack
                direction={{ xs: "column", sm: "row" }}
                sx={{
                  alignItems: { xs: "flex-start", sm: "center" },
                  justifyContent: "space-between",
                  gap: 1.5,
                }}
              >
                <Stack
                  direction="row"
                  spacing={1.5}
                  sx={{
                    alignItems: "center",
                  }}
                >
                  <Avatar
                    variant="rounded"
                    sx={{
                      bgcolor: application.color,
                      color: "#15384B",
                      width: 46,
                      height: 46,
                      borderRadius: "13px",
                    }}
                  >
                    <WorkOutlineRoundedIcon />
                  </Avatar>

                  <Box>
                    <Typography
                      sx={{
                        fontWeight: 700,
                        fontSize: 14,
                        color: "#15384B",
                      }}
                    >
                      {application.position}
                    </Typography>

                    <Typography
                      sx={{
                        fontSize: 12,
                        color: "#718692",
                        mt: 0.3,
                      }}
                    >
                      {application.company}
                    </Typography>

                    <Typography
                      sx={{
                        fontSize: 11,
                        color: "#9AA8AF",
                        mt: 0.5,
                      }}
                    >
                      {application.date}
                    </Typography>
                  </Box>
                </Stack>

                <Chip
                  label={application.status}
                  size="small"
                  sx={{
                    ...statusColor(application.status),
                    fontWeight: 700,
                    fontSize: 11,
                  }}
                />
              </Stack>
              <Stack direction="row" spacing={1} sx={{ mt: 1, flexWrap: "wrap" }}>
                <Button size="small" onClick={() => setViewApplication(application.id)}>View Application</Button>
                {application.organizationId && (
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => {
                      setRateOrg({ organizationId: application.organizationId!, company: application.company });
                      setOrgRating(5);
                      setOrgComment("");
                      setOrgError("");
                    }}
                    sx={{ textTransform: "none", fontWeight: 700, borderColor: "#F59E0B", color: "#B45309" }}
                  >
                    Rate Organization ★
                  </Button>
                )}
              </Stack>
              {viewApplication === application.id && <ApplicationDetailsDialog id={application.id} onClose={() => setViewApplication(null)} />}
              {application.status === 'Accepted' && <ParticipationPanel applicationId={application.id} role="student" />}
            </Box>
          ))}
        </Stack>
      </CardContent>
    </Card>
  );

  const renderAppointments = () => (
    <Card
      elevation={0}
      sx={{
        border: "1px solid #E7EEF1",
        borderRadius: "18px",
      }}
    >
      <CardContent sx={{ p: { xs: 2, md: 3 } }}>
        <Typography
          sx={{
            fontSize: 18,
            fontWeight: 800,
            color: "#15384B",
            mb: 2.5,
          }}
        >
          My Appointments
        </Typography>

        <Stack spacing={2}>
          {appointments.map((appointment, idx) => {
            const win = getVideoCallWindowState(appointment.rawDate, appointment.time);
            const isOnline =
              appointment.visitType.toLowerCase() === "online" ||
              Boolean(appointment.videoCallUrl);
            const canShowVideo = appointment.status === "Confirmed" && isOnline;
            return (
              <Box
                key={appointment.id || `${appointment.doctor}-${idx}`}
                sx={{
                  p: 2,
                  borderRadius: "14px",
                  bgcolor: "#F8FBFC",
                  border: "1px solid #EDF1F3",
                }}
              >
                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  sx={{
                    alignItems: { xs: "flex-start", sm: "center" },
                    justifyContent: "space-between",
                    gap: 1.5,
                  }}
                >
                  <Stack
                    direction="row"
                    spacing={1.5}
                    sx={{
                      alignItems: "center",
                    }}
                  >
                    <Avatar
                      sx={{
                        width: 46,
                        height: 46,
                        bgcolor: "#DDF3EF",
                        color: "#07877F",
                      }}
                    >
                      <EventAvailableRoundedIcon />
                    </Avatar>

                    <Box>
                      <Typography
                        sx={{
                          fontWeight: 700,
                          color: "#15384B",
                        }}
                      >
                        {appointment.doctor}
                      </Typography>

                      <Typography
                        sx={{
                          fontSize: 12,
                          color: "#718692",
                        }}
                      >
                        {appointment.specialty}
                      </Typography>

                      <Typography
                        sx={{
                          fontSize: 12,
                          mt: 0.5,
                          color: "#507283",
                        }}
                      >
                        {appointment.date} · {appointment.time}
                      </Typography>
                    </Box>
                  </Stack>

                  <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }}>
                    <Chip
                      label={appointment.status}
                      size="small"
                      sx={{
                        ...statusColor(appointment.status),
                        fontWeight: 700,
                      }}
                    />
                    {canShowVideo && (
                      win.isWithinWindow ? (
                        <Button
                          component={Link}
                          href={`/online?appointmentId=${encodeURIComponent(appointment.id)}`}
                          size="small"
                          variant="contained"
                          sx={{
                            borderRadius: 2,
                            bgcolor: "#07998F",
                            textTransform: "none",
                            fontWeight: 700,
                          }}
                        >
                          Join Video Call
                        </Button>
                      ) : (
                        <Button
                          size="small"
                          variant="outlined"
                          disabled
                          sx={{
                            borderRadius: 2,
                            textTransform: "none",
                            fontWeight: 700,
                          }}
                        >
                          {win.label}
                        </Button>
                      )
                    )}
                    {appointment.hasPrescription && (
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => setRxAppointmentId(appointment.id)}
                        sx={{
                          borderRadius: 2,
                          textTransform: "none",
                          fontWeight: 700,
                          borderColor: "#07998F",
                          color: "#07998F",
                        }}
                      >
                        View &amp; Print E-Prescription
                      </Button>
                    )}
                    {appointment.status === "Completed" && appointment.doctorId && (
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => {
                          setRateDoctorTarget({ doctorId: appointment.doctorId, doctorName: appointment.doctor });
                          setDocRating(5);
                          setDocComment("");
                          setDocError("");
                        }}
                        sx={{
                          borderRadius: 2,
                          textTransform: "none",
                          fontWeight: 700,
                          borderColor: "#F59E0B",
                          color: "#B45309",
                        }}
                      >
                        Rate Doctor ★
                      </Button>
                    )}
                  </Stack>
                </Stack>
              </Box>
            );
          })}
        </Stack>

        <Button
          component={Link}
          href="/finddoctor"
          variant="outlined"
          endIcon={<ArrowForwardRoundedIcon />}
          sx={{
            mt: 2.5,
            borderRadius: "10px",
            textTransform: "none",
            color: "#07998F",
            borderColor: "#07998F",
          }}
        >
          Find a Doctor
        </Button>
      </CardContent>
    </Card>
  );

  const renderProfile = () => (
    <Card
      elevation={0}
      sx={{
        border: "1px solid #E7EEF1",
        borderRadius: "18px",
        maxWidth: 820,
      }}
    >
      <CardContent sx={{ p: { xs: 2.5, md: 4 } }}>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={2}
          sx={{
            alignItems: { xs: "flex-start", sm: "center" },
            justifyContent: "space-between",
            mb: 3,
          }}
        >
          <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
            <Avatar
              sx={{
                width: 68,
                height: 68,
                bgcolor: "#07998F",
                fontSize: 25,
                fontWeight: 700,
              }}
            >
              {(profile.name || "S").charAt(0).toUpperCase()}
            </Avatar>

            <Box>
              <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }}>
                <Typography
                  sx={{
                    fontSize: 20,
                    fontWeight: 800,
                    color: "#15384B",
                  }}
                >
                  {profile.name || "Student"}
                </Typography>
                <Chip
                  label="Verified Student"
                  size="small"
                  sx={{ bgcolor: "#E6F7F5", color: "#07998F", fontWeight: 700 }}
                />
              </Stack>
              <Typography
                sx={{
                  fontSize: 13,
                  color: "#718692",
                  mt: 0.4,
                }}
              >
                {[profile.degree, profile.university].filter(Boolean).join(" · ") || "Complete your academic & clinical profile"}
              </Typography>
            </Box>
          </Stack>
          <Chip label={`${profileCompletionPct}% Complete`} size="small" variant="outlined" />
        </Stack>

        <Divider sx={{ mb: 3 }} />

        {profileError && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setProfileError("")}>
            {profileError}
          </Alert>
        )}

        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2 }}>
          <TextField
            fullWidth
            label="Full Name"
            value={profile.name}
            onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))}
            disabled={profileLoading || profileSaving}
          />
          <TextField
            fullWidth
            label="Email Address"
            value={profile.email}
            slotProps={{ input: { readOnly: true } }}
          />
          <TextField
            fullWidth
            label="Phone Number"
            placeholder="0300-1234567"
            value={profile.phone}
            onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))}
            disabled={profileLoading || profileSaving}
          />
          <TextField
            fullWidth
            label="University / Institute"
            placeholder="e.g. King Edward Medical University"
            value={profile.university}
            onChange={(e) => setProfile((p) => ({ ...p, university: e.target.value }))}
            disabled={profileLoading || profileSaving}
          />
          <TextField
            fullWidth
            label="Degree / Field of Study"
            placeholder="e.g. MBBS, DPT, BSCS, Nursing"
            value={profile.degree}
            onChange={(e) => setProfile((p) => ({ ...p, degree: e.target.value }))}
            disabled={profileLoading || profileSaving}
          />
          <TextField
            fullWidth
            label="Semester / Graduation Year"
            placeholder="e.g. 6th Semester / 2027"
            value={profile.semester}
            onChange={(e) => setProfile((p) => ({ ...p, semester: e.target.value }))}
            disabled={profileLoading || profileSaving}
          />
          <TextField
            fullWidth
            label="City"
            placeholder="e.g. Lahore"
            value={profile.city}
            onChange={(e) => setProfile((p) => ({ ...p, city: e.target.value }))}
            disabled={profileLoading || profileSaving}
          />
          <TextField
            fullWidth
            label="Skills / Clinical Interests"
            placeholder="e.g. Cardiology, Clinical Research, Python"
            value={profile.skills}
            onChange={(e) => setProfile((p) => ({ ...p, skills: e.target.value }))}
            disabled={profileLoading || profileSaving}
          />
          <Box sx={{ gridColumn: { sm: "1 / -1" } }}>
            <TextField
              fullWidth
              multiline
              rows={3}
              label="Bio / Career Objective"
              placeholder="Briefly describe your clinical or career goals..."
              value={profile.bio}
              onChange={(e) => setProfile((p) => ({ ...p, bio: e.target.value }))}
              disabled={profileLoading || profileSaving}
            />
          </Box>
        </Box>

        <Stack direction="row" spacing={1.5} sx={{ mt: 3 }}>
          <Button
            variant="contained"
            onClick={saveStudentProfile}
            disabled={profileLoading || profileSaving}
            sx={{
              bgcolor: "#07998F",
              borderRadius: "10px",
              px: 3,
              textTransform: "none",
              fontWeight: 700,
              boxShadow: "none",
              "&:hover": {
                bgcolor: "#067D75",
                boxShadow: "none",
              },
            }}
          >
            {profileSaving ? "Saving..." : "Save Profile"}
          </Button>
          <Button
            variant="outlined"
            onClick={editAccountProfile}
            disabled={profileSaving}
            sx={{ borderRadius: "10px", textTransform: "none" }}
          >
            Quick Rename
          </Button>
        </Stack>
      </CardContent>
    </Card>
  );

  const renderContent = () => {
    switch (activeSection) {
      case "Overview":
        return (
          <>
            <Box
              sx={{
                mb: 3,
                p: { xs: 2.5, md: 4 },
                borderRadius: "22px",
                background:
                  "linear-gradient(120deg, #0B9C91 0%, #08756F 100%)",
                color: "#FFFFFF",
                overflow: "hidden",
                position: "relative",
              }}
            >
              <Box
                sx={{
                  position: "absolute",
                  right: -35,
                  top: -55,
                  width: 190,
                  height: 190,
                  borderRadius: "50%",
                  bgcolor: "rgba(255,255,255,0.08)",
                }}
              />

              <Stack
                direction={{ xs: "column", sm: "row" }}
                sx={{
                  alignItems: { xs: "flex-start", sm: "center" },
                  justifyContent: "space-between",
                  gap: 2,
                  position: "relative",
                  zIndex: 1,
                }}
              >
                <Box>
                  <Typography
                    sx={{
                      fontSize: 12,
                      opacity: 0.85,
                      mb: 1,
                      fontWeight: 600,
                    }}
                  >
                    STUDENT DASHBOARD
                  </Typography>

                  <Typography
                    sx={{
                      fontSize: { xs: 24, md: 31 },
                      fontWeight: 800,
                      mb: 1,
                    }}
                  >
                    Welcome back, {profile.name.trim() || 'Student'}!
                  </Typography>

                  <Typography
                    sx={{
                      fontSize: 13,
                      maxWidth: 460,
                      lineHeight: 1.8,
                      opacity: 0.9,
                    }}
                  >
                    Track your applications, manage appointments,
                    and discover your next healthcare opportunity.
                  </Typography>
                </Box>

                <Button
                  className="medbridge-hero-white-btn"
                  variant="contained"
                  onClick={() => navigateTo("Find Internships")}
                  endIcon={<ArrowForwardRoundedIcon />}
                  sx={{
                    bgcolor: "#FFFFFF",
                    color: "#07998F",
                    borderRadius: "11px",
                    px: 2.5,
                    py: 1.2,
                    fontWeight: 700,
                    textTransform: "none",
                    whiteSpace: "nowrap",
                    "&:hover": {
                      bgcolor: "#F0FAF8",
                      color: "#FFFFFF",
                    },
                  }}
                >
                  Explore Internships
                </Button>
              </Stack>
            </Box>

            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: {
                  xs: "1fr",
                  sm: "repeat(2, minmax(0, 1fr))",
                  lg: "repeat(4, minmax(0, 1fr))",
                },
                gap: 2,
                mb: 3,
              }}
            >
              <StatCard
                title="Applications"
                value={applicationsLoading ? 'Loading' : applicationError ? 'Unavailable' : String(applications.length)}
                subtitle="Your saved applications"
                icon={<AssignmentOutlinedIcon />}
                color="#07998F"
                onClick={() => navigateTo("My Applications")}
              />

              <StatCard
                title="Saved Internships"
                value={bookmarks.loading ? 'Loading' : bookmarks.error || !bookmarks.available ? 'Unavailable' : String(savedItems.length)}
                subtitle="Opportunities bookmarked"
                icon={<BookmarkBorderRoundedIcon />}
                color="#4777D9"
                onClick={() => navigateTo("Saved Internships")}
              />

              <StatCard
                title="Appointments"
                value={String(appointments.length)}
                subtitle="Upcoming appointments"
                icon={<CalendarMonthRoundedIcon />}
                color="#E6A23C"
                onClick={() => navigateTo("Appointments")}
              />

              <StatCard
                title="Profile Completion"
                value={`${profileCompletionPct}%`}
                subtitle="Keep your profile updated"
                icon={<TrendingUpRoundedIcon />}
                color="#845AD8"
                onClick={() => navigateTo("My Profile")}
              />
            </Box>

            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: {
                  xs: "1fr",
                  lg: "minmax(0, 1.35fr) minmax(0, 1fr)",
                },
                gap: 2.5,
              }}
            >
              <Box>{renderApplications()}</Box>

              <Card
                elevation={0}
                sx={{
                  border: "1px solid #E7EEF1",
                  borderRadius: "18px",
                  height: "fit-content",
                }}
              >
                <CardContent sx={{ p: 3 }}>
                  <Typography
                    sx={{
                      fontSize: 17,
                      fontWeight: 800,
                      color: "#15384B",
                      mb: 1,
                    }}
                  >
                    Complete your profile
                  </Typography>

                  <Typography
                    sx={{
                      fontSize: 12,
                      color: "#718692",
                      mb: 2.5,
                      lineHeight: 1.8,
                    }}
                  >
                    A complete profile helps organizations understand
                    your education and experience.
                  </Typography>

                  <Stack
                    direction="row"
                    sx={{
                      alignItems: "center",
                      justifyContent: "space-between",
                      mb: 1,
                    }}
                  >
                    <Typography
                      sx={{
                        fontSize: 12,
                        fontWeight: 700,
                        color: "#15384B",
                      }}
                    >
                      Profile strength
                    </Typography>

                    <Typography
                      sx={{
                        fontSize: 12,
                        fontWeight: 800,
                        color: "#07998F",
                      }}
                    >
                      80%
                    </Typography>
                  </Stack>

                  <LinearProgress
                    variant="determinate"
                    value={80}
                    sx={{
                      height: 8,
                      borderRadius: 5,
                      bgcolor: "#E8F0F2",
                      "& .MuiLinearProgress-bar": {
                        borderRadius: 5,
                        bgcolor: "#07998F",
                      },
                    }}
                  />

                  <Button
                    fullWidth
                    variant="outlined"
                    onClick={editAccountProfile}
                    sx={{
                      mt: 2.5,
                      borderRadius: "10px",
                      borderColor: "#07998F",
                      color: "#07998F",
                      textTransform: "none",
                    }}
                  >
                    Update Profile
                  </Button>
                </CardContent>
              </Card>
            </Box>
          </>
        );

      case "My Applications":
        return (
          <>
            <SectionHeading
              title="My Applications"
              subtitle="Keep track of your internship applications and their status."
            />
            {renderApplications()}
          </>
        );

      case "Saved Internships":
        return (
          <>
            <SectionHeading
              title="Saved Internships"
              subtitle="Your bookmarked opportunities."
            />

            <Card
              elevation={0}
              sx={{
                border: "1px solid #E7EEF1",
                borderRadius: "18px",
              }}
            >
              <CardContent sx={{ p: 3 }}>
                <BookmarkStatus model={bookmarks} />
                <Button disabled={bookmarks.loading || bookmarks.busy} onClick={bookmarks.refresh}>Refresh saved internships</Button>
                {bookmarks.loading ? <LinearProgress aria-label="Loading saved internships" /> : bookmarks.error || !bookmarks.available ? null : savedItems.length === 0 ? (
                  <Stack
                    sx={{
                      alignItems: "center",
                      py: 5,
                      textAlign: "center",
                    }}
                    spacing={1.5}
                  >
                    <BookmarkBorderRoundedIcon
                      sx={{
                        fontSize: 45,
                        color: "#9AADB5",
                      }}
                    />

                    <Typography
                      sx={{
                        fontWeight: 700,
                        color: "#15384B",
                      }}
                    >
                      No saved internships yet
                    </Typography>

                    <Typography
                      sx={{
                        fontSize: 13,
                        color: "#718692",
                      }}
                    >
                      Explore the internship portal to find opportunities.
                    </Typography>

                    <Button
                      onClick={() => navigateTo("Find Internships")}
                      sx={{
                        color: "#07998F",
                        textTransform: "none",
                      }}
                    >
                      Explore Internships
                    </Button>
                  </Stack>
                ) : (
                  <Stack spacing={1.5}>
                    {savedItems.map((item) => (
                      <Stack
                        key={item.id}
                        direction={{ xs: "column", sm: "row" }}
                        sx={{
                          alignItems: { xs: "flex-start", sm: "center" },
                          justifyContent: "space-between",
                          gap: 1.5,
                          p: 2,
                          border: "1px solid #EDF1F3",
                          borderRadius: "14px",
                        }}
                      >
                        <Stack
                          direction="row"
                          spacing={1.5}
                          sx={{
                            alignItems: "center",
                          }}
                        >
                          <Avatar
                            variant="rounded"
                            sx={{
                              bgcolor: "#E7F7F5",
                              color: "#07998F",
                              borderRadius: "12px",
                            }}
                          >
                            <WorkOutlineRoundedIcon />
                          </Avatar>

                          <Box>
                            <Typography
                              sx={{
                                fontWeight: 700,
                                color: "#15384B",
                              }}
                            >
                              {item.internship?.title || 'Internship no longer available'}
                            </Typography>

                            <Typography
                              sx={{
                                fontSize: 12,
                                color: "#718692",
                              }}
                            >
                              {item.internship ? `${item.internship.companyName} · ${item.internship.location}` : 'This posting is closed or unavailable. You can remove the bookmark.'}
                            </Typography>
                            {item.internship && (
                              <Box sx={{ mt: 0.75 }}>
                                <CompensationBadge row={item.internship as Record<string, unknown>} />
                              </Box>
                            )}
                          </Box>
                        </Stack>

                        <Stack direction="row" spacing={1}>
                          {item.internship && <Button component={Link} href={`/internships/${item.id}`}>View Details</Button>}
                          <BookmarkButton id={item.id} model={bookmarks} />
                        </Stack>
                      </Stack>
                    ))}
                  </Stack>
                )}
              </CardContent>
            </Card>
          </>
        );

      case "Appointments":
        return (
          <>
            <SectionHeading
              title="Appointments"
              subtitle="View your upcoming doctor appointments."
            />
            {renderAppointments()}
          </>
        );

      case "My Profile":
        return (
          <>
            <SectionHeading
              title="My Profile"
              subtitle="Manage your student and education details."
            />
            {renderProfile()}
          </>
        );

      case "Notifications":
        return (
          <>
            <SectionHeading
              title="Notifications"
              subtitle="Updates related to your MedBridge account."
            />

            <Card
              elevation={0}
              sx={{
                border: "1px solid #E7EEF1",
                borderRadius: "18px",
              }}
            >
              <CardContent sx={{ p: 2 }}>
                {[
                  {
                    title: "Welcome to MedBridge AI",
                    message:
                      "Explore healthcare opportunities and manage your student profile.",
                    time: "Welcome",
                  },
                  {
                    title: "Keep your profile updated",
                    message:
                      "Add accurate education details before applying for internships.",
                    time: "Profile reminder",
                  },
                  {
                    title: "Explore internship opportunities",
                    message:
                      "Visit the internship portal to discover relevant openings.",
                    time: "Career",
                  },
                ].map((item) => (
                  <Stack
                    key={item.title}
                    direction="row"
                    spacing={2}
                    sx={{
                      p: 2,
                      alignItems: "flex-start",
                      borderBottom: "1px solid #EDF1F3",
                    }}
                  >
                    <Avatar
                      sx={{
                        bgcolor: "#E7F7F5",
                        color: "#07998F",
                        width: 42,
                        height: 42,
                      }}
                    >
                      <NotificationsNoneRoundedIcon />
                    </Avatar>

                    <Box sx={{ flex: 1 }}>
                      <Typography
                        sx={{
                          fontWeight: 700,
                          fontSize: 14,
                          color: "#15384B",
                        }}
                      >
                        {item.title}
                      </Typography>

                      <Typography
                        sx={{
                          mt: 0.5,
                          fontSize: 12,
                          color: "#718692",
                          lineHeight: 1.7,
                        }}
                      >
                        {item.message}
                      </Typography>

                      <Typography
                        sx={{
                          mt: 1,
                          fontSize: 11,
                          color: "#07998F",
                          fontWeight: 700,
                        }}
                      >
                        {item.time}
                      </Typography>
                    </Box>
                  </Stack>
                ))}
              </CardContent>
            </Card>
          </>
        );

      case "AI Career Tools":
        return (
          <>
            <SectionHeading
              title="AI Career Tools"
              subtitle="Check internship CV alignment and polish wording while keeping every detail factual."
            />
            <AiCareerTools />
          </>
        );

      case "Settings":
        return (
          <>
            <SectionHeading
              title="Settings"
              subtitle="Manage your account preferences."
            />

            <Card
              elevation={0}
              sx={{
                border: "1px solid #E7EEF1",
                borderRadius: "18px",
                maxWidth: 720,
              }}
            >
              <CardContent sx={{ p: 3 }}>
                <Typography
                  sx={{
                    fontWeight: 800,
                    color: "#15384B",
                    mb: 1,
                  }}
                >
                  Account Settings
                </Typography>

                <Typography
                  sx={{
                    color: "#718692",
                    fontSize: 13,
                    lineHeight: 1.8,
                    mb: 2.5,
                  }}
                >
                  Update your profile information or sign out of your
                  student account.
                </Typography>

                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  sx={{
                    gap: 1.5,
                  }}
                >
                  <Button
                    variant="outlined"
                    onClick={() => navigateTo("My Profile")}
                    sx={{
                      borderColor: "#07998F",
                      color: "#07998F",
                      borderRadius: "10px",
                      textTransform: "none",
                    }}
                  >
                    My Profile
                  </Button>

                  <Button
                    variant="contained"
                    onClick={handleLogout}
                    startIcon={<LogoutRoundedIcon />}
                    sx={{
                      bgcolor: "#D14C4C",
                      borderRadius: "10px",
                      textTransform: "none",
                      boxShadow: "none",
                      "&:hover": {
                        bgcolor: "#B63A3A",
                        boxShadow: "none",
                      },
                    }}
                  >
                    Logout
                  </Button>
                </Stack>
              </CardContent>
            </Card>
          </>
        );

      case "Find Internships":
        router.push("/internship");
        return null;

      default:
        return null;
    }
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        bgcolor: "#F5F9FA",
        display: "flex",
      }}
    >
      <Box
        component="aside"
        sx={{
          display: { xs: "none", md: "block" },
          width: 265,
          flexShrink: 0,
          borderRight: "1px solid #E7EEF1",
          bgcolor: "#FFFFFF",
        }}
      >
        <Box
          sx={{
            position: "sticky",
            top: 0,
            height: "100vh",
          }}
        >
          <SidebarContent />
        </Box>
      </Box>

      <Drawer
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        sx={{
          display: { xs: "block", md: "none" },
          "& .MuiDrawer-paper": {
            width: 280,
            boxSizing: "border-box",
          },
        }}
      >
        <SidebarContent />
      </Drawer>

      <Box
        component="main"
        sx={{
          flex: 1,
          minWidth: 0,
        }}
      >
        <Box
          sx={{
            position: "sticky",
            top: 0,
            zIndex: 10,
            bgcolor: "rgba(255,255,255,0.94)",
            backdropFilter: "blur(12px)",
            borderBottom: "1px solid #E7EEF1",
          }}
        >
          <Container
            maxWidth={false}
            sx={{
              px: { xs: 2, sm: 3, lg: 4 },
            }}
          >
            <Stack
              direction="row"
              sx={{
                minHeight: 76,
                alignItems: "center",
                justifyContent: "space-between",
                gap: 2,
              }}
            >
              <Stack
                direction="row"
                spacing={1.5}
                sx={{
                  alignItems: "center",
                }}
              >
                <IconButton
                  onClick={() => setMobileOpen(true)}
                  sx={{
                    display: { xs: "inline-flex", md: "none" },
                    color: "#15384B",
                  }}
                >
                  <MenuRoundedIcon />
                </IconButton>

                <Box>
                  <Typography
                    sx={{
                      fontSize: { xs: 17, md: 20 },
                      fontWeight: 800,
                      color: "#15384B",
                    }}
                  >
                    {activeSection}
                  </Typography>

                  <Typography
                    sx={{
                      display: { xs: "none", sm: "block" },
                      fontSize: 11,
                      color: "#81939C",
                    }}
                  >
                    MedBridge AI / Student Portal
                  </Typography>
                </Box>
              </Stack>

              <Stack
                direction="row"
                spacing={1.5}
                sx={{
                  alignItems: "center",
                }}
              >
                <IconButton
                  aria-label="Notifications"
                  onClick={(e) => setNotifAnchor(e.currentTarget)}
                  sx={{
                    width: 42,
                    height: 42,
                    border: "1px solid #E7EEF1",
                    borderRadius: "12px",
                    color: "#507283",
                  }}
                >
                  <Badge badgeContent={applications.length} color="primary" max={9}>
                    <NotificationsNoneRoundedIcon />
                  </Badge>
                </IconButton>
                <Popover
                  open={Boolean(notifAnchor)}
                  anchorEl={notifAnchor}
                  onClose={() => setNotifAnchor(null)}
                  anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
                  transformOrigin={{ vertical: "top", horizontal: "right" }}
                  slotProps={{
                    paper: { sx: { width: 320, p: 2, mt: 1, borderRadius: 3, border: "1px solid #E7EEF1" } },
                  }}
                >
                  <Typography sx={{ fontWeight: 800, fontSize: 14, color: "#15384B", mb: 1 }}>
                    Application Updates
                  </Typography>
                  <Divider sx={{ mb: 1 }} />
                  {applications.length === 0 ? (
                    <Typography sx={{ fontSize: 12.5, color: "#718692", py: 1.5 }}>
                      No recent internship application updates yet.
                    </Typography>
                  ) : (
                    <Stack spacing={1} sx={{ maxHeight: 260, overflowY: "auto" }}>
                      {applications.slice(0, 5).map((app) => (
                        <Box
                          key={app.id}
                          onClick={() => {
                            setNotifAnchor(null);
                            navigateTo("My Applications");
                          }}
                          sx={{
                            p: 1.2,
                            borderRadius: 2,
                            cursor: "pointer",
                            bgcolor: "#F8FAFC",
                            "&:hover": { bgcolor: "#E7F7F5" },
                          }}
                        >
                          <Typography sx={{ fontSize: 12.5, fontWeight: 700, color: "#15384B" }}>
                            {app.position}
                          </Typography>
                          <Typography sx={{ fontSize: 11.5, color: "#718692" }}>
                            {app.company} · Status: {app.status}
                          </Typography>
                        </Box>
                      ))}
                    </Stack>
                  )}
                </Popover>

                <Stack
                  direction="row"
                  spacing={1}
                  role="button"
                  tabIndex={0}
                  aria-label="Open student profile menu"
                  onClick={(e) => setProfileAnchor(e.currentTarget)}
                  sx={{
                    alignItems: "center",
                    cursor: "pointer",
                    p: 0.5,
                    borderRadius: 2,
                    "&:hover": { bgcolor: "#F5F8FA" },
                  }}
                >
                  <Avatar
                    sx={{
                      width: 40,
                      height: 40,
                      bgcolor: "#07998F",
                      fontSize: 14,
                      fontWeight: 700,
                    }}
                  >
                    {(profile.name || "S").charAt(0).toUpperCase()}
                  </Avatar>

                  <Box
                    sx={{
                      display: { xs: "none", sm: "block" },
                    }}
                  >
                    <Typography
                      sx={{
                        fontSize: 12,
                        fontWeight: 800,
                        color: "#15384B",
                      }}
                    >
                      {profile.name || "Student"}
                    </Typography>

                    <Typography
                      sx={{
                        fontSize: 10,
                        color: "#81939C",
                      }}
                    >
                      Student
                    </Typography>
                  </Box>
                </Stack>
                <Menu
                  anchorEl={profileAnchor}
                  open={Boolean(profileAnchor)}
                  onClose={() => setProfileAnchor(null)}
                  anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
                  transformOrigin={{ vertical: "top", horizontal: "right" }}
                >
                  <MenuItem
                    onClick={() => {
                      setProfileAnchor(null);
                      navigateTo("My Profile");
                    }}
                  >
                    My Profile
                  </MenuItem>
                  <MenuItem
                    onClick={() => {
                      setProfileAnchor(null);
                      navigateTo("Settings");
                    }}
                  >
                    Settings
                  </MenuItem>
                  <Divider />
                  <MenuItem
                    onClick={() => {
                      setProfileAnchor(null);
                      handleLogout();
                    }}
                    sx={{ color: "error.main" }}
                  >
                    Logout
                  </MenuItem>
                </Menu>
              </Stack>
            </Stack>
          </Container>
        </Box>

        <Container
          maxWidth={false}
          sx={{
            py: { xs: 2.5, md: 3.5 },
            px: { xs: 2, sm: 3, lg: 4 },
            maxWidth: 1600,
          }}
        >
          {(() => {
            const liveAppt = appointments.find(
              (a) =>
                a.status === "Confirmed" &&
                getVideoCallWindowState(a.rawDate, a.time).isWithin30Mins,
            );
            if (!liveAppt) return null;
            const win = getVideoCallWindowState(liveAppt.rawDate, liveAppt.time);
            const isOnline =
              liveAppt.visitType.toLowerCase() === "online" ||
              Boolean(liveAppt.videoCallUrl);
            return (
              <Alert
                severity={win.isWithinWindow ? "success" : "info"}
                sx={{ mb: 2.5, borderRadius: 3, alignItems: "center" }}
                action={
                  isOnline && win.isWithinWindow ? (
                    <Button
                      component={Link}
                      href={`/online?appointmentId=${encodeURIComponent(liveAppt.id)}`}
                      size="small"
                      variant="contained"
                      sx={{
                        bgcolor: "#07998F",
                        textTransform: "none",
                        fontWeight: 700,
                        whiteSpace: "nowrap",
                      }}
                    >
                      Join Video Call Now
                    </Button>
                  ) : undefined
                }
              >
                {win.isWithinWindow ? "Live Now: " : "Upcoming Consultation: "}
                <strong>{liveAppt.doctor}</strong> ({liveAppt.date} · {liveAppt.time}) —{" "}
                {isOnline ? "Online Video Consultation" : "In-Clinic Visit"}.
              </Alert>
            );
          })()}
          {notice && (
            <Alert
              severity="success"
              onClose={() => setNotice("")}
              sx={{
                mb: 2.5,
                borderRadius: "12px",
              }}
            >
              {notice}
            </Alert>
          )}

          <motion.div
            key={activeSection}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28 }}
          >
            {renderContent()}
          </motion.div>

          <Dialog open={!!rateOrg} onClose={orgBusy ? undefined : () => setRateOrg(null)} maxWidth="xs" fullWidth>
            <DialogTitle>Rate {rateOrg?.company}</DialogTitle>
            <DialogContent>
              {orgError && <Alert severity="error" sx={{ mb: 2 }}>{orgError}</Alert>}
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                Share your internship application or participation experience with this organization.
              </Typography>
              <Rating
                value={orgRating}
                onChange={(_, val) => setOrgRating(val || 5)}
                size="large"
                sx={{ mb: 2 }}
              />
              <TextField
                fullWidth
                multiline
                rows={3}
                label="Review comment"
                placeholder="How was your experience?"
                value={orgComment}
                onChange={(e) => setOrgComment(e.target.value)}
              />
            </DialogContent>
            <DialogActions>
              <Button disabled={orgBusy} onClick={() => setRateOrg(null)}>Cancel</Button>
              <Button
                variant="contained"
                disabled={orgBusy}
                sx={{ bgcolor: "#07998F" }}
                onClick={async () => {
                  if (!rateOrg) return;
                  setOrgBusy(true);
                  setOrgError("");
                  try {
                    const res = await apiFetch(
                      `/organizations/${encodeURIComponent(rateOrg.organizationId)}/reviews`,
                      {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          rating: orgRating,
                          comment: orgComment.trim(),
                        }),
                      },
                    );
                    const data = await res.json().catch(() => null);
                    if (!res.ok) throw new Error(data?.message || "Could not submit review.");
                    setRateOrg(null);
                    setNotice("Thank you! Your organization review has been submitted.");
                  } catch (e) {
                    setOrgError(e instanceof Error ? e.message : "Could not submit review.");
                  } finally {
                    setOrgBusy(false);
                  }
                }}
              >
                {orgBusy ? "Submitting..." : "Submit Review"}
              </Button>
            </DialogActions>
          </Dialog>

          <ViewPrescriptionDialog
            open={Boolean(rxAppointmentId)}
            appointmentId={rxAppointmentId}
            onClose={() => setRxAppointmentId(null)}
          />

          <Dialog open={!!rateDoctorTarget} onClose={docBusy ? undefined : () => setRateDoctorTarget(null)} maxWidth="xs" fullWidth>
            <DialogTitle>Rate {rateDoctorTarget?.doctorName || "Doctor"}</DialogTitle>
            <DialogContent>
              {docError && <Alert severity="error" sx={{ mb: 2 }}>{docError}</Alert>}
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                Share your experience from your completed appointment.
              </Typography>
              <Rating value={docRating} onChange={(_, val) => setDocRating(val || 5)} size="large" sx={{ mb: 2 }} />
              <TextField
                fullWidth
                multiline
                rows={3}
                label="Review comment"
                placeholder="How was your consultation?"
                value={docComment}
                onChange={(e) => setDocComment(e.target.value)}
              />
            </DialogContent>
            <DialogActions>
              <Button disabled={docBusy} onClick={() => setRateDoctorTarget(null)}>Cancel</Button>
              <Button
                variant="contained"
                disabled={docBusy}
                sx={{ bgcolor: "#07998F" }}
                onClick={async () => {
                  if (!rateDoctorTarget) return;
                  setDocBusy(true);
                  setDocError("");
                  try {
                    const res = await apiFetch(
                      `/doctors/${encodeURIComponent(rateDoctorTarget.doctorId)}/reviews`,
                      {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          rating: docRating,
                          comment: docComment.trim(),
                        }),
                      },
                    );
                    const data = await res.json().catch(() => null);
                    if (!res.ok) throw new Error(data?.message || "Could not submit review.");
                    setRateDoctorTarget(null);
                    setNotice("Thank you! Your doctor review has been submitted.");
                  } catch (e) {
                    setDocError(e instanceof Error ? e.message : "Could not submit review.");
                  } finally {
                    setDocBusy(false);
                  }
                }}
              >
                {docBusy ? "Submitting..." : "Submit Review"}
              </Button>
            </DialogActions>
          </Dialog>

          <Box
            sx={{
              mt: 4,
              pt: 2.5,
              borderTop: "1px solid #E7EEF1",
            }}
          >
            <Typography
              sx={{
                fontSize: 11,
                color: "#91A1A9",
                textAlign: "center",
              }}
            >
              © 2026 MedBridge AI · Student Portal
            </Typography>
          </Box>
        </Container>
      </Box>
      <Snackbar
        open={Boolean(notice)}
        autoHideDuration={4500}
        onClose={() => setNotice("")}
      >
        <Alert severity="success" onClose={() => setNotice("")}>
          {notice}
        </Alert>
      </Snackbar>
    </Box>
  );
}

export default function AccountDashboardPage() { return <AccountProfile><StudentDashboard /></AccountProfile>; }
