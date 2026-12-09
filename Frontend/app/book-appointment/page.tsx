"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Box, CircularProgress } from "@mui/material";
import BookingWizard from "@/components/doctors/BookingWizard";
function Content() {
  const params = useSearchParams();
  const id = params.get("doctorId") || params.get("id") || "";
  const initialDate = params.get("date") || "";
  const initialTime = params.get("time") || "";
  const fromAi = params.get("fromAi") === "1";
  return (
    <BookingWizard
      key={`${id}-${initialDate}-${initialTime}`}
      id={id}
      initialDate={initialDate}
      initialTime={initialTime}
      fromAi={fromAi}
    />
  );
}
export default function BookAppointmentPage() {
  return (
    <Suspense
      fallback={
        <Box sx={{ display: "grid", placeItems: "center", py: 12 }}>
          <CircularProgress />
        </Box>
      }
    >
      <Content />
    </Suspense>
  );
}
