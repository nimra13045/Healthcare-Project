"use client";

import { useAuth } from "@/components/auth/AuthProvider";
import { ROLE_ROUTES } from "@/lib/auth-session";

import React, { useState, useEffect } from "react";
import {
  AppBar,
  Toolbar,
  Container,
  Box,
  Button,
  IconButton,
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Snackbar,
  Alert,
  Divider,
  Popover,
  TextField,
  InputAdornment,
  Chip,
  Stack,
} from "@mui/material";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { NAV_ITEMS as navItems, isNavigationActive } from "@/lib/navigation";
import MenuIcon from "@mui/icons-material/Menu";
import CloseIcon from "@mui/icons-material/Close";
import FavoriteIcon from "@mui/icons-material/Favorite";
import SearchIcon from "@mui/icons-material/Search";

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const reducedMotion = useReducedMotion();
  const { session, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  useEffect(() => setMobileOpen(false), [pathname]);
  const [scrolled, setScrolled] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState("");
  const [searchAnchor, setSearchAnchor] = useState<HTMLElement | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchTarget, setSearchTarget] = useState<"doctors" | "internships">("doctors");

  const runNavbarSearch = (e?: React.FormEvent) => {
    e?.preventDefault();
    const q = searchQuery.trim();
    const base = searchTarget === "internships" ? "/internships" : "/finddoctor";
    setSearchAnchor(null);
    router.push(q ? `${base}?q=${encodeURIComponent(q)}` : base);
  };

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 20) {
        setScrolled(true);
      } else {
        setScrolled(false);
      }
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleDrawerToggle = () => {
    setMobileOpen(!mobileOpen);
  };

  return (
    <>
      <AppBar
        position="sticky"
        elevation={0}
        sx={{
          boxShadow: "none",
          filter: "none",
          backgroundColor: scrolled ? "rgba(255, 255, 255, 0.95)" : "#ffffff",
          backdropFilter: "blur(10px)",
          color: "#15384B",
          transition: reducedMotion
            ? "none"
            : "background-color 0.2s ease",
          "@media (prefers-reduced-motion: reduce)": { transition: "none" },
          borderBottom: "1px solid rgba(7, 153, 143, 0.1)",
        }}
      >
        <Container maxWidth="xl">
          <Toolbar
            disableGutters
            sx={{ justifyContent: "space-between", py: 1.5 }}
          >
            {/* Logo */}
            <Box
              component={Link}
              href="/"
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1.5,
                textDecoration: "none",
                color: "inherit",
              }}
            >
              <Box
                sx={{
                  backgroundColor: "#07998F",
                  color: "#fff",
                  width: 42,
                  height: 42,
                  borderRadius: "12px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  boxShadow: "0 4px 12px rgba(7, 153, 143, 0.3)",
                }}
              >
                <FavoriteIcon sx={{ fontSize: 24 }} />
              </Box>
              <Box>
                <Box
                  sx={{
                    fontWeight: 800,
                    fontSize: "1.25rem",
                    lineHeight: 1.1,
                    color: "#15384B",
                  }}
                >
                  MedBridge AI
                </Box>
                <Box
                  sx={{
                    fontSize: "0.75rem",
                    color: "#07998F",
                    fontWeight: 600,
                    letterSpacing: "0.5px",
                  }}
                >
                  Better Care, Together.
                </Box>
              </Box>
            </Box>

            {/* Desktop Navigation Links (Controlled via CSS display) */}
            <Box
              sx={{
                display: { xs: "none", lg: "flex" },
                gap: 1,
                alignItems: "center",
              }}
            >
              {navItems.map((item) => (
                <Box
                  component="a"
                  key={item.label}
                  href={item.href}
                  aria-current={
                    isNavigationActive(pathname, item.href)
                      ? "page"
                      : undefined
                  }
                  sx={{
                    color: isNavigationActive(pathname, item.href)
                      ? "#07998F"
                      : "#15384B",
                    position: "relative",
                    px: 1,
                    py: 1,
                    whiteSpace: "nowrap",
                    borderRadius: 2,
                    boxShadow: "none",
                    bgcolor: "transparent",
                    "&:focus-visible": {
                      outline: "2px solid #07998F",
                      outlineOffset: 3,
                    },
                    fontWeight: 600,
                    textDecoration: "none",
                    fontSize: "0.85rem",
                    transition: reducedMotion ? "none" : "color 0.2s",
                    "&:hover": { color: "#07998F", boxShadow: "none" },
                  }}
                >
                  {item.label}
                  <motion.span
                    aria-hidden="true"
                    initial={false}
                    animate={{
                      scaleX: isNavigationActive(pathname, item.href) ? 1 : 0,
                    }}
                    transition={{ duration: reducedMotion ? 0 : 0.18 }}
                    style={{
                      position: "absolute",
                      bottom: 0,
                      left: 8,
                      right: 8,
                      height: 2,
                      background: "#07998F",
                      borderRadius: 2,
                      transformOrigin: "center",
                    }}
                  />
                </Box>
              ))}
            </Box>

            {/* Right Actions: Search icon & Auth buttons */}
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
              {/* Desktop Items (Controlled via CSS display) */}
              <Box
                sx={{
                  display: { xs: "none", lg: "flex" },
                  alignItems: "center",
                  gap: 1.5,
                }}
              >
                <IconButton
                  aria-label="search"
                  suppressHydrationWarning
                  onClick={(e) => setSearchAnchor(e.currentTarget)}
                  sx={{
                    color: "#15384B",
                    backgroundColor: "rgba(7,153,143,0.05)",
                    "&:hover": { backgroundColor: "rgba(7,153,143,0.1)" },
                  }}
                >
                  <SearchIcon />
                </IconButton>
                <Popover
                  open={Boolean(searchAnchor)}
                  anchorEl={searchAnchor}
                  onClose={() => setSearchAnchor(null)}
                  anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
                  transformOrigin={{ vertical: "top", horizontal: "right" }}
                  slotProps={{
                    paper: {
                      sx: { p: 2, mt: 1, width: 340, borderRadius: 3, border: "1px solid #E2E8F0" },
                    },
                  }}
                >
                  <Box component="form" onSubmit={runNavbarSearch}>
                    <Stack direction="row" spacing={1} sx={{ mb: 1.5 }}>
                      <Chip
                        label="Doctors"
                        size="small"
                        clickable
                        onClick={() => setSearchTarget("doctors")}
                        color={searchTarget === "doctors" ? "primary" : "default"}
                        sx={searchTarget === "doctors" ? { bgcolor: "#07998F", color: "#fff" } : undefined}
                      />
                      <Chip
                        label="Internships"
                        size="small"
                        clickable
                        onClick={() => setSearchTarget("internships")}
                        color={searchTarget === "internships" ? "primary" : "default"}
                        sx={searchTarget === "internships" ? { bgcolor: "#07998F", color: "#fff" } : undefined}
                      />
                    </Stack>
                    <TextField
                      autoFocus
                      fullWidth
                      size="small"
                      placeholder={
                        searchTarget === "internships"
                          ? "Search internship, hospital, city..."
                          : "Search doctor, specialty, city..."
                      }
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      slotProps={{
                        input: {
                          endAdornment: (
                            <InputAdornment position="end">
                              <IconButton type="submit" size="small" aria-label="submit search" sx={{ color: "#07998F" }}>
                                <SearchIcon fontSize="small" />
                              </IconButton>
                            </InputAdornment>
                          ),
                        },
                      }}
                    />
                  </Box>
                </Popover>
                <Button
                  variant="outlined"
                  suppressHydrationWarning
                  onClick={() =>
                    router.push(
                      session ? ROLE_ROUTES[session.role] : "/login",
                    )
                  }
                  sx={{
                    borderColor: "#07998F",
                    color: "#07998F",
                    px: 2.5,
                    py: 0.8,
                    "&:hover": {
                      borderColor: "#056c64",
                      backgroundColor: "rgba(7,153,143,0.04)",
                    },
                  }}
                >
                  {session ? "My Dashboard" : "Login"}
                </Button>
                <Button
                  variant="contained"
                  suppressHydrationWarning
                  onClick={() =>
                    session ? logout() : router.push("/register")
                  }
                  sx={{
                    backgroundColor: "#07998F",
                    color: "#ffffff",
                    px: 2.5,
                    py: 0.8,
                    "&:hover": {
                      backgroundColor: "#056c64",
                    },
                  }}
                >
                  {session ? "Logout" : "Sign Up"}
                </Button>
              </Box>

              {/* Mobile Hamburger Button (Controlled via CSS display) */}
              <IconButton
                color="inherit"
                aria-label="Open navigation menu"
                aria-expanded={mobileOpen}
                aria-controls={mobileOpen ? "mobile-navigation" : undefined}
                edge="start"
                suppressHydrationWarning
                onClick={handleDrawerToggle}
                sx={{
                  display: { xs: "inline-flex", lg: "none" },
                  color: "#15384B",
                  backgroundColor: "rgba(7,153,143,0.05)",
                  p: 1,
                  borderRadius: "10px",
                  "&:hover": { backgroundColor: "rgba(7,153,143,0.1)" },
                }}
              >
                <MenuIcon />
              </IconButton>
            </Box>
          </Toolbar>
        </Container>
      </AppBar>

      {/* Mobile Navigation Drawer with Header Menu */}
      <Drawer
        anchor="right"
        transitionDuration={reducedMotion ? 0 : undefined}
        open={mobileOpen}
        onClose={handleDrawerToggle}
        sx={{
          "& .MuiDrawer-paper": {
            width: "min(320px, 100vw)",
            backgroundColor: "#ffffff",
            boxSizing: "border-box",
          },
        }}
      >
        <Box
          sx={{
            p: 2.5,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            backgroundColor: "#F8FAFC",
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Box
              sx={{
                width: 32,
                height: 32,
                borderRadius: "8px",
                bgcolor: "#07998F",
                color: "#fff",
                display: "grid",
                placeItems: "center",
                fontWeight: 800,
                fontSize: "0.9rem",
              }}
            >
              H
            </Box>
            <Box
              sx={{ fontWeight: 800, color: "#15384B", fontSize: "1.05rem" }}
            >
              Menu
            </Box>
          </Box>
          <IconButton
            aria-label="Close navigation menu"
            onClick={handleDrawerToggle}
            sx={{ color: "#15384B" }}
          >
            <CloseIcon />
          </IconButton>
        </Box>
        <Divider />

        <List
          id="mobile-navigation"
          component="nav"
          aria-label="Mobile navigation"
          sx={{ px: 2, py: 2 }}
        >
          {navItems.map((item) => (
            <ListItem key={item.label} disablePadding sx={{ mb: 0.5 }}>
              <ListItemButton
                component="a"
                href={item.href}
                onClick={() => setMobileOpen(false)}
                selected={isNavigationActive(pathname, item.href)}
                aria-current={
                  isNavigationActive(pathname, item.href) ? "page" : undefined
                }
                sx={{
                  borderRadius: 2,
                  py: 1.2,
                  boxShadow: "none",
                  position: "relative",
                  "&.Mui-selected, &.Mui-selected:hover, &.Mui-selected.Mui-focusVisible": {
                    boxShadow: "none",
                    bgcolor: "transparent",
                    color: "#07998F",
                  },
                  "&:focus-visible": { outline: "2px solid #07998F" },
                  "&:hover": {
                    backgroundColor: "rgba(7,153,143,0.08)",
                    color: "#07998F",
                  },
                }}
              >
                <ListItemText
                  primary={item.label}
                  slotProps={{
                    primary: {
                      sx: {
                        fontWeight: 600,
                        color: isNavigationActive(pathname, item.href) ? "#07998F" : "inherit",
                        fontSize: "0.95rem",
                      },
                    },
                  }}
                />
                <motion.span
                  aria-hidden="true"
                  initial={false}
                  animate={{ scaleX: isNavigationActive(pathname, item.href) ? 1 : 0 }}
                  transition={{ duration: reducedMotion ? 0 : 0.18 }}
                  style={{ position: "absolute", bottom: 0, left: 16, right: 16, height: 2, background: "#07998F", transformOrigin: "left" }}
                />
              </ListItemButton>
            </ListItem>
          ))}

          <Box
            sx={{
              mt: 3,
              pt: 2,
              borderTop: "1px solid #e2e8f0",
              display: "flex",
              flexDirection: "column",
              gap: 1.5,
            }}
          >
            <Button
              variant="outlined"
              fullWidth
              suppressHydrationWarning
              onClick={() => {
                handleDrawerToggle();
                router.push(session ? ROLE_ROUTES[session.role] : "/login");
              }}
              sx={{
                borderColor: "#07998F",
                color: "#07998F",
                py: 1.2,
                fontWeight: 700,
                borderRadius: "10px",
                textTransform: "none",
              }}
            >
              {session ? "My Dashboard" : "Login"}
            </Button>
            <Button
              variant="contained"
              fullWidth
              suppressHydrationWarning
              onClick={() => {
                handleDrawerToggle();
                if (session) logout();
                else router.push("/register");
              }}
              sx={{
                backgroundColor: "#07998F",
                color: "#fff",
                py: 1.2,
                fontWeight: 700,
                borderRadius: "10px",
                textTransform: "none",
                "&:hover": { backgroundColor: "#056c64" },
              }}
            >
              {session ? "Logout" : "Sign Up"}
            </Button>
          </Box>
        </List>
      </Drawer>

      <Snackbar
        open={Boolean(snackbarMessage)}
        autoHideDuration={4000}
        onClose={() => setSnackbarMessage("")}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert
          severity="success"
          onClose={() => setSnackbarMessage("")}
          sx={{ width: "100%", backgroundColor: "#07998F", color: "#fff" }}
        >
          {snackbarMessage}
        </Alert>
      </Snackbar>
    </>
  );
}