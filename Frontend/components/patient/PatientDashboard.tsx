"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { getVideoCallWindowState } from "@/lib/appointment-window";
import { ViewPrescriptionDialog } from "@/components/appointments/PrescriptionModals";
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
  Drawer,
  Grid,
  IconButton,
  InputAdornment,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Paper,
  Popover,
  Rating,
  Skeleton,
  Snackbar,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { motion, useReducedMotion } from "framer-motion";
import DashboardIcon from "@mui/icons-material/DashboardRounded";
import CalendarIcon from "@mui/icons-material/CalendarMonthRounded";
import SearchIcon from "@mui/icons-material/SearchRounded";
import PersonIcon from "@mui/icons-material/PersonOutlineRounded";
import SettingsIcon from "@mui/icons-material/SettingsRounded";
import LogoutIcon from "@mui/icons-material/LogoutRounded";
import MenuIcon from "@mui/icons-material/MenuRounded";
import ArrowForwardIcon from "@mui/icons-material/ArrowForwardRounded";
import CheckIcon from "@mui/icons-material/TaskAltRounded";
import ScheduleIcon from "@mui/icons-material/ScheduleRounded";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import NotificationsNoneRoundedIcon from "@mui/icons-material/NotificationsNoneRounded";
import HomeRoundedIcon from "@mui/icons-material/HomeRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import {
  useAccountProfile,
  useProfileActions,
  type Appointment,
} from "@/components/auth/AccountProfile";
import { useAuth } from "@/components/auth/AuthProvider";
import { apiFetch } from "@/lib/auth-api";
import { doctorMutation } from "@/lib/doctors-api";
import {
  appointmentInstant,
  safeConsultationLink,
} from "@/lib/appointment-utils";

