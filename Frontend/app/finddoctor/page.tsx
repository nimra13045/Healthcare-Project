"use client";



import { Suspense, useMemo, useState } from "react";
import type { ReactNode } from "react";
import "./finddoctor.css";
import {
  Avatar,
  Box,
  Button,
  Checkbox,
  Chip,
  Container,
  Drawer,
  FormControl,
  IconButton,
  InputAdornment,
  MenuItem,
  Pagination,
  Paper,
  Select,
  Snackbar,
  TextField,
  Typography,
  Alert,
} from "@mui/material";
import { useAuth } from "@/components/auth/AuthProvider";

import type { SelectChangeEvent } from "@mui/material/Select";

import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import FavoriteIcon from "@mui/icons-material/Favorite";
import SearchIcon from "@mui/icons-material/Search";
import LocationOnOutlinedIcon from "@mui/icons-material/LocationOnOutlined";
import MedicalServicesOutlinedIcon from "@mui/icons-material/MedicalServicesOutlined";
import FilterAltOutlinedIcon from "@mui/icons-material/FilterAltOutlined";
import VerifiedOutlinedIcon from "@mui/icons-material/VerifiedOutlined";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import WorkIcon from "@mui/icons-material/Work";
import AccessTimeOutlinedIcon from "@mui/icons-material/AccessTimeOutlined";
import VideoCallOutlinedIcon from "@mui/icons-material/VideoCallOutlined";
import LocalHospitalOutlinedIcon from "@mui/icons-material/LocalHospitalOutlined";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import SupportAgentOutlinedIcon from "@mui/icons-material/SupportAgentOutlined";
import PersonIcon from "@mui/icons-material/Person";

import { useDoctors } from "@/components/doctors/useDoctors";
import type { DoctorView as Doctor } from "@/lib/doctors-api";
import Navbar from "@/components/layout/Navbar";


import { useRouter, useSearchParams } from "next/navigation";
import SearchOption from "@/components/doctors/SearchOption";
import { PAKISTANI_CITIES, SPECIALIZATIONS, canonicalCity, canonicalSpecialization, searchOptions, matchesDoctorSearch } from "@/lib/doctor-search";
const inputSx = {
  "& .MuiOutlinedInput-root": {
    borderRadius: "9px",
    backgroundColor: "#fff",
    fontSize: "13px",
    "& fieldset": {
      borderColor: "#dce8ed",
    },
    "&:hover fieldset": {
      borderColor: "#079b91",
    },
    "&.Mui-focused fieldset": {
      borderColor: "#079b91",
    },
  },
};

function Benefit({
  icon,
  title,
  subtitle,
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
}) {
  return (
    <Box className="benefit">
      <Box className="benefit-icon">{icon}</Box>
      <Box>
        <Typography className="benefit-title">
          {title}
        </Typography>
        <Typography className="benefit-subtitle">
          {subtitle}
        </Typography>
      </Box>
    </Box>
  );
}

