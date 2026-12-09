"use client";

import React from "react";
import { Box, Chip, Stack, Typography } from "@mui/material";
import type { Schedule } from "@/lib/doctors-api";
import { calendarWeekday, pakistanToday } from "@/lib/appointment-utils";

const WEEK_DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

function formatClock(time: string): string {
  const m = /^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i.exec(time.trim());
  if (!m) return time;
  if (m[3]) return `${m[1].padStart(2, "0")}:${m[2]} ${m[3].toUpperCase()}`;
  const hour24 = Number(m[1]);
  const suffix = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${String(hour12).padStart(2, "0")}:${m[2]} ${suffix}`;
}

function nextDateForWeekday(dayOfWeek: string): string {
  const start = new Date(`${pakistanToday()}T12:00:00Z`);
  for (let i = 0; i < 14; i++) {
    const candidate = new Date(start.getTime() + i * 86400000).toISOString().slice(0, 10);
    if (calendarWeekday(candidate) === dayOfWeek) return candidate;
  }
  return pakistanToday();
}

export default function WeeklyScheduleList({
  schedules,
  onSelectDay,
}: {
  schedules: Schedule[];
  onSelectDay?: (dateStr: string) => void;
}) {
  const active = schedules.filter((s) => s.isAvailable);

  return (
    <Box sx={{ textAlign: "left", mt: 2 }}>
      <Typography sx={{ fontWeight: 700, fontSize: 13, color: "#15384B", mb: 1 }}>
        Weekly Working Hours
      </Typography>
      <Stack spacing={0.6}>
        {WEEK_DAYS.map((day) => {
          const daySlots = active.filter((s) => s.dayOfWeek === day);
          const isOpen = daySlots.length > 0;
          const label = isOpen
            ? daySlots.map((s) => `${formatClock(s.startTime)} – ${formatClock(s.endTime)}`).join(", ")
            : "Off";
          return (
            <Stack
              key={day}
              direction="row"
              onClick={isOpen && onSelectDay ? () => onSelectDay(nextDateForWeekday(day)) : undefined}
              sx={{
                justifyContent: "space-between",
                alignItems: "center",
                px: 1.2,
                py: 0.55,
                borderRadius: "8px",
                bgcolor: isOpen ? "#F0FDFA" : "#F8FAFC",
                border: isOpen ? "1px solid #CCFBF1" : "1px solid #E2E8F0",
                cursor: isOpen && onSelectDay ? "pointer" : "default",
                "&:hover": isOpen && onSelectDay ? { bgcolor: "#CCFBF1" } : undefined,
              }}
            >
              <Typography sx={{ fontSize: 12, fontWeight: 700, color: isOpen ? "#0F766E" : "#94A3B8" }}>
                {day}
              </Typography>
              {isOpen ? (
                <Typography sx={{ fontSize: 11.5, fontWeight: 600, color: "#15384B" }}>
                  {label}
                </Typography>
              ) : (
                <Chip label="Off" size="small" sx={{ height: 18, fontSize: 10, bgcolor: "#E2E8F0", color: "#64748B" }} />
              )}
            </Stack>
          );
        })}
      </Stack>
      {onSelectDay && active.length > 0 && (
        <Typography sx={{ fontSize: 11, color: "#64748B", mt: 0.8 }}>
          Click an active day to jump to its next available date.
        </Typography>
      )}
    </Box>
  );
}
