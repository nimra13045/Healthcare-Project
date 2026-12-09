
"use client";
import AccountProfile, { useAccountProfile, useProfileActions } from "@/components/auth/AccountProfile";

import DoctorWorkspace from "@/components/doctors/DoctorWorkspace";
import { API_URL, apiFetch } from "@/lib/auth-api";
import { doctorMutation, type DoctorProfile } from "@/lib/doctors-api";
import { getVideoCallWindowState } from "@/lib/appointment-window";
import { DoctorPrescriptionDialog } from "@/components/appointments/PrescriptionModals";
import AnalyticsReportsPanel from "@/components/analytics/AnalyticsReportsPanel";
import InsightsRoundedIcon from "@mui/icons-material/InsightsRounded";
import { logout } from "@/lib/auth-session";

import { useState, useEffect } from "react";
import Link from "next/link";
import HomeRoundedIcon from "@mui/icons-material/HomeRounded";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  InputAdornment,
  LinearProgress,
  Menu,
  MenuItem,
  Paper,
  Popover,
  Rating,
  Stack,
  TextField,
  Typography,
} from "@mui/material";

import DashboardRoundedIcon from "@mui/icons-material/DashboardRounded";
import CalendarMonthRoundedIcon from "@mui/icons-material/CalendarMonthRounded";
import PeopleAltRoundedIcon from "@mui/icons-material/PeopleAltRounded";
import AccessTimeRoundedIcon from "@mui/icons-material/AccessTimeRounded";
import PersonOutlineRoundedIcon from "@mui/icons-material/PersonOutlineRounded";
import SettingsRoundedIcon from "@mui/icons-material/SettingsRounded";
import NotificationsNoneRoundedIcon from "@mui/icons-material/NotificationsNoneRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import MenuRoundedIcon from "@mui/icons-material/MenuRounded";
import MoreHorizRoundedIcon from "@mui/icons-material/MoreHorizRounded";
import TrendingUpRoundedIcon from "@mui/icons-material/TrendingUpRounded";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import VideocamRoundedIcon from "@mui/icons-material/VideocamRounded";
import LocationOnOutlinedIcon from "@mui/icons-material/LocationOnOutlined";
import LogoutRoundedIcon from "@mui/icons-material/LogoutRounded";
import FavoriteBorderRoundedIcon from "@mui/icons-material/FavoriteBorderRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import AccountBalanceWalletRoundedIcon from "@mui/icons-material/AccountBalanceWalletRounded";
import OndemandVideoRoundedIcon from "@mui/icons-material/OndemandVideoRounded";
import ForumRoundedIcon from "@mui/icons-material/ForumRounded";
import TaskAltRoundedIcon from "@mui/icons-material/TaskAltRounded";
import PersonRemoveRoundedIcon from "@mui/icons-material/PersonRemoveRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";

function pkTodayYmd() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());
}

function toPkYmd(raw: string) {
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw).slice(0, 10);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(d);
}

type Appointment = {
  id: string;
  patientId: string;
  patient: string;
  patientPhone?: string;
  patientDob?: string;
  reason?: string;
  paymentStatus?: string;
  paymentRef?: string;
  date: string;
  rawDateYmd: string;
  isPast: boolean;
  time: string;
  type: "Online" | "In-Clinic";
  status: "Confirmed" | "Pending" | "Completed" | "Cancelled";
  hasPrescription?: boolean;
  initials: string;
  color: string;
};

const teal = "#079b91";
const ink = "#1a2b3c";
const muted = "#748395";
const border = "#e8edf2";

const navigation = [
  { label: "Dashboard", icon: <DashboardRoundedIcon />, active: true },
  { label: "Appointments", icon: <CalendarMonthRoundedIcon /> },
  { label: "Patients", icon: <PeopleAltRoundedIcon /> },
  { label: "My Schedule", icon: <AccessTimeRoundedIcon /> },
  { label: "Earnings & Payouts", icon: <AccountBalanceWalletRoundedIcon /> },
  { label: "Analytics & Reports", icon: <InsightsRoundedIcon /> },
  { label: "Health Education Videos", icon: <OndemandVideoRoundedIcon /> },
  { label: "Community & Stories", icon: <ForumRoundedIcon /> },
  { label: "My Profile", icon: <PersonOutlineRoundedIcon /> },
  { label: "Settings", icon: <SettingsRoundedIcon /> },
];

function MetricCard({
  title,
  value,
  subtitle,
  icon,
  color,
  progress,
  onClick,
}: {
  title: string;
  value: string;
  subtitle: string;
  icon: React.ReactNode;
  color: string;
  progress?: number;
  onClick?: () => void;
}) {
  return (
    <Paper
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
        p: 2.5,
        border: `1px solid ${border}`,
        borderRadius: 3,
        height: "100%",
        cursor: onClick ? "pointer" : "default",
        transition: "0.25s",
        "&:hover": {
          transform: "translateY(-3px)",
          boxShadow: "0 10px 30px rgba(26,43,60,0.06)",
          ...(onClick ? { borderColor: teal } : {}),
        },
      }}
    >
      <Stack direction="row"  sx={{justifyContent:"space-between", alignItems:"center"}}>
        <Box
          sx={{
            width: 46,
            height: 46,
            borderRadius: 2.5,
            display: "grid",
            placeItems: "center",
            bgcolor: `${color}16`,
            color,
          }}
        >
          {icon}
        </Box>
        <IconButton size="small" aria-label={`More options for ${title}`}>
          <MoreHorizRoundedIcon sx={{ color: muted }} />
        </IconButton>
      </Stack>

      <Typography sx={{ color: muted, fontSize: 13.5, mt: 2 }}>
        {title}
      </Typography>

      <Typography
        sx={{
          color: ink,
          fontWeight: 800,
          fontSize: { xs: 25, md: 29 },
          mt: 0.5,
        }}
      >
        {value}
      </Typography>

      <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mt: 1 }}>
        <Typography sx={{ color: muted, fontSize: 12.5 }}>
          {subtitle}
        </Typography>
        {onClick && (
          <Typography sx={{ color: teal, fontSize: 12, fontWeight: 700 }}>
            View →
          </Typography>
        )}
      </Stack>

      {progress !== undefined && (
        <LinearProgress
          variant="determinate"
          value={progress}
          sx={{
            mt: 1.5,
            height: 5,
            borderRadius: 5,
            bgcolor: "#e7f5f3",
            "& .MuiLinearProgress-bar": {
              bgcolor: teal,
              borderRadius: 5,
            },
          }}
        />
      )}
    </Paper>
  );
}

