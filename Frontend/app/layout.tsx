
import type { Metadata } from "next";
import "./globals.css";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v16-appRouter";
import ThemeRegistry from "./ThemeRegistry";
import AuthProvider from '@/components/auth/AuthProvider';

export const metadata: Metadata = {
  title: "MedBridge AI",
  description:
    "Find verified healthcare professionals and book appointments with MedBridge AI.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <AppRouterCacheProvider>
          <ThemeRegistry><AuthProvider>{children}</AuthProvider></ThemeRegistry>
        </AppRouterCacheProvider>
      </body>
    </html>
  );
}