function HeroSection({
  specialties, cities,
  search,
  setSearch,
  specialty,
  setSpecialty,
  city,
  setCity,
  onSearch,
}: {
  specialties: string[]; cities: string[];
  search: string;
  setSearch: (value: string) => void;
  specialty: string;
  setSpecialty: (value: string) => void;
  city: string;
  setCity: (value: string) => void;
  onSearch: () => void;
}) {
  return (
    <Box className="hero">
      <Container maxWidth={false} className="hero-container">
        <Box className="hero-copy">
          <Chip
            label="Find the Right Doctor for Your Health"
            className="hero-chip"
          />

          <Typography component="h1" className="hero-title">
            Trusted Doctors. Better Health.
          </Typography>

          <Typography className="hero-description">
            Search from our healthcare professionals and find
            appointments for in-person visits or online consultations.
          </Typography>

          <Paper
            elevation={0}
            className="search-panel"
            id="doctor-search"
          >
            <TextField
              fullWidth
              placeholder="Search by doctor name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") onSearch();
              }}
              sx={inputSx}
              slotProps={{
                htmlInput: { suppressHydrationWarning: true },
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon className="teal-icon" />
                    </InputAdornment>
                  ),
                },
              }}
            />

            <SearchOption options={specialties} value={specialty} onChange={setSpecialty} label="Specialization" allLabel="All Specializations" sx={inputSx} />
            <SearchOption options={cities} value={city} onChange={setCity} label="City" allLabel="All Cities" sx={inputSx} />
            <Button
              className="search-btn"
              onClick={onSearch}
              endIcon={<ArrowForwardIcon />}
            >
              Search Doctors
            </Button>
          </Paper>
        </Box>

        <Box className="hero-doctor">
          <Typography className="hero-handwriting">
            Your Health,
            <br />
            Our Priority
            <br />
            <span>♡</span>
          </Typography>

          <Box
            component="img"
            className="hero-doctor-image"
            src="https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=700&q=85"
            alt="Healthcare professional"
          />
        </Box>

        <Box className="hero-benefits">
          <Benefit
            icon={<VerifiedOutlinedIcon />}
            title="Verified Doctors"
            subtitle="Admin Reviewed"
          />
          <Benefit
            icon={<FavoriteBorderIcon />}
            title="Transparent Fees"
            subtitle="Doctor-provided Fees"
          />
          <Benefit
            icon={<AccessTimeOutlinedIcon />}
            title="Flexible Appointments"
            subtitle="Online & In-clinic"
          />
        </Box>
      </Container>
    </Box>
  );
}

function FilterSection({
  specialties, cities,
  selectedSpecialties,
  setSelectedSpecialties,
  city,
  setCity,
  gender,
  setGender,
  consultation,
  setConsultation,
  fee,
  setFee,
  onReset,
}: {
  specialties: string[]; cities: string[];
  selectedSpecialties: string[];
  setSelectedSpecialties: (value: string[]) => void;
  city: string;
  setCity: (value: string) => void;
  gender: string;
  setGender: (value: string) => void;
  consultation: string[];
  setConsultation: (value: string[]) => void;
  fee: string;
  setFee: (value: string) => void;
  onReset: () => void;
}) {
  const [specialtySearch, setSpecialtySearch] = useState("");
  const [showMore, setShowMore] = useState(false);

  const visibleSpecialties = specialties
    .filter((item) =>
      item.toLowerCase().includes(specialtySearch.toLowerCase())
    )
    .slice(0, showMore ? specialties.length : 5);

  const toggleSpecialty = (item: string) => {
    setSelectedSpecialties(
      selectedSpecialties.includes(item)
        ? selectedSpecialties.filter((s) => s !== item)
        : [...selectedSpecialties, item]
    );
  };

  const toggleConsultation = (item: string) => {
    setConsultation(
      consultation.includes(item)
        ? consultation.filter((s) => s !== item)
        : [...consultation, item]
    );
  };

  return (
    <Paper elevation={0} className="filter-panel">
      <Box className="filter-heading">
        <Typography className="filter-title">
          <FilterAltOutlinedIcon /> Filters
        </Typography>
        <Button className="clear-btn" onClick={() => {setSpecialtySearch(""); setShowMore(false); onReset();}}>
          Clear All
        </Button>
      </Box>

      <Typography className="filter-label">
        <MedicalServicesOutlinedIcon /> Specialization
      </Typography>

      <TextField
        fullWidth
        size="small"
        placeholder="Search specialization..."
        value={specialtySearch}
        onChange={(e) => setSpecialtySearch(e.target.value)}
        sx={inputSx}
        slotProps={{
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" />
              </InputAdornment>
            ),
          },
        }}
      />

      <Box className="checkbox-list" sx={{maxHeight:280,overflowY:"auto"}}>
        {visibleSpecialties.map((item) => (
          <Box className="checkbox-row" key={item}>
            <Checkbox
              size="small"
              slotProps={{input:{"aria-label":item}}} checked={selectedSpecialties.includes(item)}
              onChange={() => toggleSpecialty(item)}
            />
            <Typography>{item}</Typography>
          </Box>
        ))}
      </Box>

      <Button
        className="show-more"
        onClick={() => setShowMore((previous) => !previous)}
      >
        {showMore ? "− Show less" : "+ Show more"}
      </Button>

      <Typography className="filter-label section-gap">
        City
      </Typography>

      <SearchOption options={cities} value={city} onChange={setCity} label="City" allLabel="All Cities" sx={inputSx} />

      <Typography className="filter-label section-gap">
        Gender Preference
      </Typography>

      <Box className="gender-buttons">
        {["Any", "Male", "Female"].map((item) => (
          <Button
            key={item}
            className={`gender-btn ${
              gender === item ? "selected" : ""
            }`}
            onClick={() => setGender(item)}
          >
            {item}
          </Button>
        ))}
      </Box>

      <Typography className="filter-label section-gap">
        Consultation Type
      </Typography>

      {[
        ["Online", "Online Consultation"],
        ["In-Clinic", "In-Person (Clinic Visit)"],
      ].map(([value, label]) => (
        <Box className="checkbox-row consultation-row" key={value}>
          <Checkbox
            size="small"
            checked={consultation.includes(value)}
            onChange={() => toggleConsultation(value)}
          />
          <Typography>{label}</Typography>
        </Box>
      ))}

      <Typography className="filter-label section-gap">
        Fee Range (PKR)
      </Typography>

      <TextField
        select
        fullWidth
        size="small"
        value={fee}
        onChange={(e) => setFee(e.target.value)}
        sx={inputSx}
      >
        <MenuItem value="">Any Fee</MenuItem>
        <MenuItem value="0-1499">Under PKR 1,500</MenuItem>
        <MenuItem value="1500-2500">PKR 1,500–2,500</MenuItem>
        <MenuItem value="2501-Infinity">Above PKR 2,500</MenuItem>
      </TextField>

      <Button
        fullWidth
        className="reset-btn"
        onClick={onReset}
        startIcon={<RestartAltIcon />}
      >
        Reset Filters
      </Button>
    </Paper>
  );
}