function DoctorDashboard() {
  useAccountProfile();
  const { edit: editAccountProfile } = useProfileActions();
  const [appointments, setAppointments] =
    useState<Appointment[]>([]);
  const [profile, setProfile] = useState<DoctorProfile | null>(null);
  const [recentReviews, setRecentReviews] = useState<{ id: string; rating: number; comment: string; patientName: string; createdAt: string }[]>([]);
  const [walletSummary, setWalletSummary] = useState<{ totalVolumePkr: number; totalDoctorNetPkr: number; totalPlatformFeePkr: number; totalOrganizationSharePkr: number; isOrgAffiliated?: boolean } | null>(null);
  const [dataError, setDataError] = useState('');
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    Promise.all([apiFetch('/doctors/me', { signal:controller.signal }).then(r => r.json()), apiFetch('/appointments/doctor', { signal:controller.signal }).then(r => r.json())])
      .then(([doctor, rows]: [DoctorProfile, { id:string; patient:{id:string;name?:string;email:string}; appointmentDate:string;slotTime:string;status:Appointment['status'];videoCallUrl?:string;visitType?:string;patientPhone?:string;patientDob?:string;reason?:string;paymentStatus?:string;paymentRef?:string }[]]) => {
        if (controller.signal.aborted) return;
        setProfile(doctor); setDataError('');
        const todayYmd = pkTodayYmd();
        setAppointments(
          rows.map((a) => {
            const rawDateYmd = toPkYmd(a.appointmentDate);
            return {
              id: a.id,
              patientId: a.patient.id,
              patient: a.patient.name || a.patient.email,
              patientPhone: a.patientPhone,
              patientDob: a.patientDob,
              reason: a.reason,
              paymentStatus: a.paymentStatus,
              paymentRef: a.paymentRef,
              date: rawDateYmd === todayYmd ? "Today" : new Date(a.appointmentDate).toLocaleDateString(),
              rawDateYmd,
              isPast: rawDateYmd < todayYmd,
              time: a.slotTime,
              type: a.visitType === "Online" || a.videoCallUrl ? "Online" : "In-Clinic",
              status: a.status,
              hasPrescription: Boolean((a as { hasPrescription?: boolean }).hasPrescription),
              initials: (a.patient.name || a.patient.email).slice(0, 2).toUpperCase(),
              color: "#dbeafe",
            };
          }),
        );
        if (doctor?.id) {
          apiFetch(`/doctors/${encodeURIComponent(doctor.id)}/reviews`, { signal: controller.signal })
            .then((r) => (r.ok ? r.json() : null))
            .then((rev) => {
              if (!controller.signal.aborted && Array.isArray(rev?.reviews)) {
                setRecentReviews(rev.reviews.slice(0, 5));
              }
            })
            .catch(() => {});
          apiFetch("/doctors/me/wallet", { signal: controller.signal })
            .then((r) => (r.ok ? r.json() : null))
            .then((w) => {
              if (!controller.signal.aborted && w?.summary) {
                setWalletSummary(w.summary);
              }
            })
            .catch(() => {});
        }
      }).catch(e => { if (!controller.signal.aborted) setDataError(e.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [reload]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [notifAnchor, setNotifAnchor] = useState<HTMLElement | null>(null);
  const [avatarAnchor, setAvatarAnchor] = useState<HTMLElement | null>(null);
  const qLower = searchQuery.trim().toLowerCase();
  const patients = [...new Map(appointments.map(a => [a.patientId,{ patientId:a.patientId,name:a.patient,detail:a.status,date:a.date + ', ' + a.time,initials:a.initials,color:a.color }])).values()]
    .filter((p) => !qLower || p.name.toLowerCase().includes(qLower) || p.detail.toLowerCase().includes(qLower));
  const [activeNav, setActiveNav] = useState("Dashboard");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [visitFilter, setVisitFilter] = useState<"All" | "Online" | "In-Clinic">("All");
  const [showPastAppointments, setShowPastAppointments] = useState(false);
  const [filter, setFilter] = useState<
    "All" | "Pending" | "Confirmed" | "Completed"
  >("All");
  const [completeTarget, setCompleteTarget] = useState<Appointment | null>(null);
  const [deleteApptTarget, setDeleteApptTarget] = useState<Appointment | null>(null);
  const [removePatientTarget, setRemovePatientTarget] = useState<{ patientId: string; name: string } | null>(null);
  const [rxTarget, setRxTarget] = useState<Appointment | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const todayAppointments = appointments.filter(
    (appointment) =>
      appointment.date === "Today" &&
      appointment.status !== "Cancelled"
  ).length;

  const pendingAppointments = appointments.filter(
    (appointment) => appointment.status === "Pending"
  ).length;

  const completedAppointments = appointments.filter(
    (appointment) => appointment.status === "Completed"
  ).length;

  const onlineCount = appointments.filter((a) => a.type === "Online").length;
  const inClinicCount = appointments.filter((a) => a.type === "In-Clinic").length;
  const pastCount = appointments.filter((a) => a.isPast).length;

  const visibleAppointments = appointments
    .filter((appointment) => {
      const matchesVisit = visitFilter === "All" || appointment.type === visitFilter;
      const matchesPast = showPastAppointments || !appointment.isPast;
      const matchesFilter = filter === "All" || appointment.status === filter;
      const matchesSearch =
        !qLower ||
        `${appointment.patient} ${appointment.patientPhone || ""} ${appointment.reason || ""} ${appointment.status} ${appointment.date} ${appointment.time}`
          .toLowerCase()
          .includes(qLower);
      return matchesVisit && matchesPast && matchesFilter && matchesSearch;
    })
    .sort((a, b) => {
      if (a.date === "Today" && b.date !== "Today") return -1;
      if (a.date !== "Today" && b.date === "Today") return 1;
      return b.rawDateYmd.localeCompare(a.rawDateYmd);
    });

  async function updateAppointment(id: string, status: Appointment["status"]) {
    try { await doctorMutation('/appointments/' + id + '/status','PATCH',{ status });
      setAppointments(current => current.map(a => a.id === id ? { ...a,status }:a)); setNotice('Appointment status saved.');
    } catch(e) { setDataError(e instanceof Error ? e.message : 'Could not update appointment.'); }
  }
  function handleNavigation(label: string) {
    setActiveNav(label); setMobileMenu(false); setNotice('');
    if (label === 'Appointments') document.getElementById('doctor-appointments')?.scrollIntoView({ behavior:'smooth' });
    if (label === 'Patients') document.getElementById('doctor-patients')?.scrollIntoView({ behavior:'smooth' });
  }

  const sidebar = (
    <Box
      sx={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        bgcolor: "#fff",
        p: 2.5,
      }}
    >
      <Stack direction="row"  spacing={1.2} sx={{ mb: 4,alignItems:"center" }}>
        <Box
          sx={{
            width: 43,
            height: 43,
            borderRadius: 2.5,
            bgcolor: teal,
            color: "#fff",
            display: "grid",
            placeItems: "center",
          }}
        >
          <FavoriteBorderRoundedIcon />
        </Box>
        <Box>
          <Typography sx={{ fontWeight: 800, fontSize: 19, color: ink }}>
            MedBridge
          </Typography>
          <Typography sx={{ fontSize: 11, color: muted }}>
            DOCTOR PORTAL
          </Typography>
        </Box>
      </Stack>

      <Typography
        sx={{
          color: "#9aa5b1",
          fontWeight: 700,
          fontSize: 10.5,
          letterSpacing: 1.3,
          mb: 1.5,
          px: 1.5,
        }}
      >
        WORKSPACE
      </Typography>

      <Stack spacing={0.6}>
        {navigation.map((item) => (
          <Box
            key={item.label}
            onClick={() => handleNavigation(item.label)}
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1.5,
              px: 1.5,
              py: 1.4,
              borderRadius: 2.5,
              cursor: "pointer",
              color: activeNav === item.label ? teal : "#738092",
              bgcolor: activeNav === item.label ? "#e8f7f5" : "transparent",
              fontWeight: activeNav === item.label ? 700 : 500,
              transition: "0.2s",
              "&:hover": { bgcolor: "#f0f8f7", color: teal },
              "& .MuiSvgIcon-root": { fontSize: 21 },
            }}
          >
            {item.icon}
            <Typography
              sx={{
                fontSize: 13.5,
                fontWeight: activeNav === item.label ? 700 : 500,
              }}
            >
              {item.label}
            </Typography>
            {item.label === "Appointments" && pendingAppointments > 0 && (
              <Box
                sx={{
                  ml: "auto",
                  bgcolor: "#fff0d7",
                  color: "#b7791f",
                  borderRadius: 5,
                  px: 1,
                  py: 0.2,
                  fontSize: 11,
                  fontWeight: 700,
                }}
              >
                {pendingAppointments}
              </Box>
            )}
          </Box>
        ))}
        <Box
          component={Link}
          href="/"
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1.5,
            px: 1.5,
            py: 1.4,
            borderRadius: 2.5,
            textDecoration: "none",
            color: "#738092",
            fontWeight: 500,
            transition: "0.2s",
            "&:hover": { bgcolor: "#f0f8f7", color: teal },
            "& .MuiSvgIcon-root": { fontSize: 21 },
          }}
        >
          <HomeRoundedIcon />
          <Typography sx={{ fontSize: 13.5, fontWeight: 500 }}>
            Back to Website
          </Typography>
        </Box>
      </Stack>

      <Box sx={{ mt: "auto" }}>
        <Paper
          elevation={0}
          sx={{
            p: 2,
            borderRadius: 3,
            bgcolor: "#edf9f7",
            mb: 2.5,
          }}
        >
          <Box
            sx={{
              width: 35,
              height: 35,
              borderRadius: 2,
              bgcolor: "#d4f0ec",
              color: teal,
              display: "grid",
              placeItems: "center",
              mb: 1.5,
            }}
          >
            <VideocamRoundedIcon />
          </Box>
          <Typography sx={{ color: ink, fontWeight: 700, fontSize: 13 }}>
            Online consultations
          </Typography>
          <Typography
            sx={{ color: muted, fontSize: 11.5, lineHeight: 1.6, mt: 0.7 }}
          >
            Manage virtual visits and connect with your patients.
          </Typography>
          <Button
            fullWidth
            size="small"
            onClick={() => handleNavigation("Appointments")}
            sx={{
              mt: 1.5,
              bgcolor: teal,
              color: "#fff",
              textTransform: "none",
              borderRadius: 2,
              "&:hover": { bgcolor: "#067f77" },
            }}
          >
            View appointments
          </Button>
        </Paper>

        <Divider sx={{ borderColor: border, mb: 2 }} />

        <Stack direction="row" sx={{alignItems:"center"}} spacing={1.2}>
          <Avatar sx={{ bgcolor: "#d6f0ed", color: teal, fontWeight: 700 }}>
            DA
          </Avatar>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography
              sx={{ color: ink, fontWeight: 700, fontSize: 12.5 }}
              noWrap
            >
              {profile?.name || "Doctor"}
            </Typography>
            <Typography sx={{ color: muted, fontSize: 11 }} noWrap>
              {profile?.specialization || "Specialization not provided"}
            </Typography>
          </Box>
          <IconButton
            size="small"
            aria-label="Logout"
            onClick={logout}
          >
            <LogoutRoundedIcon sx={{ fontSize: 18, color: muted }} />
          </IconButton>
        </Stack>
      </Box>
    </Box>
  );

  return (
    <Box
      sx={{
        minHeight: "100vh",
        bgcolor: "#f7f9fb",
        display: "flex",
        color: ink,
        fontFamily: "Arial, sans-serif",
      }}
    >
      <Box
        sx={{
          width: 255,
          flexShrink: 0,
          borderRight: `1px solid ${border}`,
          display: { xs: "none", lg: "block" },
          minHeight: "100vh",
          bgcolor: "#fff",
        }}
      >
        {sidebar}
      </Box>

      {mobileMenu && (
        <Box
          onClick={() => setMobileMenu(false)}
          sx={{
            position: "fixed",
            inset: 0,
            bgcolor: "rgba(20,35,50,0.4)",
            zIndex: 1200,
            display: { xs: "block", lg: "none" },
          }}
        >
          <Box
            onClick={(event) => event.stopPropagation()}
            sx={{
              width: 270,
              height: "100%",
              boxShadow: 8,
            }}
          >
            {sidebar}
          </Box>
        </Box>
      )}

      <Box sx={{ flex: 1, minWidth: 0 }}>
        {/* Top bar */}
        <Box
          sx={{
            px: { xs: 2, md: 4 },
            py: 2,
            bgcolor: "#fff",
            borderBottom: `1px solid ${border}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 2,
          }}
        >
          <Stack direction="row" sx={{alignItems:"center"}} spacing={1.5}>
            <IconButton
              onClick={() => setMobileMenu(true)}
              sx={{ display: { xs: "inline-flex", lg: "none" } }}
              aria-label="Open navigation"
            >
              <MenuRoundedIcon />
            </IconButton>
            <Box>
              <Typography sx={{ fontSize: 12, color: muted }}>
                Workspace / {activeNav}
              </Typography>
              <Typography
                sx={{
                  color: ink,
                  fontWeight: 800,
                  fontSize: { xs: 18, md: 21 },
                  mt: 0.3,
                }}
              >
                {activeNav}
              </Typography>
            </Box>
          </Stack>

          <Stack direction="row" sx={{alignItems:"center"}} spacing={1.5}>
            {searchOpen && (
              <TextField
                size="small"
                autoFocus
                placeholder="Search patients or appointments..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                slotProps={{
                  input: {
                    endAdornment: searchQuery ? (
                      <InputAdornment position="end">
                        <IconButton size="small" aria-label="Clear search" onClick={() => setSearchQuery("")}>
                          <CloseRoundedIcon sx={{ fontSize: 16 }} />
                        </IconButton>
                      </InputAdornment>
                    ) : undefined,
                  },
                }}
                sx={{ width: { xs: 180, sm: 250 }, "& .MuiOutlinedInput-root": { borderRadius: 2.5, bgcolor: "#f8fafc" } }}
              />
            )}
            <IconButton
              aria-label="Search"
              onClick={() => setSearchOpen((v) => !v)}
              sx={{
                bgcolor: searchOpen ? "#e8f7f5" : "#f5f7f9",
                borderRadius: 2.5,
              }}
            >
              <SearchRoundedIcon sx={{ color: searchOpen ? teal : muted }} />
            </IconButton>

            <IconButton
              aria-label="Notifications"
              onClick={(e) => setNotifAnchor(e.currentTarget)}
              sx={{
                bgcolor: "#f5f7f9",
                borderRadius: 2.5,
                position: "relative",
              }}
            >
              <NotificationsNoneRoundedIcon sx={{ color: muted }} />
              {(pendingAppointments > 0 || recentReviews.length > 0) && (
                <Box
                  sx={{
                    position: "absolute",
                    top: 7,
                    right: 7,
                    width: 8,
                    height: 8,
                    borderRadius: "50%",
                    bgcolor: "#f59e0b",
                    border: "1px solid #fff",
                  }}
                />
              )}
            </IconButton>

            <Popover
              open={!!notifAnchor}
              anchorEl={notifAnchor}
              onClose={() => setNotifAnchor(null)}
              anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
              transformOrigin={{ vertical: "top", horizontal: "right" }}
              slotProps={{ paper: { sx: { width: 320, p: 2, borderRadius: 3, mt: 1 } } }}
            >
              <Typography sx={{ fontWeight: 800, fontSize: 14, color: ink, mb: 1 }}>
                Notifications
              </Typography>
              <Divider sx={{ mb: 1.5 }} />
              {pendingAppointments === 0 && recentReviews.length === 0 ? (
                <Typography sx={{ fontSize: 12.5, color: muted, py: 1 }}>
                  You&apos;re all caught up! No pending requests or new reviews.
                </Typography>
              ) : (
                <Stack spacing={1.2}>
                  {appointments
                    .filter((a) => a.status === "Pending")
                    .slice(0, 3)
                    .map((a) => (
                      <Box
                        key={a.id}
                        onClick={() => {
                          setNotifAnchor(null);
                          setFilter("Pending");
                          handleNavigation("Appointments");
                        }}
                        sx={{
                          p: 1.2,
                          borderRadius: 2,
                          bgcolor: "#FFFBEB",
                          border: "1px solid #FDE68A",
                          cursor: "pointer",
                        }}
                      >
                        <Typography sx={{ fontWeight: 700, fontSize: 12.5, color: "#92400E" }}>
                          Pending Request: {a.patient}
                        </Typography>
                        <Typography sx={{ fontSize: 11.5, color: "#B45309" }}>
                          {a.date} at {a.time} ({a.type})
                        </Typography>
                      </Box>
                    ))}
                  {recentReviews.slice(0, 3).map((r) => (
                    <Box key={r.id} sx={{ p: 1.2, borderRadius: 2, bgcolor: "#F8FAFC", border: `1px solid ${border}` }}>
                      <Stack direction="row" spacing={1} sx={{ alignItems: "center", justifyContent: "space-between" }}>
                        <Typography sx={{ fontWeight: 700, fontSize: 12, color: ink }}>
                          Review by {r.patientName}
                        </Typography>
                        <Rating value={r.rating} readOnly size="small" />
                      </Stack>
                      {r.comment && (
                        <Typography sx={{ fontSize: 11.5, color: muted, mt: 0.4 }}>
                          &ldquo;{r.comment}&rdquo;
                        </Typography>
                      )}
                    </Box>
                  ))}
                </Stack>
              )}
            </Popover>

            <IconButton
              aria-label="Open doctor menu"
              onClick={(e) => setAvatarAnchor(e.currentTarget)}
              sx={{ p: 0 }}
            >
              <Avatar
                src={profile?.hasPhoto ? `${API_URL}/doctors/${encodeURIComponent(profile.id)}/photo` : undefined}
                sx={{
                  width: 39,
                  height: 39,
                  bgcolor: "#d6f0ed",
                  color: teal,
                  fontWeight: 800,
                }}
              >
                {profile?.name?.slice(0,2).toUpperCase() || "DR"}
              </Avatar>
            </IconButton>

            <Menu
              open={!!avatarAnchor}
              anchorEl={avatarAnchor}
              onClose={() => setAvatarAnchor(null)}
              anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
              transformOrigin={{ vertical: "top", horizontal: "right" }}
            >
              <MenuItem
                onClick={() => {
                  setAvatarAnchor(null);
                  setActiveNav("My Profile");
                }}
              >
                My Profile
              </MenuItem>
              <MenuItem
                onClick={() => {
                  setAvatarAnchor(null);
                  setActiveNav("Settings");
                }}
              >
                Settings
              </MenuItem>
              <Divider />
              <MenuItem
                onClick={() => {
                  setAvatarAnchor(null);
                  logout();
                }}
                sx={{ color: "#c34840", fontWeight: 700 }}
              >
                Logout
              </MenuItem>
            </Menu>
          </Stack>
        </Box>

        <Box
          sx={{
            maxWidth: 1600,
            mx: "auto",
            p: { xs: 2, sm: 3, md: 4 },
          }}
        >
          {(() => {
            const liveAppt = appointments.find(
              (a) =>
                a.status === "Confirmed" &&
                getVideoCallWindowState(a.rawDateYmd, a.time).isWithin30Mins,
            );
            if (!liveAppt) return null;
            const win = getVideoCallWindowState(liveAppt.rawDateYmd, liveAppt.time);
            const isOnline = liveAppt.type === "Online";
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
                        bgcolor: teal,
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
                {win.isWithinWindow ? "Live Now: " : "Upcoming Consultation with Patient "}
                <strong>{liveAppt.patient}</strong> ({liveAppt.rawDateYmd} · {liveAppt.time}) —{" "}
                {isOnline ? "Online Video Consultation" : "In-Clinic Visit"}.
              </Alert>
            );
          })()}
          {/* Welcome banner */}
          <Paper
            elevation={0}
            sx={{
              p: { xs: 2.5, md: 3.5 },
              borderRadius: 4,
              background:
                "linear-gradient(115deg, #087f78 0%, #079b91 55%, #39b8aa 100%)",
              color: "#fff",
              overflow: "hidden",
              position: "relative",
            }}
          >
            <Box
              sx={{
                position: "absolute",
                width: 210,
                height: 210,
                borderRadius: "50%",
                border: "35px solid rgba(255,255,255,0.08)",
                right: -40,
                top: -85,
              }}
            />
            <Box
              sx={{
                position: "absolute",
                width: 130,
                height: 130,
                borderRadius: "50%",
                bgcolor: "rgba(255,255,255,0.06)",
                right: 105,
                bottom: -85,
              }}
            />

            <Box sx={{ position: "relative", zIndex: 1 }}>
              <Chip
                label="DOCTOR WORKSPACE"
                size="small"
                sx={{
                  bgcolor: "rgba(255,255,255,0.17)",
                  color: "#fff",
                  fontWeight: 700,
                  fontSize: 10,
                  letterSpacing: 1,
                  mb: 2,
                }}
              />
              <Typography
                sx={{
                  fontWeight: 800,
                  fontSize: { xs: 23, md: 30 },
                  lineHeight: 1.3,
                }}
              >
                Welcome, {profile?.name || "Doctor"}!
              </Typography>
              <Typography
                sx={{
                  mt: 1,
                  maxWidth: 550,
                  fontSize: 13.5,
                  lineHeight: 1.8,
                  color: "rgba(255,255,255,0.85)",
                }}
              >
                Here&apos;s your practice overview. Review appointments,
                manage your schedule, and stay connected with your patients.
              </Typography>

              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={1.5}
                sx={{ mt: 2.5, alignItems: { xs: "stretch", sm: "center" } }}
              >
                <Button
                  className="medbridge-hero-white-btn"
                  variant="contained"
                  startIcon={<CalendarMonthRoundedIcon />}
                  onClick={() => handleNavigation("Appointments")}
                  sx={{
                    bgcolor: "#fff",
                    color: "#07998F",
                    textTransform: "none",
                    fontWeight: 700,
                    px: 2,
                    py: 1,
                    borderRadius: 2.5,
                    "&:hover": { bgcolor: "#eaf8f6", color: "#fff" },
                  }}
                >
                  Manage appointments
                </Button>
                <Stack direction="row" spacing={0.8} sx={{alignItems:"center"}} >
                  <LocationOnOutlinedIcon sx={{ fontSize: 17 }} />
                  <Typography sx={{ fontSize: 12.5 }}>
                    {profile?.city || "City not provided"}
                  </Typography>
                </Stack>
              </Stack>
            </Box>
          </Paper>

          {loading && <Typography>Loading your practice?</Typography>}
          {dataError && <Box role="alert"><Typography color="error">{dataError}</Typography><Button onClick={() => setReload(v => v + 1)}>Retry</Button></Box>}
          {profile && <Typography sx={{ mt:2 }}>Verification: {profile.verificationStatus}</Typography>}
          {profile && ['My Profile','My Schedule','Earnings & Payouts','Health Education Videos','Community & Stories'].includes(activeNav) && (
            <DoctorWorkspace
              key={profile.id + activeNav}
              profile={profile}
              onSaved={setProfile}
              scheduleOnly={activeNav === 'My Schedule'}
              walletOnly={activeNav === 'Earnings & Payouts'}
              videosOnly={activeNav === 'Health Education Videos'}
              communityOnly={activeNav === 'Community & Stories'}
            />
          )}
          {activeNav === "Analytics & Reports" && (() => {
            const totalAppts = appointments.length;
            const grossVol = walletSummary?.totalVolumePkr ?? (profile?.consultationFee || 0) * completedAppointments;
            const netEarned = walletSummary?.totalDoctorNetPkr ?? grossVol;
            return (
              <AnalyticsReportsPanel
                title="Practice Analytics & Consultation Reports"
                subtitle="Live appointment completion, online vs in-clinic breakdown, and net earnings after platform/org split"
                csvFileName={`medbridge-doctor-analytics-${new Date().toISOString().slice(0, 10)}.csv`}
                metrics={[
                  { label: "Total Consultations", value: totalAppts, sublabel: `${pendingAppointments} pending`, color: "#07998F" },
                  { label: "Completed Visits", value: completedAppointments, sublabel: `${totalAppts ? Math.round((completedAppointments / totalAppts) * 100) : 0}% completion rate`, color: "#059669" },
                  { label: "Online vs In-Clinic", value: `${onlineCount} / ${inClinicCount}`, sublabel: "Online / In-Clinic", color: "#2563EB" },
                  {
                    label: "Doctor Net Earned",
                    value: `PKR ${netEarned.toLocaleString()}`,
                    sublabel: `Gross Consultation Volume: PKR ${grossVol.toLocaleString()}${walletSummary?.isOrgAffiliated ? " (75% net after 15% Org + 10% Platform)" : " (90% net after 10% Platform)"}`,
                    color: "#15384B",
                  },
                ]}
                bars={[
                  { label: "Completed Consultations", value: completedAppointments, total: Math.max(1, totalAppts), displayValue: `${completedAppointments} of ${totalAppts}`, color: "#059669" },
                  { label: "Online Video Consultations", value: onlineCount, total: Math.max(1, totalAppts), displayValue: `${onlineCount} of ${totalAppts}`, color: "#07998F" },
                  { label: "In-Clinic Visits", value: inClinicCount, total: Math.max(1, totalAppts), displayValue: `${inClinicCount} of ${totalAppts}`, color: "#2563EB" },
                  { label: "Doctor Net vs Gross Volume", value: netEarned, total: Math.max(1, grossVol), displayValue: `PKR ${netEarned.toLocaleString()}`, color: "#15384B" },
                ]}
              />
            );
          })()}
          {activeNav === 'Settings' && (
            <Paper elevation={0} sx={{ p: 3, mt: 3, borderRadius: 3, border: `1px solid ${border}` }}>
              <Typography sx={{ fontWeight: 800, fontSize: 17, color: ink }}>
                Clinic &amp; Account Settings
              </Typography>
              <Typography sx={{ color: muted, fontSize: 13, mt: 0.5, mb: 2.5 }}>
                Signed in as <strong>{profile?.email || "Doctor"}</strong> · Clinic: {profile?.clinicName || "Not set"} ({profile?.city || "City not set"})
              </Typography>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ flexWrap: "wrap" }}>
                <Button variant="contained" onClick={() => setActiveNav("My Profile")} sx={{ bgcolor: teal, textTransform: "none", fontWeight: 700 }}>
                  Edit Professional &amp; Clinic Profile
                </Button>
                <Button variant="outlined" onClick={() => setActiveNav("My Schedule")} sx={{ textTransform: "none", fontWeight: 700 }}>
                  Manage Working Hours
                </Button>
                <Button variant="outlined" onClick={editAccountProfile} sx={{ textTransform: "none" }}>
                  Account Name &amp; Identity
                </Button>
                <Button variant="text" href="/login" sx={{ textTransform: "none" }}>
                  Password &amp; Recovery
                </Button>
                <Button
                  variant="outlined"
                  color="error"
                  startIcon={<LogoutRoundedIcon />}
                  onClick={logout}
                  sx={{ textTransform: "none", fontWeight: 700 }}
                >
                  Logout
                </Button>
              </Stack>
            </Paper>
          )}
          {/* Stats */}
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "1fr",
                sm: "repeat(2, 1fr)",
                xl: "repeat(4, 1fr)",
              },
              gap: 2,
              mt: 3,
            }}
          >
            <MetricCard
              title="Today's Appointments"
              value={String(todayAppointments)}
              subtitle="Scheduled for today"
              icon={<CalendarMonthRoundedIcon />}
              color="#079b91"
              onClick={() => {
                setFilter("All");
                setVisitFilter("All");
                handleNavigation("Appointments");
              }}
            />
            <MetricCard
              title="Total Patients"
              value={String(patients.length)}
              subtitle="Patients from your appointments"
              icon={<PeopleAltRoundedIcon />}
              color="#5087e7"
              onClick={() => handleNavigation("Patients")}
            />
            <MetricCard
              title="Pending Requests"
              value={String(pendingAppointments)}
              subtitle="Need your attention"
              icon={<AccessTimeRoundedIcon />}
              color="#e8a23c"
              onClick={() => {
                setFilter("Pending");
                handleNavigation("Appointments");
              }}
            />
            <MetricCard
              title="Completed Visits"
              value={String(completedAppointments)}
              subtitle="Recorded completed visits"
              icon={<CheckCircleOutlineRoundedIcon />}
              color="#8c70d6"
              onClick={() => {
                setFilter("Completed");
                handleNavigation("Appointments");
              }}
            />
          </Box>

          <Box id="doctor-appointments" />
          {/* Main content */}
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", xl: "minmax(0, 1.65fr) minmax(300px, 1fr)" },
              gap: 3,
              mt: 3,
              alignItems: "start",
            }}
          >
            {/* Appointments table */}
            <Paper
              elevation={0}
              sx={{
                border: `1px solid ${border}`,
                borderRadius: 3.5,
                overflow: "hidden",
                minWidth: 0,
              }}
            >
              <Box
                sx={{
                  p: 2.5,
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 1.5,
                }}
              >
                <Box>
                  <Typography sx={{ fontWeight: 800, fontSize: 17 }}>
                    Appointment management
                  </Typography>
                  <Typography sx={{ color: muted, fontSize: 12.5, mt: 0.5 }}>
                    Review and manage your patient visits
                  </Typography>
                </Box>
                <Button
                  onClick={() => handleNavigation("Appointments")}
                  sx={{
                    color: teal,
                    fontWeight: 700,
                    textTransform: "none",
                    fontSize: 12.5,
                  }}
                >
                  View all
                </Button>
              </Box>

              <Divider sx={{ borderColor: border }} />

              <Stack
                direction="row"
                spacing={1}
                sx={{ px: 2.5, pt: 1.5, pb: 0.75, overflowX: "auto", flexWrap: "wrap", gap: 1 }}
              >
                {([
                  { id: "All", label: `All Appointments (${appointments.length})` },
                  { id: "Online", label: `Online Video Visits (${onlineCount})` },
                  { id: "In-Clinic", label: `In-Clinic Visits (${inClinicCount})` },
                ] as const).map((tab) => (
                  <Button
                    key={tab.id}
                    size="small"
                    variant={visitFilter === tab.id ? "contained" : "outlined"}
                    onClick={() => setVisitFilter(tab.id)}
                    sx={{
                      textTransform: "none",
                      fontWeight: 700,
                      fontSize: 12,
                      borderRadius: 2.5,
                      ...(visitFilter === tab.id
                        ? { bgcolor: teal, "&:hover": { bgcolor: "#067D75" } }
                        : { borderColor: border, color: ink }),
                    }}
                  >
                    {tab.label}
                  </Button>
                ))}
                {pastCount > 0 && (
                  <Chip
                    label={showPastAppointments ? `Hide Past (${pastCount})` : `Show Past / Expired (${pastCount})`}
                    clickable
                    onClick={() => setShowPastAppointments((v) => !v)}
                    size="small"
                    variant={showPastAppointments ? "filled" : "outlined"}
                    sx={{ ml: "auto", fontSize: 11.5, fontWeight: 600 }}
                  />
                )}
              </Stack>

              <Stack
                direction="row"
                spacing={1}
                sx={{ px: 2.5, py: 1.25, overflowX: "auto" }}
              >
                {(["All", "Pending", "Confirmed", "Completed"] as const).map(
                  (item) => (
                    <Chip
                      key={item}
                      label={item}
                      clickable
                      onClick={() => setFilter(item)}
                      sx={{
                        fontSize: 12,
                        fontWeight: 600,
                        bgcolor: filter === item ? "#e4f6f3" : "#f5f7f9",
                        color: filter === item ? teal : muted,
                        border:
                          filter === item
                            ? `1px solid ${teal}`
                            : "1px solid transparent",
                      }}
                    />
                  )
                )}
              </Stack>

              <Box sx={{ overflowX: "auto" }}>
                <Box sx={{ minWidth: 570 }}>
                  <Box
                    sx={{
                      display: "grid",
                      gridTemplateColumns: "1.5fr 1fr 0.9fr",
                      px: 2.5,
                      py: 1.5,
                      bgcolor: "#fafbfd",
                      borderTop: `1px solid ${border}`,
                      borderBottom: `1px solid ${border}`,
                    }}
                  >
                    <Typography sx={{ fontSize: 11, color: muted, fontWeight: 700 }}>
                      PATIENT
                    </Typography>
                    <Typography sx={{ fontSize: 11, color: muted, fontWeight: 700 }}>
                      DATE & TIME
                    </Typography>
                    <Typography sx={{ fontSize: 11, color: muted, fontWeight: 700 }}>
                      STATUS
                    </Typography>
                  </Box>

                  {visibleAppointments.length === 0 ? (
                    <Box sx={{ p: 4, textAlign: "center" }}>
                      <Typography sx={{ color: muted, fontSize: 13 }}>
                        No appointments in this category.
                      </Typography>
                    </Box>
                  ) : (
                    visibleAppointments.map((appointment) => (
                      <Box key={appointment.id}>
                        <Box
                          sx={{
                            display: "grid",
                            gridTemplateColumns: "1.5fr 1fr 0.9fr",
                            alignItems: "center",
                            px: 2.5,
                            py: 2,
                            gap: 1,
                          }}
                        >
                          <Stack direction="row" sx={{alignItems:"center"}} spacing={1.2}>
                            <Avatar
                              sx={{
                                bgcolor: appointment.color,
                                color: ink,
                                width: 39,
                                height: 39,
                                fontSize: 12,
                                fontWeight: 700,
                              }}
                            >
                              {appointment.initials}
                            </Avatar>
                            <Box sx={{ minWidth: 0 }}>
                              <Typography
                                sx={{ fontWeight: 700, fontSize: 12.5 }}
                              >
                                {appointment.patient}
                              </Typography>
                              {(appointment.patientPhone || appointment.patientDob) && (
                                <Typography
                                  sx={{ fontSize: 10.5, color: muted, mt: 0.3 }}
                                >
                                  {appointment.patientPhone ? `Phone: ${appointment.patientPhone}` : ""}
                                  {appointment.patientPhone && appointment.patientDob ? " · " : ""}
                                  {appointment.patientDob ? `DOB: ${appointment.patientDob}` : ""}
                                </Typography>
                              )}
                              {appointment.reason && (
                                <Typography
                                  sx={{ fontSize: 11, color: ink, mt: 0.3, overflowWrap: "anywhere" }}
                                >
                                  Symptoms: {appointment.reason}
                                </Typography>
                              )}
                              <Stack
                                direction="row"
                                spacing={0.7}
                                sx={{ mt: 0.6, alignItems: "center", flexWrap: "wrap" }}
                              >
                                <Chip
                                  size="small"
                                  icon={appointment.type === "Online" ? <VideocamRoundedIcon sx={{ fontSize: 13 }} /> : <LocationOnOutlinedIcon sx={{ fontSize: 13 }} />}
                                  label={appointment.type}
                                  sx={{
                                    height: 20,
                                    fontSize: 10,
                                    fontWeight: 700,
                                    bgcolor: appointment.type === "Online" ? "#E8F7F5" : "#F1F5F9",
                                    color: appointment.type === "Online" ? teal : "#475569",
                                  }}
                                />
                                {appointment.paymentStatus && (
                                  <Chip
                                    size="small"
                                    label={appointment.paymentRef ? `${appointment.paymentStatus} · ${appointment.paymentRef}` : appointment.paymentStatus}
                                    sx={{
                                      height: 20,
                                      fontSize: 10,
                                      fontWeight: 700,
                                      bgcolor: appointment.paymentStatus.includes("Paid") ? "#DCFCE7" : "#FEF3C7",
                                      color: appointment.paymentStatus.includes("Paid") ? "#166534" : "#92400E",
                                    }}
                                  />
                                )}
                              </Stack>
                            </Box>
                          </Stack>

                          <Box>
                            <Typography
                              sx={{ fontWeight: 600, fontSize: 12 }}
                            >
                              {appointment.date}
                            </Typography>
                            <Typography
                              sx={{ color: muted, fontSize: 11.5, mt: 0.5 }}
                            >
                              {appointment.time}
                            </Typography>
                          </Box>

                          <Box>
                            <Chip
                              size="small"
                              label={appointment.status}
                              sx={{
                                height: 24,
                                fontSize: 10,
                                fontWeight: 700,
                                bgcolor:
                                  appointment.status === "Confirmed"
                                    ? "#e4f6ed"
                                    : appointment.status === "Pending"
                                      ? "#fff3db"
                                      : appointment.status === "Completed"
                                        ? "#e8efff"
                                        : "#fee9e7",
                                color:
                                  appointment.status === "Confirmed"
                                    ? "#21845b"
                                    : appointment.status === "Pending"
                                      ? "#a66c0a"
                                      : appointment.status === "Completed"
                                        ? "#4266bd"
                                        : "#c34840",
                              }}
                            />
                            {appointment.status === "Pending" && (
                              <Stack
                                direction="row"
                                spacing={0.5}
                                sx={{ mt: 1, flexWrap: "wrap" }}
                              >
                                <Button
                                  size="small"
                                  onClick={() =>
                                    updateAppointment(
                                      appointment.id,
                                      "Confirmed"
                                    )
                                  }
                                  sx={{
                                    minWidth: 0,
                                    px: 1,
                                    fontSize: 10,
                                    textTransform: "none",
                                    color: teal,
                                    bgcolor: "#e8f7f5",
                                  }}
                                >
                                  Accept
                                </Button>
                                <Button
                                  size="small"
                                  onClick={() =>
                                    updateAppointment(
                                      appointment.id,
                                      "Cancelled"
                                    )
                                  }
                                  sx={{
                                    minWidth: 0,
                                    px: 0.5,
                                    fontSize: 10,
                                    textTransform: "none",
                                    color: "#c34840",
                                  }}
                                >
                                  Decline
                                </Button>
                              </Stack>
                            )}
                            {appointment.status === "Confirmed" && (
                              <Stack direction="row" spacing={1} sx={{ mt: 0.9, flexWrap: "wrap", alignItems: "center", gap: 0.8 }}>
                                {appointment.type === "Online" ? (
                                  (() => {
                                    const win = getVideoCallWindowState(appointment.rawDateYmd, appointment.time);
                                    return win.isWithinWindow ? (
                                      <Button
                                        component="a"
                                        href={`/online?appointmentId=${encodeURIComponent(appointment.id)}`}
                                        size="small"
                                        variant="contained"
                                        startIcon={<VideocamRoundedIcon sx={{ fontSize: 15 }} />}
                                        sx={{
                                          px: 1.5,
                                          py: 0.45,
                                          fontSize: 11.5,
                                          fontWeight: 700,
                                          textTransform: "none",
                                          borderRadius: 2,
                                          color: "#fff",
                                          background: "linear-gradient(135deg, #07998F 0%, #057B73 100%)",
                                          boxShadow: "0 4px 10px rgba(7,153,143,0.22)",
                                          "&:hover": { background: "linear-gradient(135deg, #06837A 0%, #046861 100%)" },
                                        }}
                                      >
                                        Join Video Call
                                      </Button>
                                    ) : (
                                      <Chip
                                        label={win.label}
                                        size="small"
                                        variant="outlined"
                                        sx={{ fontSize: 10.5, height: "auto", color: "#64748B", borderColor: "#CBD5E1", fontWeight: 600, maxWidth: "100%", "& .MuiChip-label": { whiteSpace: "normal", py: 0.35 } }}
                                      />
                                    );
                                  })()
                                ) : (
                                  <Chip
                                    label="In-Clinic Visit"
                                    size="small"
                                    variant="outlined"
                                    sx={{ fontSize: 10.5, height: 24, color: "#475569", borderColor: "#CBD5E1", fontWeight: 600 }}
                                  />
                                )}
                                <Button
                                  size="small"
                                  variant="outlined"
                                  startIcon={<TaskAltRoundedIcon sx={{ fontSize: 14 }} />}
                                  onClick={() => setCompleteTarget(appointment)}
                                  sx={{
                                    px: 1.25,
                                    py: 0.35,
                                    fontSize: 11,
                                    fontWeight: 700,
                                    textTransform: "none",
                                    borderRadius: 2,
                                    bgcolor: "#ECFDF5",
                                    color: "#059669",
                                    borderColor: "#A7F3D0",
                                    "&:hover": { bgcolor: "#D1FAE5", borderColor: "#6EE7B7" },
                                  }}
                                >
                                  Mark Completed
                                </Button>
                              </Stack>
                            )}
                            {(appointment.status === "Confirmed" || appointment.status === "Completed") && (
                              <Box sx={{ mt: 0.8 }}>
                                <Button
                                  size="small"
                                  variant="outlined"
                                  onClick={() => setRxTarget(appointment)}
                                  sx={{
                                    px: 1.25,
                                    py: 0.3,
                                    fontSize: 11,
                                    fontWeight: 700,
                                    textTransform: "none",
                                    borderRadius: 2,
                                    borderColor: "rgba(7,153,143,0.45)",
                                    color: teal,
                                  }}
                                >
                                  {appointment.hasPrescription ? "Edit E-Prescription" : "Write E-Prescription"}
                                </Button>
                              </Box>
                            )}
                            {(appointment.status === "Cancelled" || appointment.isPast) && (
                              <Box sx={{ mt: 0.8 }}>
                                <Button
                                  size="small"
                                  color="error"
                                  variant="outlined"
                                  startIcon={<DeleteOutlineRoundedIcon sx={{ fontSize: 14 }} />}
                                  onClick={() => setDeleteApptTarget(appointment)}
                                  sx={{
                                    px: 1.1,
                                    py: 0.25,
                                    fontSize: 10.5,
                                    fontWeight: 600,
                                    textTransform: "none",
                                    borderRadius: 2,
                                  }}
                                >
                                  Remove
                                </Button>
                              </Box>
                            )}
                          </Box>
                        </Box>
                        <Divider sx={{ borderColor: "#f0f2f5" }} />
                      </Box>
                    ))
                  )}
                </Box>
              </Box>

              <Box
                sx={{
                  p: 2,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 1,
                }}
              >
                <Typography sx={{ color: muted, fontSize: 11.5 }}>
                  {visibleAppointments.length} appointments shown
                </Typography>
                <Button
                  size="small"
                  onClick={() => setFilter("All")}
                  sx={{
                    color: teal,
                    textTransform: "none",
                    fontWeight: 700,
                  }}
                >
                  Reset filter
                </Button>
              </Box>
            </Paper>

            {/* Right column */}
            <Stack spacing={3}>
              {/* Today's schedule */}
              <Paper
                elevation={0}
                sx={{
                  border: `1px solid ${border}`,
                  borderRadius: 3.5,
                  p: 2.5,
                }}
              >
                <Stack
                  direction="row"
                 sx={{ justifyContent:"space-between",
                  alignItems:"center"}}
                >
                  <Box>
                    <Typography sx={{ fontWeight: 800, fontSize: 16 }}>
                      Today&apos;s schedule
                    </Typography>
                    <Typography sx={{ color: muted, fontSize: 12, mt: 0.5 }}>
                      Your consultation timeline
                    </Typography>
                  </Box>
                  <CalendarMonthRoundedIcon sx={{ color: teal }} />
                </Stack>

                <Stack spacing={0} sx={{ mt: 2.5 }}>
                  {appointments.filter(a => a.date === "Today" && a.status !== "Cancelled").map(a => ({ time:a.time,title:a.patient,type:a.type,done:a.status === "Completed" })).map((slot, index) => (
                    <Box
                      key={slot.time}
                      sx={{
                        display: "flex",
                        gap: 1.5,
                        minHeight: 68,
                      }}
                    >
                      <Box sx={{ width: 67, flexShrink: 0 }}>
                        <Typography
                          sx={{
                            color: muted,
                            fontSize: 10.5,
                            fontWeight: 600,
                          }}
                        >
                          {slot.time}
                        </Typography>
                      </Box>
                      <Box
                        sx={{
                          width: 13,
                          flexShrink: 0,
                          position: "relative",
                          display: "flex",
                          justifyContent: "center",
                        }}
                      >
                        <Box
                          sx={{
                            width: 9,
                            height: 9,
                            mt: 0.4,
                            borderRadius: "50%",
                            bgcolor: slot.done ? teal : "#cbd5df",
                            zIndex: 1,
                          }}
                        />
                        {index !== 3 && (
                          <Box
                            sx={{
                              position: "absolute",
                              top: 12,
                              bottom: 0,
                              width: 1,
                              bgcolor: "#e5eaef",
                            }}
                          />
                        )}
                      </Box>
                      <Box
                        sx={{
                          flex: 1,
                          pb: 1.8,
                          minWidth: 0,
                        }}
                      >
                        <Typography
                          sx={{
                            fontSize: 12.5,
                            fontWeight: 700,
                            color: String(slot.type) === "Break" ? muted : ink,
                          }}
                        >
                          {slot.title}
                        </Typography>
                        <Typography
                          sx={{ color: muted, fontSize: 10.5, mt: 0.4 }}
                        >
                          {slot.type === "Online"
                            ? "Video consultation"
                            : String(slot.type) === "Break"
                              ? "Reserved time"
                              : "Clinic appointment"}
                        </Typography>
                      </Box>
                    </Box>
                  ))}
                </Stack>

                <Button
                  fullWidth
                  onClick={() => handleNavigation("My Schedule")}
                  sx={{
                    mt: 0.5,
                    border: `1px solid ${border}`,
                    color: ink,
                    textTransform: "none",
                    fontWeight: 700,
                    borderRadius: 2.5,
                    py: 1,
                    "&:hover": {
                      bgcolor: "#f2faf9",
                      borderColor: teal,
                    },
                  }}
                >
                  Manage availability
                </Button>
              </Paper>

              <Box id="doctor-patients" />
              {/* Recent patients */}
              <Paper
                elevation={0}
                sx={{
                  border: `1px solid ${border}`,
                  borderRadius: 3.5,
                  p: 2.5,
                }}
              >
                <Stack
                  direction="row"
                  sx={{alignItems:"center",
                  justifyContent:"space-between"}}
                >
                  <Box>
                    <Typography sx={{ fontWeight: 800, fontSize: 16 }}>
                      Recent patients
                    </Typography>
                    <Typography sx={{ color: muted, fontSize: 12, mt: 0.5 }}>
                      Your latest patient visits
                    </Typography>
                  </Box>
                  <IconButton
                    size="small"
                    onClick={() => handleNavigation("Patients")}
                    aria-label="View patient section"
                  >
                    <MoreHorizRoundedIcon sx={{ color: muted }} />
                  </IconButton>
                </Stack>

                <Stack spacing={2.2} sx={{ mt: 2.5 }}>
                  {patients.map((patient) => (
                    <Stack
                      key={patient.name}
                      direction="row"
                      sx={{alignItems:"center"}}

                      spacing={1.3}
                    >
                      <Avatar
                        sx={{
                          bgcolor: patient.color,
                          color: ink,
                          width: 40,
                          height: 40,
                          fontSize: 12,
                          fontWeight: 700,
                        }}
                      >
                        {patient.initials}
                      </Avatar>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography
                          sx={{ color: ink, fontWeight: 700, fontSize: 12.5 }}
                        >
                          {patient.name}
                        </Typography>
                        <Typography
                          sx={{ color: muted, fontSize: 11, mt: 0.3 }}
                        >
                          {patient.detail}
                        </Typography>
                        <Typography
                          sx={{ color: "#9aa5b1", fontSize: 10, mt: 0.3 }}
                        >
                          {patient.date}
                        </Typography>
                      </Box>
                      <Button
                        size="small"
                        color="error"
                        variant="outlined"
                        startIcon={<PersonRemoveRoundedIcon sx={{ fontSize: 14 }} />}
                        onClick={() =>
                          setRemovePatientTarget({
                            patientId: patient.patientId,
                            name: patient.name,
                          })
                        }
                        sx={{
                          textTransform: "none",
                          fontSize: 11,
                          fontWeight: 600,
                          borderRadius: 2,
                          px: 1.2,
                          flexShrink: 0,
                        }}
                      >
                        Remove Patient
                      </Button>
                    </Stack>
                  ))}
                </Stack>

                <Button
                  fullWidth
                  onClick={() => handleNavigation("Patients")}
                  sx={{
                    mt: 2.5,
                    bgcolor: "#e8f7f5",
                    color: teal,
                    textTransform: "none",
                    fontWeight: 700,
                    borderRadius: 2.5,
                    py: 1,
                    "&:hover": { bgcolor: "#d9f0ed" },
                  }}
                >
                  View all patients
                </Button>
              </Paper>

              {/* Performance card */}
              <Paper
                elevation={0}
                sx={{
                  p: 2.5,
                  borderRadius: 3.5,
                  bgcolor: "#fff",
                  border: `1px solid ${border}`,
                }}
              >
                <Stack direction="row" spacing={1.2} sx={{alignItems:"center"}}>
                  <Box
                    sx={{
                      width: 42,
                      height: 42,
                      borderRadius: 2.5,
                      display: "grid",
                      placeItems: "center",
                      bgcolor: "#e8f7f5",
                      color: teal,
                    }}
                  >
                    <TrendingUpRoundedIcon />
                  </Box>
                  <Box>
                    <Typography sx={{ fontWeight: 800, fontSize: 14 }}>
                      Practice overview
                    </Typography>
                    <Typography sx={{ color: muted, fontSize: 11 }}>
                      Recorded appointment metrics
                    </Typography>
                  </Box>
                </Stack>

                <Stack
                  direction="row"

                  sx={{ mt: 2.5 ,justifyContent:"space-between",
                  alignItems:"center"}}
                >
                  <Typography sx={{ color: muted, fontSize: 12 }}>
                    Appointment completion
                  </Typography>
                  <Typography
                    sx={{ color: teal, fontSize: 13, fontWeight: 800 }}
                  >
                    {appointments.length ? Math.round(completedAppointments / appointments.length * 100) : 0}%
                  </Typography>
                </Stack>
                <LinearProgress
                  variant="determinate"
                  value={appointments.length ? completedAppointments / appointments.length * 100 : 0}
                  sx={{
                    mt: 1,
                    height: 7,
                    borderRadius: 5,
                    bgcolor: "#e8f2f1",
                    "& .MuiLinearProgress-bar": {
                      bgcolor: teal,
                      borderRadius: 5,
                    },
                  }}
                />

                <Stack
                  direction="row"

                  sx={{ mt: 2, justifyContent:"space-between",
                  alignItems:"center" }}
                >
                  <Typography sx={{ color: muted, fontSize: 12 }}>
                    Patient satisfaction
                  </Typography>
                  <Typography sx={{ color: ink, fontSize: 13, fontWeight: 800 }}>
                    Not available
                  </Typography>
                </Stack>
              </Paper>
            </Stack>
          </Box>

          {/* Notice area */}
          {notice && (
            <Paper
              elevation={0}
              sx={{
                mt: 3,
                p: 2,
                border: `1px solid #cbece7`,
                bgcolor: "#edf9f7",
                borderRadius: 2.5,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 2,
              }}
            >
              <Typography sx={{ color: "#087f78", fontSize: 13 }}>
                {notice}
              </Typography>
              <Button
                size="small"
                onClick={() => setNotice("")}
                sx={{ color: teal, textTransform: "none" }}
              >
                Dismiss
              </Button>
            </Paper>
          )}

          <Typography
            sx={{
              textAlign: "center",
              color: "#9aa5b1",
              fontSize: 11,
              mt: 4,
              pb: 1,
            }}
          >
            &copy; 2026 MedBridge AI &middot; Doctor Portal
          </Typography>
        </Box>
      </Box>
      <Dialog open={Boolean(completeTarget)} onClose={actionBusy ? undefined : () => setCompleteTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Mark Appointment Completed?</DialogTitle>
        <DialogContent>
          <Typography sx={{ fontSize: 13.5, color: muted }}>
            Mark consultation with <strong>{completeTarget?.patient}</strong> ({completeTarget?.date} at {completeTarget?.time}) as <strong>Completed</strong>?
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button disabled={actionBusy} onClick={() => setCompleteTarget(null)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={actionBusy}
            onClick={async () => {
              if (!completeTarget) return;
              setActionBusy(true);
              try {
                await updateAppointment(completeTarget.id, "Completed");
                setCompleteTarget(null);
              } finally {
                setActionBusy(false);
              }
            }}
            sx={{ bgcolor: "#059669", "&:hover": { bgcolor: "#047857" }, textTransform: "none", fontWeight: 700 }}
          >
            {actionBusy ? "Saving..." : "Mark Completed"}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(deleteApptTarget)} onClose={actionBusy ? undefined : () => setDeleteApptTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Remove Appointment Row?</DialogTitle>
        <DialogContent>
          <Typography sx={{ fontSize: 13.5, color: muted }}>
            Remove this {deleteApptTarget?.status.toLowerCase()} appointment with <strong>{deleteApptTarget?.patient}</strong> ({deleteApptTarget?.date}) from your dashboard?
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button disabled={actionBusy} onClick={() => setDeleteApptTarget(null)}>Cancel</Button>
          <Button
            color="error"
            variant="contained"
            disabled={actionBusy}
            onClick={async () => {
              if (!deleteApptTarget) return;
              setActionBusy(true);
              try {
                await doctorMutation(`/appointments/${encodeURIComponent(deleteApptTarget.id)}`, "DELETE");
                setAppointments((prev) => prev.filter((a) => a.id !== deleteApptTarget.id));
                setNotice("Appointment removed from your schedule.");
                setDeleteApptTarget(null);
              } catch (e) {
                setDataError(e instanceof Error ? e.message : "Could not remove appointment.");
              } finally {
                setActionBusy(false);
              }
            }}
            sx={{ textTransform: "none", fontWeight: 700 }}
          >
            {actionBusy ? "Removing..." : "Remove"}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(removePatientTarget)} onClose={actionBusy ? undefined : () => setRemovePatientTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Remove Patient History?</DialogTitle>
        <DialogContent>
          <Typography sx={{ fontSize: 13.5, color: muted }}>
            Remove <strong>{removePatientTarget?.name}</strong> and their appointment history from your practice list? Their platform account will remain intact.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button disabled={actionBusy} onClick={() => setRemovePatientTarget(null)}>Cancel</Button>
          <Button
            color="error"
            variant="contained"
            disabled={actionBusy}
            onClick={async () => {
              if (!removePatientTarget) return;
              setActionBusy(true);
              try {
                await doctorMutation(`/doctors/me/patients/${encodeURIComponent(removePatientTarget.patientId)}`, "DELETE");
                setAppointments((prev) => prev.filter((a) => a.patientId !== removePatientTarget.patientId));
                setNotice(`${removePatientTarget.name} removed from your patient list.`);
                setRemovePatientTarget(null);
              } catch (e) {
                setDataError(e instanceof Error ? e.message : "Could not remove patient.");
              } finally {
                setActionBusy(false);
              }
            }}
            sx={{ textTransform: "none", fontWeight: 700 }}
          >
            {actionBusy ? "Removing..." : "Remove Patient"}
          </Button>
        </DialogActions>
      </Dialog>

      <DoctorPrescriptionDialog
        open={Boolean(rxTarget)}
        appointmentId={rxTarget?.id || null}
        patientName={rxTarget?.patient || "Patient"}
        hasExisting={rxTarget?.hasPrescription}
        onClose={() => setRxTarget(null)}
        onSaved={() => {
          if (rxTarget) {
            setAppointments((prev) =>
              prev.map((a) => (a.id === rxTarget.id ? { ...a, hasPrescription: true } : a)),
            );
            setNotice(`E-Prescription saved for ${rxTarget.patient}.`);
          }
        }}
      />
    </Box>
  );
}

export default function AccountDashboardPage() { return <AccountProfile><DoctorDashboard /></AccountProfile>; }
