"use client";

import { useState, type ReactNode } from "react";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";

interface ThemeRegistryProps {
  children: ReactNode;
}

export default function ThemeRegistry({
  children,
}: ThemeRegistryProps) {
  const [theme] = useState(() =>
    createTheme({
      palette: {
        primary: {
          main: "#07998F",
          dark: "#056F67",
          light: "#F0FDFA",
        },
        secondary: {
          main: "#15384B",
        },
        background: {
          default: "#FFFFFF",
        },
      },
      typography: {
        fontFamily: "Arial, Helvetica, sans-serif",
        button: {
          textTransform: "none",
          fontWeight: 700,
        },
      },
      shape: {
        borderRadius: 12,
      },
      components: {
        MuiButtonBase: { defaultProps: { suppressHydrationWarning: true } },
        MuiButton: { defaultProps: { suppressHydrationWarning: true } },
        MuiIconButton: { defaultProps: { suppressHydrationWarning: true } },
        MuiInputBase: { defaultProps: { suppressHydrationWarning: true } },
        MuiOutlinedInput: { defaultProps: { suppressHydrationWarning: true } },
        MuiInput: { defaultProps: { suppressHydrationWarning: true } },
        MuiChip: { defaultProps: { suppressHydrationWarning: true } },
        MuiTab: { defaultProps: { suppressHydrationWarning: true } },
      },
    })
  );

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {children}
    </ThemeProvider>
  );
}