function DoctorCard({
  doctor,
  favorite,
  onFavorite,
  onBookClick,
}: {
  doctor: Doctor;
  favorite: boolean;
  onFavorite: (id: string) => void;
  onBookClick: (doctor: Doctor) => void;
}) {
  return (
    <Paper elevation={0} className="doctor-card">
      <Box className="doctor-photo-column">
        <Avatar
          src={doctor.image || undefined}
          alt={doctor.name}
          className="doctor-avatar"
        >
          {doctor.name
            .replace(/^Dr\\.?\\s*/i, "")
            .split(" ")
            .map((part) => part[0])
            .slice(0, 2)
            .join("")
            .toUpperCase()}
        </Avatar>
        <Chip
          icon={<VerifiedOutlinedIcon />}
          label="Verified"
          className="verified-chip"
          size="small"
        />
      </Box>

      <Box className="doctor-details">
        <Box className="doctor-card-top">
          <Box>
            <Typography className="doctor-name">
              {doctor.name}
            </Typography>
            <Typography className="doctor-qualification">
              {doctor.qualification}
            </Typography>
          </Box>

          <IconButton
            size="small"
            aria-label={
              favorite ? "Remove from favorites" : "Add to favorites"
            }
            onClick={() => onFavorite(doctor.id)}
            className="favorite-btn"
          >
            {favorite ? (
              <FavoriteIcon color="error" fontSize="small" />
            ) : (
              <FavoriteBorderIcon fontSize="small" />
            )}
          </IconButton>
        </Box>

        <Typography className="doctor-specialty">
          <MedicalServicesOutlinedIcon />
          {doctor.specialty}
        </Typography>

        <Typography className="doctor-meta">
          <StarRoundedIcon className="rating-star" />
          <b>
            {doctor.reviewCount > 0
              ? `${doctor.averageRating} (${doctor.reviewCount} review${doctor.reviewCount === 1 ? "" : "s"})`
              : "No reviews yet"}
          </b>
        </Typography>

        <Typography className="doctor-meta">
          <WorkIcon />
          {doctor.experience === null ? "Experience not provided" : `${doctor.experience} years experience`}
        </Typography>

        <Typography className="doctor-meta">
          <LocationOnOutlinedIcon />
          {doctor.fee === null ? "Fee not provided" : `PKR ${doctor.fee.toLocaleString()} consultation fee`}
        </Typography>

        <Typography className="doctor-meta">
          <LocationOnOutlinedIcon />
          {doctor.location}
        </Typography>

        <Box className="consultation-options">
          {doctor.online && (
            <Typography>
              <VideoCallOutlinedIcon /> Online
            </Typography>
          )}

          {doctor.inClinic && (
            <Typography>
              <LocalHospitalOutlinedIcon /> In-Clinic
            </Typography>
          )}
        </Box>

        {/* TWO BUTTONS: View Profile & Book Appointment */}
        <Box sx={{ mt: "auto", display: "flex", flexDirection: "column", gap: 1, pt: 1 }}>
          <Button
            fullWidth
            variant="outlined"
            href={`/doctors/${doctor.id}`}
            sx={{
              borderColor: "#079b91",
              color: "#079b91",
              borderRadius: "9px",
              textTransform: "none",
              fontWeight: 700,
              fontSize: "13px",
              py: 0.8,
              "&:hover": {
                borderColor: "#056f67",
                bgcolor: "rgba(7, 155, 145, 0.04)",
              },
            }}
          >
            View Profile
          </Button>

          <Button
            fullWidth
            variant="contained"
            onClick={() => onBookClick(doctor)}
            // onClick={()=> router.push('/')}
            sx={{
              bgcolor: "#079b91",
              color: "#FFFFFF",
              borderRadius: "9px",
              textTransform: "none",
              fontWeight: 700,
              fontSize: "13px",
              py: 0.8,
              boxShadow: "none",
              "&:hover": {
                bgcolor: "#056f67",
                boxShadow: "0px 4px 12px rgba(7, 155, 145, 0.2)",
              },
            }}
          >
            Book Appointment
          </Button>
        </Box>
      </Box>
    </Paper>
  );
}

