
"use client";
import InternshipManagement from "@/components/internships/InternshipManagement";
import CommunityStoriesManager from "@/components/community/CommunityStoriesManager";
import ForumRoundedIcon from "@mui/icons-material/ForumRounded";
import AccountProfile, { useAccountProfile, useProfileActions } from "@/components/auth/AccountProfile";

import { useRouter } from "next/navigation";
import Link from "next/link";
import HomeRoundedIcon from "@mui/icons-material/HomeRounded";
import { clearSession, logout } from "@/lib/auth-session";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { API_URL, apiFetch } from "@/lib/auth-api";
import AccountBalanceWalletRoundedIcon from "@mui/icons-material/AccountBalanceWalletRounded";
import {
  Alert,
  Avatar,
  Badge,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  IconButton,
  InputAdornment,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Paper,
  Popover,
  Stack,
  Switch,
  TextField,
  Typography,
} from "@mui/material";

import DashboardRoundedIcon from "@mui/icons-material/DashboardRounded";
import PeopleAltRoundedIcon from "@mui/icons-material/PeopleAltRounded";
import CalendarMonthRoundedIcon from "@mui/icons-material/CalendarMonthRounded";
import WorkOutlineRoundedIcon from "@mui/icons-material/WorkOutlineRounded";
import DescriptionRoundedIcon from "@mui/icons-material/DescriptionRounded";
import BusinessRoundedIcon from "@mui/icons-material/BusinessRounded";
import SettingsRoundedIcon from "@mui/icons-material/SettingsRounded";
import InsightsRoundedIcon from "@mui/icons-material/InsightsRounded";
import AnalyticsReportsPanel from "@/components/analytics/AnalyticsReportsPanel";
import NotificationsNoneRoundedIcon from "@mui/icons-material/NotificationsNoneRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import MenuRoundedIcon from "@mui/icons-material/MenuRounded";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import EditRoundedIcon from "@mui/icons-material/EditRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import LocationOnOutlinedIcon from "@mui/icons-material/LocationOnOutlined";
import TrendingUpRoundedIcon from "@mui/icons-material/TrendingUpRounded";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import MedicalServicesRoundedIcon from "@mui/icons-material/MedicalServicesRounded";
import LogoutRoundedIcon from "@mui/icons-material/LogoutRounded";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";

const teal = "#079b91";
const ink = "#1a2b3c";
const muted = "#758395";
const border = "#e8edf2";

type Doctor = {
  id: string | number;
  name: string;
  specialty: string;
  email: string;
  qualifications?: string;
  licenseNumber?: string;
  experienceYears?: number;
  consultationFee?: number;
  city?: string;
  clinicName?: string;
  clinicAddress?: string;
  gender?: string;
  languages?: string[];
  consultationTypes?: string[];
  about?: string;
  status: "Active" | "Pending";
};

type Appointment = {
  id: string | number;
  patient: string;
  doctor: string;
  date: string;
  time: string;
  type: "Online" | "In-Clinic";
  status: "Confirmed" | "Pending" | "Completed" | "Cancelled";
};

type Internship = {
  id: number;
  title: string;
  department: string;
  duration: string;
  seats: number;
  status: "Published" | "Draft";
};

type Application = {
  id: number;
  student: string;
  internship: string;
  education: string;
  status: "Pending" | "Accepted" | "Rejected";
};

const initialDoctors: Doctor[] = [];

const initialAppointments: Appointment[] = [];

const initialInternships: Internship[] = [];

const initialApplications: Application[] = [];

const navigation = [
  { label: "Overview", icon: <DashboardRoundedIcon /> },
  { label: "Doctors", icon: <PeopleAltRoundedIcon /> },
  { label: "Appointments", icon: <CalendarMonthRoundedIcon /> },
  { label: "Internships", icon: <WorkOutlineRoundedIcon /> },
  { label: "Applications", icon: <DescriptionRoundedIcon /> },
  { label: "Payments & Fees", icon: <AccountBalanceWalletRoundedIcon /> },
  { label: "Analytics & Reports", icon: <InsightsRoundedIcon /> },
  { label: "Community & Stories", icon: <ForumRoundedIcon /> },
  { label: "Organization Profile", icon: <BusinessRoundedIcon /> },
  { label: "Settings", icon: <SettingsRoundedIcon /> },
];

function MetricCard({
  title,
  value,
  subtitle,
  icon,
  color,
  onClick,
}: {
  title: string;
  value: string | number;
  subtitle: string;
  icon: ReactNode;
  color: string;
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
        transition: "0.2s",
        "&:hover": {
          transform: "translateY(-3px)",
          boxShadow: "0 10px 25px rgba(26,43,60,0.06)",
          ...(onClick ? { borderColor: teal } : {}),
        },
      }}
    >
      <Stack direction="row" sx={{justifyContent:"space-between"}}>
        <Box
          sx={{
            width: 46,
            height: 46,
            borderRadius: 2.5,
            bgcolor: `${color}18`,
            color,
            display: "grid",
            placeItems: "center",
          }}
        >
          {icon}
        </Box>
        <TrendingUpRoundedIcon sx={{ color: "#a4afb9", fontSize: 19 }} />
      </Stack>

      <Typography sx={{ color: muted, fontSize: 13, mt: 2 }}>
        {title}
      </Typography>

      <Typography
        sx={{ color: ink, fontSize: 29, fontWeight: 800, mt: 0.5 }}
      >
        {value}
      </Typography>

      <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mt: 0.7 }}>
        <Typography sx={{ color: muted, fontSize: 12 }}>
          {subtitle}
        </Typography>
        {onClick && (
          <Typography sx={{ color: teal, fontSize: 12, fontWeight: 700 }}>
            View →
          </Typography>
        )}
      </Stack>
    </Paper>
  );
}

function StatusChip({ status }: { status: string }) {
  const styles: Record<string, { bg: string; color: string }> = {
    Active: { bg: "#e4f6ed", color: "#21845b" },
    Confirmed: { bg: "#e4f6ed", color: "#21845b" },
    Accepted: { bg: "#e4f6ed", color: "#21845b" },
    Published: { bg: "#e4f6ed", color: "#21845b" },
    Pending: { bg: "#fff3db", color: "#a66c0a" },
    Draft: { bg: "#eef1f5", color: "#657386" },
    Completed: { bg: "#e8efff", color: "#4266bd" },
    Rejected: { bg: "#fee9e7", color: "#c34840" },
    Cancelled: { bg: "#fee9e7", color: "#c34840" },
  };

  const style = styles[status] || {
    bg: "#eef1f5",
    color: "#657386",
  };

  return (
    <Chip
      size="small"
      label={status}
      sx={{
        bgcolor: style.bg,
        color: style.color,
        fontWeight: 700,
        fontSize: 11,
      }}
    />
  );
}

