"use client";
import { useEffect, useState, useCallback } from "react";
import {
  DoctorProfile,
  doctorView,
  publicDoctorRequest,
} from "@/lib/doctors-api";

export function useDoctors(top = false) {
  const [data, setData] = useState<DoctorProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const retry = useCallback(() => { setLoading(true); setError(""); setVersion((v) => v + 1); }, []);
  useEffect(() => {
    const controller = new AbortController();
    publicDoctorRequest<DoctorProfile[]>(
      top ? "/doctors/top" : "/doctors",
      controller.signal,
    )
      .then((result) => {
        if (!controller.signal.aborted) {
          setData(result);
          setError("");
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [top, version]);
  return { doctors: data.map(doctorView), loading, error, retry };
}
export function useDoctor(id: string) {
  const [state, setState] = useState<{
    id: string;
    data?: DoctorProfile;
    error?: string;
  }>({ id: "" });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    publicDoctorRequest<DoctorProfile>("/doctors/" + id, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setState({ id, data });
      })
      .catch((e) => {
        if (!controller.signal.aborted) setState({ id, error: e.message });
      });
    return () => controller.abort();
  }, [id, version]);
  return {
    doctor: state.id === id && state.data ? doctorView(state.data) : undefined,
    loading: state.id !== id,
    error: state.id === id ? state.error : undefined,
    retry: () => { setState({ id: "" }); setVersion((v) => v + 1); },
  };
}
