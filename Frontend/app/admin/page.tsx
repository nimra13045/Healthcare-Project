"use client";
import InternshipManagement from "@/components/internships/InternshipManagement";
import HealthEducationManager from "@/components/health-education/HealthEducationManager";
import CommunityStoriesManager from "@/components/community/CommunityStoriesManager";
import SupportAndSubscribersPanel from "@/components/admin/SupportAndSubscribersPanel";
import SupportAgentRoundedIcon from "@mui/icons-material/SupportAgentRounded";
import ForumRoundedIcon from "@mui/icons-material/ForumRounded";
import OndemandVideoRoundedIcon from "@mui/icons-material/OndemandVideoRounded";
import AccountProfile, { useAccountProfile, useProfileActions } from "@/components/auth/AccountProfile";
import DoctorReview from "@/components/doctors/DoctorReview";
import { API_URL, apiFetch } from "@/lib/auth-api";
import { getAdminMetrics, type AdminMetrics } from "@/lib/admin-api";
import type { DoctorProfile } from "@/lib/doctors-api";

import { logout } from "@/lib/auth-session";

import { useState, useEffect } from "react";
import Link from "next/link";
import HomeRoundedIcon from "@mui/icons-material/HomeRounded";
import {
  Alert,
  Avatar,
  Badge,
  Box,
  Button,
  Chip,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  LinearProgress,
  Menu,
  MenuItem,
  Paper,
  Popover,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";

import DashboardRoundedIcon from "@mui/icons-material/DashboardRounded";
import PeopleAltRoundedIcon from "@mui/icons-material/PeopleAltRounded";
import MedicalServicesRoundedIcon from "@mui/icons-material/MedicalServicesRounded";
import CalendarMonthRoundedIcon from "@mui/icons-material/CalendarMonthRounded";
import WorkOutlineRoundedIcon from "@mui/icons-material/WorkOutlineRounded";
import AssessmentRoundedIcon from "@mui/icons-material/AssessmentRounded";
import VerifiedUserRoundedIcon from "@mui/icons-material/VerifiedUserRounded";
import MenuRoundedIcon from "@mui/icons-material/MenuRounded";
import NotificationsNoneRoundedIcon from "@mui/icons-material/NotificationsNoneRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import CancelRoundedIcon from "@mui/icons-material/CancelRounded";
import TrendingUpRoundedIcon from "@mui/icons-material/TrendingUpRounded";
import HealthAndSafetyRoundedIcon from "@mui/icons-material/HealthAndSafetyRounded";
import ReceiptLongRoundedIcon from "@mui/icons-material/ReceiptLongRounded";
import InsightsRoundedIcon from "@mui/icons-material/InsightsRounded";
import AnalyticsReportsPanel from "@/components/analytics/AnalyticsReportsPanel";
import { useMemo } from "react";

type Doctor = DoctorProfile & { name:string; originalName:string | null; specialty:string; status:DoctorProfile["verificationStatus"] };

type Patient = {
  id: string;
  name: string;
  email: string;
  joined: string;
};

type Appointment = {
  id: number;
  patient: string;
  doctor: string;
  date: string;
  type: "Physical" | "Online";
  status: "Confirmed" | "Pending" | "Cancelled";
};

type Internship = {
  id: number;
  title: string;
  organization: string;
  applications: number;
  status: "Published" | "Pending" | "Closed";
};

const navigation = [
  { label: "Overview", icon: <DashboardRoundedIcon /> },
  { label: "Doctors", icon: <MedicalServicesRoundedIcon /> },
  { label: "Patients", icon: <PeopleAltRoundedIcon /> },
  { label: "Appointments", icon: <CalendarMonthRoundedIcon /> },
  { label: "Internships", icon: <WorkOutlineRoundedIcon /> },
  { label: "Health Education", icon: <OndemandVideoRoundedIcon /> },
  { label: "Community & Stories", icon: <ForumRoundedIcon /> },
  { label: "Support & Subscribers", icon: <SupportAgentRoundedIcon /> },
  { label: "Payments & Ledger", icon: <AssessmentRoundedIcon /> },
  { label: "Analytics & Reports", icon: <InsightsRoundedIcon /> },
  { label: "Settings", icon: <PeopleAltRoundedIcon /> },
];

const primary = "#079B91";
const ink = "#1A2B3C";
const muted = "#718096";

function AdminDashboard() {
  const account = useAccountProfile();
  const { edit: editAccountProfile, refresh: refreshAccount } = useProfileActions();
  const [activeTab, setActiveTab] = useState("Overview");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [notifAnchor, setNotifAnchor] = useState<HTMLElement | null>(null);
  const [profileAnchor, setProfileAnchor] = useState<HTMLElement | null>(null);
  const [search, setSearch] = useState("");
  const [doctorFilter, setDoctorFilter] = useState("All");
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [revokeTarget, setRevokeTarget] = useState<Doctor | null>(null);
  const [revokeReason, setRevokeReason] = useState("");
  const [revokeError, setRevokeError] = useState("");
  const [revokeBusy, setRevokeBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Doctor | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deletePatientTarget, setDeletePatientTarget] = useState<Patient | null>(null);
  const [deletePatientBusy, setDeletePatientBusy] = useState(false);
  const [deletePatientError, setDeletePatientError] = useState("");
  const [paymentActionBusy, setPaymentActionBusy] = useState<string | null>(null);
  const [viewReceiptUrl, setViewReceiptUrl] = useState<string | null>(null);
  const [adminDisplayName, setAdminDisplayName] = useState("");
  const [adminProfileSaving, setAdminProfileSaving] = useState(false);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [internships] = useState<Internship[]>([]);
  const [paymentsData, setPaymentsData] = useState<{
    summary: {
      totalVolumePkr: number;
      totalPlatformFeePkr: number;
      consultationPlatformFeePkr?: number;
      internshipPlatformFeePkr?: number;
      totalOrganizationSharePkr?: number;
      totalDoctorNetPkr?: number;
      pendingCount: number;
      verifiedCount: number;
      totalCount: number;
      partitioned?: {
        onlineConsultations: { totalVolumePkr: number; platformFeePkr: number; organizationSharePkr: number; doctorNetPkr: number; count: number };
        payAtClinicConsultations: { totalVolumePkr: number; platformFeeDuePkr: number; organizationSharePkr: number; doctorNetPkr: number; count: number };
        internshipFees: { totalVolumePkr: number; organizationNetPkr: number; platformFeePkr: number; verifiedCount: number; pendingCount: number; count: number };
      };
    };
    transactions: {
      id: string;
      category?: string;
      doctorName: string;
      patientName: string;
      method: string;
      senderAccount: string;
      transactionId: string;
      grossAmountPkr: number;
      platformFeePkr: number;
      organizationSharePkr?: number;
      organizationName?: string | null;
      isOrgAffiliated?: boolean;
      doctorNetPkr: number;
      status: string;
      receiptUrl?: string | null;
      createdAt: string;
    }[];
    internshipTransactions?: {
      id: string;
      internshipTitle: string;
      studentName: string;
      organizationName: string;
      method: string;
      senderAccount: string;
      transactionId: string;
      amountPkr: number;
      organizationNetPkr: number;
      platformFeePkr: number;
      status: string;
      receiptUrl?: string | null;
      createdAt: string;
    }[];
  } | null>(null);
  const [notice, setNotice] = useState("");

  const [review, setReview] = useState<Doctor | null>(null);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);
  const [metricsLoading, setMetricsLoading] = useState(true);
  const [metricsError, setMetricsError] = useState('');
  const [metricsRefresh, setMetricsRefresh] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    getAdminMetrics(abort.signal)
      .then(data => { if (!abort.signal.aborted) setMetrics(data); })
      .catch(e => { if (!abort.signal.aborted) setMetricsError(e.message); })
      .finally(() => { if (!abort.signal.aborted) setMetricsLoading(false); });
    return () => abort.abort();
  }, [metricsRefresh]);
  useEffect(() => {
    setAdminDisplayName(account.name?.trim() || "");
  }, [account.name]);

  const adminNotifications = useMemo(() => {
    const items: Array<{ id: string; title: string; subtitle: string; tab: string }> = [];
    doctors
      .filter((d) => d.status === "Pending")
      .slice(0, 4)
      .forEach((d) =>
        items.push({
          id: `doc-${d.id}`,
          title: `Pending doctor verification: ${d.name}`,
          subtitle: d.specialty || "Review license & profile",
          tab: "Doctors",
        }),
      );
    (paymentsData?.transactions || [])
      .filter((tx) => tx.status === "PENDING_VERIFICATION")
      .slice(0, 4)
      .forEach((tx) =>
        items.push({
          id: `pay-${tx.id}`,
          title: `Unverified receipt: ${tx.transactionId}`,
          subtitle: `${tx.patientName} → ${tx.doctorName} (PKR ${tx.grossAmountPkr.toLocaleString()})`,
          tab: "Payments & Ledger",
        }),
      );
    patients.slice(0, 3).forEach((p) =>
      items.push({
        id: `pat-${p.id}`,
        title: `Registered patient: ${p.name}`,
        subtitle: `${p.email} · Joined ${p.joined}`,
        tab: "Patients",
      }),
    );
    return items;
  }, [doctors, paymentsData, patients]);

  const refreshMetrics = () => { setMetrics(null); setMetricsLoading(true); setMetricsError(''); setMetricsRefresh(n => n + 1); };
  const asDoctor = (d:DoctorProfile):Doctor => ({ ...d,originalName:d.name,name:d.name || d.email,specialty:d.specialization || 'Not provided',status:d.verificationStatus });
  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      apiFetch('/admin/doctors', { signal:controller.signal }).then(r => r.json()),
      apiFetch('/admin/users', { signal:controller.signal }).then(r => r.json()),
      apiFetch('/admin/payments', { signal:controller.signal }).then(r => (r.ok ? r.json() : null)),
      apiFetch('/admin/appointments', { signal:controller.signal }).then(r => (r.ok ? r.json() : [])),
    ])
      .then(([rows,users,payments,apptsData]: [DoctorProfile[],{users:{id:string;name?:string;email:string;role:string;createdAt:string}[]},any,any]) => { if (!controller.signal.aborted) {
        setDoctors(rows.map(d => ({ ...d,originalName:d.name,name:d.name || d.email,specialty:d.specialization || 'Not provided',status:d.verificationStatus })));
        setPatients(users.users.filter(u => u.role === 'patient').map(u => ({ id:u.id,name:u.name || u.email,email:u.email,joined:new Date(u.createdAt).toLocaleDateString() })));
        if (payments) setPaymentsData(payments);
        const rawAppts = Array.isArray(apptsData)
          ? apptsData
          : apptsData?.appointments || apptsData?.items || apptsData?.data || [];
        setAppointments(
          rawAppts.map((a: any) => ({
            id: a.id,
            patient: a.patientName || a.patient?.name || a.patientEmail || "Patient",
            doctor: a.doctorName || a.doctor?.name || "Doctor",
            date: a.appointmentDate
              ? `${new Date(a.appointmentDate).toLocaleDateString()}${a.slotTime ? ` · ${a.slotTime}` : ""}`
              : "",
            type: a.videoCallUrl ? "Online" : a.doctorSpecialty || "Consultation",
            status: a.status || "Pending",
          })),
        );
        setLoadError('');
      } }).catch(e => { if (!controller.signal.aborted) setLoadError(e.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [reload]);
  const filteredDoctors = useMemo(() => {
    return doctors.filter((doctor) => {
      const matchesSearch =
        `${doctor.name} ${doctor.specialty} ${doctor.email}`
          .toLowerCase()
          .includes(search.toLowerCase());

      const matchesStatus =
        doctorFilter === "All" || doctor.status === doctorFilter;

      return matchesSearch && matchesStatus;
    });
  }, [doctors, search, doctorFilter]);

  const filteredPatients = useMemo(() => {
    return patients.filter((patient) =>
      `${patient.name} ${patient.email}`
        .toLowerCase()
        .includes(search.toLowerCase()),
    );
  }, [patients, search]);

  const filteredAppointments = useMemo(() => {
    return appointments.filter((appointment) =>
      `${appointment.patient} ${appointment.doctor} ${appointment.type}`
        .toLowerCase()
        .includes(search.toLowerCase()),
    );
  }, [appointments, search]);

  const filteredInternships = useMemo(() => {
    return internships.filter((internship) =>
      `${internship.title} ${internship.organization}`
        .toLowerCase()
        .includes(search.toLowerCase()),
    );
  }, [internships, search]);

  const verifiedDoctors = doctors.filter(
    (doctor) => doctor.status === "Verified",
  ).length;

  const pendingDoctors = doctors.filter(
    (doctor) => doctor.status === "Pending",
  ).length;

  const updateDoctorStatus = (id: string) => setReview(doctors.find(d => d.id === id) || null);
  const confirmRevokeDoctor = async () => {
    if (!revokeTarget) return;
    const trimmed = revokeReason.trim();
    if (trimmed.length < 5 || trimmed.length > 500) {
      setRevokeError("Please enter a removal reason between 5 and 500 characters.");
      return;
    }
    setRevokeBusy(true);
    setRevokeError("");
    try {
      const res = await apiFetch(`/admin/doctors/${encodeURIComponent(revokeTarget.id)}/revoke`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: trimmed }),
      });
      const updated = await res.json().catch(() => null);
      if (!res.ok) {
        setRevokeError(updated?.message || "Could not remove doctor.");
        return;
      }
      setDoctors((old) => old.map((item) => (item.id === updated.id ? asDoctor(updated) : item)));
      setNotice(`Removed ${revokeTarget.name} from public listings.`);
      setRevokeTarget(null);
      setRevokeReason("");
    } catch (e) {
      setRevokeError(e instanceof Error ? e.message : "Could not remove doctor.");
    } finally {
      setRevokeBusy(false);
    }
  };
  const confirmDeleteDoctor = async () => {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    setDeleteError("");
    try {
      const res = await apiFetch(`/admin/doctors/${encodeURIComponent(deleteTarget.id)}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setDeleteError(data?.message || "Could not delete doctor account.");
        return;
      }
      setDoctors((old) => old.filter((item) => item.id !== deleteTarget.id));
      setNotice(`Permanently deleted ${deleteTarget.name}.`);
      setDeleteTarget(null);
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : "Could not delete doctor account.");
    } finally {
      setDeleteBusy(false);
    }
  };

  const updateAppointmentStatus = () => setNotice('Admin appointment management is not available in this phase.');
  const updateInternshipStatus = () => setNotice('Internship moderation is not available in this phase.');

  const stats = [
    {
      title: "Total Patients",
      value: patients.length.toLocaleString(),
      change: "Registered users",
      icon: <PeopleAltRoundedIcon />,
      color: "#3478F6",
      bg: "#EAF1FF",
      tab: "Patients",
    },
    {
      title: "Verified Doctors",
      value: verifiedDoctors.toString(),
      change: `${pendingDoctors} awaiting review`,
      icon: <VerifiedUserRoundedIcon />,
      color: primary,
      bg: "#E4F7F4",
      tab: "Doctors",
      doctorStatus: "Verified",
    },
    {
      title: "Appointments",
      value: metricsLoading ? 'Loading…' : metricsError || !metrics ? 'Unavailable' : metrics.totalAppointments.toLocaleString(),
      change: 'All saved appointments',
      icon: <CalendarMonthRoundedIcon />,
      color: "#8854D0",
      bg: "#F1EAFE",
      tab: "Appointments",
    },
    {
      title: "Internships",
      value: metricsLoading ? 'Loading…' : metricsError || !metrics ? 'Unavailable' : metrics.totalInternships.toLocaleString(),
      change: 'All postings, including drafts',
      icon: <WorkOutlineRoundedIcon />,
      color: "#E58B26",
      bg: "#FFF2DF",
      tab: "Internships",
    },
  ];

  const pageTitle =
    navigation.find((item) => item.label === activeTab)?.label ?? "Overview";

  const renderStatus = (status: string) => {
    const color =
      status === "Verified" ||
      status === "Confirmed" ||
      status === "Published"
        ? "success"
        : status === "Rejected" ||
            status === "Cancelled" ||
            status === "Closed"
          ? "error"
          : "warning";

    return (
      <Chip
        label={status}
        size="small"
        color={color}
        sx={{ fontWeight: 700, borderRadius: 2 }}
      />
    );
  };

  const panelSx = {
    border: "1px solid #E9EEF2",
    borderRadius: 3,
    boxShadow: "0 4px 24px rgba(26,43,60,0.035)",
    bgcolor: "#FFFFFF",
  };

  const headingSx = {
    fontSize: { xs: 17, sm: 19 },
    fontWeight: 800,
    color: ink,
  };

  const cellSx = {
    py: 1.8,
    borderColor: "#EDF1F4",
    color: "#435266",
    fontSize: 13,
    whiteSpace: "nowrap" as const,
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        bgcolor: "#F6F8FB",
        display: "flex",
        color: ink,
      }}
    >
      {mobileMenu && (
        <Box
          onClick={() => setMobileMenu(false)}
          sx={{
            display: { xs: "block", md: "none" },
            position: "fixed",
            inset: 0,
            zIndex: 19,
            bgcolor: "rgba(15,23,42,0.4)",
          }}
        />
      )}

      <Box
        component="aside"
        sx={{
          width: 255,
          flexShrink: 0,
          bgcolor: "#FFFFFF",
          borderRight: "1px solid #E8EDF1",
          position: { xs: "fixed", md: "sticky" },
          top: 0,
          left: 0,
          height: "100vh",
          zIndex: 20,
          display: "flex",
          flexDirection: "column",
          transform: {
            xs: mobileMenu ? "translateX(0)" : "translateX(-100%)",
            md: "translateX(0)",
          },
          transition: "transform 0.25s ease",
        }}
      >
        <Stack
          direction="row"
          spacing={1.5}
          sx={{ alignItems: "center", px: 3, py: 3 }}
        >
          <Box
            sx={{
              width: 43,
              height: 43,
              borderRadius: 2.5,
              bgcolor: primary,
              color: "#FFFFFF",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <HealthAndSafetyRoundedIcon sx={{ fontSize: 28 }} />
          </Box>

          <Box>
            <Typography sx={{ fontSize: 19, fontWeight: 900, color: ink }}>
              MedBridge
            </Typography>
            <Typography sx={{ fontSize: 11, color: muted }}>
              ADMIN CONSOLE
            </Typography>
          </Box>
        </Stack>

        <Divider sx={{ borderColor: "#EDF1F4" }} />

        <Typography
          sx={{
            px: 3,
            pt: 3,
            pb: 1.5,
            fontSize: 10,
            letterSpacing: 1.4,
            fontWeight: 800,
            color: "#9AA6B2",
          }}
        >
          MAIN MENU
        </Typography>

        <Stack spacing={0.7} sx={{ px: 1.5, pb: 1.5, flex: 1, minHeight: 0, overflowY: "auto" }}>
          {navigation.map((item) => {
            const selected = activeTab === item.label;

            return (
              <Button
                key={item.label}
                onClick={() => {
                  setActiveTab(item.label);
                  setSearch("");
                  setMobileMenu(false);
                  setNotice("");
                }}
                startIcon={item.icon}
                sx={{
                  justifyContent: "flex-start",
                  textTransform: "none",
                  borderRadius: 2,
                  py: 1.3,
                  px: 2,
                  flexShrink: 0,
                  fontWeight: selected ? 800 : 600,
                  fontSize: 13,
                  color: selected ? primary : "#718096",
                  bgcolor: selected ? "#E6F7F5" : "transparent",
                  "& .MuiButton-startIcon": { mr: 1.5 },
                  "&:hover": {
                    bgcolor: selected ? "#E6F7F5" : "#F5F8FA",
                  },
                }}
              >
                {item.label}
                {item.label === "Doctors" && pendingDoctors > 0 && (
                  <Box
                    sx={{
                      ml: "auto",
                      minWidth: 22,
                      height: 22,
                      px: 0.7,
                      borderRadius: 2,
                      bgcolor: selected ? primary : "#FFF0DC",
                      color: selected ? "#FFFFFF" : "#C47A1B",
                      fontSize: 11,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {pendingDoctors}
                  </Box>
                )}
              </Button>
            );
          })}
        </Stack>

        <Box sx={{ px: 1.5, pt: 1, pb: 0.5, borderTop: "1px solid #EDF1F4", flexShrink: 0 }}>
          <Button
            component={Link}
            href="/"
            fullWidth
            startIcon={<HomeRoundedIcon />}
            sx={{
              justifyContent: "flex-start",
              textTransform: "none",
              px: 1.8,
              py: 1.15,
              borderRadius: 2.5,
              color: muted,
              fontSize: 14,
              fontWeight: 600,
              "&:hover": { bgcolor: "#F3FAF8", color: primary },
            }}
          >
            Back to Website
          </Button>
        </Box>

        <Box
          sx={{
            m: 2,
            p: 2,
            borderRadius: 3,
            bgcolor: "#F0FAF8",
            border: "1px solid #DDF1ED",
          }}
        >
          <Avatar
            sx={{
              bgcolor: "#D3F1E9",
              color: primary,
              width: 38,
              height: 38,
              mb: 1.5,
            }}
          >
            <VerifiedUserRoundedIcon />
          </Avatar>
          <Typography sx={{ fontSize: 13, fontWeight: 800, color: ink }}>
            Admin workspace
          </Typography>
          <Typography
            sx={{ fontSize: 11, color: muted, mt: 0.5, lineHeight: 1.6 }}
          >
            Manage your healthcare community in one place.
          </Typography>
          <Button onClick={logout}>Logout</Button>
        </Box>
      </Box>

      <Box sx={{ flexGrow: 1, minWidth: 0 }}>
        <Box
          component="header"
          sx={{
            height: 78,
            px: { xs: 2, sm: 3, lg: 4 },
            bgcolor: "#FFFFFF",
            borderBottom: "1px solid #E8EDF1",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 2,
            position: "sticky",
            top: 0,
            zIndex: 10,
          }}
        >
          <Stack
            direction="row"
            spacing={1.5}
            sx={{ alignItems: "center", minWidth: 0 }}
          >
            <IconButton
              onClick={() => setMobileMenu(true)}
              sx={{ display: { xs: "inline-flex", md: "none" } }}
              aria-label="Open navigation"
            >
              <MenuRoundedIcon />
            </IconButton>

            <Box>
              <Typography
                sx={{
                  fontSize: { xs: 18, sm: 22 },
                  fontWeight: 900,
                  color: ink,
                }}
              >
                {pageTitle}
              </Typography>
              <Typography
                sx={{
                  display: { xs: "none", sm: "block" },
                  color: muted,
                  fontSize: 12,
                }}
              >
                Welcome back, {account.name?.trim() || 'Admin'}. Here&apos;s your platform overview.
              </Typography>
            </Box>
          </Stack>

          <Stack
            direction="row"
            spacing={1.5}
            sx={{ alignItems: "center", flexShrink: 0 }}
          >
            <IconButton
              aria-label="Notifications"
              onClick={(e) => setNotifAnchor(e.currentTarget)}
              sx={{
                bgcolor: "#F5F8FA",
                border: "1px solid #E9EEF2",
                borderRadius: 2.5,
              }}
            >
              <Badge
                badgeContent={adminNotifications.length}
                color="error"
                max={9}
              >
                <NotificationsNoneRoundedIcon sx={{ fontSize: 21 }} />
              </Badge>
            </IconButton>
            <Popover
              open={Boolean(notifAnchor)}
              anchorEl={notifAnchor}
              onClose={() => setNotifAnchor(null)}
              anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
              transformOrigin={{ vertical: "top", horizontal: "right" }}
              slotProps={{
                paper: {
                  sx: { width: 340, p: 2, mt: 1, borderRadius: 3, border: "1px solid #E2E8F0" },
                },
              }}
            >
              <Typography sx={{ fontWeight: 800, fontSize: 14, mb: 1 }}>
                Admin Notifications
              </Typography>
              <Divider sx={{ mb: 1 }} />
              {adminNotifications.length === 0 ? (
                <Typography sx={{ fontSize: 12.5, color: muted, py: 2, textAlign: "center" }}>
                  All caught up. No pending alerts.
                </Typography>
              ) : (
                <Stack spacing={1} sx={{ maxHeight: 300, overflowY: "auto" }}>
                  {adminNotifications.map((item) => (
                    <Box
                      key={item.id}
                      onClick={() => {
                        setActiveTab(item.tab);
                        setNotifAnchor(null);
                      }}
                      sx={{
                        p: 1.2,
                        borderRadius: 2,
                        cursor: "pointer",
                        bgcolor: "#F8FAFC",
                        border: "1px solid #EDF2F7",
                        "&:hover": { bgcolor: "#E4F7F4", borderColor: primary },
                      }}
                    >
                      <Typography sx={{ fontSize: 12.5, fontWeight: 700, color: ink }}>
                        {item.title}
                      </Typography>
                      <Typography sx={{ fontSize: 11.5, color: muted }}>
                        {item.subtitle}
                      </Typography>
                    </Box>
                  ))}
                </Stack>
              )}
            </Popover>

            <Box
              onClick={(e) => setProfileAnchor(e.currentTarget)}
              role="button"
              tabIndex={0}
              aria-label="Open admin profile menu"
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1.2,
                cursor: "pointer",
                p: 0.5,
                borderRadius: 2.5,
                "&:hover": { bgcolor: "#F5F8FA" },
              }}
            >
              <Avatar
                sx={{
                  width: 40,
                  height: 40,
                  bgcolor: ink,
                  fontSize: 14,
                  fontWeight: 800,
                }}
              >
                {(account.name?.trim() || "AD").slice(0, 2).toUpperCase()}
              </Avatar>

              <Box sx={{ display: { xs: "none", sm: "block" } }}>
                <Typography sx={{ fontSize: 13, fontWeight: 800 }}>
                  {account.name?.trim() || 'Admin'}
                </Typography>
                <Typography sx={{ fontSize: 11, color: muted }}>
                  Super Administrator
                </Typography>
              </Box>
            </Box>
            <Menu
              anchorEl={profileAnchor}
              open={Boolean(profileAnchor)}
              onClose={() => setProfileAnchor(null)}
              anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
              transformOrigin={{ vertical: "top", horizontal: "right" }}
            >
              <MenuItem
                onClick={() => {
                  setActiveTab("Admin Profile");
                  setProfileAnchor(null);
                }}
              >
                Admin Profile
              </MenuItem>
              <MenuItem
                onClick={() => {
                  setActiveTab("Settings");
                  setProfileAnchor(null);
                }}
              >
                Platform Settings
              </MenuItem>
              <Divider />
              <MenuItem
                onClick={() => {
                  setProfileAnchor(null);
                  logout();
                }}
                sx={{ color: "error.main" }}
              >
                Logout
              </MenuItem>
            </Menu>
          </Stack>
        </Box>

        <Container
          maxWidth={false}
          sx={{
            py: { xs: 2.5, md: 4 },
            px: { xs: 2, sm: 3, lg: 4 },
            maxWidth: 1600,
          }}
        >
          {loading && <Alert severity="info">Loading administration data?</Alert>}
          {loadError && <Alert severity="error" action={<Button onClick={() => setReload(v => v + 1)}>Retry</Button>}>{loadError}</Alert>}
          {review && <DoctorReview key={review.id} doctor={{ ...review,name:review.originalName }} onClose={() => setReview(null)} onSaved={d => setDoctors(old => old.map(item => item.id === d.id ? asDoctor(d):item))} />}
          <Dialog open={Boolean(revokeTarget)} onClose={revokeBusy ? undefined : () => { setRevokeTarget(null); setRevokeError(""); }} fullWidth maxWidth="sm">
            <DialogTitle>Remove Approved Doctor</DialogTitle>
            <DialogContent>
              <Typography sx={{ fontSize: 13.5, color: muted, mb: 2 }}>
                Removing <strong>{revokeTarget?.name}</strong> will immediately hide them from the Home page and Find Doctors.
              </Typography>
              {revokeError && <Alert severity="error" sx={{ mb: 2 }}>{revokeError}</Alert>}
              <TextField
                fullWidth
                multiline
                minRows={3}
                label="Reason for Removal"
                value={revokeReason}
                onChange={(e) => setRevokeReason(e.target.value)}
                placeholder="Provide a clear reason (5–500 characters)..."
              />
            </DialogContent>
            <DialogActions>
              <Button disabled={revokeBusy} onClick={() => { setRevokeTarget(null); setRevokeError(""); }}>Cancel</Button>
              <Button variant="contained" color="error" disabled={revokeBusy} onClick={confirmRevokeDoctor}>
                {revokeBusy ? "Removing..." : "Confirm Removal"}
              </Button>
            </DialogActions>
          </Dialog>
          <Dialog open={Boolean(deleteTarget)} onClose={deleteBusy ? undefined : () => { setDeleteTarget(null); setDeleteError(""); }} fullWidth maxWidth="xs">
            <DialogTitle>Delete Doctor Account</DialogTitle>
            <DialogContent>
              <Typography sx={{ fontSize: 13.5, color: muted }}>
                Are you sure you want to permanently delete this doctor account (<strong>{deleteTarget?.name}</strong>)?
              </Typography>
              {deleteError && <Alert severity="error" sx={{ mt: 2 }}>{deleteError}</Alert>}
            </DialogContent>
            <DialogActions>
              <Button disabled={deleteBusy} onClick={() => { setDeleteTarget(null); setDeleteError(""); }}>Cancel</Button>
              <Button variant="contained" color="error" disabled={deleteBusy} onClick={confirmDeleteDoctor}>
                {deleteBusy ? "Deleting..." : "Confirm Delete"}
              </Button>
            </DialogActions>
          </Dialog>
          {notice && (
            <Alert
              severity="success"
              onClose={() => setNotice("")}
              sx={{ mb: 2.5, borderRadius: 2 }}
            >
              {notice}
            </Alert>
          )}

          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={2}
            sx={{
              alignItems: { xs: "stretch", sm: "center" },
              justifyContent: "space-between",
              mb: 3,
            }}
          >
            <Box>
              <Typography
                sx={{
                  fontSize: { xs: 22, sm: 27 },
                  fontWeight: 900,
                  letterSpacing: -0.7,
                }}
              >
                {activeTab === "Overview"
                  ? "Platform overview"
                  : `Manage ${activeTab.toLowerCase()}`}
              </Typography>
              <Typography sx={{ color: muted, fontSize: 13, mt: 0.7 }}>
                Monitor activity and manage your healthcare platform.
              </Typography>
            </Box>

            <Chip
              icon={<CheckCircleRoundedIcon />}
              label={loading ? "Loading records" : loadError ? "Data unavailable" : "Records loaded"}
              color="success"
              variant="outlined"
              sx={{ alignSelf: { xs: "flex-start", sm: "center" }, fontWeight: 700 }}
            />
          </Stack>

          {activeTab === "Overview" && (
            <>
              <Stack spacing={1} sx={{ mb: 2 }}>
                <Button onClick={refreshMetrics} disabled={metricsLoading} sx={{ alignSelf: 'flex-start' }}>Refresh counts</Button>
                {metricsLoading && <LinearProgress aria-label="Loading dashboard counts" />}
                {metricsError && <Alert severity="error">Counts could not be loaded: {metricsError}</Alert>}
                {!metricsLoading && !metricsError && metrics?.totalAppointments === 0 && metrics.totalInternships === 0 && <Alert severity="info">No appointments or internships have been saved yet.</Alert>}
              </Stack>
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: {
                    xs: "1fr",
                    sm: "repeat(2, minmax(0, 1fr))",
                    xl: "repeat(4, minmax(0, 1fr))",
                  },
                  gap: 2,
                  mb: 3,
                }}
              >
                {stats.map((stat) => (
                  <Paper
                    key={stat.title}
                    elevation={0}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      setSearch("");
                      if ("doctorStatus" in stat && stat.doctorStatus) {
                        setDoctorFilter(stat.doctorStatus);
                      } else {
                        setDoctorFilter("All");
                      }
                      setActiveTab(stat.tab);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSearch("");
                        if ("doctorStatus" in stat && stat.doctorStatus) {
                          setDoctorFilter(stat.doctorStatus);
                        } else {
                          setDoctorFilter("All");
                        }
                        setActiveTab(stat.tab);
                      }
                    }}
                    sx={{
                      ...panelSx,
                      p: 2.5,
                      cursor: "pointer",
                      transition: "transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease",
                      "&:hover": {
                        transform: "translateY(-3px)",
                        boxShadow: "0 10px 28px rgba(26,43,60,0.08)",
                        borderColor: primary,
                      },
                    }}
                  >
                    <Stack
                      direction="row"
                      spacing={1.5}
                      sx={{ alignItems: "center", justifyContent: "space-between" }}
                    >
                      <Typography sx={{ color: muted, fontSize: 13, fontWeight: 700 }}>
                        {stat.title}
                      </Typography>
                      <Box
                        sx={{
                          width: 44,
                          height: 44,
                          borderRadius: 2.5,
                          bgcolor: stat.bg,
                          color: stat.color,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        {stat.icon}
                      </Box>
                    </Stack>

                    <Typography
                      sx={{
                        fontSize: 30,
                        fontWeight: 900,
                        mt: 2,
                        letterSpacing: -1,
                      }}
                    >
                      {stat.value}
                    </Typography>

                    <Stack
                      direction="row"
                      spacing={0.7}
                      sx={{ alignItems: "center", justifyContent: "space-between", mt: 1 }}
                    >
                      <Stack direction="row" spacing={0.7} sx={{ alignItems: "center" }}>
                        <TrendingUpRoundedIcon
                          sx={{ fontSize: 16, color: primary }}
                        />
                        <Typography sx={{ fontSize: 11, color: muted }}>
                          {stat.change}
                        </Typography>
                      </Stack>
                      <Typography sx={{ fontSize: 11.5, fontWeight: 700, color: primary }}>
                        View →
                      </Typography>
                    </Stack>
                  </Paper>
                ))}
              </Box>

              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: {
                    xs: "1fr",
                    lg: "minmax(0, 1.6fr) minmax(280px, 1fr)",
                  },
                  gap: 2.5,
                }}
              >
                <Paper elevation={0} sx={{ ...panelSx, p: { xs: 2, sm: 3 } }}>
                  <Stack
                    direction="row"
                    spacing={1}
                    sx={{ alignItems: "center", justifyContent: "space-between", mb: 2.5 }}
                  >
                    <Typography sx={headingSx}>Doctor verification</Typography>
                    <Button
                      onClick={() => {
                        setActiveTab("Doctors");
                        setSearch("");
                      }}
                      size="small"
                      sx={{ color: primary, textTransform: "none", fontWeight: 800 }}
                    >
                      View all
                    </Button>
                  </Stack>

                  {doctors
                    .filter((doctor) => doctor.status === "Pending")
                    .map((doctor) => (
                      <Box key={doctor.id}>
                        <Stack
                          direction="row"
                          spacing={1.5}
                          sx={{ alignItems: "center", py: 1.7 }}
                        >
                          <Avatar
                            sx={{
                              bgcolor: "#E4F7F4",
                              color: primary,
                              fontWeight: 800,
                            }}
                          >
                            {doctor.name.replace("Dr. ", "").charAt(0)}
                          </Avatar>

                          <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                            <Typography sx={{ fontSize: 13, fontWeight: 800 }}>
                              {doctor.name}
                            </Typography>
                            <Typography sx={{ fontSize: 11, color: muted }}>
                              {doctor.specialty}
                            </Typography>
                          </Box>

                          <Stack
                            direction="row"
                            spacing={0.7}
                            sx={{ alignItems: "center" }}
                          >
                            <IconButton
                              size="small"
                              aria-label={`Verify ${doctor.name}`}
                              onClick={() => updateDoctorStatus(doctor.id)}
                              sx={{ color: primary, bgcolor: "#E5F7F3" }}
                            >
                              <CheckCircleRoundedIcon fontSize="small" />
                            </IconButton>
                            <IconButton
                              size="small"
                              aria-label={`Reject ${doctor.name}`}
                              onClick={() => updateDoctorStatus(doctor.id)}
                              sx={{ color: "#D34A4A", bgcolor: "#FFF0F0" }}
                            >
                              <CancelRoundedIcon fontSize="small" />
                            </IconButton>
                          </Stack>
                        </Stack>
                        <Divider sx={{ borderColor: "#EDF1F4" }} />
                      </Box>
                    ))}

                  {pendingDoctors === 0 && (
                    <Alert severity="success">All doctors have been reviewed.</Alert>
                  )}
                </Paper>

                <Paper elevation={0} sx={{ ...panelSx, p: { xs: 2, sm: 3 } }}>
                  <Typography sx={{ ...headingSx, mb: 2.5 }}>
                    Platform health
                  </Typography>

                  {[
                    { label: "Doctor verification", value: doctors.length ? Math.round((verifiedDoctors / doctors.length) * 100) : 0, color: primary },
                  ].map((item) => (
                    <Box key={item.label} sx={{ mb: 3 }}>
                      <Stack
                        direction="row"
                        spacing={1}
                        sx={{ alignItems: "center", justifyContent: "space-between", mb: 1 }}
                      >
                        <Typography sx={{ fontSize: 12, fontWeight: 700 }}>
                          {item.label}
                        </Typography>
                        <Typography sx={{ fontSize: 12, fontWeight: 900 }}>
                          {item.value}%
                        </Typography>
                      </Stack>
                      <LinearProgress
                        variant="determinate"
                        value={item.value}
                        sx={{
                          height: 8,
                          borderRadius: 5,
                          bgcolor: "#EDF1F4",
                          "& .MuiLinearProgress-bar": {
                            borderRadius: 5,
                            bgcolor: item.color,
                          },
                        }}
                      />
                    </Box>
                  ))}

                  <Box
                    sx={{
                      mt: 3,
                      p: 2,
                      borderRadius: 2.5,
                      bgcolor: "#F0FAF8",
                    }}
                  >
                    <Stack
                      direction="row"
                      spacing={1.2}
                      sx={{ alignItems: "center" }}
                    >
                      <VerifiedUserRoundedIcon sx={{ color: primary }} />
                      <Box>
                        <Typography sx={{ fontSize: 12, fontWeight: 800 }}>
                          Keep patient data safe
                        </Typography>
                        <Typography sx={{ fontSize: 11, color: muted, mt: 0.4 }}>
                          Review provider credentials before verification.
                        </Typography>
                      </Box>
                    </Stack>
                  </Box>
                </Paper>
              </Box>

              <Paper
                elevation={0}
                sx={{ ...panelSx, p: { xs: 2, sm: 3 }, mt: 2.5 }}
              >
                <Stack
                  direction="row"
                  spacing={1}
                  sx={{ alignItems: "center", justifyContent: "space-between", mb: 2 }}
                >
                  <Typography sx={headingSx}>Recent appointments</Typography>
                  <Button
                    size="small"
                    onClick={() => {
                      setActiveTab("Appointments");
                      setSearch("");
                    }}
                    sx={{ color: primary, textTransform: "none", fontWeight: 800 }}
                  >
                    View all
                  </Button>
                </Stack>

                <TableContainer sx={{ overflowX: "auto" }}>
                  <Table size="small">
                    <TableHead>
                      <TableRow sx={{ bgcolor: "#F8FAFC" }}>
                        {["Patient", "Doctor", "Date & time", "Type", "Status"].map((heading) => (
                          <TableCell key={heading} sx={{ ...cellSx, fontWeight: 800 }}>
                            {heading}
                          </TableCell>
                        ))}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {appointments.slice(0, 4).map((appointment) => (
                        <TableRow key={appointment.id} hover>
                          <TableCell sx={cellSx}>{appointment.patient}</TableCell>
                          <TableCell sx={cellSx}>{appointment.doctor}</TableCell>
                          <TableCell sx={cellSx}>{appointment.date}</TableCell>
                          <TableCell sx={cellSx}>{appointment.type}</TableCell>
                          <TableCell sx={cellSx}>{renderStatus(appointment.status)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Paper>
            </>
          )}

          {activeTab === "Doctors" && (
            <Stack spacing={3}>
            <Paper elevation={0} sx={{ ...panelSx, p: { xs: 2, sm: 3 } }}>
              <Typography sx={headingSx}>Approved / Active Doctors (Live on Home &amp; Find Doctors)</Typography>
              <Typography sx={{ color: muted, fontSize: 12, mt: 0.6, mb: 2 }}>
                These verified doctors are currently visible to patients. You can remove a listing with a required reason.
              </Typography>
              <TableContainer sx={{ overflowX: "auto" }}>
                <Table size="small">
                  <TableHead>
                    <TableRow sx={{ bgcolor: "#F8FAFC" }}>
                      {["Name", "Specialty", "Email", "Action"].map((heading) => (
                        <TableCell key={heading} sx={{ ...cellSx, fontWeight: 800 }}>{heading}</TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {doctors.filter((d) => d.status === "Verified").map((doctor) => (
                      <TableRow key={doctor.id} hover>
                        <TableCell sx={{ ...cellSx, fontWeight: 700 }}>{doctor.name}</TableCell>
                        <TableCell sx={cellSx}>{doctor.specialty}</TableCell>
                        <TableCell sx={cellSx}>{doctor.email}</TableCell>
                        <TableCell sx={cellSx}>
                          <Button
                            size="small"
                            color="error"
                            variant="outlined"
                            onClick={() => { setRevokeTarget(doctor); setRevokeReason(""); setRevokeError(""); }}
                            sx={{ textTransform: "none" }}
                          >
                            Remove Doctor
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                    {doctors.filter((d) => d.status === "Verified").length === 0 && (
                      <TableRow>
                        <TableCell colSpan={4} align="center" sx={{ py: 3, color: muted }}>
                          No approved doctors currently live.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </Paper>

            <Paper elevation={0} sx={{ ...panelSx, p: { xs: 2, sm: 3 } }}>
              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={2}
                sx={{ alignItems: { xs: "stretch", sm: "center" }, justifyContent: "space-between", mb: 3 }}
              >
                <Box>
                  <Typography sx={headingSx}>Doctor management</Typography>
                  <Typography sx={{ color: muted, fontSize: 12, mt: 0.6 }}>
                    Review provider details and manage verification.
                  </Typography>
                </Box>
                <TextField
                  select
                  size="small"
                  label="Verification status"
                  value={doctorFilter}
                  onChange={(event) => setDoctorFilter(event.target.value)}
                  sx={{ minWidth: 180 }}
                >
                  {["All", "Pending", "Verified", "Rejected"].map((status) => (
                    <MenuItem key={status} value={status}>{status}</MenuItem>
                  ))}
                </TextField>
              </Stack>

              <TextField
  fullWidth
  size="small"
  placeholder="Search doctors by name, specialty or email..."
  value={search}
  onChange={(event) => setSearch(event.target.value)}
  slotProps={{
    input: {
      startAdornment: (
        <SearchRoundedIcon
          sx={{ color: muted, mr: 1 }}
        />
      ),
    },
  }}
  sx={{ mb: 2.5 }}
/>

              <TableContainer sx={{ overflowX: "auto" }}>
                <Table>
                  <TableHead>
                    <TableRow sx={{ bgcolor: "#F8FAFC" }}>
                      {["Doctor", "Specialty", "Email", "Status", "Actions"].map((heading) => (
                        <TableCell key={heading} sx={{ ...cellSx, fontWeight: 800 }}>
                          {heading}
                        </TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {filteredDoctors.map((doctor) => (
                      <TableRow key={doctor.id} hover>
                        <TableCell sx={cellSx}>
                          <Stack direction="row" spacing={1.2} sx={{ alignItems: "center" }}>
                            <Avatar sx={{ bgcolor: "#E4F7F4", color: primary, width: 36, height: 36 }}>
                              {doctor.name.replace("Dr. ", "").charAt(0)}
                            </Avatar>
                            <Typography sx={{ fontSize: 12, fontWeight: 800 }}>
                              {doctor.name}
                            </Typography>
                          </Stack>
                        </TableCell>
                        <TableCell sx={cellSx}>{doctor.specialty}</TableCell>
                        <TableCell sx={cellSx}>{doctor.email}</TableCell>
                        <TableCell sx={cellSx}>{renderStatus(doctor.status)}</TableCell>
                        <TableCell sx={cellSx}>
                          <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
                            <Button onClick={() => setReview(doctor)} size="small">Review / feature</Button>
                            {doctor.status !== "Verified" && (
                              <Button
                                size="small"
                                variant="contained"
                                onClick={() => updateDoctorStatus(doctor.id)}
                                sx={{ bgcolor: primary, textTransform: "none", boxShadow: "none", "&:hover": { bgcolor: "#067E76", boxShadow: "none" } }}
                              >
                                Verify
                              </Button>
                            )}
                            {doctor.status !== "Rejected" && (
                              <Button
                                size="small"
                                color="error"
                                variant="outlined"
                                onClick={() => updateDoctorStatus(doctor.id)}
                                sx={{ textTransform: "none" }}
                              >
                                Reject
                              </Button>
                            )}
                            <Button
                              size="small"
                              color="error"
                              variant="contained"
                              onClick={() => { setDeleteTarget(doctor); setDeleteError(""); }}
                              sx={{ textTransform: "none", boxShadow: "none" }}
                            >
                              Delete
                            </Button>
                          </Stack>
                        </TableCell>
                      </TableRow>
                    ))}
                    {filteredDoctors.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={5} align="center" sx={{ py: 5, color: muted }}>
                          No doctors found.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </Paper>
            </Stack>
          )}

          {activeTab === "Patients" && (
            <Paper elevation={0} sx={{ ...panelSx, p: { xs: 2, sm: 3 } }}>
              <Typography sx={headingSx}>Registered patients</Typography>
              <Typography sx={{ color: muted, fontSize: 12, mt: 0.6, mb: 2.5 }}>
                View and govern patient accounts registered on the platform.
              </Typography>

              <TextField
                fullWidth
                size="small"
                placeholder="Search patients by name or email..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                sx={{ mb: 2.5 }}
              />

              <TableContainer sx={{ overflowX: "auto" }}>
                <Table>
                  <TableHead>
                    <TableRow sx={{ bgcolor: "#F8FAFC" }}>
                      {["Patient", "Email", "Joined", "Account status", "Action"].map((heading) => (
                        <TableCell key={heading} sx={{ ...cellSx, fontWeight: 800 }} align={heading === "Action" ? "right" : "left"}>
                          {heading}
                        </TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {filteredPatients.map((patient) => (
                      <TableRow key={patient.id} hover>
                        <TableCell sx={cellSx}>
                          <Stack direction="row" spacing={1.2} sx={{ alignItems: "center" }}>
                            <Avatar sx={{ bgcolor: "#EAF1FF", color: "#3478F6" }}>
                              {patient.name.charAt(0)}
                            </Avatar>
                            <Typography sx={{ fontWeight: 800, fontSize: 13 }}>
                              {patient.name}
                            </Typography>
                          </Stack>
                        </TableCell>
                        <TableCell sx={cellSx}>{patient.email}</TableCell>
                        <TableCell sx={cellSx}>{patient.joined}</TableCell>
                        <TableCell sx={cellSx}>
                          <Chip label="Active" size="small" color="success" />
                        </TableCell>
                        <TableCell sx={cellSx} align="right">
                          <Button
                            size="small"
                            color="error"
                            variant="outlined"
                            onClick={() => {
                              setDeletePatientError("");
                              setDeletePatientTarget(patient);
                            }}
                            sx={{ textTransform: "none" }}
                          >
                            Remove Patient
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                    {filteredPatients.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={5} align="center" sx={{ py: 5, color: muted }}>
                          No patients found.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>

              <Dialog
                open={Boolean(deletePatientTarget)}
                onClose={deletePatientBusy ? undefined : () => setDeletePatientTarget(null)}
                maxWidth="xs"
                fullWidth
              >
                <DialogTitle>Remove Patient Account</DialogTitle>
                <DialogContent>
                  <Typography sx={{ fontSize: 13.5, color: muted }}>
                    Permanently remove <strong>{deletePatientTarget?.name}</strong> ({deletePatientTarget?.email}) and their appointments?
                  </Typography>
                  {deletePatientError && (
                    <Alert severity="error" sx={{ mt: 2 }}>
                      {deletePatientError}
                    </Alert>
                  )}
                </DialogContent>
                <DialogActions>
                  <Button disabled={deletePatientBusy} onClick={() => setDeletePatientTarget(null)}>
                    Cancel
                  </Button>
                  <Button
                    color="error"
                    variant="contained"
                    disabled={deletePatientBusy}
                    onClick={async () => {
                      if (!deletePatientTarget) return;
                      setDeletePatientBusy(true);
                      setDeletePatientError("");
                      try {
                        const res = await apiFetch(`/admin/patients/${encodeURIComponent(deletePatientTarget.id)}`, {
                          method: "DELETE",
                        });
                        const data = await res.json().catch(() => null);
                        if (!res.ok) throw new Error(data?.message || "Could not remove patient.");
                        setPatients((prev) => prev.filter((p) => p.id !== deletePatientTarget.id));
                        setNotice(`Patient ${deletePatientTarget.name} removed.`);
                        setDeletePatientTarget(null);
                      } catch (e) {
                        setDeletePatientError(e instanceof Error ? e.message : "Could not remove patient.");
                      } finally {
                        setDeletePatientBusy(false);
                      }
                    }}
                  >
                    {deletePatientBusy ? "Removing..." : "Remove Patient"}
                  </Button>
                </DialogActions>
              </Dialog>
            </Paper>
          )}

          {activeTab === "Appointments" && (
            <Paper elevation={0} sx={{ ...panelSx, p: { xs: 2, sm: 3 } }}>
              <Typography sx={headingSx}>Appointment management</Typography>
              <Typography sx={{ color: muted, fontSize: 12, mt: 0.6, mb: 2.5 }}>
                Review appointment bookings and update their status.
              </Typography>

              <TextField
                fullWidth
                size="small"
                placeholder="Search patient, doctor or consultation type..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                sx={{ mb: 2.5 }}
              />

              <TableContainer sx={{ overflowX: "auto" }}>
                <Table>
                  <TableHead>
                    <TableRow sx={{ bgcolor: "#F8FAFC" }}>
                      {["Patient", "Doctor", "Date & time", "Type", "Status", "Actions"].map((heading) => (
                        <TableCell key={heading} sx={{ ...cellSx, fontWeight: 800 }}>
                          {heading}
                        </TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {filteredAppointments.map((appointment) => (
                      <TableRow key={appointment.id} hover>
                        <TableCell sx={cellSx}>{appointment.patient}</TableCell>
                        <TableCell sx={cellSx}>{appointment.doctor}</TableCell>
                        <TableCell sx={cellSx}>{appointment.date}</TableCell>
                        <TableCell sx={cellSx}>{appointment.type}</TableCell>
                        <TableCell sx={cellSx}>{renderStatus(appointment.status)}</TableCell>
                        <TableCell sx={cellSx}>
                          <TextField
                            select
                            size="small"
                            value={appointment.status}
                            onChange={updateAppointmentStatus}
                            disabled
                            sx={{ minWidth: 135 }}
                          >
                            {["Pending", "Confirmed", "Cancelled"].map((status) => (
                              <MenuItem key={status} value={status}>{status}</MenuItem>
                            ))}
                          </TextField>
                        </TableCell>
                      </TableRow>
                    ))}
                    {filteredAppointments.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={6} align="center" sx={{ py: 5, color: muted }}>
                          No appointments found.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </Paper>
          )}

          {activeTab === "Internships" && <InternshipManagement admin />}

          {activeTab === "Health Education" && <HealthEducationManager mode="admin" />}

          {activeTab === "Community & Stories" && <CommunityStoriesManager role="admin" isVerified />}

          {activeTab === "Support & Subscribers" && <SupportAndSubscribersPanel />}

          {activeTab === "Payments & Ledger" && (
            <Paper elevation={0} sx={{ ...panelSx, p: 3 }}>
              <Typography sx={headingSx}>Platform Payments &amp; Ledger</Typography>
              <Typography sx={{ color: muted, fontSize: 13, mt: 0.5, mb: 1.5 }}>
                Partitioned revenue ledger across Online Doctor Consultations, Pay-at-Clinic Consultations, and Student Internship Training Fees.
              </Typography>
              <Alert severity="info" sx={{ mb: 2.5, borderRadius: 2.5 }}>
                Direct payments are verified by the receiving Doctor or Organization. Admin monitors total ecosystem volume and the 10% platform share.
              </Alert>
              {(() => {
                const part = paymentsData?.summary.partitioned;
                const online = part?.onlineConsultations || { totalVolumePkr: 0, platformFeePkr: 0, organizationSharePkr: 0, doctorNetPkr: 0, count: 0 };
                const clinic = part?.payAtClinicConsultations || { totalVolumePkr: 0, platformFeeDuePkr: 0, organizationSharePkr: 0, doctorNetPkr: 0, count: 0 };
                const intern = part?.internshipFees || { totalVolumePkr: 0, organizationNetPkr: 0, platformFeePkr: 0, verifiedCount: 0, pendingCount: 0, count: 0 };
                return (
                  <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(3, minmax(0, 1fr))" }, gap: 2, mb: 3 }}>
                    <Paper elevation={0} sx={{ p: 2.2, borderRadius: 2.5, bgcolor: "#F0FDFA", border: "1px solid #99F6E4" }}>
                      <Typography sx={{ fontSize: 12, fontWeight: 700, color: "#0F766E" }}>1. Online Doctor Consultations</Typography>
                      <Typography sx={{ fontSize: 21, fontWeight: 800, color: ink, mt: 0.5 }}>PKR {online.totalVolumePkr.toLocaleString()}</Typography>
                      <Typography sx={{ fontSize: 12, color: "#334155", mt: 0.5 }}>
                        Platform (10%): <strong>PKR {online.platformFeePkr.toLocaleString()}</strong> · Org (15%): PKR {online.organizationSharePkr.toLocaleString()} ({online.count} txns)
                      </Typography>
                    </Paper>
                    <Paper elevation={0} sx={{ p: 2.2, borderRadius: 2.5, bgcolor: "#FFFBEB", border: "1px solid #FDE68A" }}>
                      <Typography sx={{ fontSize: 12, fontWeight: 700, color: "#B45309" }}>2. Pay-at-Clinic Consultations</Typography>
                      <Typography sx={{ fontSize: 21, fontWeight: 800, color: ink, mt: 0.5 }}>PKR {clinic.totalVolumePkr.toLocaleString()}</Typography>
                      <Typography sx={{ fontSize: 12, color: "#334155", mt: 0.5 }}>
                        Platform Fee Due (10%): <strong>PKR {clinic.platformFeeDuePkr.toLocaleString()}</strong> · Org (15%): PKR {clinic.organizationSharePkr.toLocaleString()} ({clinic.count} txns)
                      </Typography>
                    </Paper>
                    <Paper elevation={0} sx={{ p: 2.2, borderRadius: 2.5, bgcolor: "#EFF6FF", border: "1px solid #BFDBFE" }}>
                      <Typography sx={{ fontSize: 12, fontWeight: 700, color: "#1D4ED8" }}>3. Student Internship Training Fees</Typography>
                      <Typography sx={{ fontSize: 21, fontWeight: 800, color: ink, mt: 0.5 }}>PKR {intern.totalVolumePkr.toLocaleString()}</Typography>
                      <Typography sx={{ fontSize: 12, color: "#334155", mt: 0.5 }}>
                        Org Net (90%): PKR {intern.organizationNetPkr.toLocaleString()} · Platform (10%): <strong>PKR {intern.platformFeePkr.toLocaleString()}</strong> ({intern.count} receipts)
                      </Typography>
                    </Paper>
                  </Box>
                );
              })()}
              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))", lg: "repeat(4, minmax(0, 1fr))" }, gap: 2, mb: 3 }}>
                {[
                  { label: "Total Ecosystem Volume (Gross)", value: `PKR ${(paymentsData?.summary.totalVolumePkr || 0).toLocaleString()}`, sub: "Combined verified consultations & internships" },
                  { label: "Total Doctors' Net Share", value: `PKR ${(paymentsData?.summary.totalDoctorNetPkr || 0).toLocaleString()}`, sub: "90% independent / 75% org-affiliated" },
                  {
                    label: "Total Organizations' Net Share",
                    value: `PKR ${((paymentsData?.summary.totalOrganizationSharePkr || 0) + (paymentsData?.summary.partitioned?.internshipFees.organizationNetPkr || 0)).toLocaleString()}`,
                    sub: `90% internship fees (PKR ${(paymentsData?.summary.partitioned?.internshipFees.organizationNetPkr || 0).toLocaleString()}) + 15% consultations (PKR ${(paymentsData?.summary.totalOrganizationSharePkr || 0).toLocaleString()})`,
                  },
                  { label: "MedBridge AI Platform Share (10%)", value: `PKR ${(paymentsData?.summary.totalPlatformFeePkr || 0).toLocaleString()}`, sub: `${paymentsData?.summary.verifiedCount || 0} verified · ${paymentsData?.summary.pendingCount || 0} pending` },
                ].map((stat) => (
                  <Paper key={stat.label} elevation={0} sx={{ p: 2, borderRadius: 2.5, bgcolor: "#F8FAFC", border: "1px solid #E2E8F0" }}>
                    <Typography sx={{ fontSize: 12, fontWeight: 700, color: muted }}>{stat.label}</Typography>
                    <Typography sx={{ fontSize: 19, fontWeight: 800, color: ink, mt: 0.5 }}>{stat.value}</Typography>
                    <Typography sx={{ fontSize: 11, color: "#64748B", mt: 0.3 }}>{stat.sub}</Typography>
                  </Paper>
                ))}
              </Box>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Doctor</TableCell>
                      <TableCell>Patient</TableCell>
                      <TableCell>Method &amp; Sender</TableCell>
                      <TableCell>TID</TableCell>
                      <TableCell>Revenue Split Breakdown</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell align="right">Action</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {(paymentsData?.transactions || []).length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} align="center" sx={{ py: 3, color: muted }}>
                          No payment transactions recorded yet.
                        </TableCell>
                      </TableRow>
                    ) : (
                      (paymentsData?.transactions || []).map((tx) => (
                        <TableRow key={tx.id}>
                          <TableCell sx={{ fontWeight: 600 }}>
                            {tx.doctorName}
                            {tx.organizationName && (
                              <Typography sx={{ fontSize: 11, color: muted }}>{tx.organizationName}</Typography>
                            )}
                          </TableCell>
                          <TableCell>{tx.patientName}</TableCell>
                          <TableCell>{tx.method}{tx.senderAccount ? ` (${tx.senderAccount})` : ""}</TableCell>
                          <TableCell><code>{tx.transactionId}</code></TableCell>
                          <TableCell>
                            <Typography sx={{ fontSize: 12.5, fontWeight: 700, color: ink }}>
                              Total: PKR {tx.grossAmountPkr.toLocaleString()}
                            </Typography>
                            <Typography sx={{ fontSize: 11.5, color: muted }}>
                              Doctor ({tx.isOrgAffiliated || (tx.organizationSharePkr || 0) > 0 ? "75%" : "90%"}): PKR {tx.doctorNetPkr.toLocaleString()}
                              {(tx.isOrgAffiliated || (tx.organizationSharePkr || 0) > 0) && ` · Org (15%): PKR ${(tx.organizationSharePkr || 0).toLocaleString()}`}
                              {` · Platform (10%): PKR ${tx.platformFeePkr.toLocaleString()}`}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Chip
                              size="small"
                              label={
                                tx.status === "VERIFIED"
                                  ? tx.category === "INTERNSHIP_FEE"
                                    ? "Verified by Organization"
                                    : "Verified by Doctor"
                                  : tx.status === "PENDING_VERIFICATION"
                                    ? "Awaiting Provider Verification"
                                    : tx.status === "REJECTED"
                                      ? "Rejected by Provider"
                                      : tx.status
                              }
                              color={
                                tx.status === "VERIFIED"
                                  ? "success"
                                  : tx.status === "REJECTED"
                                    ? "error"
                                    : tx.status === "PENDING_VERIFICATION"
                                      ? "warning"
                                      : "default"
                              }
                            />
                          </TableCell>
                          <TableCell align="right" sx={{ minWidth: 165 }}>
                            <Stack direction="row" spacing={0.75} sx={{ justifyContent: "flex-end", alignItems: "center" }}>
                              {tx.receiptUrl && (
                                <Button
                                  size="small"
                                  variant="outlined"
                                  startIcon={<ReceiptLongRoundedIcon sx={{ fontSize: 15 }} />}
                                  onClick={() => setViewReceiptUrl(tx.receiptUrl!)}
                                  sx={{
                                    textTransform: "none",
                                    whiteSpace: "nowrap",
                                    fontSize: "0.75rem",
                                    fontWeight: 700,
                                    height: 28,
                                    px: 1.2,
                                    borderRadius: 1.5,
                                    borderColor: "rgba(7,153,143,0.45)",
                                    color: "#07998F",
                                  }}
                                >
                                  View Receipt
                                </Button>
                              )}
                              <Button
                                size="small"
                                color="error"
                                variant="outlined"
                                disabled={paymentActionBusy === tx.id}
                                onClick={async () => {
                                  setPaymentActionBusy(tx.id);
                                  try {
                                    const res = await apiFetch(`/admin/payments/${encodeURIComponent(tx.id)}`, {
                                      method: "DELETE",
                                    });
                                    if (res.ok) {
                                      const refreshed = await apiFetch("/admin/payments").then((r) => r.json());
                                      setPaymentsData(refreshed);
                                      setNotice(`Transaction ${tx.transactionId} deleted.`);
                                    }
                                  } finally {
                                    setPaymentActionBusy(null);
                                  }
                                }}
                                sx={{
                                  height: 28,
                                  fontSize: "0.74rem",
                                  fontWeight: 700,
                                  px: 1.1,
                                  minWidth: 0,
                                  whiteSpace: "nowrap",
                                  textTransform: "none",
                                  borderRadius: 1.5,
                                }}
                              >
                                Delete
                              </Button>
                            </Stack>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </Paper>
          )}

          {activeTab === "Admin Profile" && (
            <Paper elevation={0} sx={{ ...panelSx, p: { xs: 2.5, sm: 3.5 }, maxWidth: 820 }}>
              <Stack direction="row" spacing={2.5} sx={{ alignItems: "center", mb: 3 }}>
                <Avatar sx={{ width: 68, height: 68, bgcolor: ink, fontSize: 22, fontWeight: 800 }}>
                  {(account.name?.trim() || "AD").slice(0, 2).toUpperCase()}
                </Avatar>
                <Box>
                  <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }}>
                    <Typography variant="h5" sx={{ fontWeight: 850, color: ink }}>
                      {account.name?.trim() || "Admin"}
                    </Typography>
                    <Chip label="Super Administrator" size="small" sx={{ bgcolor: "#E4F7F4", color: primary, fontWeight: 700 }} />
                    <Chip label="Verified Account" size="small" color="success" variant="outlined" />
                  </Stack>
                  <Typography sx={{ color: muted, fontSize: 13, mt: 0.4 }}>
                    {account.email}
                  </Typography>
                </Box>
              </Stack>
              <Divider sx={{ mb: 3 }} />
              <Stack spacing={2.5}>
                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2 }}>
                  <TextField
                    label="Administrator Name"
                    value={adminDisplayName}
                    onChange={(e) => setAdminDisplayName(e.target.value)}
                    fullWidth
                  />
                  <TextField
                    label="Verified Email"
                    value={account.email}
                    slotProps={{ input: { readOnly: true } }}
                    fullWidth
                  />
                </Box>
                <TextField
                  label="Role"
                  value="Super Administrator"
                  slotProps={{ input: { readOnly: true } }}
                  fullWidth
                />
                <Box>
                  <Typography sx={{ fontWeight: 800, fontSize: 13.5, color: ink, mb: 1.5 }}>
                    Platform Governance Summary
                  </Typography>
                  <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(3, minmax(0, 1fr))" }, gap: 2 }}>
                    <Paper elevation={0} sx={{ p: 2, borderRadius: 2.5, bgcolor: "#F8FAFC", border: "1px solid #E2E8F0" }}>
                      <Typography sx={{ fontSize: 12, color: muted }}>Verified Doctors</Typography>
                      <Typography sx={{ fontSize: 20, fontWeight: 800, color: ink, mt: 0.5 }}>{verifiedDoctors}</Typography>
                    </Paper>
                    <Paper elevation={0} sx={{ p: 2, borderRadius: 2.5, bgcolor: "#F8FAFC", border: "1px solid #E2E8F0" }}>
                      <Typography sx={{ fontSize: 12, color: muted }}>Active Patients</Typography>
                      <Typography sx={{ fontSize: 20, fontWeight: 800, color: ink, mt: 0.5 }}>{patients.length}</Typography>
                    </Paper>
                    <Paper elevation={0} sx={{ p: 2, borderRadius: 2.5, bgcolor: "#F8FAFC", border: "1px solid #E2E8F0" }}>
                      <Typography sx={{ fontSize: 12, color: muted }}>Verified Ledger Totals</Typography>
                      <Typography sx={{ fontSize: 20, fontWeight: 800, color: primary, mt: 0.5 }}>
                        PKR {(paymentsData?.summary.totalVolumePkr || 0).toLocaleString()}
                      </Typography>
                    </Paper>
                  </Box>
                </Box>
                <Stack direction="row" spacing={1.5}>
                  <Button
                    variant="contained"
                    disabled={adminProfileSaving || adminDisplayName.trim().length < 2}
                    onClick={async () => {
                      setAdminProfileSaving(true);
                      try {
                        const res = await apiFetch("/auth/me", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ name: adminDisplayName.trim() }),
                        });
                        if (res.ok) {
                          await refreshAccount();
                          setNotice("Admin profile updated.");
                        }
                      } finally {
                        setAdminProfileSaving(false);
                      }
                    }}
                    sx={{ bgcolor: primary, textTransform: "none", fontWeight: 700 }}
                  >
                    {adminProfileSaving ? "Saving..." : "Save Changes"}
                  </Button>
                  <Button variant="outlined" onClick={() => setActiveTab("Overview")} sx={{ textTransform: "none" }}>
                    Back to Overview
                  </Button>
                </Stack>
              </Stack>
            </Paper>
          )}
          {activeTab === "Settings" && (
            <Paper elevation={0} sx={{ ...panelSx, p: { xs: 2.5, sm: 3.5 }, maxWidth: 820 }}>
              <Typography sx={headingSx}>Platform &amp; Security Settings</Typography>
              <Typography sx={{ color: muted, fontSize: 13, mt: 0.5, mb: 3 }}>
                Monitor active platform policies, verification gates, and administrator session controls.
              </Typography>
              <Stack spacing={2}>
                <Paper elevation={0} sx={{ p: 2.2, borderRadius: 2.5, bgcolor: "#F0FAF8", border: "1px solid #CCFBF1" }}>
                  <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 1 }}>
                    <Box>
                      <Typography sx={{ fontWeight: 800, fontSize: 14, color: ink }}>
                        Active Environment Status
                      </Typography>
                      <Typography sx={{ fontSize: 12.5, color: muted }}>
                        MedBridge AI Governance · PostgreSQL &amp; Built-In WebRTC Active
                      </Typography>
                    </Box>
                    <Chip label="Operational" color="success" size="small" />
                  </Stack>
                </Paper>
                <Paper elevation={0} sx={{ p: 2.2, borderRadius: 2.5, bgcolor: "#F8FAFC", border: "1px solid #E2E8F0" }}>
                  <Typography sx={{ fontWeight: 800, fontSize: 14, color: ink, mb: 1.5 }}>
                    Verification &amp; Compliance Policies
                  </Typography>
                  <Stack spacing={1.2}>
                    {[
                      { label: "Doctor License & Admin Approval Gate", status: "Enforced" },
                      { label: "Direct Transfer Payment Ledger (10% Platform Fee)", status: "Active" },
                      { label: "Authorized Peer-to-Peer WebRTC Video Rooms", status: "Active" },
                    ].map((policy) => (
                      <Stack key={policy.label} direction="row" sx={{ justifyContent: "space-between", alignItems: "center" }}>
                        <Typography sx={{ fontSize: 13, color: ink }}>{policy.label}</Typography>
                        <Chip label={policy.status} size="small" sx={{ bgcolor: "#E4F7F4", color: primary, fontWeight: 700 }} />
                      </Stack>
                    ))}
                  </Stack>
                </Paper>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ pt: 1 }}>
                  <Button
                    variant="contained"
                    onClick={() => {
                      setReload((v) => v + 1);
                      refreshMetrics();
                      setNotice("Platform metrics and records refreshed.");
                    }}
                    sx={{ bgcolor: primary, textTransform: "none", fontWeight: 700 }}
                  >
                    Quick Refresh
                  </Button>
                  <Button
                    variant="outlined"
                    onClick={() => setActiveTab("Admin Profile")}
                    sx={{ textTransform: "none", fontWeight: 600 }}
                  >
                    Open Admin Profile
                  </Button>
                  <Button
                    variant="outlined"
                    onClick={editAccountProfile}
                    sx={{ textTransform: "none", fontWeight: 600 }}
                  >
                    Quick Rename
                  </Button>
                  <Button
                    color="error"
                    variant="outlined"
                    onClick={logout}
                    sx={{ textTransform: "none", fontWeight: 700 }}
                  >
                    Logout
                  </Button>
                </Stack>
              </Stack>
            </Paper>
          )}
          {activeTab === "Analytics & Reports" && (() => {
            const totalVolume = paymentsData?.summary.totalVolumePkr || 0;
            const platformRev = paymentsData?.summary.totalPlatformFeePkr || 0;
            const consultOrgShare = paymentsData?.summary.totalOrganizationSharePkr || 0;
            const internOrgNet = paymentsData?.summary.partitioned?.internshipFees.organizationNetPkr || 0;
            const orgShare = consultOrgShare + internOrgNet;
            const doctorNet = paymentsData?.summary.totalDoctorNetPkr || 0;
            const totalAppts = appointments.length || metrics?.totalAppointments || 0;
            const verifiedReceipts = paymentsData?.summary.verifiedCount || 0;
            const totalReceipts = paymentsData?.summary.totalCount || 0;
            return (
              <AnalyticsReportsPanel
                title="Platform Analytics & Governance Reports"
                subtitle="Live 4-way ecosystem revenue breakdown, verification counts, and platform activity"
                csvFileName={`medbridge-admin-analytics-${new Date().toISOString().slice(0, 10)}.csv`}
                metrics={[
                  { label: "Total Ecosystem Volume (Gross)", value: `PKR ${totalVolume.toLocaleString()}`, sublabel: `${totalAppts} appointments · ${metrics?.totalInternships ?? 0} internships`, color: "#15384B" },
                  { label: "Total Doctors' Net Share", value: `PKR ${doctorNet.toLocaleString()}`, sublabel: `90% independent / 75% org-affiliated (${verifiedDoctors} verified doctors)`, color: "#07998F" },
                  { label: "Total Organizations' Net Share", value: `PKR ${orgShare.toLocaleString()}`, sublabel: `90% internship fees (PKR ${internOrgNet.toLocaleString()}) + 15% consultations (PKR ${consultOrgShare.toLocaleString()})`, color: "#2563EB" },
                  { label: "MedBridge AI Platform Share (10%)", value: `PKR ${platformRev.toLocaleString()}`, sublabel: `${verifiedReceipts}/${totalReceipts} verified receipts · ${patients.length} patients`, color: "#7C3AED" },
                ]}
                bars={[
                  { label: "Doctor Net Earnings", value: doctorNet, total: Math.max(1, totalVolume), displayValue: `PKR ${doctorNet.toLocaleString()}`, color: "#07998F" },
                  { label: "Organization Share", value: orgShare, total: Math.max(1, totalVolume), displayValue: `PKR ${orgShare.toLocaleString()}`, color: "#2563EB" },
                  { label: "Platform Governance Fee (10%)", value: platformRev, total: Math.max(1, totalVolume), displayValue: `PKR ${platformRev.toLocaleString()}`, color: "#7C3AED" },
                  { label: "Verified Doctors", value: verifiedDoctors, total: Math.max(1, doctors.length), displayValue: `${verifiedDoctors} of ${doctors.length}`, color: "#059669" },
                  { label: "Verified Payment Receipts", value: verifiedReceipts, total: Math.max(1, totalReceipts), displayValue: `${verifiedReceipts} of ${totalReceipts}`, color: "#0D9488" },
                ]}
              />
            );
          })()}

          <Typography
            sx={{
              mt: 4,
              textAlign: "center",
              fontSize: 11,
              color: "#98A4B2",
            }}
          >
            &copy; 2026 MedBridge AI &middot; Admin Dashboard
          </Typography>
        </Container>
      </Box>
      <Dialog open={!!viewReceiptUrl} onClose={() => setViewReceiptUrl(null)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 800 }}>Payment Receipt Screenshot</DialogTitle>
        <DialogContent dividers>
          {viewReceiptUrl && (
            <Box sx={{ textAlign: "center" }}>
              <img
                src={`${API_URL}${viewReceiptUrl}`}
                alt="Payment Receipt"
                style={{ maxWidth: "100%", maxHeight: 500, borderRadius: 8 }}
              />
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setViewReceiptUrl(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
export default function AccountDashboardPage() { return <AccountProfile><AdminDashboard /></AccountProfile>; }