function OrganizationDashboard() {
  const router = useRouter();
  const account = useAccountProfile();
  const { edit: editAccountProfile } = useProfileActions();
  const [activeTab, setActiveTab] = useState("Overview");
  const [selectedInternshipFilter, setSelectedInternshipFilter] = useState<string>("All");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const [noticeType, setNoticeType] = useState<"success" | "info" | "error">(
    "success"
  );

  const [doctors, setDoctors] = useState<Doctor[]>(initialDoctors);
  const [appointments, setAppointments] =
    useState<Appointment[]>(initialAppointments);
  const [internships, setInternships] =
    useState<Internship[]>(initialInternships);
  const [applications, setApplications] =
    useState<Application[]>(initialApplications);

  const [doctorDialog, setDoctorDialog] = useState(false);
  const [internshipDialog, setInternshipDialog] = useState(false);
  const [editingDoctorId, setEditingDoctorId] = useState<string | number | null>(null);
  const [editingInternshipId, setEditingInternshipId] = useState<number | null>(
    null
  );

  const [doctorForm, setDoctorForm] = useState({
    name: "",
    email: "",
    password: "",
    specialization: "",
    qualifications: "",
    licenseNumber: "",
    experienceYears: "",
    consultationFee: "",
    city: "",
    clinicName: account.name || "",
    clinicAddress: "",
    gender: "",
    languages: "English, Urdu",
    consultationTypes: "Online & In-Clinic",
    about: "",
  });
  const [savingDoctor, setSavingDoctor] = useState(false);
  const [doctorError, setDoctorError] = useState("");
  const [deleteDoctorTarget, setDeleteDoctorTarget] = useState<Doctor | null>(null);
  const [deletingDoctor, setDeletingDoctor] = useState(false);

  const [internshipForm, setInternshipForm] = useState({
    title: "",
    department: "",
    duration: "8 weeks",
    seats: "5",
  });

  const [organization, setOrganization] = useState({
    name: account.name || "",
    email: account.email,
    phone: "",
    city: "",
    address: "",
    websiteOrRegId: "",
    description: "",
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileAnchor, setProfileAnchor] = useState<HTMLElement | null>(null);
  const [notifAnchor, setNotifAnchor] = useState<HTMLElement | null>(null);
  const [orgNotifications, setOrgNotifications] = useState<Array<{
    id: string;
    title: string;
    subtitle: string;
    tab: string;
  }>>([]);

  const [settings, setSettings] = useState({
    appointmentNotifications: true,
    applicationNotifications: true,
    publicProfile: true,
    acceptApplications: true,
  });

  const [appointmentFilter, setAppointmentFilter] = useState("All");
  const [applicationFilter, setApplicationFilter] = useState("All");
  const [orgOverview, setOrgOverview] = useState<{
    doctorsCount: number;
    appointmentsCount: number;
    internshipsCount: number;
    publishedInternshipsCount: number;
    applicationsCount: number;
    pendingApplicationsCount: number;
    shortlistedApplicationsCount: number;
  } | null>(null);
  const [orgAppCounts, setOrgAppCounts] = useState({ total: 0, pending: 0, shortlisted: 0, accepted: 0 });
  const [orgPayments, setOrgPayments] = useState<{
    summary: {
      totalVolumePkr: number;
      totalOrganizationNetPkr?: number;
      totalPlatformFeePkr?: number;
      pendingCount: number;
      verifiedCount: number;
      totalCount: number;
    };
    payments: Array<{
      id: string;
      internshipId: string;
      internshipTitle: string;
      studentName: string;
      studentEmail: string;
      method: string;
      senderAccount: string;
      transactionId: string;
      amountPkr: number;
      organizationNetPkr?: number;
      platformFeePkr?: number;
      status: string;
      receiptUrl?: string | null;
      createdAt: string;
    }>;
  } | null>(null);
  const [verifyingPaymentId, setVerifyingPaymentId] = useState<string | null>(null);
  const [viewOrgReceiptUrl, setViewOrgReceiptUrl] = useState<string | null>(null);
  const [consultationRevenue, setConsultationRevenue] = useState<{
    summary: {
      totalConsultationVolumePkr: number;
      totalOrganizationSharePkr: number;
      totalDoctorSharePkr: number;
      totalPlatformFeePkr: number;
      appointmentCount: number;
      online?: { volumePkr: number; orgSharePkr: number; doctorSharePkr: number; platformFeePkr: number; count: number };
      payAtClinic?: { volumePkr: number; orgSharePkr: number; doctorSharePkr: number; platformFeeDuePkr: number; count: number };
    };
    consultations: Array<{
      appointmentId: string;
      doctorName: string;
      doctorSpecialization?: string | null;
      patientName: string;
      date: string;
      time: string;
      appointmentStatus: string;
      totalFeePkr: number;
      doctorSharePkr: number;
      organizationSharePkr: number;
      platformFeePkr: number;
      paymentMethod: string;
      paymentStatus: string;
      transactionId?: string | null;
    }>;
  } | null>(null);

  function reloadOrgData(signal?: AbortSignal) {
    apiFetch("/internships/org/overview", { signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!signal?.aborted && data) setOrgOverview(data);
      })
      .catch(() => {});
    apiFetch("/organizations/me/doctors", { signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!signal?.aborted && Array.isArray(data)) setDoctors(data);
      })
      .catch(() => {});
    apiFetch("/organizations/me/appointments", { signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!signal?.aborted && data) {
          const list = Array.isArray(data) ? data : data?.appointments || data?.items || [];
          if (Array.isArray(list)) setAppointments(list);
        }
      })
      .catch(() => {});
    apiFetch("/internships/org/applications", { signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!signal?.aborted && Array.isArray(data)) {
          const pending = data.filter((a: { status?: string }) => String(a.status || "").toLowerCase() === "pending").length;
          const shortlisted = data.filter((a: { status?: string }) => String(a.status || "").toLowerCase() === "shortlisted").length;
          const accepted = data.filter((a: { status?: string }) => String(a.status || "").toLowerCase() === "accepted").length;
          setOrgAppCounts({ total: data.length, pending, shortlisted, accepted });
          const items = data.slice(0, 8).map((a: { id: string; studentName?: string; internshipTitle?: string; status?: string }) => ({
            id: `app-${a.id}`,
            title: `${a.studentName || "Student"} (${a.status || "Pending"})`,
            subtitle: `Applied to ${a.internshipTitle || "Internship"}`,
            tab: "Applications",
          }));
          setOrgNotifications(items);
        }
      })
      .catch(() => {});
  }

  useEffect(() => {
    const abort = new AbortController();
    reloadOrgData(abort.signal);
    apiFetch("/internships/org/payments", { signal: abort.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!abort.signal.aborted && data) setOrgPayments(data);
      })
      .catch(() => {});
    apiFetch("/organizations/me/consultation-revenue", { signal: abort.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!abort.signal.aborted && data) setConsultationRevenue(data);
      })
      .catch(() => {});
    const storageKey = `hc_org_profile_${account.email || "default"}`;
    try {
      const cached = window.localStorage.getItem(storageKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        setOrganization((prev) => ({ ...prev, ...parsed, email: account.email || prev.email }));
      }
    } catch {}
    apiFetch("/organizations/me/profile", { signal: abort.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!abort.signal.aborted && data) {
          const next = {
            name: data.name || account.name || "",
            email: data.email || account.email || "",
            phone: data.phone || "",
            city: data.city || "",
            address: data.address || "",
            websiteOrRegId: data.websiteOrRegId || "",
            description: data.about || "",
          };
          setOrganization(next);
          try {
            window.localStorage.setItem(storageKey, JSON.stringify(next));
          } catch {}
        }
      })
      .catch(() => {});
    return () => abort.abort();
  }, [account.email, account.name]);

  const activeDoctors = doctors.filter((doctor) => doctor.status === "Active");
  const pendingAppointments = appointments.filter(
    (appointment) => appointment.status === "Pending"
  );
  const publishedInternships = internships.filter(
    (internship) => internship.status === "Published"
  );
  const pendingApplications = applications.filter(
    (application) => application.status === "Pending"
  );

  const filteredDoctors = useMemo(
    () =>
      doctors.filter((doctor) =>
        `${doctor.name} ${doctor.specialty} ${doctor.email}`
          .toLowerCase()
          .includes(search.toLowerCase())
      ),
    [doctors, search]
  );

  const filteredAppointments = useMemo(
    () =>
      appointments.filter((appointment) => {
        const matchesSearch =
          `${appointment.patient} ${appointment.doctor} ${appointment.type}`
            .toLowerCase()
            .includes(search.toLowerCase());

        const matchesFilter =
          appointmentFilter === "All" ||
          appointment.status === appointmentFilter;

        return matchesSearch && matchesFilter;
      }),
    [appointments, search, appointmentFilter]
  );

  const filteredInternships = useMemo(
    () =>
      internships.filter((internship) =>
        `${internship.title} ${internship.department}`
          .toLowerCase()
          .includes(search.toLowerCase())
      ),
    [internships, search]
  );

  const filteredApplications = useMemo(
    () =>
      applications.filter((application) => {
        const matchesSearch =
          `${application.student} ${application.internship} ${application.education}`
            .toLowerCase()
            .includes(search.toLowerCase());

        const matchesFilter =
          applicationFilter === "All" ||
          application.status === applicationFilter;

        return matchesSearch && matchesFilter;
      }),
    [applications, search, applicationFilter]
  );

  function showNotice(
    message: string,
    type: "success" | "info" | "error" = "success"
  ) {
    setNotice(message);
    setNoticeType(type);
  }

  function navigate(label: string) {
    setActiveTab(label);
    setSearch("");
    if (label === "Appointments") setAppointmentFilter("All");
    setNotice("");
    setMobileMenu(false);
  }

  function openAddDoctor() {
    setDoctorForm({
      name: "",
      email: "",
      password: "",
      specialization: "",
      qualifications: "",
      licenseNumber: "",
      experienceYears: "",
      consultationFee: "",
      city: organization.city || "",
      clinicName: organization.name || account.name || "",
      clinicAddress: organization.address || "",
      gender: "",
      languages: "English, Urdu",
      consultationTypes: "Online & In-Clinic",
      about: "",
    });
    setDoctorError("");
    setEditingDoctorId(null);
    setDoctorDialog(true);
  }

  function openEditDoctor(doctor: Doctor) {
    const consultLabel =
      doctor.consultationTypes?.includes("Online") &&
      (doctor.consultationTypes?.includes("Physical") || doctor.consultationTypes?.includes("In-Clinic"))
        ? "Online & In-Clinic"
        : doctor.consultationTypes?.[0] === "Online"
          ? "Online Only"
          : doctor.consultationTypes?.[0] === "Physical" || doctor.consultationTypes?.[0] === "In-Clinic"
            ? "In-Clinic Only"
            : "Online & In-Clinic";
    setDoctorForm({
      name: doctor.name,
      email: doctor.email,
      password: "",
      specialization: doctor.specialty,
      qualifications: doctor.qualifications || "",
      licenseNumber: doctor.licenseNumber || "",
      experienceYears: doctor.experienceYears != null ? String(doctor.experienceYears) : "",
      consultationFee: doctor.consultationFee != null ? String(doctor.consultationFee) : "",
      city: doctor.city || organization.city || "",
      clinicName: doctor.clinicName || organization.name || account.name || "",
      clinicAddress: doctor.clinicAddress || organization.address || "",
      gender: doctor.gender || "",
      languages: Array.isArray(doctor.languages) && doctor.languages.length ? doctor.languages.join(", ") : "English, Urdu",
      consultationTypes: consultLabel,
      about: doctor.about || "",
    });
    setDoctorError("");
    setEditingDoctorId(doctor.id);
    setDoctorDialog(true);
  }

  async function saveDoctor() {
    if (savingDoctor) return;
    if (!doctorForm.name.trim() || !doctorForm.email.trim() || !doctorForm.specialization.trim()) {
      setDoctorError("Full Name, Email Address, and Specialization are required.");
      return;
    }
    if (editingDoctorId === null && doctorForm.password.trim().length < 8) {
      setDoctorError("Temporary / Initial Password must be at least 8 characters.");
      return;
    }
    setSavingDoctor(true);
    setDoctorError("");
    try {
      const isEdit = editingDoctorId !== null;
      const payload: Record<string, unknown> = {
        name: doctorForm.name.trim(),
        email: doctorForm.email.trim(),
        specialization: doctorForm.specialization.trim(),
        qualifications: doctorForm.qualifications.trim(),
        licenseNumber: doctorForm.licenseNumber.trim(),
        experienceYears: doctorForm.experienceYears ? Number(doctorForm.experienceYears) : 0,
        consultationFee: doctorForm.consultationFee ? Number(doctorForm.consultationFee) : 0,
        city: doctorForm.city.trim(),
        clinicName: doctorForm.clinicName.trim() || organization.name || account.name,
        clinicAddress: doctorForm.clinicAddress.trim() || organization.address,
        gender: doctorForm.gender.trim(),
        languages: doctorForm.languages.trim(),
        consultationTypes: doctorForm.consultationTypes,
        about: doctorForm.about.trim(),
      };
      if (!isEdit || doctorForm.password.trim()) {
        payload.password = doctorForm.password;
      }
      const res = await apiFetch(
        isEdit
          ? `/organizations/me/doctors/${encodeURIComponent(String(editingDoctorId))}`
          : "/organizations/me/doctors",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.message || (isEdit ? "Could not update doctor." : "Could not register doctor."));
      }
      setDoctorDialog(false);
      reloadOrgData();
      showNotice(
        isEdit
          ? `Doctor ${data?.name || doctorForm.name} updated.`
          : `Doctor ${data?.name || doctorForm.name} registered and linked to your organization.`,
      );
    } catch (e) {
      setDoctorError(e instanceof Error ? e.message : "Could not save doctor.");
    } finally {
      setSavingDoctor(false);
    }
  }

  async function confirmDeleteDoctor() {
    if (!deleteDoctorTarget || deletingDoctor) return;
    setDeletingDoctor(true);
    try {
      const res = await apiFetch(`/organizations/me/doctors/${encodeURIComponent(String(deleteDoctorTarget.id))}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const d = await res.json().catch(() => null);
        throw new Error(d?.message || "Could not remove doctor.");
      }
      setDoctors((current) => current.filter((doctor) => doctor.id !== deleteDoctorTarget.id));
      reloadOrgData();
      showNotice(`Doctor ${deleteDoctorTarget.name} removed from your organization.`);
      setDeleteDoctorTarget(null);
    } catch (e) {
      showNotice(e instanceof Error ? e.message : "Could not remove doctor.", "error");
    } finally {
      setDeletingDoctor(false);
    }
  }

  function updateDoctorStatus(id: string | number, status: Doctor["status"]) {
    setDoctors((current) =>
      current.map((doctor) =>
        doctor.id === id ? { ...doctor, status } : doctor
      )
    );
    showNotice(`Doctor status updated to ${status}.`);
  }

  function openAddInternship() {
    router.push("/organization-dashboard/internships/new");
  }

  function openEditInternship(internship: Internship) {
    setInternshipForm({
      title: internship.title,
      department: internship.department,
      duration: internship.duration,
      seats: String(internship.seats),
    });
    setEditingInternshipId(internship.id);
    setInternshipDialog(true);
  }

  function saveInternship() {
    showNotice("This editor is unavailable until its authorized backend workflow is connected.", "info");
  }

  function updateInternshipStatus(
    id: number,
    status: Internship["status"]
  ) {
    setInternships((current) =>
      current.map((internship) =>
        internship.id === id ? { ...internship, status } : internship
      )
    );
    showNotice(`Internship ${status.toLowerCase()}.`);
  }

  function deleteInternship(id: number) {
    setInternships((current) =>
      current.filter((internship) => internship.id !== id)
    );
    showNotice("Internship removed.");
  }

  function updateApplication(id: number, status: Application["status"]) {
    setApplications((current) =>
      current.map((application) =>
        application.id === id ? { ...application, status } : application
      )
    );
    showNotice(`Application marked ${status.toLowerCase()}.`);
  }

  function updateAppointment(
    id: string | number,
    status: Appointment["status"]
  ) {
    setAppointments((current) =>
      current.map((appointment) =>
        appointment.id === id ? { ...appointment, status } : appointment
      )
    );
    showNotice(`Appointment marked ${status.toLowerCase()}.`);
  }

  async function saveOrganization() {
    if (savingProfile) return;
    if (!organization.name.trim()) {
      showNotice("Organization / Hospital Name is required.", "error");
      return;
    }
    setSavingProfile(true);
    const storageKey = `hc_org_profile_${account.email || "default"}`;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(organization));
    } catch {}
    try {
      const res = await apiFetch("/organizations/me/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: organization.name.trim(),
          phone: organization.phone.trim(),
          city: organization.city.trim(),
          address: organization.address.trim(),
          websiteOrRegId: organization.websiteOrRegId.trim(),
          about: organization.description.trim(),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.message || "Could not save organization profile.");
      const saved = {
        name: data.name || organization.name,
        email: data.email || organization.email,
        phone: data.phone || "",
        city: data.city || "",
        address: data.address || "",
        websiteOrRegId: data.websiteOrRegId || "",
        description: data.about || "",
      };
      setOrganization(saved);
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(saved));
      } catch {}
      showNotice("Organization profile saved.");
    } catch (e) {
      showNotice(e instanceof Error ? e.message : "Saved locally; server sync failed.", "info");
    } finally {
      setSavingProfile(false);
    }
  }

  const sidebar = (
    <Box
      sx={{
        height: "100%",
        minHeight: "100%",
        display: "flex",
        flexDirection: "column",
        p: 2.5,
        bgcolor: "#fff",
      }}
    >
      <Stack direction="row" spacing={1.2}  sx={{ mb: 4,alignItems:"center" }}>
        <Box
          sx={{
            width: 43,
            height: 43,
            bgcolor: teal,
            color: "#fff",
            borderRadius: 2.5,
            display: "grid",
            placeItems: "center",
          }}
        >
          <MedicalServicesRoundedIcon />
        </Box>
        <Box>
          <Typography sx={{ color: ink, fontWeight: 800, fontSize: 17 }}>
            MedBridge
          </Typography>
          <Typography
            sx={{
              color: muted,
              fontSize: 9.5,
              letterSpacing: 1.2,
              fontWeight: 700,
            }}
          >
            ORGANIZATION PORTAL
          </Typography>
        </Box>
      </Stack>

      <Typography
        sx={{
          color: "#a0aab5",
          fontWeight: 700,
          fontSize: 10,
          letterSpacing: 1.3,
          px: 1.5,
          mb: 1.5,
        }}
      >
        MANAGEMENT
      </Typography>

      <Stack spacing={0.6}>
        {navigation.map((item) => {
          const active = activeTab === item.label;

          return (
            <Box
              key={item.label}
              onClick={() => navigate(item.label)}
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1.5,
                px: 1.5,
                py: 1.35,
                borderRadius: 2.5,
                cursor: "pointer",
                color: active ? teal : "#738092",
                bgcolor: active ? "#e8f7f5" : "transparent",
                transition: "0.2s",
                "&:hover": {
                  bgcolor: "#f0f8f7",
                  color: teal,
                },
                "& .MuiSvgIcon-root": { fontSize: 21 },
              }}
            >
              {item.icon}
              <Typography
                sx={{
                  flex: 1,
                  fontSize: 12.8,
                  fontWeight: active ? 700 : 500,
                }}
              >
                {item.label}
              </Typography>

              {item.label === "Applications" &&
                pendingApplications.length > 0 && (
                  <Chip
                    size="small"
                    label={pendingApplications.length}
                    sx={{
                      height: 21,
                      bgcolor: "#fff0d7",
                      color: "#a66c0a",
                      fontSize: 10,
                    }}
                  />
                )}
            </Box>
          );
        })}
        <Box
          component={Link}
          href="/"
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1.5,
            px: 1.5,
            py: 1.35,
            borderRadius: 2.5,
            textDecoration: "none",
            color: "#738092",
            transition: "0.2s",
            "&:hover": { bgcolor: "#f0f8f7", color: teal },
            "& .MuiSvgIcon-root": { fontSize: 21 },
          }}
        >
          <HomeRoundedIcon />
          <Typography sx={{ flex: 1, fontSize: 13.5, fontWeight: 500 }}>
            Back to Website
          </Typography>
        </Box>
      </Stack>

      <Box sx={{ mt: "auto", pt: 4 }}>
        <Paper
          elevation={0}
          sx={{ p: 2, bgcolor: "#edf9f7", borderRadius: 3, mb: 2.5 }}
        >
          <MedicalServicesRoundedIcon sx={{ color: teal, mb: 1 }} />
          <Typography sx={{ color: ink, fontWeight: 700, fontSize: 12.5 }}>
            Healthcare network
          </Typography>
          <Typography
            sx={{ color: muted, fontSize: 11, mt: 0.7, lineHeight: 1.7 }}
          >
            Manage healthcare professionals and create student opportunities.
          </Typography>
          <Button
            fullWidth
            onClick={() => navigate("Internships")}
            sx={{
              mt: 1.5,
              bgcolor: teal,
              color: "#fff",
              textTransform: "none",
              borderRadius: 2,
              fontSize: 12,
              "&:hover": { bgcolor: "#067f77" },
            }}
          >
            Manage internships
          </Button>
        </Paper>

        <Divider sx={{ borderColor: border, mb: 2 }} />

        <Stack direction="row" spacing={1.2} sx={{alignItems:"center"}}>
          <Avatar sx={{ bgcolor: "#d9f0ed", color: teal }}>
            <BusinessRoundedIcon />
          </Avatar>
          <Box sx={{ minWidth: 0 }}>
            <Typography
              sx={{ color: ink, fontSize: 12, fontWeight: 700 }}
              noWrap
            >
              Organization Admin
            </Typography>
            <Typography sx={{ color: muted, fontSize: 10.5 }}>
              Administrator
            </Typography>
            <Button onClick={logout}>Logout</Button>
          </Box>
        </Stack>
      </Box>
    </Box>
  );

  function pageHeading(
    title: string,
    description: string,
    action?: ReactNode
  ) {
    return (
      <Stack
        direction={{ xs: "column", sm: "row" }}
        
        spacing={2}
        sx={{ mb: 3,alignItems:{ xs: "stretch", sm: "center" },
        justifyContent:"space-between" }}
      >
        <Box>
          <Typography
            sx={{
              fontSize: { xs: 23, md: 27 },
              fontWeight: 800,
              color: ink,
            }}
          >
            {title}
          </Typography>
          <Typography sx={{ color: muted, fontSize: 13, mt: 0.6 }}>
            {description}
          </Typography>
        </Box>
        {action}
      </Stack>
    );
  }

  function searchField(placeholder: string) {
    return (
      <TextField
        size="small"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder={placeholder}
        sx={{
          minWidth: { xs: "100%", sm: 245 },
          "& .MuiOutlinedInput-root": {
            borderRadius: 2.5,
            bgcolor: "#fff",
            fontSize: 12.5,
          },
        }}
        slotProps={{
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <SearchRoundedIcon sx={{ color: muted, fontSize: 20 }} />
              </InputAdornment>
            ),
          },
        }}
      />
    );
  }

  function renderOverview() {
    return (
      <>
        <Paper
          elevation={0}
          sx={{
            p: { xs: 2.5, md: 3.5 },
            borderRadius: 4,
            color: "#fff",
            background:
              "linear-gradient(115deg, #087f78 0%, #079b91 60%, #40bbae 100%)",
            position: "relative",
            overflow: "hidden",
            mb: 3,
          }}
        >
          <Box
            sx={{
              position: "absolute",
              right: -35,
              top: -90,
              width: 220,
              height: 220,
              borderRadius: "50%",
              border: "35px solid rgba(255,255,255,0.09)",
            }}
          />
          <Box sx={{ position: "relative" }}>
            <Chip
              label="ORGANIZATION WORKSPACE"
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
              }}
            >
              Welcome to your organization portal
            </Typography>
            <Typography
              sx={{
                maxWidth: 650,
                fontSize: 13,
                lineHeight: 1.8,
                mt: 1,
                color: "rgba(255,255,255,0.86)",
              }}
            >
              Manage your doctors, monitor patient appointments, and connect
              healthcare students with internship opportunities from one place.
            </Typography>
            <Stack direction="row" spacing={1.5} sx={{ mt: 2.5, flexWrap: "wrap" }}>
              <Button
                startIcon={<AddRoundedIcon />}
                onClick={openAddDoctor}
                sx={{
                  bgcolor: "#fff",
                  color: teal,
                  textTransform: "none",
                  fontWeight: 700,
                  borderRadius: 2.5,
                  "&:hover": { bgcolor: "#eaf8f6" },
                }}
              >
                Add doctor
              </Button>
              <Button
                startIcon={<WorkOutlineRoundedIcon />}
                onClick={openAddInternship}
                sx={{
                  color: "#fff",
                  border: "1px solid rgba(255,255,255,0.55)",
                  textTransform: "none",
                  borderRadius: 2.5,
                  "&:hover": { bgcolor: "rgba(255,255,255,0.12)" },
                }}
              >
                Create internship
              </Button>
            </Stack>
          </Box>
        </Paper>

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr",
              sm: "repeat(2, 1fr)",
              xl: "repeat(4, 1fr)",
            },
            gap: 2,
            mb: 3,
          }}
        >
          <MetricCard
            title="Registered Doctors"
            value={orgOverview ? String(orgOverview.doctorsCount) : "0"}
            subtitle="Verified doctors on platform"
            icon={<PeopleAltRoundedIcon />}
            color="#079b91"
            onClick={() => navigate("Doctors")}
          />
          <MetricCard
            title="Appointments"
            value={orgOverview ? String(orgOverview.appointmentsCount) : "0"}
            subtitle={`${pendingAppointments.length} awaiting action`}
            icon={<CalendarMonthRoundedIcon />}
            color="#5087e7"
            onClick={() => navigate("Appointments")}
          />
          <MetricCard
            title="Internship Listings"
            value={orgOverview ? String(orgOverview.internshipsCount) : "0"}
            subtitle={orgOverview ? `${orgOverview.publishedInternshipsCount} published` : "Manage your internships"}
            icon={<WorkOutlineRoundedIcon />}
            color="#8c70d6"
            onClick={() => navigate("Internships")}
          />
          <MetricCard
            title="Student Applications"
            value={orgOverview ? String(orgOverview.applicationsCount) : "0"}
            subtitle={orgOverview ? `${orgOverview.pendingApplicationsCount} pending · ${orgOverview.shortlistedApplicationsCount} shortlisted` : "Review real applicants"}
            icon={<DescriptionRoundedIcon />}
            color="#e8a23c"
            onClick={() => navigate("Applications")}
          />
        </Box>

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", xl: "1.15fr 0.85fr" },
            gap: 3,
          }}
        >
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
             
              sx={{ mb: 2 , justifyContent:"space-between",
              alignItems:"center"}}
            >
              <Box>
                <Typography sx={{ color: ink, fontWeight: 800, fontSize: 16 }}>
                  Recent appointments
                </Typography>
                <Typography sx={{ color: muted, fontSize: 12, mt: 0.5 }}>
                  Latest patient bookings
                </Typography>
              </Box>
              <Button
                onClick={() => navigate("Appointments")}
                sx={{ color: teal, textTransform: "none", fontWeight: 700 }}
              >
                View all
              </Button>
            </Stack>

            {appointments.slice(0, 4).map((appointment) => (
              <Box key={appointment.id}>
                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  spacing={1}
                  
                  sx={{ py: 1.7 ,alignItems:{ xs: "flex-start", sm: "center" }}}
                >
                  <Avatar
                    sx={{
                      width: 38,
                      height: 38,
                      bgcolor: "#e6f5f3",
                      color: teal,
                      fontSize: 12,
                      fontWeight: 700,
                    }}
                  >
                    {appointment.patient
                      .split(" ")
                      .map((part) => part[0])
                      .join("")}
                  </Avatar>
                  <Box sx={{ flex: 1 }}>
                    <Typography sx={{ fontSize: 12.5, fontWeight: 700 }}>
                      {appointment.patient}
                    </Typography>
                    <Typography sx={{ fontSize: 11, color: muted, mt: 0.4 }}>
                      {appointment.doctor} · {appointment.type}
                    </Typography>
                  </Box>
                  <Stack
                    direction="row"
                    
                    spacing={1}
                  sx={{flexWrap:"wrap",alignItems:"center"}}  
                  >
                    <Typography sx={{ fontSize: 11, color: muted }}>
                      {appointment.date}
                    </Typography>
                    <StatusChip status={appointment.status} />
                  </Stack>
                </Stack>
                <Divider sx={{ borderColor: "#f0f2f5" }} />
              </Box>
            ))}
          </Paper>

          <Paper
            elevation={0}
            sx={{
              border: `1px solid ${border}`,
              borderRadius: 3.5,
              p: 2.5,
            }}
          >
            <Typography sx={{ color: ink, fontWeight: 800, fontSize: 16 }}>
              Quick actions
            </Typography>
            <Typography sx={{ color: muted, fontSize: 12, mt: 0.5, mb: 2 }}>
              Common organization tasks
            </Typography>

            {[
              {
                title: "Manage doctors",
                detail: "Add, edit, or review doctors",
                icon: <PeopleAltRoundedIcon />,
                action: () => navigate("Doctors"),
              },
              {
                title: "Review appointments",
                detail: "Confirm or update bookings",
                icon: <CalendarMonthRoundedIcon />,
                action: () => navigate("Appointments"),
              },
              {
                title: "Post an internship",
                detail: "Create student opportunities",
                icon: <WorkOutlineRoundedIcon />,
                action: openAddInternship,
              },
              {
                title: "Review applications",
                detail: "Process student applications",
                icon: <DescriptionRoundedIcon />,
                action: () => navigate("Applications"),
              },
            ].map((item) => (
              <Paper
                key={item.title}
                elevation={0}
                onClick={item.action}
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1.5,
                  p: 1.5,
                  mb: 1.2,
                  border: `1px solid ${border}`,
                  borderRadius: 2.5,
                  cursor: "pointer",
                  "&:hover": {
                    borderColor: teal,
                    bgcolor: "#f6fbfa",
                  },
                }}
              >
                <Box
                  sx={{
                    width: 42,
                    height: 42,
                    borderRadius: 2,
                    bgcolor: "#e8f7f5",
                    color: teal,
                    display: "grid",
                    placeItems: "center",
                  }}
                >
                  {item.icon}
                </Box>
                <Box sx={{ flex: 1 }}>
                  <Typography sx={{ fontSize: 12.5, fontWeight: 700 }}>
                    {item.title}
                  </Typography>
                  <Typography sx={{ color: muted, fontSize: 11, mt: 0.4 }}>
                    {item.detail}
                  </Typography>
                </Box>
                <VisibilityOutlinedIcon
                  sx={{ color: "#a0aab5", fontSize: 18 }}
                />
              </Paper>
            ))}
          </Paper>
        </Box>
      </>
    );
  }

  function renderDoctors() {
    return (
      <>
        {pageHeading(
          "Doctor Management",
          "Add doctors, edit their information, and manage their status.",
          <Button
            startIcon={<AddRoundedIcon />}
            onClick={openAddDoctor}
            variant="contained"
            sx={{
              bgcolor: teal,
              textTransform: "none",
              borderRadius: 2.5,
              px: 2.5,
              py: 1.1,
              "&:hover": { bgcolor: "#067f77" },
            }}
          >
            Add doctor
          </Button>
        )}

        <Paper
          elevation={0}
          sx={{
            border: `1px solid ${border}`,
            borderRadius: 3.5,
            overflow: "hidden",
          }}
        >
          <Box sx={{ p: 2.5 }}>{searchField("Search doctors...")}</Box>
          <Divider sx={{ borderColor: border }} />

          {filteredDoctors.length === 0 ? (
            <Typography sx={{ p: 4, color: muted, textAlign: "center" }}>
              No doctors found.
            </Typography>
          ) : (
            filteredDoctors.map((doctor) => (
              <Box key={doctor.id}>
                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  spacing={1.5}
                  
                  sx={{ p: 2.5 ,alignItems:{ xs: "flex-start", sm: "center" }}}
                >
                  <Avatar
                    sx={{
                      width: 46,
                      height: 46,
                      bgcolor: "#e2f4f1",
                      color: teal,
                      fontWeight: 700,
                    }}
                  >
                    {doctor.name
                      .replace("Dr. ", "")
                      .split(" ")
                      .map((part) => part[0])
                      .join("")}
                  </Avatar>

                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ color: ink, fontWeight: 700, fontSize: 13.5 }}>
                      {doctor.name}
                    </Typography>
                    <Typography sx={{ color: muted, fontSize: 12, mt: 0.5 }}>
                      {doctor.specialty}
                    </Typography>
                    <Typography sx={{ color: muted, fontSize: 11, mt: 0.4 }}>
                      {doctor.email}
                    </Typography>
                  </Box>

                  <Chip
                    label={doctor.status === "Pending" ? "Pending Admin Approval" : "Verified"}
                    color={doctor.status === "Pending" ? "warning" : "success"}
                    size="small"
                    sx={{ fontWeight: 700 }}
                  />

                  <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
                    {doctor.status !== "Pending" && (
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<OpenInNewRoundedIcon />}
                        onClick={() => {
                          clearSession(true);
                          const target = `/login?role=doctor&email=${encodeURIComponent(doctor.email || "")}&redirect=/doctor-dashboard`;
                          window.location.replace(target);
                        }}
                        sx={{ textTransform: "none", borderColor: teal, color: teal, fontWeight: 700, borderRadius: 2, mr: 0.5 }}
                      >
                        Open Dashboard
                      </Button>
                    )}
                    <IconButton
                      aria-label="Edit doctor"
                      onClick={() => openEditDoctor(doctor)}
                      sx={{ color: teal }}
                    >
                      <EditRoundedIcon />
                    </IconButton>
                    <IconButton
                      aria-label="Delete doctor"
                      onClick={() => setDeleteDoctorTarget(doctor)}
                      sx={{ color: "#d45c55" }}
                    >
                      <DeleteOutlineRoundedIcon />
                    </IconButton>
                  </Stack>
                </Stack>
                <Divider sx={{ borderColor: "#f0f2f5" }} />
              </Box>
            ))
          )}
        </Paper>
      </>
    );
  }

  function renderAppointments() {
    return (
      <>
        {pageHeading(
          "Appointment Management",
          "Monitor patient bookings across your organization."
        )}

        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1.5}
          sx={{ mb: 2.5 }}
        >
          {searchField("Search patient or doctor...")}
          <TextField
            select
            size="small"
            label="Status"
            value={appointmentFilter}
            onChange={(event) => setAppointmentFilter(event.target.value)}
            sx={{
              minWidth: 160,
              "& .MuiOutlinedInput-root": { borderRadius: 2.5, bgcolor: "#fff" },
            }}
          >
            {["All", "Pending", "Confirmed", "Completed", "Cancelled"].map(
              (status) => (
                <MenuItem key={status} value={status}>
                  {status}
                </MenuItem>
              )
            )}
          </TextField>
        </Stack>

        <Paper
          elevation={0}
          sx={{ border: `1px solid ${border}`, borderRadius: 3.5, overflow: "hidden" }}
        >
          {filteredAppointments.length === 0 ? (
            <Typography sx={{ p: 4, color: muted, textAlign: "center" }}>
              No appointments match your search.
            </Typography>
          ) : (
            filteredAppointments.map((appointment) => (
              <Box key={appointment.id}>
                <Stack
                  direction={{ xs: "column", md: "row" }}
                  spacing={1.5}
                  
                  sx={{ p: 2.5 ,alignItems:{ xs: "flex-start", md: "center" }}}
                >
                  <Box sx={{ flex: 1 }}>
                    <Typography sx={{ fontSize: 13.5, fontWeight: 700 }}>
                      {appointment.patient}
                    </Typography>
                    <Typography sx={{ color: muted, fontSize: 12, mt: 0.5 }}>
                      Doctor: {appointment.doctor}
                    </Typography>
                    <Typography sx={{ color: muted, fontSize: 11, mt: 0.5 }}>
                      {appointment.date} · {appointment.time} · {appointment.type}
                    </Typography>
                  </Box>

                  <StatusChip status={appointment.status} />
                </Stack>
                <Divider sx={{ borderColor: "#f0f2f5" }} />
              </Box>
            ))
          )}
        </Paper>
      </>
    );
  }

  function renderInternships() {
    return (
      <>
        {pageHeading(
          "Internship Management",
          "Create healthcare training opportunities for students.",
          <Button
            startIcon={<AddRoundedIcon />}
            onClick={openAddInternship}
            variant="contained"
            sx={{
              bgcolor: teal,
              textTransform: "none",
              borderRadius: 2.5,
              px: 2.5,
              py: 1.1,
              "&:hover": { bgcolor: "#067f77" },
            }}
          >
            Create internship
          </Button>
        )}

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", sm: "repeat(3, 1fr)" },
            gap: 2,
            mb: 3,
          }}
        >
          <MetricCard
            title="Total Listings"
            value="Unavailable"
            subtitle="All internship records"
            icon={<WorkOutlineRoundedIcon />}
            color="#079b91"
          />
          <MetricCard
            title="Published"
            value="Unavailable"
            subtitle="Visible to students in this demo"
            icon={<CheckCircleRoundedIcon />}
            color="#5087e7"
          />
          <MetricCard
            title="Applications"
            value="Unavailable"
            subtitle="Across internship listings"
            icon={<DescriptionRoundedIcon />}
            color="#8c70d6"
          />
        </Box>

        <Box sx={{ mb: 2.5 }}>{searchField("Search internships...")}</Box>

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "repeat(2, 1fr)" },
            gap: 2,
          }}
        >
          {filteredInternships.map((internship) => (
            <Paper
              key={internship.id}
              elevation={0}
              sx={{
                border: `1px solid ${border}`,
                borderRadius: 3.5,
                p: 2.5,
              }}
            >
              <Stack direction="row"  sx={{justifyContent:"space-between"}} spacing={1}>
                <Box
                  sx={{
                    width: 44,
                    height: 44,
                    borderRadius: 2.5,
                    bgcolor: "#e8f7f5",
                    color: teal,
                    display: "grid",
                    placeItems: "center",
                  }}
                >
                  <WorkOutlineRoundedIcon />
                </Box>
                <StatusChip status={internship.status} />
              </Stack>

              <Typography sx={{ fontSize: 16, fontWeight: 800, mt: 2 }}>
                {internship.title}
              </Typography>
              <Typography sx={{ color: muted, fontSize: 12, mt: 0.6 }}>
                {internship.department}
              </Typography>

              <Divider sx={{ my: 2, borderColor: border }} />

              <Stack direction="row" spacing={3}>
                <Box>
                  <Typography sx={{ color: muted, fontSize: 11 }}>
                    Duration
                  </Typography>
                  <Typography sx={{ fontWeight: 700, fontSize: 13, mt: 0.5 }}>
                    {internship.duration}
                  </Typography>
                </Box>
                <Box>
                  <Typography sx={{ color: muted, fontSize: 11 }}>
                    Available seats
                  </Typography>
                  <Typography sx={{ fontWeight: 700, fontSize: 13, mt: 0.5 }}>
                    {internship.seats}
                  </Typography>
                </Box>
              </Stack>

              <Stack
                direction="row"
                spacing={1}
                sx={{ mt: 2.5, flexWrap: "wrap", gap: 0.5 }}
              >
                <Button
                  startIcon={<EditRoundedIcon />}
                  size="small"
                  onClick={() => openEditInternship(internship)}
                  sx={{ color: teal, textTransform: "none" }}
                >
                  Edit
                </Button>
                <Button
                  size="small"
                  onClick={() =>
                    updateInternshipStatus(
                      internship.id,
                      internship.status === "Published" ? "Draft" : "Published"
                    )
                  }
                  sx={{ color: ink, textTransform: "none" }}
                >
                  {internship.status === "Published" ? "Unpublish" : "Publish"}
                </Button>
                <IconButton
                  size="small"
                  aria-label="Delete internship"
                  onClick={() => deleteInternship(internship.id)}
                  sx={{ color: "#c34840" }}
                >
                  <DeleteOutlineRoundedIcon fontSize="small" />
                </IconButton>
              </Stack>
            </Paper>
          ))}

          {filteredInternships.length === 0 && (
            <Paper
              elevation={0}
              sx={{
                gridColumn: "1 / -1",
                p: 4,
                border: `1px solid ${border}`,
                borderRadius: 3,
                textAlign: "center",
              }}
            >
              <Typography sx={{ color: muted }}>
                No internship listings found.
              </Typography>
            </Paper>
          )}
        </Box>
      </>
    );
  }

  function renderApplications() {
    return (
      <>
        {pageHeading(
          "Student Applications",
          "Review internship applications and update their status."
        )}

        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1.5}
          sx={{ mb: 2.5 }}
        >
          {searchField("Search students or internships...")}
          <TextField
            select
            size="small"
            label="Application status"
            value={applicationFilter}
            onChange={(event) => setApplicationFilter(event.target.value)}
            sx={{
              minWidth: 180,
              "& .MuiOutlinedInput-root": { borderRadius: 2.5, bgcolor: "#fff" },
            }}
          >
            {["All", "Pending", "Accepted", "Rejected"].map((status) => (
              <MenuItem key={status} value={status}>
                {status}
              </MenuItem>
            ))}
          </TextField>
        </Stack>

        <Paper
          elevation={0}
          sx={{ border: `1px solid ${border}`, borderRadius: 3.5, overflow: "hidden" }}
        >
          {filteredApplications.length === 0 ? (
            <Typography sx={{ p: 4, textAlign: "center", color: muted }}>
              No applications match your search.
            </Typography>
          ) : (
            filteredApplications.map((application) => (
              <Box key={application.id}>
                <Stack
                  direction={{ xs: "column", md: "row" }}
                  spacing={1.5}
                  
                  sx={{ p: 2.5 ,alignItems:{ xs: "flex-start", md: "center" }}}
                >
                  <Avatar sx={{ bgcolor: "#e8f7f5", color: teal }}>
                    {application.student
                      .split(" ")
                      .map((part) => part[0])
                      .join("")}
                  </Avatar>

                  <Box sx={{ flex: 1 }}>
                    <Typography sx={{ fontSize: 13.5, fontWeight: 700 }}>
                      {application.student}
                    </Typography>
                    <Typography sx={{ color: muted, fontSize: 12, mt: 0.5 }}>
                      {application.education}
                    </Typography>
                    <Typography sx={{ color: teal, fontSize: 11.5, mt: 0.5 }}>
                      Applied for: {application.internship}
                    </Typography>
                  </Box>

                  <StatusChip status={application.status} />

                  {application.status === "Pending" && (
                    <Stack direction="row" spacing={0.5}>
                      <Button
                        size="small"
                        onClick={() => updateApplication(application.id, "Accepted")}
                        sx={{ color: teal, textTransform: "none" }}
                      >
                        Accept
                      </Button>
                      <Button
                        size="small"
                        onClick={() => updateApplication(application.id, "Rejected")}
                        sx={{ color: "#c34840", textTransform: "none" }}
                      >
                        Reject
                      </Button>
                    </Stack>
                  )}
                </Stack>
                <Divider sx={{ borderColor: "#f0f2f5" }} />
              </Box>
            ))
          )}
        </Paper>
      </>
    );
  }

  function renderProfile() {
    return (
      <>
        {pageHeading(
          "Organization Profile",
          "Update the information displayed for your healthcare organization."
        )}

        <Paper
          elevation={0}
          sx={{
            border: `1px solid ${border}`,
            borderRadius: 3.5,
            p: { xs: 2.5, md: 3.5 },
            maxWidth: 900,
          }}
        >
          <Stack direction="row" spacing={2}  sx={{ mb: 3,alignItems:"center" }}>
            <Avatar
              sx={{
                width: 66,
                height: 66,
                bgcolor: "#e1f4f1",
                color: teal,
              }}
            >
              <BusinessRoundedIcon sx={{ fontSize: 33 }} />
            </Avatar>
            <Box>
              <Typography sx={{ fontWeight: 800, fontSize: 17 }}>
                {organization.name || "Organization details"}
              </Typography>
              <Typography sx={{ color: muted, fontSize: 12, mt: 0.5 }}>
                Manage your hospital or healthcare organization&apos;s public details and contact information.
              </Typography>
            </Box>
          </Stack>

          <Box
            component="form"
            onSubmit={(event) => {
              event.preventDefault();
              void saveOrganization();
            }}
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)" },
              gap: 2.5,
            }}
          >
            <TextField
              label="Organization / Hospital Name"
              value={organization.name}
              onChange={(event) =>
                setOrganization({ ...organization, name: event.target.value })
              }
              required
              fullWidth
            />
            <TextField
              label="Contact Email"
              type="email"
              slotProps={{ input: { readOnly: true } }}
              value={organization.email}
              helperText="Account login email"
              fullWidth
            />
            <TextField
              label="Phone Number"
              value={organization.phone}
              onChange={(event) =>
                setOrganization({ ...organization, phone: event.target.value })
              }
              fullWidth
            />
            <TextField
              label="City"
              value={organization.city}
              onChange={(event) =>
                setOrganization({ ...organization, city: event.target.value })
              }
              fullWidth
            />
            <TextField
              label="Organization Address"
              value={organization.address}
              onChange={(event) =>
                setOrganization({ ...organization, address: event.target.value })
              }
              fullWidth
            />
            <TextField
              label="Website / Registration ID"
              value={organization.websiteOrRegId}
              onChange={(event) =>
                setOrganization({ ...organization, websiteOrRegId: event.target.value })
              }
              fullWidth
            />
            <TextField
              label="About Organization"
              value={organization.description}
              onChange={(event) =>
                setOrganization({
                  ...organization,
                  description: event.target.value,
                })
              }
              multiline
              minRows={4}
              fullWidth
              sx={{ gridColumn: { sm: "1 / -1" } }}
            />

            <Box sx={{ gridColumn: { sm: "1 / -1" } }}>
              <Button
                type="submit"
                disabled={savingProfile}
                variant="contained"
                sx={{
                  bgcolor: teal,
                  textTransform: "none",
                  borderRadius: 2.5,
                  px: 3,
                  "&:hover": { bgcolor: "#067f77" },
                }}
              >
                {savingProfile ? "Saving..." : "Save Organization Profile"}
              </Button>
            </Box>
          </Box>
        </Paper>
      </>
    );
  }

  function renderSettings() {
    const options = [
      {
        key: "appointmentNotifications" as const,
        title: "Appointment notifications",
        description: "Receive alerts when patients book appointments.",
      },
      {
        key: "applicationNotifications" as const,
        title: "Application notifications",
        description: "Receive alerts for new internship applications.",
      },
      {
        key: "publicProfile" as const,
        title: "Public organization profile",
        description: "Allow your organization profile to be shown publicly.",
      },
      {
        key: "acceptApplications" as const,
        title: "Accept internship applications",
        description: "Allow students to apply to published opportunities.",
      },
    ];

    return (
      <>
        {pageHeading(
          "Organization Settings",
          "Manage notification preferences and organization visibility."
        )}

        <Paper
          elevation={0}
          sx={{
            maxWidth: 850,
            border: `1px solid ${border}`,
            borderRadius: 3.5,
            p: { xs: 2, md: 3 },
          }}
        >
          {options.map((option, index) => (
            <Box key={option.key}>
              <Stack
                direction="row"
                
                spacing={2}
                sx={{ py: 2 ,alignItems:"center",
                justifyContent:"space-between"}}
              >
                <Box sx={{ flex: 1 }}>
                  <Typography sx={{ fontWeight: 700, fontSize: 13.5 }}>
                    {option.title}
                  </Typography>
                  <Typography
                    sx={{ color: muted, fontSize: 12, mt: 0.6, lineHeight: 1.6 }}
                  >
                    {option.description}
                  </Typography>
                </Box>
                <Switch
                  checked={settings[option.key]}
                  onChange={(event) =>
                    setSettings({
                      ...settings,
                      [option.key]: event.target.checked,
                    })
                  }
                  sx={{
                    "& .MuiSwitch-switchBase.Mui-checked": { color: teal },
                    "& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track": {
                      bgcolor: teal,
                    },
                  }}
                />
              </Stack>
              {index !== options.length - 1 && (
                <Divider sx={{ borderColor: border }} />
              )}
            </Box>
          ))}

          <Button
            variant="contained"
            onClick={() => showNotice("Settings persistence is unavailable.")}
            sx={{
              mt: 2,
              bgcolor: teal,
              textTransform: "none",
              borderRadius: 2.5,
              "&:hover": { bgcolor: "#067f77" },
            }}
          >
            Save settings
          </Button>
        </Paper>
      </>
    );
  }

  function renderPaymentsAndFees() {
    const summary = orgPayments?.summary || {
      totalVolumePkr: 0,
      totalOrganizationNetPkr: 0,
      totalPlatformFeePkr: 0,
      pendingCount: 0,
      verifiedCount: 0,
      totalCount: 0,
    };
    const list = orgPayments?.payments || [];
    const orgNetTotal =
      summary.totalOrganizationNetPkr ?? Math.max(0, summary.totalVolumePkr - Math.round(summary.totalVolumePkr * 0.1));
    const platformFeeTotal = summary.totalPlatformFeePkr ?? Math.round(summary.totalVolumePkr * 0.1);
    const cSummary = consultationRevenue?.summary || {
      totalConsultationVolumePkr: 0,
      totalOrganizationSharePkr: 0,
      totalDoctorSharePkr: 0,
      totalPlatformFeePkr: 0,
      appointmentCount: 0,
    };
    const consultations = consultationRevenue?.consultations || [];

    return (
      <Stack spacing={3}>
        <Paper elevation={0} sx={{ border: `1px solid ${border}`, borderRadius: 3.5, p: { xs: 2.5, sm: 3.5 } }}>
          <Stack direction={{ xs: "column", sm: "row" }} sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, gap: 1, mb: 0.5 }}>
            <Typography sx={{ color: ink, fontWeight: 800, fontSize: 18 }}>
              1. Internship Training Fees
            </Typography>
            <Chip label="90% Organization Share · 10% Platform Fee" size="small" color="success" variant="outlined" sx={{ fontWeight: 700 }} />
          </Stack>
          <Typography sx={{ color: muted, fontSize: 13, mt: 0.5, mb: 3 }}>
            Track and verify fee receipts submitted by students for paid training internships (verified directly via TID &amp; receipt screenshot).
          </Typography>
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(4, minmax(0, 1fr))" }, gap: 2, mb: 3 }}>
            {[
              { label: "Total Fee Volume", value: `PKR ${summary.totalVolumePkr.toLocaleString()}` },
              { label: "Organization Net (90%)", value: `PKR ${orgNetTotal.toLocaleString()}` },
              { label: "Platform Fee (10%)", value: `PKR ${platformFeeTotal.toLocaleString()}` },
              { label: "Pending / Verified", value: `${summary.pendingCount} / ${summary.verifiedCount}` },
            ].map((stat) => (
              <Paper key={stat.label} elevation={0} sx={{ p: 2, borderRadius: 2.5, bgcolor: "#F8FAFC", border: `1px solid ${border}` }}>
                <Typography sx={{ fontSize: 12, color: muted }}>{stat.label}</Typography>
                <Typography sx={{ fontSize: 22, fontWeight: 800, color: ink, mt: 0.5 }}>{stat.value}</Typography>
              </Paper>
            ))}
          </Box>
          {list.length === 0 ? (
            <Alert severity="info">
              No internship fee receipts recorded yet. Fee-based internships will show student payment submissions here.
            </Alert>
          ) : (
            <Stack spacing={1.5}>
              {list.map((p) => (
                <Paper key={p.id} variant="outlined" sx={{ p: 2, borderRadius: 2.5 }}>
                  <Stack direction={{ xs: "column", sm: "row" }} sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, gap: 1.5 }}>
                    <Box>
                      <Typography sx={{ fontWeight: 700, color: ink }}>
                        {p.studentName} · {p.internshipTitle}
                      </Typography>
                      <Typography sx={{ fontSize: 12.5, color: muted }}>
                        {p.method}{p.senderAccount ? ` (${p.senderAccount})` : ""} · TID: <code>{p.transactionId}</code> · Gross: PKR {p.amountPkr.toLocaleString()} · Org Net (90%): PKR {(p.organizationNetPkr ?? Math.max(0, p.amountPkr - Math.round(p.amountPkr * 0.1))).toLocaleString()} · Platform (10%): PKR {(p.platformFeePkr ?? Math.round(p.amountPkr * 0.1)).toLocaleString()}
                      </Typography>
                    </Box>
                    <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }}>
                      {p.receiptUrl && (
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() => setViewOrgReceiptUrl(p.receiptUrl!)}
                          sx={{ textTransform: "none" }}
                        >
                          View Fee Screenshot
                        </Button>
                      )}
                      <Chip
                        label={p.status}
                        size="small"
                        color={p.status === "VERIFIED" ? "success" : "warning"}
                      />
                      {p.status === "PENDING_VERIFICATION" && (
                        <Button
                          size="small"
                          variant="contained"
                          disabled={verifyingPaymentId === p.id}
                          onClick={async () => {
                            setVerifyingPaymentId(p.id);
                            try {
                              const res = await apiFetch(`/internships/org/payments/${encodeURIComponent(p.id)}/verify`, { method: "PATCH" });
                              if (res.ok) {
                                const refreshed = await apiFetch("/internships/org/payments").then((r) => r.json());
                                setOrgPayments(refreshed);
                                showNotice(`Payment ${p.transactionId} verified.`);
                              }
                            } finally {
                              setVerifyingPaymentId(null);
                            }
                          }}
                          sx={{ bgcolor: teal, textTransform: "none" }}
                        >
                          {verifyingPaymentId === p.id ? "Verifying..." : "Verify"}
                        </Button>
                      )}
                    </Stack>
                  </Stack>
                </Paper>
              ))}
            </Stack>
          )}
        </Paper>

        <Paper elevation={0} sx={{ border: `1px solid ${border}`, borderRadius: 3.5, p: { xs: 2.5, sm: 3.5 } }}>
          <Stack direction={{ xs: "column", sm: "row" }} sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, gap: 1, mb: 0.5 }}>
            <Typography sx={{ color: ink, fontWeight: 800, fontSize: 18 }}>
              2. Doctor Consultation Revenue Split
            </Typography>
            <Chip label="75% Doctor · 15% Organization · 10% Platform" size="small" color="primary" variant="outlined" sx={{ fontWeight: 700 }} />
          </Stack>
          <Typography sx={{ color: muted, fontSize: 13, mt: 0.5, mb: 3 }}>
            Transparent 3-way revenue breakdown across Online Digital Transfers and Pay-at-Clinic appointments booked with your organization&apos;s doctors.
          </Typography>
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0, 1fr))" }, gap: 2, mb: 2.5 }}>
            <Paper elevation={0} sx={{ p: 2, borderRadius: 2.5, bgcolor: "#F0FDFA", border: "1px solid #99F6E4" }}>
              <Typography sx={{ fontSize: 12, fontWeight: 700, color: "#0F766E" }}>Online Doctor Consultations (Digital Transfers)</Typography>
              <Typography sx={{ fontSize: 20, fontWeight: 800, color: ink, mt: 0.5 }}>
                PKR {(cSummary.online?.volumePkr || 0).toLocaleString()}
              </Typography>
              <Typography sx={{ fontSize: 12, color: "#334155", mt: 0.5 }}>
                Org (15%): <strong>PKR {(cSummary.online?.orgSharePkr || 0).toLocaleString()}</strong> · Doctor (75%): PKR {(cSummary.online?.doctorSharePkr || 0).toLocaleString()} · Platform (10%): PKR {(cSummary.online?.platformFeePkr || 0).toLocaleString()}
              </Typography>
            </Paper>
            <Paper elevation={0} sx={{ p: 2, borderRadius: 2.5, bgcolor: "#FFFBEB", border: "1px solid #FDE68A" }}>
              <Typography sx={{ fontSize: 12, fontWeight: 700, color: "#B45309" }}>Pay-at-Clinic Consultations</Typography>
              <Typography sx={{ fontSize: 20, fontWeight: 800, color: ink, mt: 0.5 }}>
                PKR {(cSummary.payAtClinic?.volumePkr || 0).toLocaleString()}
              </Typography>
              <Typography sx={{ fontSize: 12, color: "#334155", mt: 0.5 }}>
                Org (15%): <strong>PKR {(cSummary.payAtClinic?.orgSharePkr || 0).toLocaleString()}</strong> · Doctor (75%): PKR {(cSummary.payAtClinic?.doctorSharePkr || 0).toLocaleString()} · Platform Fee Due (10%): PKR {(cSummary.payAtClinic?.platformFeeDuePkr || 0).toLocaleString()}
              </Typography>
            </Paper>
          </Box>
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(4, minmax(0, 1fr))" }, gap: 2, mb: 3 }}>
            {[
              { label: "Consultation Volume", value: `PKR ${cSummary.totalConsultationVolumePkr.toLocaleString()}` },
              { label: "Organization Share (15%)", value: `PKR ${cSummary.totalOrganizationSharePkr.toLocaleString()}` },
              { label: "Doctor Net Share (75%)", value: `PKR ${cSummary.totalDoctorSharePkr.toLocaleString()}` },
              { label: "Platform Fee (10%)", value: `PKR ${cSummary.totalPlatformFeePkr.toLocaleString()}` },
            ].map((stat) => (
              <Paper key={stat.label} elevation={0} sx={{ p: 2, borderRadius: 2.5, bgcolor: "#F8FAFC", border: `1px solid ${border}` }}>
                <Typography sx={{ fontSize: 12, color: muted }}>{stat.label}</Typography>
                <Typography sx={{ fontSize: 20, fontWeight: 800, color: ink, mt: 0.5 }}>{stat.value}</Typography>
              </Paper>
            ))}
          </Box>
          {consultations.length === 0 ? (
            <Alert severity="info">
              No doctor consultations recorded for your organization yet.
            </Alert>
          ) : (
            <Stack spacing={1.5}>
              {consultations.map((c) => (
                <Paper key={c.appointmentId} variant="outlined" sx={{ p: 2, borderRadius: 2.5 }}>
                  <Stack direction={{ xs: "column", md: "row" }} sx={{ justifyContent: "space-between", alignItems: { md: "center" }, gap: 1.5 }}>
                    <Box>
                      <Typography sx={{ fontWeight: 700, color: ink }}>
                        {c.doctorName}{c.doctorSpecialization ? ` · ${c.doctorSpecialization}` : ""}
                      </Typography>
                      <Typography sx={{ fontSize: 12.5, color: muted }}>
                        Patient: {c.patientName} · {c.date} {c.time} · {c.paymentMethod}{c.transactionId ? ` (TID: ${c.transactionId})` : ""}
                      </Typography>
                    </Box>
                    <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
                      <Chip label={`Total: PKR ${c.totalFeePkr.toLocaleString()}`} size="small" variant="outlined" sx={{ fontWeight: 700 }} />
                      <Chip label={`Org (15%): PKR ${c.organizationSharePkr.toLocaleString()}`} size="small" color="success" sx={{ fontWeight: 700 }} />
                      <Chip label={`Doctor (75%): PKR ${c.doctorSharePkr.toLocaleString()}`} size="small" color="primary" variant="outlined" sx={{ fontWeight: 700 }} />
                      <Chip label={`Platform (10%): PKR ${c.platformFeePkr.toLocaleString()}`} size="small" variant="outlined" />
                      <Chip label={c.appointmentStatus} size="small" />
                    </Stack>
                  </Stack>
                </Paper>
              ))}
            </Stack>
          )}
        </Paper>
      </Stack>
    );
  }

  function renderActivePage() {
    switch (activeTab) {
      case "Doctors":
        return renderDoctors();
      case "Appointments":
        return renderAppointments();
      case "Internships":
        return (
          <InternshipManagement
            mode="internships"
            onViewApplications={(internship) => {
              setSelectedInternshipFilter(internship.id);
              navigate("Applications");
            }}
          />
        );
      case "Applications":
        return (
          <InternshipManagement
            mode="applications"
            initialInternshipId={selectedInternshipFilter}
          />
        );
      case "Payments & Fees":
        return renderPaymentsAndFees();
      case "Analytics & Reports": {
        const totalListings = orgOverview?.internshipsCount ?? internships.length;
        const publishedCount = orgOverview?.publishedInternshipsCount ?? publishedInternships.length;
        const totalApps = orgOverview?.applicationsCount ?? orgAppCounts.total;
        const pendingCount = orgOverview?.pendingApplicationsCount ?? orgAppCounts.pending;
        const shortlistedCount = orgOverview?.shortlistedApplicationsCount ?? orgAppCounts.shortlisted;
        const acceptedCount = orgAppCounts.accepted;
        const internNet = orgPayments?.summary.totalOrganizationNetPkr || 0;
        const consultOrgShare = consultationRevenue?.summary.totalOrganizationSharePkr || 0;
        const orgNetTotal = internNet + consultOrgShare;
        const totalDoctorsCount = orgOverview?.doctorsCount ?? doctors.length;
        const verifiedDoctorsCount = activeDoctors.length;
        const totalConsultsCount = orgOverview?.appointmentsCount ?? appointments.length;
        const completedConsultsCount = appointments.filter((a) => a.status === "Completed").length;
        return (
          <AnalyticsReportsPanel
            title="Organization Analytics & Applicant Funnel"
            subtitle="Live internship funnel, affiliated doctors' clinical progress, and combined 90% + 15% organization net revenue"
            csvFileName={`medbridge-organization-analytics-${new Date().toISOString().slice(0, 10)}.csv`}
            metrics={[
              { label: "Published Internships", value: publishedCount, sublabel: `${totalListings} total listings`, color: "#07998F" },
              { label: "Total Applicants", value: totalApps, sublabel: `${pendingCount} pending · ${shortlistedCount} shortlisted · ${acceptedCount} accepted`, color: "#2563EB" },
              { label: "Affiliated Doctors & Consults", value: `${verifiedDoctorsCount} / ${totalDoctorsCount}`, sublabel: `${completedConsultsCount} completed of ${totalConsultsCount} consultations`, color: "#7C3AED" },
              {
                label: "Total Organization Net Earned",
                value: `PKR ${orgNetTotal.toLocaleString()}`,
                sublabel: `Internship Net (90%): PKR ${internNet.toLocaleString()} + Doctor Share (15%): PKR ${consultOrgShare.toLocaleString()}`,
                color: "#059669",
              },
            ]}
            bars={[
              { label: "Pending Applications", value: pendingCount, total: Math.max(1, totalApps), displayValue: `${pendingCount} of ${totalApps}`, color: "#D97706" },
              { label: "Shortlisted Candidates", value: shortlistedCount, total: Math.max(1, totalApps), displayValue: `${shortlistedCount} of ${totalApps}`, color: "#7C3AED" },
              { label: "Accepted Interns", value: acceptedCount, total: Math.max(1, totalApps), displayValue: `${acceptedCount} of ${totalApps}`, color: "#059669" },
              { label: "Published Internships Ratio", value: publishedCount, total: Math.max(1, totalListings), displayValue: `${publishedCount} of ${totalListings}`, color: "#07998F" },
              { label: "Affiliated Doctors (Verified vs Total)", value: verifiedDoctorsCount, total: Math.max(1, totalDoctorsCount), displayValue: `${verifiedDoctorsCount} of ${totalDoctorsCount}`, color: "#0D9488" },
              { label: "Doctor Consultations (Completed vs Total)", value: completedConsultsCount, total: Math.max(1, totalConsultsCount), displayValue: `${completedConsultsCount} of ${totalConsultsCount}`, color: "#2563EB" },
              { label: "Internship Net Revenue (90%)", value: internNet, total: Math.max(1, orgNetTotal), displayValue: `PKR ${internNet.toLocaleString()}`, color: "#059669" },
              { label: "Doctor Consultation Share (15%)", value: consultOrgShare, total: Math.max(1, orgNetTotal), displayValue: `PKR ${consultOrgShare.toLocaleString()}`, color: "#15384B" },
            ]}
          />
        );
      }
      case "Community & Stories":
        return <CommunityStoriesManager role="organization" isVerified />;
      case "Organization Profile":
        return renderProfile();
      case "Settings":
        return renderSettings();
      default:
        return renderOverview();
    }
  }

  return (
    <Box
      sx={{
        minHeight: "100vh",
        display: "flex",
        bgcolor: "#f7f9fb",
        color: ink,
      }}
    >
      <Box
        sx={{
          width: 255,
          flexShrink: 0,
          borderRight: `1px solid ${border}`,
          display: { xs: "none", lg: "block" },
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
            zIndex: 1300,
            bgcolor: "rgba(20,35,50,0.4)",
            display: { xs: "block", lg: "none" },
          }}
        >
          <Box
            onClick={(event) => event.stopPropagation()}
            sx={{ width: 275, height: "100%", overflowY: "auto", bgcolor: "#FFFFFF", boxShadow: "0 18px 48px rgba(15, 23, 42, 0.22)" }}
          >
            {sidebar}
          </Box>
        </Box>
      )}

      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Box
          sx={{
            minHeight: 76,
            px: { xs: 2, md: 4 },
            py: 1.5,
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
              aria-label="Open menu"
              onClick={() => setMobileMenu(true)}
              sx={{ display: { xs: "inline-flex", lg: "none" } }}
            >
              <MenuRoundedIcon />
            </IconButton>
            <Box>
              <Typography sx={{ color: muted, fontSize: 11.5 }}>
                Organization portal / {activeTab}
              </Typography>
              <Typography sx={{ color: ink, fontWeight: 800, fontSize: 18, mt: 0.3 }}>
                {activeTab}
              </Typography>
            </Box>
          </Stack>

          <Stack direction="row" spacing={1.5} sx={{alignItems:"center"}} >
            <IconButton
              aria-label="Notifications"
              onClick={(e) => setNotifAnchor(e.currentTarget)}
              sx={{ bgcolor: "#f4f7f9", borderRadius: 2.5 }}
            >
              <Badge badgeContent={orgNotifications.length + doctors.length} color="error" max={9}>
                <NotificationsNoneRoundedIcon sx={{ color: muted }} />
              </Badge>
            </IconButton>
            <IconButton
              aria-label="Organization account menu"
              onClick={(e) => setProfileAnchor(e.currentTarget)}
              sx={{ p: 0.25 }}
            >
              <Avatar
                sx={{
                  bgcolor: "#d9f0ed",
                  color: teal,
                  fontWeight: 800,
                  width: 39,
                  height: 39,
                  fontSize: 14,
                }}
              >
                {(organization.name || account.name || "HC")
                  .split(/\s+/)
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((w) => w[0]?.toUpperCase())
                  .join("") || "HC"}
              </Avatar>
            </IconButton>
          </Stack>
          <Popover
            open={Boolean(notifAnchor)}
            anchorEl={notifAnchor}
            onClose={() => setNotifAnchor(null)}
            anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
            transformOrigin={{ vertical: "top", horizontal: "right" }}
            slotProps={{ paper: { sx: { width: 320, borderRadius: 3, mt: 1, p: 1.5, border: `1px solid ${border}` } } }}
          >
            <Typography sx={{ fontWeight: 800, fontSize: 14, px: 1, py: 0.5, color: ink }}>
              Recent Organization Activity
            </Typography>
            <Divider sx={{ my: 1 }} />
            {orgNotifications.length === 0 && doctors.length === 0 ? (
              <Typography sx={{ fontSize: 12.5, color: muted, px: 1, py: 1.5 }}>
                No recent student applications or doctor activity yet.
              </Typography>
            ) : (
              <Stack spacing={0.5}>
                {orgNotifications.map((item) => (
                  <ListItemButton
                    key={item.id}
                    onClick={() => {
                      setNotifAnchor(null);
                      navigate(item.tab);
                    }}
                    sx={{ borderRadius: 2, alignItems: "flex-start" }}
                  >
                    <ListItemText
                      primary={<Typography sx={{ fontSize: 13, fontWeight: 700, color: ink }}>{item.title}</Typography>}
                      secondary={<Typography sx={{ fontSize: 11.5, color: muted }}>{item.subtitle}</Typography>}
                    />
                  </ListItemButton>
                ))}
                {doctors.slice(0, 3).map((d) => (
                  <ListItemButton
                    key={`doc-${d.id}`}
                    onClick={() => {
                      setNotifAnchor(null);
                      navigate("Doctors");
                    }}
                    sx={{ borderRadius: 2, alignItems: "flex-start" }}
                  >
                    <ListItemText
                      primary={<Typography sx={{ fontSize: 13, fontWeight: 700, color: ink }}>{d.name}</Typography>}
                      secondary={<Typography sx={{ fontSize: 11.5, color: muted }}>Registered Doctor · {d.specialty}</Typography>}
                    />
                  </ListItemButton>
                ))}
              </Stack>
            )}
          </Popover>
          <Menu
            anchorEl={profileAnchor}
            open={Boolean(profileAnchor)}
            onClose={() => setProfileAnchor(null)}
            anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
            transformOrigin={{ vertical: "top", horizontal: "right" }}
            slotProps={{ paper: { sx: { minWidth: 210, borderRadius: 2.5, mt: 1 } } }}
          >
            <MenuItem
              onClick={() => {
                setProfileAnchor(null);
                navigate("Organization Profile");
              }}
            >
              <ListItemIcon><BusinessRoundedIcon fontSize="small" /></ListItemIcon>
              <ListItemText>Organization Profile</ListItemText>
            </MenuItem>
            <MenuItem
              onClick={() => {
                setProfileAnchor(null);
                navigate("Settings");
              }}
            >
              <ListItemIcon><SettingsRoundedIcon fontSize="small" /></ListItemIcon>
              <ListItemText>Settings</ListItemText>
            </MenuItem>
            <Divider />
            <MenuItem
              onClick={() => {
                setProfileAnchor(null);
                logout();
              }}
              sx={{ color: "#d45c55" }}
            >
              <ListItemIcon><LogoutRoundedIcon fontSize="small" sx={{ color: "#d45c55" }} /></ListItemIcon>
              <ListItemText>Logout</ListItemText>
            </MenuItem>
          </Menu>
        </Box>

        <Box
          sx={{
            maxWidth: 1600,
            mx: "auto",
            p: { xs: 2, sm: 3, md: 4 },
          }}
        >
          {notice && (
            <Alert
              severity={noticeType}
              onClose={() => setNotice("")}
              sx={{ mb: 3, borderRadius: 2.5 }}
            >
              {notice}
            </Alert>
          )}

          {renderActivePage()}

          <Typography
            sx={{
              textAlign: "center",
              color: "#9aa5b1",
              fontSize: 11,
              mt: 4,
              pb: 1,
            }}
          >
            © 2026 MedBridge AI · Organization Portal · Demo dashboard
          </Typography>
        </Box>
      </Box>

      {/* Register Organization Doctor dialog */}
      <Dialog
        open={doctorDialog}
        onClose={() => { if (!savingDoctor) setDoctorDialog(false); }}
        fullWidth
        maxWidth="md"
      >
        <DialogTitle sx={{ fontWeight: 800, color: ink }}>
          {editingDoctorId !== null ? "Doctor Details" : "Register Organization Doctor"}
          <IconButton
            aria-label="Close"
            onClick={() => { if (!savingDoctor) setDoctorDialog(false); }}
            sx={{ position: "absolute", right: 12, top: 12 }}
          >
            <CloseRoundedIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers sx={{ pt: 2.5 }}>
          <Stack spacing={2}>
            {doctorError && <Alert severity="error">{doctorError}</Alert>}
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)" }, gap: 2 }}>
              <TextField
                label="Full Name"
                value={doctorForm.name}
                onChange={(event) => setDoctorForm({ ...doctorForm, name: event.target.value })}
                fullWidth
                required
              />
              <TextField
                label="Email Address"
                type="email"
                value={doctorForm.email}
                onChange={(event) => setDoctorForm({ ...doctorForm, email: event.target.value })}
                fullWidth
                required
              />
              {editingDoctorId === null && (
                <TextField
                  label="Temporary / Initial Password"
                  type="password"
                  value={doctorForm.password}
                  onChange={(event) => setDoctorForm({ ...doctorForm, password: event.target.value })}
                  helperText="Minimum 8 characters so the doctor can log in."
                  fullWidth
                  required
                />
              )}
              <TextField
                label="Specialization"
                value={doctorForm.specialization}
                onChange={(event) => setDoctorForm({ ...doctorForm, specialization: event.target.value })}
                placeholder="e.g., Cardiology, Pediatrics"
                fullWidth
                required
              />
              <TextField
                label="Qualification / Degrees"
                value={doctorForm.qualifications}
                onChange={(event) => setDoctorForm({ ...doctorForm, qualifications: event.target.value })}
                placeholder="e.g., MBBS, FCPS, DPT"
                fullWidth
              />
              <TextField
                label="PMDC / Registration Number"
                value={doctorForm.licenseNumber}
                onChange={(event) => setDoctorForm({ ...doctorForm, licenseNumber: event.target.value })}
                fullWidth
              />
              <TextField
                label="Years of Experience"
                type="number"
                value={doctorForm.experienceYears}
                onChange={(event) => setDoctorForm({ ...doctorForm, experienceYears: event.target.value })}
                fullWidth
              />
              <TextField
                label="Consultation Fee (PKR)"
                type="number"
                value={doctorForm.consultationFee}
                onChange={(event) => setDoctorForm({ ...doctorForm, consultationFee: event.target.value })}
                fullWidth
              />
              <TextField
                label="City"
                value={doctorForm.city}
                onChange={(event) => setDoctorForm({ ...doctorForm, city: event.target.value })}
                fullWidth
              />
               {/* <TextField
                label="LicenseNumber"
                value={doctorForm.licenseNumber}
                onChange={(event) => setDoctorForm({ ...doctorForm, licenseNumber: event.target.value })}
                fullWidth
              /> */}
              <TextField
                label="Clinic / Hospital Name"
                value={doctorForm.clinicName}
                onChange={(event) => setDoctorForm({ ...doctorForm, clinicName: event.target.value })}
                fullWidth
              />
              <TextField
                label="Clinic / Hospital Address"
                value={doctorForm.clinicAddress}
                onChange={(event) => setDoctorForm({ ...doctorForm, clinicAddress: event.target.value })}
                placeholder="e.g., Block D, F-8 Markaz"
                fullWidth
              />
              <TextField
                select
                label="Gender"
                value={doctorForm.gender}
                onChange={(event) => setDoctorForm({ ...doctorForm, gender: event.target.value })}
                fullWidth
              >
                <MenuItem value="">Select Gender</MenuItem>
                <MenuItem value="Male">Male</MenuItem>
                <MenuItem value="Female">Female</MenuItem>
                <MenuItem value="Other">Other</MenuItem>
              </TextField>
              <TextField
                label="Languages Spoken"
                value={doctorForm.languages}
                onChange={(event) => setDoctorForm({ ...doctorForm, languages: event.target.value })}
                placeholder="e.g., English, Urdu, Punjabi"
                fullWidth
              />
              <TextField
                select
                label="Consultation Types"
                value={doctorForm.consultationTypes}
                onChange={(event) => setDoctorForm({ ...doctorForm, consultationTypes: event.target.value })}
                fullWidth
              >
                <MenuItem value="Online & In-Clinic">Online &amp; In-Clinic</MenuItem>
                <MenuItem value="In-Clinic Only">In-Clinic Only</MenuItem>
                <MenuItem value="Online Only">Online Only</MenuItem>
              </TextField>
              <TextField
                label="Bio / About"
                value={doctorForm.about}
                onChange={(event) => setDoctorForm({ ...doctorForm, about: event.target.value })}
                multiline
                minRows={3}
                fullWidth
                sx={{ gridColumn: { sm: "1 / -1" } }}
              />
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button
            disabled={savingDoctor}
            onClick={() => setDoctorDialog(false)}
            sx={{ color: muted, textTransform: "none" }}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            disabled={savingDoctor}
            onClick={() => void saveDoctor()}
            sx={{
              bgcolor: teal,
              textTransform: "none",
              "&:hover": { bgcolor: "#067f77" },
            }}
          >
            {savingDoctor ? "Saving..." : editingDoctorId !== null ? "Save changes" : "Register Doctor"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Confirm delete doctor dialog */}
      <Dialog
        open={!!deleteDoctorTarget}
        onClose={() => { if (!deletingDoctor) setDeleteDoctorTarget(null); }}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 800, color: ink }}>Remove Doctor?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ color: muted }}>
            Remove <strong>{deleteDoctorTarget?.name}</strong> from your organization?
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button disabled={deletingDoctor} onClick={() => setDeleteDoctorTarget(null)} sx={{ textTransform: "none" }}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color="error"
            disabled={deletingDoctor}
            onClick={() => void confirmDeleteDoctor()}
            sx={{ textTransform: "none" }}
          >
            {deletingDoctor ? "Removing..." : "Remove Doctor"}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!viewOrgReceiptUrl} onClose={() => setViewOrgReceiptUrl(null)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 800, color: ink }}>Fee Receipt Screenshot</DialogTitle>
        <DialogContent dividers>
          {viewOrgReceiptUrl && (
            <Box sx={{ textAlign: "center" }}>
              <img
                src={`${API_URL}${viewOrgReceiptUrl}`}
                alt="Fee Receipt"
                style={{ maxWidth: "100%", maxHeight: 500, borderRadius: 8 }}
              />
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setViewOrgReceiptUrl(null)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Add / edit internship dialog */}
      <Dialog
        open={internshipDialog}
        onClose={() => setInternshipDialog(false)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle sx={{ fontWeight: 800, color: ink }}>
          {editingInternshipId !== null
            ? "Edit internship"
            : "Create internship"}
          <IconButton
            aria-label="Close"
            onClick={() => setInternshipDialog(false)}
            sx={{ position: "absolute", right: 12, top: 12 }}
          >
            <CloseRoundedIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2.5} sx={{ pt: 1 }}>
            <TextField
              label="Internship title"
              placeholder="e.g. Clinical Internship"
              value={internshipForm.title}
              onChange={(event) =>
                setInternshipForm({
                  ...internshipForm,
                  title: event.target.value,
                })
              }
              fullWidth
              required
            />
            <TextField
              label="Department"
              placeholder="e.g. General Medicine"
              value={internshipForm.department}
              onChange={(event) =>
                setInternshipForm({
                  ...internshipForm,
                  department: event.target.value,
                })
              }
              fullWidth
              required
            />
            <TextField
              label="Duration"
              placeholder="e.g. 8 weeks"
              value={internshipForm.duration}
              onChange={(event) =>
                setInternshipForm({
                  ...internshipForm,
                  duration: event.target.value,
                })
              }
              fullWidth
              required
            />
            <TextField
              label="Available seats"
              type="number"
              value={internshipForm.seats}
              onChange={(event) =>
                setInternshipForm({
                  ...internshipForm,
                  seats: event.target.value,
                })
              }
              slotProps={{ htmlInput: { min: 1 } }}
              fullWidth
              required
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button
            onClick={() => setInternshipDialog(false)}
            sx={{ color: muted, textTransform: "none" }}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={saveInternship}
            sx={{
              bgcolor: teal,
              textTransform: "none",
              "&:hover": { bgcolor: "#067f77" },
            }}
          >
            {editingInternshipId !== null ? "Save changes" : "Create listing"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default function AccountDashboardPage() { return <AccountProfile><OrganizationDashboard /></AccountProfile>; }