function TrustSection() {
  return (
    <Box className="trust-section" id="about">
      <Container maxWidth={false} className="trust-container">
        <Box className="trust-item">
          <Box className="trust-icon">
            <PersonIcon />
          </Box>
          <Box>
            <Typography>Trusted by Patients</Typography>
            <span>Care you can rely on</span>
          </Box>
        </Box>

        <Box className="trust-item">
          <Box className="trust-icon">
            <MedicalServicesOutlinedIcon />
          </Box>
          <Box>
            <Typography>Healthcare Professionals</Typography>
            <span>Verification is important</span>
          </Box>
        </Box>

        <Box className="trust-item">
          <Box className="trust-icon">
            <SupportAgentOutlinedIcon />
          </Box>
          <Box>
            <Typography>AI Support</Typography>
            <span>Healthcare information assistance</span>
          </Box>
        </Box>

        <Typography className="trust-handwriting">
          Better Care.
          <br />
          Together. ♡
        </Typography>
      </Container>
    </Box>
  );
}

function Directory({ initial }: { initial: {search:string;specialty:string;city:string;doctorId?:string} }) {
  const router = useRouter();
  const { session } = useAuth();
  const [roleNotice, setRoleNotice] = useState("");
  const { doctors, loading, error, retry } = useDoctors();
  const specialties = searchOptions(SPECIALIZATIONS, doctors.map(d => d.specialty), canonicalSpecialization);
  const cities = searchOptions(PAKISTANI_CITIES, doctors.map(d => d.city), canonicalCity);

  const [search, setSearch] = useState(initial.search);
  const [appliedSearch, setAppliedSearch] = useState(initial.search);
  const [heroSpecialty, setHeroSpecialty] = useState(initial.specialty);
  const [heroCity, setHeroCity] = useState(initial.city);

  const [selectedSpecialties, setSelectedSpecialties] = useState<string[]>(initial.specialty ? [initial.specialty] : []);
  const [city, setCity] = useState(initial.city);
  const [gender, setGender] = useState("Any");
  const [consultation, setConsultation] = useState<string[]>([
    "Online",
    "In-Clinic",
  ]);
  const [fee, setFee] = useState("");
  const [sort, setSort] = useState("relevant");
  const [page, setPage] = useState(1);
  const [selectedDoctorId, setSelectedDoctorId] = useState(initial.doctorId || "");
  const [favorites, setFavorites] = useState<string[]>([]);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [mobileDrawerMode, setMobileDrawerMode] = useState<"filter" | "sort">("filter");

  // Booking & Login Check States
  const resetFilters = () => {
    setSearch("");
    setAppliedSearch("");
    setSelectedDoctorId("");
    router.replace("/finddoctor", {scroll:false});
    setHeroSpecialty("");
    setHeroCity("");
    setSelectedSpecialties([]);
    setCity("");
    setGender("Any");
    setConsultation(["Online", "In-Clinic"]);
    setFee("");
    setSort("relevant");
    setPage(1);
  };

  const handleBookClick = (doctor: Doctor) => {
    if (session && session.role !== "patient" && session.role !== "student") {
      setRoleNotice("Appointment booking is available for Patient and Student accounts.");
      return;
    }
    router.push(`/book-appointment?id=${encodeURIComponent(doctor.id)}`);
  };

  const filteredDoctors = useMemo(() => {
    let result = doctors.filter((doctor) => {
      if (selectedDoctorId && doctor.id !== selectedDoctorId) return false;
      const searchMatch = matchesDoctorSearch(doctor, appliedSearch, selectedSpecialties, city);

      const genderMatch =
        gender === "Any" || doctor.gender === gender;

      const feeMatch = (() => {
        if (!fee) return true;

        const [min, max] = fee.split("-").map(Number);
        return doctor.fee !== null && doctor.fee >= min && doctor.fee <= max;
      })();

      const consultationMatch =
        consultation.length === 0 || consultation.length === 2 ||
        (consultation.includes("Online") && doctor.online) ||
        (consultation.includes("In-Clinic") && doctor.inClinic);

      return (
        searchMatch &&
        genderMatch &&
        feeMatch &&
        consultationMatch
      );
    });

    if (sort === "fee-low") {
      result = [...result].sort((a, b) => (a.fee ?? Infinity) - (b.fee ?? Infinity));
    } else if (sort === "experience") {
      result = [...result].sort(
        (a, b) => (b.experience ?? -1) - (a.experience ?? -1)
      );
    }

    return result;
  }, [doctors, selectedDoctorId, appliedSearch, selectedSpecialties, city, gender, fee, consultation, sort]);

  const handleSearch = () => {
    setSearch((previous) => previous.trim());
    setAppliedSearch(search.trim());
    setSelectedSpecialties(heroSpecialty ? [heroSpecialty] : []);
    setCity(heroCity);
    setPage(1);
  };

  const pageSize = 9;
  const totalPages = Math.max(
    1,
    Math.ceil(filteredDoctors.length / pageSize)
  );

  const visibleDoctors = filteredDoctors.slice(
    (page - 1) * pageSize,
    page * pageSize
  );

  const toggleFavorite = (id: string) => {
    setFavorites((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id]
    );
  };

  return (
    <Box className="health-page">
      <Navbar />
      {loading && <Alert severity="info">Loading verified doctors?</Alert>}
      {error && <Alert severity="error" action={<Button onClick={retry}>Retry</Button>}>{error}</Alert>}

      <HeroSection specialties={specialties} cities={cities}
        search={search}
        setSearch={setSearch}
        specialty={heroSpecialty}
        setSpecialty={setHeroSpecialty}
        city={heroCity}
        setCity={setHeroCity}
        onSearch={handleSearch}
      />

      <Container
        maxWidth={false}
        className="directory-container"
        id="doctors"
      >
        <Box className="directory-layout">
          {/* Desktop-only sidebar. Mobile users access these filters through the drawer below. */}
          <Box sx={{ display: { xs: "none", md: "block" } }}>
            <FilterSection specialties={specialties} cities={cities}
              selectedSpecialties={selectedSpecialties}
              setSelectedSpecialties={(value) => {
                setSelectedSpecialties(value);
                setHeroSpecialty(value.length === 1 ? value[0] : "");
                setPage(1);
              }}
              city={city}
              setCity={(value) => {
                setCity(value);
                setHeroCity(value);
                setPage(1);
              }}
              gender={gender}
              setGender={(value) => {
                setGender(value);
                setPage(1);
              }}
              consultation={consultation}
              setConsultation={(value) => {
                setConsultation(value);
                setPage(1);
              }}
              fee={fee}
              setFee={(value) => {
                setFee(value);
                setPage(1);
              }}
              onReset={resetFilters}
            />
          </Box>

          <Box className="results-area">
            <Box className="results-toolbar">
              <Typography className="results-count">
                Showing{" "}
                {filteredDoctors.length > 0
                  ? (page - 1) * pageSize + 1
                  : 0}
                –
                {Math.min(page * pageSize, filteredDoctors.length)} of{" "}
                {filteredDoctors.length} doctors
              </Typography>

              <Box sx={{ display: { xs: "flex", md: "none" }, gap: 1, width: { xs: "100%", sm: "auto" } }}>
                <Button
                  fullWidth
                  variant="outlined"
                  startIcon={<FilterAltOutlinedIcon />}
                  onClick={() => {
                    setMobileDrawerMode("filter");
                    setMobileDrawerOpen(true);
                  }}
                  sx={{ borderColor: "#079b91", color: "#079b91", textTransform: "none", borderRadius: "9px" }}
                >
                  Filters
                </Button>
                <Button
                  fullWidth
                  variant="outlined"
                  startIcon={<RestartAltIcon />}
                  onClick={() => {
                    setMobileDrawerMode("sort");
                    setMobileDrawerOpen(true);
                  }}
                  sx={{ borderColor: "#079b91", color: "#079b91", textTransform: "none", borderRadius: "9px" }}
                >
                  Sort By
                </Button>
              </Box>

              <Box className="sort-control" sx={{ display: { xs: "none", md: "flex" } }}>
                <Typography>Sort by:</Typography>
                <FormControl size="small">
                  <Select
                    value={sort}
                    onChange={(e: SelectChangeEvent) => {
                      setSort(e.target.value);
                      setPage(1);
                    }}
                    sx={{ minWidth: 145, fontSize: 12 }}
                  >
                    <MenuItem value="relevant">Most Relevant</MenuItem>
                    <MenuItem value="fee-low">Lowest Fee</MenuItem>
                    <MenuItem value="experience">Most Experienced</MenuItem>
                  </Select>
                </FormControl>
              </Box>
            </Box>

            {visibleDoctors.length > 0 ? (
              <Box className="doctor-grid">
                {visibleDoctors.map((doctor) => (
                  <DoctorCard
                    key={doctor.id}
                    doctor={doctor}
                    favorite={favorites.includes(doctor.id)}
                    onFavorite={toggleFavorite}
                    onBookClick={handleBookClick}
                  />
                ))}
              </Box>
            ) : (
              <Paper className="empty-state" elevation={0}>
                <SearchIcon sx={{ fontSize: 42, color: "#079b91" }} />
                <Typography variant="h6">{loading ? "Loading doctors?" : error ? "Doctor list unavailable" : "No doctors found"}</Typography>
                <Typography>
                  {loading ? "Please wait." : error ? "Use Retry above to load the doctor list." : "Try changing your search or filters."}
                </Typography>
                <Button
                  className="search-btn"
                  onClick={resetFilters}
                >
                  Reset Filters
                </Button>
              </Paper>
            )}
            <Snackbar
              open={Boolean(roleNotice)}
              autoHideDuration={4500}
              onClose={() => setRoleNotice("")}
              anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
            >
              <Alert severity="info" onClose={() => setRoleNotice("")} sx={{ width: "100%" }}>
                {roleNotice}
              </Alert>
            </Snackbar>

            {filteredDoctors.length > pageSize && (
              <Box className="pagination-container">
                <Pagination
                  count={totalPages}
                  page={page}
                  onChange={(_, value) => {
                    setPage(value);
                    document
                      .getElementById("doctors")
                      ?.scrollIntoView({ behavior: "smooth" });
                  }}
                  shape="rounded"
                  color="primary"
                />
              </Box>
            )}
          </Box>
        </Box>
      </Container>

      {/* Mobile off-canvas filters and sorting */}
      <Drawer
        anchor="right"
        open={mobileDrawerOpen}
        onClose={() => setMobileDrawerOpen(false)}
        slotProps={{
          paper: {
            sx: {
              width: { xs: "min(88vw, 390px)", sm: 390 },
              p: 2,
              overflowY: "auto",
              bgcolor: "#f8fbfc",
            },
          },
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 2 }}>
          <Typography sx={{ fontSize: 20, fontWeight: 800, color: "#15384B" }}>
            {mobileDrawerMode === "filter" ? "Filter Doctors" : "Sort Doctors"}
          </Typography>
          <Button onClick={() => setMobileDrawerOpen(false)} sx={{ color: "#507283", minWidth: "auto" }}>
            Close
          </Button>
        </Box>

        {mobileDrawerMode === "filter" ? (
          <FilterSection specialties={specialties} cities={cities}
            selectedSpecialties={selectedSpecialties}
            setSelectedSpecialties={(value) => {
              setSelectedSpecialties(value);
                setHeroSpecialty(value.length === 1 ? value[0] : "");
              setPage(1);
            }}
            city={city}
            setCity={(value) => {
              setCity(value);
                setHeroCity(value);
              setPage(1);
            }}
            gender={gender}
            setGender={(value) => {
              setGender(value);
              setPage(1);
            }}
            consultation={consultation}
            setConsultation={(value) => {
              setConsultation(value);
              setPage(1);
            }}
            fee={fee}
            setFee={(value) => {
              setFee(value);
              setPage(1);
            }}
            onReset={() => {
              resetFilters();
              setMobileDrawerOpen(false);
            }}
          />
        ) : (
          <Paper elevation={0} sx={{ p: 2, border: "1px solid #dce8ed", borderRadius: 2 }}>
            <Typography sx={{ mb: 1.5, color: "#507283", fontSize: 13 }}>
              Choose how you want to sort the doctor list.
            </Typography>
            {[
              { value: "relevant", label: "Most Relevant" },
              { value: "fee-low", label: "Lowest Fee" },
              { value: "experience", label: "Most Experienced" },
            ].map((option) => (
              <Button
                key={option.value}
                fullWidth
                variant={sort === option.value ? "contained" : "outlined"}
                onClick={() => {
                  setSort(option.value);
                  setPage(1);
                  setMobileDrawerOpen(false);
                }}
                sx={{
                  justifyContent: "flex-start",
                  mb: 1,
                  py: 1.2,
                  borderRadius: "10px",
                  borderColor: "#079b91",
                  color: sort === option.value ? "#fff" : "#15384B",
                  bgcolor: sort === option.value ? "#079b91" : "transparent",
                  textTransform: "none",
                  "&:hover": { bgcolor: sort === option.value ? "#056f67" : "rgba(7,155,145,0.06)" },
                }}
              >
                {option.label}{sort === option.value ? "  ✓" : ""}
              </Button>
            ))}
          </Paper>
        )}
      </Drawer>



      <TrustSection />
    </Box>
  );
}
function DirectoryFromUrl() {
  const params = useSearchParams();
  return <Directory key={params.toString()} initial={{search:params.get("q") || "",specialty:canonicalSpecialization(params.get("specialization") || ""),city:canonicalCity(params.get("city") || ""),doctorId:params.get("doctorId") || ""}} />;
}
export default function FindDoctorPage() {
  return <Suspense fallback={<Alert severity="info">Loading doctor search?</Alert>}><DirectoryFromUrl /></Suspense>;
}