const panels = [
  { id: "overview", label: "Overview", icon: <DashboardIcon /> },
  { id: "appointments", label: "My Appointments", icon: <CalendarIcon /> },
  { id: "profile", label: "My Profile", icon: <PersonIcon /> },
  { id: "settings", label: "Settings", icon: <SettingsIcon /> },
];
const cardSx = {
  p: { xs: 2.5, md: 3 },
  borderRadius: 4,
  border: "1px solid #E5EEF0",
  boxShadow: "0 6px 24px rgba(21,56,75,.035)",
};
export default function PatientDashboard() {
  const account = useAccountProfile();
  const { edit, refresh } = useProfileActions();
  const { logout } = useAuth();
  const params = useSearchParams();
  const router = useRouter();
  const section = panels.some((p) => p.id === params.get("section"))
    ? params.get("section")!
    : "overview";
  const [drawer, setDrawer] = useState(false);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [notifAnchor, setNotifAnchor] = useState<HTMLElement | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [status, setStatus] = useState("All");
  const [query, setQuery] = useState("");
  const [cancel, setCancel] = useState<Appointment | null>(null);
  const [rateTarget, setRateTarget] = useState<Appointment | null>(null);
  const [rateScore, setRateScore] = useState<number>(5);
  const [rateComment, setRateComment] = useState("");
  const [rateBusy, setRateBusy] = useState(false);
  const [rateError, setRateError] = useState("");
  const [rxAppointmentId, setRxAppointmentId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [profileForm, setProfileForm] = useState({
    name: "",
    phone: "",
    dateOfBirth: "",
    gender: "",
    bloodGroup: "",
    city: "",
    address: "",
  });
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState("");

  useEffect(() => {
    let active = true;
    setProfileLoading(true);
    apiFetch("/patients/me/profile")
      .then(async (res) => {
        if (!res.ok) return null;
        return res.json();
      })
      .then((data) => {
        if (!active || !data) return;
        setProfileForm({
          name: data.name || account.name || "",
          phone: data.phone || "",
          dateOfBirth: data.dateOfBirth || "",
          gender: data.gender || "",
          bloodGroup: data.bloodGroup || "",
          city: data.city || "",
          address: data.address || "",
        });
      })
      .catch(() => {})
      .finally(() => {
        if (active) setProfileLoading(false);
      });
    return () => {
      active = false;
    };
  }, [account.name]);

  async function saveProfile() {
    if (profileSaving) return;
    setProfileSaving(true);
    setProfileError("");
    try {
      const res = await apiFetch("/patients/me/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: profileForm.name.trim(),
          phone: profileForm.phone.trim(),
          dateOfBirth: profileForm.dateOfBirth.trim(),
          gender: profileForm.gender,
          bloodGroup: profileForm.bloodGroup,
          city: profileForm.city.trim(),
          address: profileForm.address.trim(),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.message || "Could not save profile.");
      }
      setProfileForm({
        name: data?.name ?? profileForm.name,
        phone: data?.phone ?? profileForm.phone,
        dateOfBirth: data?.dateOfBirth ?? profileForm.dateOfBirth,
        gender: data?.gender ?? profileForm.gender,
        bloodGroup: data?.bloodGroup ?? profileForm.bloodGroup,
        city: data?.city ?? profileForm.city,
        address: data?.address ?? profileForm.address,
      });
      setNotice("Profile saved successfully.");
      await refresh().catch(() => {});
    } catch (e) {
      setProfileError(e instanceof Error ? e.message : "Could not save profile.");
    } finally {
      setProfileSaving(false);
    }
  }
  const reducedMotion = useReducedMotion();
  const name = account.name?.trim() || "Patient";
  const rows = account.appointments || [];
  const upcoming = rows
    .filter(
      (a) =>
        ["Pending", "Confirmed"].includes(a.status) &&
        appointmentInstant(a.appointmentDate, a.slotTime) >= Date.now(),
    )
    .sort(
      (a, b) =>
        appointmentInstant(a.appointmentDate, a.slotTime) -
        appointmentInstant(b.appointmentDate, b.slotTime),
    );
  const filtered = rows.filter(
    (a) =>
      (status === "All" || a.status === status) &&
      `${a.doctor?.name || ""} ${a.doctor?.specialization || ""} ${a.id} ${a.appointmentDate}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const navigate = (id: string) => {
    router.push("/patient/dashboard?section=" + id);
    setDrawer(false);
  };
  async function reload() {
    setRefreshing(true);
    setError("");
    try {
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not refresh.");
    } finally {
      setRefreshing(false);
    }
  }
  async function confirmCancel() {
    if (!cancel || busy) return;
    setBusy(true);
    setError("");
    try {
      await doctorMutation("/appointments/" + cancel.id + "/status", "PATCH", {
        status: "Cancelled",
      });
      setCancel(null);
      setNotice("Appointment cancelled.");
      await refresh();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not cancel appointment.",
      );
    } finally {
      setBusy(false);
    }
  }
  const sidebar = (
    <Box
      sx={{
        p: 2,
        height: "100%",
        display: "flex",
        flexDirection: "column",
        gap: 1.25,
        overflow: "hidden",
      }}
    >
      <Box
        component={Link}
        href="/"
        sx={{
          textDecoration: "none",
          color: "#15384B",
          display: "flex",
          gap: 1.3,
          alignItems: "center",
          py: 0.5,
        }}
      >
        <Box
          sx={{
            bgcolor: "#07998F",
            color: "white",
            borderRadius: 2.5,
            px: 1.2,
            py: 0.9,
            fontWeight: 900,
          }}
        >
          H+
        </Box>
        <Box>
          <Typography sx={{ fontWeight: 850, lineHeight: 1.2 }}>MedBridge AI</Typography>
          <Typography variant="caption" color="text.secondary">
            PATIENT PORTAL
          </Typography>
        </Box>
      </Box>
      <List sx={{ py: 0, flex: 1, minHeight: 0, overflowY: "auto", pr: 0.5 }}>
        {panels.map((p) => (
          <ListItemButton
            key={p.id}
            selected={section === p.id}
            onClick={() => navigate(p.id)}
            aria-current={section === p.id ? "page" : undefined}
            sx={{
              borderRadius: 2.5,
              py: 0.85,
              mb: 0.4,
              "&.Mui-selected": { bgcolor: "#E8F7F5", color: "#057B73" },
            }}
          >
            <ListItemIcon
              sx={{
                minWidth: 36,
                color: section === p.id ? "#07998F" : undefined,
              }}
            >
              {p.icon}
            </ListItemIcon>
            <ListItemText primary={p.label} slotProps={{ primary: { sx: { fontSize: 14.5, fontWeight: 500 } } }} />
          </ListItemButton>
        ))}
        <ListItemButton
          component={Link}
          href="/AIassistant"
          sx={{ borderRadius: 2.5, py: 0.85, mb: 0.4 }}
        >
          <ListItemIcon sx={{ minWidth: 36, color: "#07998F" }}>
            <AutoAwesomeRoundedIcon />
          </ListItemIcon>
          <ListItemText primary="AI Health Assistant" slotProps={{ primary: { sx: { fontSize: 14.5, fontWeight: 500 } } }} />
        </ListItemButton>
        <ListItemButton
          component={Link}
          href="/finddoctor"
          sx={{ borderRadius: 2.5, py: 0.85, mb: 0.4 }}
        >
          <ListItemIcon sx={{ minWidth: 36 }}>
            <SearchIcon />
          </ListItemIcon>
          <ListItemText primary="Find a Doctor" slotProps={{ primary: { sx: { fontSize: 14.5, fontWeight: 500 } } }} />
        </ListItemButton>
      </List>
      <Box sx={{ flexShrink: 0, display: "flex", flexDirection: "column", gap: 1 }}>
        <ListItemButton
          component={Link}
          href="/"
          sx={{ borderRadius: 2.5, py: 0.85, color: "#526979" }}
        >
          <ListItemIcon sx={{ minWidth: 36, color: "inherit" }}>
            <HomeRoundedIcon />
          </ListItemIcon>
          <ListItemText primary="Back to Website" slotProps={{ primary: { sx: { fontSize: 14.5, fontWeight: 600 } } }} />
        </ListItemButton>
        <Paper
          elevation={0}
          sx={{ p: 1.75, bgcolor: "#F0FAF8", borderRadius: 3 }}
        >
          <Typography sx={{ fontWeight: 700, fontSize: 14.5 }}>Your next step to care</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ my: 0.6, fontSize: 12.5 }}>
            Explore verified doctors and real working hours.
          </Typography>
          <Button
            component={Link}
            href="/finddoctor"
            endIcon={<ArrowForwardIcon />}
            size="small"
            sx={{ px: 0, textTransform: "none", fontWeight: 700, color: "#07998F" }}
          >
            Find a Doctor
          </Button>
        </Paper>
        <Button
          onClick={logout}
          startIcon={<LogoutIcon />}
          sx={{ justifyContent: "flex-start", color: "#526979", py: 0.75 }}
        >
          Logout
        </Button>
      </Box>
    </Box>
  );
  function appointmentList(items: Appointment[], empty: string) {
    if (account.appointmentsError)
      return (
        <Alert
          severity="error"
          action={
            <Button onClick={reload} disabled={refreshing}>
              Retry
            </Button>
          }
        >
          {account.appointmentsError}
        </Alert>
      );
    if (refreshing)
      return (
        <Stack spacing={2}>
          {[0, 1, 2].map((n) => (
            <Skeleton key={n} variant="rounded" height={105} />
          ))}
        </Stack>
      );
    if (!items.length)
      return (
        <Box sx={{ textAlign: "center", py: 5 }}>
          <CalendarIcon sx={{ fontSize: 42, color: "#8AADA9" }} />
          <Typography sx={{ ...{ mt: 1 }, fontWeight: 700 }}>
            {empty}
          </Typography>
          <Typography color="text.secondary" variant="body2" sx={{ my: 1 }}>
            Your saved appointments will appear here.
          </Typography>
          <Button component={Link} href="/finddoctor">
            Find a doctor
          </Button>
        </Box>
      );
    return (
      <Stack spacing={2}>
        {items.map((a) => {
          const link = safeConsultationLink(a.videoCallUrl);
          return (
            <Box
              key={a.id}
              sx={{
                display: "flex",
                gap: 2,
                p: 2,
                border: "1px solid #E5EEF0",
                borderRadius: 3,
                alignItems: "flex-start",
                flexWrap: { xs: "wrap", sm: "nowrap" },
                width: "100%",
                overflowX: "hidden",
              }}
            >
              <Avatar
                sx={{
                  bgcolor: "#E8F7F5",
                  color: "#07998F",
                  width: 48,
                  height: 48,
                }}
              >
                {(a.doctor?.name || "D").slice(0, 1)}
              </Avatar>
              <Box sx={{ flex: 1, minWidth: { xs: 0, sm: 150 }, width: { xs: "100%", sm: "auto" } }}>
                <Typography sx={{ fontWeight: 750 }}>
                  {a.doctor?.name || "Doctor"}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {a.doctor?.specialization || "Specialization not provided"}
                </Typography>
                <Typography variant="body2" sx={{ mt: 1 }}>
                  {a.appointmentDate.slice(0, 10)} ·{" "}
                  {a.slotTime || "Time not provided"} · Pakistan time
                </Typography>
                <Typography
                  variant="caption"
                  sx={{
                    color: "#72828C",
                    overflowWrap: "anywhere",
                    display: "block",
                    mt: 0.5,
                  }}
                >
                  ID: {a.id}
                </Typography>
              </Box>
              <Stack
                spacing={1}
                sx={{ alignItems: { xs: "flex-start", sm: "flex-end" }, width: { xs: "100%", sm: "auto" }, flexWrap: "wrap" }}
              >
                <Chip
                  label={a.status}
                  size="small"
                  color={
                    a.status === "Confirmed" || a.status === "Completed"
                      ? "success"
                      : a.status === "Cancelled"
                        ? "default"
                        : "warning"
                  }
                  variant="outlined"
                />
                {a.status === "Confirmed" &&
                  ((a.visitType || a.consultationType || "").toLowerCase() === "online" || Boolean(a.videoCallUrl) ? (
                    (() => {
                      const win = getVideoCallWindowState(a.appointmentDate, a.slotTime);
                      return win.isWithinWindow ? (
                        <Button
                          component={Link}
                          href={`/online?appointmentId=${encodeURIComponent(a.id)}`}
                          size="small"
                          variant="contained"
                          sx={{ bgcolor: "#07998F", "&:hover": { bgcolor: "#067D75" }, textTransform: "none" }}
                        >
                          Join Video Call
                        </Button>
                      ) : (
                        <Chip
                          label={win.label}
                          size="small"
                          variant="outlined"
                          sx={{ borderColor: "#CBD5E1", color: "#64748B", fontWeight: 600, maxWidth: "100%", height: "auto", "& .MuiChip-label": { whiteSpace: "normal", py: 0.4 } }}
                        />
                      );
                    })()
                  ) : (
                    <Chip
                      label="In-Clinic Visit"
                      size="small"
                      variant="outlined"
                      sx={{ borderColor: "#CBD5E1", color: "#475569", fontWeight: 600 }}
                    />
                  ))}
                {link && a.status === "Confirmed" && getVideoCallWindowState(a.appointmentDate, a.slotTime).isWithinWindow && (
                  <Button
                    component="a"
                    href={link}
                    target="_blank"
                    rel="noopener noreferrer"
                    size="small"
                  >
                    Open consultation
                  </Button>
                )}
                {(a as Appointment & { hasPrescription?: boolean }).hasPrescription && (
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => setRxAppointmentId(a.id)}
                    sx={{
                      textTransform: "none",
                      fontWeight: 700,
                      borderColor: "#07998F",
                      color: "#07998F",
                    }}
                  >
                    View &amp; Print E-Prescription
                  </Button>
                )}
                {a.status === "Completed" && a.doctor?.id && (
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => {
                      setRateTarget(a);
                      setRateScore(5);
                      setRateComment("");
                      setRateError("");
                    }}
                    sx={{
                      textTransform: "none",
                      fontWeight: 700,
                      borderColor: "#F59E0B",
                      color: "#B45309",
                      "&:hover": { bgcolor: "#FEF3C7", borderColor: "#D97706" },
                    }}
                  >
                    Rate Doctor ★
                  </Button>
                )}
                {["Pending", "Confirmed"].includes(a.status) && (
                  <Button
                    size="small"
                    color="error"
                    onClick={() => setCancel(a)}
                  >
                    Cancel appointment
                  </Button>
                )}
              </Stack>
            </Box>
          );
        })}
      </Stack>
    );
  }
  return (
    <Box
      sx={{
        display: "flex",
        minHeight: "100vh",
        bgcolor: "#F8FBFC",
        color: "#15384B",
      }}
    >
      <Box
        component="aside"
        sx={{
          width: 260,
          flexShrink: 0,
          display: { xs: "none", md: "block" },
          borderRight: "1px solid #E5EEF0",
          bgcolor: "white",
          position: "fixed",
          inset: "0 auto 0 0",
          overflowY: "hidden",
        }}
      >
        {sidebar}
      </Box>
      <Drawer
        open={drawer}
        onClose={() => setDrawer(false)}
        slotProps={{ paper: { sx: { width: 280 } } }}
      >
        {sidebar}
      </Drawer>
      <Box sx={{ flex: 1, minWidth: 0, ml: { md: "260px" } }}>
        <Box
          component="header"
          sx={{
            px: { xs: 1.5, sm: 2, md: 4 },
            py: { xs: 1.5, md: 2 },
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            bgcolor: "white",
            borderBottom: "1px solid #E5EEF0",
            gap: { xs: 1, md: 2 },
            flexWrap: "wrap",
          }}
        >
          <Stack direction="row" spacing={1} sx={{ alignItems: "center", minWidth: 0, flex: "1 1 auto" }}>
            <IconButton
              aria-label="Open navigation"
              sx={{ display: { md: "none" }, flexShrink: 0 }}
              onClick={() => setDrawer(true)}
            >
              <MenuIcon />
            </IconButton>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="h6" noWrap sx={{ fontWeight: 800, fontSize: { xs: "1rem", sm: "1.25rem" } }}>
                {panels.find((p) => p.id === section)?.label}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Your care, in one place
              </Typography>
            </Box>
          </Stack>
          <Stack direction="row" spacing={1.2} sx={{ alignItems: "center", flexWrap: "wrap", minWidth: 0, maxWidth: "100%", justifyContent: "flex-end" }}>
            {searchOpen && (
              <TextField
                size="small"
                autoFocus
                placeholder="Search appointments..."
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (section !== "appointments") navigate("appointments");
                }}
                slotProps={{
                  input: {
                    endAdornment: query ? (
                      <InputAdornment position="end">
                        <IconButton size="small" aria-label="Clear search" onClick={() => setQuery("")}>
                          <CloseRoundedIcon sx={{ fontSize: 16 }} />
                        </IconButton>
                      </InputAdornment>
                    ) : undefined,
                  },
                }}
                sx={{ width: { xs: "100%", sm: 230 }, minWidth: 0, flex: { xs: "1 1 100%", sm: "0 0 auto" }, order: { xs: 10, sm: 0 }, "& .MuiOutlinedInput-root": { borderRadius: 2.5, bgcolor: "#f8fafc" } }}
              />
            )}
            <IconButton
              aria-label="Search"
              onClick={() => setSearchOpen((v) => !v)}
              sx={{ bgcolor: searchOpen ? "#E8F7F5" : "#F5F7F9", borderRadius: 2.5 }}
            >
              <SearchIcon sx={{ color: searchOpen ? "#07998F" : "#64748B" }} />
            </IconButton>
            <IconButton
              aria-label="Notifications"
              onClick={(e) => setNotifAnchor(e.currentTarget)}
              sx={{ bgcolor: "#F5F7F9", borderRadius: 2.5, position: "relative" }}
            >
              <NotificationsNoneRoundedIcon sx={{ color: "#64748B" }} />
              {upcoming.length > 0 && (
                <Box sx={{ position: "absolute", top: 7, right: 7, width: 8, height: 8, borderRadius: "50%", bgcolor: "#f59e0b", border: "1px solid #fff" }} />
              )}
            </IconButton>
            <Popover
              open={!!notifAnchor}
              anchorEl={notifAnchor}
              onClose={() => setNotifAnchor(null)}
              anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
              transformOrigin={{ vertical: "top", horizontal: "right" }}
              slotProps={{ paper: { sx: { width: 300, p: 2, borderRadius: 3, mt: 1 } } }}
            >
              <Typography sx={{ fontWeight: 800, fontSize: 14, mb: 1 }}>Notifications</Typography>
              <Divider sx={{ mb: 1.5 }} />
              {upcoming.length === 0 ? (
                <Typography variant="body2" color="text.secondary">No upcoming appointments.</Typography>
              ) : (
                <Stack spacing={1}>
                  {upcoming.slice(0, 4).map((a) => (
                    <Box
                      key={a.id}
                      onClick={() => { setNotifAnchor(null); navigate("appointments"); }}
                      sx={{ p: 1.2, borderRadius: 2, bgcolor: "#F0FDFA", border: "1px solid #CCFBF1", cursor: "pointer" }}
                    >
                      <Typography sx={{ fontWeight: 700, fontSize: 12.5 }}>{a.doctor?.name || "Doctor"} ({a.status})</Typography>
                      <Typography sx={{ fontSize: 11.5, color: "#0F766E" }}>{a.appointmentDate.slice(0, 10)} at {a.slotTime}</Typography>
                    </Box>
                  ))}
                </Stack>
              )}
            </Popover>
            <Button
              onClick={(e) => setAnchor(e.currentTarget)}
              aria-label="Open account menu"
              aria-haspopup="menu"
              aria-expanded={!!anchor}
              sx={{
                textTransform: "none",
                color: "#15384B",
                gap: 1,
                minWidth: 0,
              }}
            >
              <Avatar
                sx={{
                  width: 38,
                  height: 38,
                  bgcolor: "#DFF3F0",
                  color: "#07998F",
                }}
              >
                {name[0]}
              </Avatar>
              <Typography
                sx={{
                  display: { xs: "none", sm: "block" },
                  maxWidth: 180,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {name}
              </Typography>
            </Button>
          </Stack>
          <Menu
            anchorEl={anchor}
            open={!!anchor}
            onClose={() => setAnchor(null)}
          >
            <MenuItem
              onClick={() => {
                setAnchor(null);
                navigate("profile");
              }}
            >
              Edit profile
            </MenuItem>
            <MenuItem
              onClick={() => {
                setAnchor(null);
                navigate("settings");
              }}
            >
              Settings
            </MenuItem>
            <MenuItem onClick={logout}>Logout</MenuItem>
          </Menu>
        </Box>
        <Box
          component="main"
          sx={{ p: { xs: 2, sm: 3, lg: 4 }, maxWidth: 1400, mx: "auto" }}
        >
          {error && (
            <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError("")}>
              {error}
            </Alert>
          )}
          {(() => {
            const liveAppt = rows.find(
              (a) => a.status === "Confirmed" && getVideoCallWindowState(a.appointmentDate, a.slotTime).isWithin30Mins,
            );
            if (!liveAppt) return null;
            const win = getVideoCallWindowState(liveAppt.appointmentDate, liveAppt.slotTime);
            const isOnline = (liveAppt.visitType || liveAppt.consultationType || "").toLowerCase() === "online" || Boolean(liveAppt.videoCallUrl);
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
                      sx={{ bgcolor: "#07998F", textTransform: "none", fontWeight: 700, whiteSpace: "nowrap" }}
                    >
                      Join Video Call Now
                    </Button>
                  ) : undefined
                }
              >
                {win.isWithinWindow ? "Live Now: " : "Upcoming Consultation: "}
                <strong>{liveAppt.doctor?.name || "Doctor"}</strong> ({liveAppt.appointmentDate.slice(0, 10)} · {liveAppt.slotTime}) — {isOnline ? "Online Video Consultation" : "In-Clinic Visit"}.
              </Alert>
            );
          })()}
          <motion.div
            key={section}
            initial={reducedMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
          >
            {section === "overview" && (
              <>
                <Paper
                  elevation={0}
                  sx={{
                    minHeight: { xs: 190, md: 220 },
                    p: { xs: 3.5, md: 5 },
                    borderRadius: 4,
                    background: "linear-gradient(115deg, #087f78 0%, #079b91 55%, #39b8aa 100%)",
                    color: "#fff",
                    overflow: "hidden",
                    position: "relative",
                    display: "flex",
                    alignItems: "center",
                    mb: 3,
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
                  <Stack
                    direction={{ xs: "column", sm: "row" }}
                    spacing={3}
                    sx={{
                      width: "100%",
                      position: "relative",
                      zIndex: 1,
                      justifyContent: "space-between",
                      alignItems: { xs: "flex-start", sm: "center" },
                    }}
                  >
                    <Box>
                      <Chip
                        label="PATIENT PORTAL"
                        size="small"
                        sx={{
                          bgcolor: "rgba(255,255,255,0.18)",
                          color: "#fff",
                          mb: 2,
                          fontWeight: 700,
                          letterSpacing: 0.8,
                        }}
                      />
                      <Typography
                        variant="h4"
                        sx={{ fontSize: { xs: 28, md: 36 }, fontWeight: 850, lineHeight: 1.15 }}
                      >
                        Welcome back, {name}!
                      </Typography>
                      <Typography
                        sx={{ mt: 1.25, maxWidth: 540, fontSize: 15.5, color: "rgba(255,255,255,0.9)" }}
                      >
                        Plan your next visit, follow your appointment requests,
                        or consult our AI Health Assistant.
                      </Typography>
                    </Box>
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ flexShrink: 0 }}>
                      <Button
                        className="medbridge-hero-white-btn"
                        component={Link}
                        href="/finddoctor"
                        variant="contained"
                        endIcon={<ArrowForwardIcon />}
                        sx={{
                          bgcolor: "#fff",
                          color: "#07998F",
                          fontWeight: 700,
                          textTransform: "none",
                          borderRadius: 2.5,
                          px: 2.5,
                          py: 1.2,
                          "&:hover": { bgcolor: "#eaf8f6", color: "#fff" },
                        }}
                      >
                        Book Appointment
                      </Button>
                      <Button
                        component={Link}
                        href="/AIassistant"
                        variant="outlined"
                        startIcon={<AutoAwesomeRoundedIcon />}
                        sx={{
                          borderColor: "rgba(255,255,255,0.65)",
                          color: "#fff",
                          fontWeight: 700,
                          textTransform: "none",
                          borderRadius: 2.5,
                          px: 2,
                          py: 1.2,
                        }}
                      >
                        AI Assistant
                      </Button>
                    </Stack>
                  </Stack>
                </Paper>
                <Grid container spacing={2} sx={{ mb: 3 }}>
                  {[
                    {
                      label: "Upcoming appointments",
                      value: upcoming.length,
                      icon: <CalendarIcon />,
                      caption: "Future pending or confirmed visits",
                      targetStatus: "Confirmed",
                    },
                    {
                      label: "Pending requests",
                      value: rows.filter((a) => a.status === "Pending").length,
                      icon: <ScheduleIcon />,
                      caption: "Awaiting doctor confirmation",
                      targetStatus: "Pending",
                    },
                    {
                      label: "Completed visits",
                      value: rows.filter((a) => a.status === "Completed")
                        .length,
                      icon: <CheckIcon />,
                      caption: "Marked completed by your doctor",
                      targetStatus: "Completed",
                    },
                  ].map((stat) => (
                    <Grid size={{ xs: 12, sm: 4 }} key={stat.label}>
                      <Paper
                        elevation={0}
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          setStatus(stat.targetStatus);
                          navigate("appointments");
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setStatus(stat.targetStatus);
                            navigate("appointments");
                          }
                        }}
                        sx={{
                          ...cardSx,
                          cursor: "pointer",
                          transition: "transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease",
                          "&:hover": {
                            transform: "translateY(-3px)",
                            boxShadow: "0 10px 28px rgba(7,153,143,0.12)",
                            borderColor: "#07998F",
                          },
                        }}
                      >
                        <Box sx={{ color: "#07998F", mb: 2 }}>{stat.icon}</Box>
                        <Typography variant="h4" sx={{ fontWeight: 800 }}>
                          {account.appointmentsError ? "—" : stat.value}
                        </Typography>
                        <Typography sx={{ fontWeight: 650 }}>
                          {stat.label}
                        </Typography>
                        <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mt: 0.5 }}>
                          <Typography variant="caption" color="text.secondary">
                            {account.appointmentsError
                              ? "Appointment data unavailable"
                              : stat.caption}
                          </Typography>
                          <Typography variant="caption" sx={{ fontWeight: 700, color: "#07998F" }}>
                            View →
                          </Typography>
                        </Stack>
                      </Paper>
                    </Grid>
                  ))}
                </Grid>
                <Paper elevation={0} sx={cardSx}>
                  <Stack
                    direction="row"
                    sx={{
                      ...{ mb: 3 },
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <Typography variant="h6" sx={{ fontWeight: 800 }}>
                      Upcoming appointments
                    </Typography>
                    <Button onClick={() => navigate("appointments")}>
                      View all
                    </Button>
                  </Stack>
                  {appointmentList(
                    upcoming.slice(0, 4),
                    "No upcoming appointments",
                  )}
                </Paper>
              </>
            )}
            {section === "appointments" && (
              <Paper elevation={0} sx={cardSx}>
                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  spacing={2}
                  sx={{ ...{ mb: 3 }, justifyContent: "space-between" }}
                >
                  <Box>
                    <Typography variant="h5" sx={{ fontWeight: 800 }}>
                      My Appointments
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Only appointments belonging to your account.
                    </Typography>
                  </Box>
                  <Button onClick={reload} disabled={refreshing}>
                    Refresh
                  </Button>
                </Stack>
                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  spacing={2}
                  sx={{ mb: 3 }}
                >
                  <TextField
                    fullWidth
                    size="small"
                    label="Search doctor, date or appointment ID"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  <TextField
                    select
                    size="small"
                    label="Status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    sx={{ minWidth: 170 }}
                  >
                    {[
                      "All",
                      "Pending",
                      "Confirmed",
                      "Completed",
                      "Cancelled",
                    ].map((s) => (
                      <MenuItem key={s} value={s}>
                        {s}
                      </MenuItem>
                    ))}
                  </TextField>
                  <Button
                    onClick={() => {
                      setStatus("All");
                      setQuery("");
                    }}
                  >
                    Clear
                  </Button>
                </Stack>
                {appointmentList(filtered, "No matching appointments")}
              </Paper>
            )}
            {section === "profile" && (
              <Paper elevation={0} sx={{ ...cardSx, maxWidth: 760 }}>
                <Stack
                  direction="row"
                  spacing={2}
                  sx={{ mb: 3, alignItems: "center" }}
                >
                  <Avatar
                    sx={{
                      width: 64,
                      height: 64,
                      bgcolor: "#E8F7F5",
                      color: "#07998F",
                      fontWeight: 800,
                      fontSize: 24,
                    }}
                  >
                    {(profileForm.name || name)[0]}
                  </Avatar>
                  <Box>
                    <Typography variant="h5" sx={{ fontWeight: 800 }}>
                      {profileForm.name || name}
                    </Typography>
                    <Typography color="text.secondary">
                      Patient profile · Auto-fills your booking details
                    </Typography>
                  </Box>
                </Stack>
                <Divider sx={{ mb: 3 }} />
                {profileError && (
                  <Alert severity="error" sx={{ mb: 2 }} onClose={() => setProfileError("")}>
                    {profileError}
                  </Alert>
                )}
                <Grid container spacing={2}>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      fullWidth
                      label="Full Name"
                      value={profileForm.name}
                      onChange={(e) =>
                        setProfileForm((p) => ({ ...p, name: e.target.value }))
                      }
                      disabled={profileLoading || profileSaving}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      fullWidth
                      label="Email"
                      value={account.email}
                      slotProps={{ input: { readOnly: true } }}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      fullWidth
                      label="Phone Number"
                      placeholder="0300-1234567"
                      value={profileForm.phone}
                      onChange={(e) =>
                        setProfileForm((p) => ({ ...p, phone: e.target.value }))
                      }
                      disabled={profileLoading || profileSaving}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      fullWidth
                      type="date"
                      label="Date of Birth"
                      value={profileForm.dateOfBirth}
                      onChange={(e) =>
                        setProfileForm((p) => ({
                          ...p,
                          dateOfBirth: e.target.value,
                        }))
                      }
                      slotProps={{ inputLabel: { shrink: true } }}
                      disabled={profileLoading || profileSaving}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      select
                      fullWidth
                      label="Gender"
                      value={profileForm.gender}
                      onChange={(e) =>
                        setProfileForm((p) => ({ ...p, gender: e.target.value }))
                      }
                      disabled={profileLoading || profileSaving}
                    >
                      <MenuItem value="">Select gender</MenuItem>
                      <MenuItem value="Male">Male</MenuItem>
                      <MenuItem value="Female">Female</MenuItem>
                      <MenuItem value="Other">Other</MenuItem>
                      <MenuItem value="Prefer not to say">Prefer not to say</MenuItem>
                    </TextField>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      select
                      fullWidth
                      label="Blood Group (Optional)"
                      value={profileForm.bloodGroup}
                      onChange={(e) =>
                        setProfileForm((p) => ({
                          ...p,
                          bloodGroup: e.target.value,
                        }))
                      }
                      disabled={profileLoading || profileSaving}
                    >
                      <MenuItem value="">Not specified (Optional)</MenuItem>
                      {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map(
                        (bg) => (
                          <MenuItem key={bg} value={bg}>
                            {bg}
                          </MenuItem>
                        ),
                      )}
                    </TextField>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      fullWidth
                      label="City"
                      placeholder="e.g. Lahore"
                      value={profileForm.city}
                      onChange={(e) =>
                        setProfileForm((p) => ({ ...p, city: e.target.value }))
                      }
                      disabled={profileLoading || profileSaving}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      fullWidth
                      label="Address"
                      placeholder="House, Street, Area"
                      value={profileForm.address}
                      onChange={(e) =>
                        setProfileForm((p) => ({
                          ...p,
                          address: e.target.value,
                        }))
                      }
                      disabled={profileLoading || profileSaving}
                    />
                  </Grid>
                  <Grid size={{ xs: 12 }}>
                    <Stack direction="row" spacing={1.5} sx={{ mt: 1 }}>
                      <Button
                        variant="contained"
                        onClick={saveProfile}
                        disabled={profileLoading || profileSaving}
                        sx={{ bgcolor: "#07998F", "&:hover": { bgcolor: "#057B73" } }}
                      >
                        {profileSaving ? "Saving..." : "Save Profile"}
                      </Button>
                      <Button
                        variant="outlined"
                        onClick={edit}
                        disabled={profileSaving}
                      >
                        Quick Rename
                      </Button>
                    </Stack>
                  </Grid>
                </Grid>
              </Paper>
            )}
            {section === "settings" && (
              <Paper elevation={0} sx={{ ...cardSx, maxWidth: 760 }}>
                <Typography variant="h5" sx={{ ...{ mb: 2 }, fontWeight: 800 }}>
                  Account settings
                </Typography>
                <Typography color="text.secondary" sx={{ mb: 3 }}>
                Manage your saved name or securely end your session.
                </Typography>
                <Stack spacing={2}>
                  <Button variant="outlined" onClick={() => navigate("profile")}>
                    My Profile
                  </Button>
                  <Button onClick={reload} disabled={refreshing}>
                    Refresh account information
                  </Button>
                  <Button
                    color="error"
                    onClick={logout}
                    startIcon={<LogoutIcon />}
                  >
                    Logout
                  </Button>
                </Stack>
              </Paper>
            )}
          </motion.div>
        </Box>
      </Box>
      <Dialog
        open={!!cancel}
        onClose={busy ? undefined : () => setCancel(null)}
      >
        <DialogTitle>Cancel this appointment?</DialogTitle>
        <DialogContent>
          {error && <Alert severity="error" sx={{mb:2}}>{error}</Alert>}
          <Typography>
            {cancel?.doctor?.name || "Doctor"} ·{" "}
            {cancel?.appointmentDate.slice(0, 10)} · {cancel?.slotTime}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            Cancellation releases this time. Rebooking requires an available
            slot; rescheduling is not supported.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={() => setCancel(null)}>
            Keep appointment
          </Button>
          <Button color="error" disabled={busy} onClick={confirmCancel}>
            {busy ? "Cancelling…" : "Confirm cancellation"}
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={!!rateTarget}
        onClose={rateBusy ? undefined : () => setRateTarget(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Rate {rateTarget?.doctor?.name || "Doctor"}</DialogTitle>
        <DialogContent>
          {rateError && <Alert severity="error" sx={{ mb: 2 }}>{rateError}</Alert>}
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
            Share your experience from your completed appointment.
          </Typography>
          <Rating
            value={rateScore}
            onChange={(_, val) => setRateScore(val || 5)}
            size="large"
            sx={{ mb: 2 }}
          />
          <TextField
            fullWidth
            multiline
            rows={3}
            label="Your review / feedback"
            placeholder="How was your consultation?"
            value={rateComment}
            onChange={(e) => setRateComment(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button disabled={rateBusy} onClick={() => setRateTarget(null)}>
            Cancel
          </Button>
          <Button
            variant="contained"
            disabled={rateBusy}
            sx={{ bgcolor: "#07998F" }}
            onClick={async () => {
              if (!rateTarget?.doctor?.id) return;
              setRateBusy(true);
              setRateError("");
              try {
                const res = await apiFetch(
                  `/doctors/${encodeURIComponent(rateTarget.doctor.id)}/reviews`,
                  {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      rating: rateScore,
                      comment: rateComment.trim(),
                    }),
                  },
                );
                const data = await res.json().catch(() => null);
                if (!res.ok) throw new Error(data?.message || "Could not submit review.");
                setRateTarget(null);
                setNotice("Thank you! Your doctor review has been submitted.");
              } catch (e) {
                setRateError(e instanceof Error ? e.message : "Could not submit review.");
              } finally {
                setRateBusy(false);
              }
            }}
          >
            {rateBusy ? "Submitting..." : "Submit Review"}
          </Button>
        </DialogActions>
      </Dialog>
      <ViewPrescriptionDialog
        open={Boolean(rxAppointmentId)}
        appointmentId={rxAppointmentId}
        onClose={() => setRxAppointmentId(null)}
      />
      <Snackbar
        open={!!notice}
        autoHideDuration={5000}
        onClose={() => setNotice("")}
      >
        <Alert severity="success" onClose={() => setNotice("")}>
          {notice}
        </Alert>
      </Snackbar>
    </Box>
  );
}
