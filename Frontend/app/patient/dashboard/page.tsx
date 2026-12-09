"use client";
import { Suspense } from "react";
import { Skeleton } from "@mui/material";
import AccountProfile from "@/components/auth/AccountProfile";
import PatientDashboard from "@/components/patient/PatientDashboard";
export default function Page() {
  return (
    <Suspense fallback={<Skeleton height={400} />}>
      <AccountProfile>
        <PatientDashboard />
      </AccountProfile>
    </Suspense>
  );
}
