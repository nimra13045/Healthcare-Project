"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  Fragment,
  type ReactNode,
} from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  Skeleton,
  Snackbar,
} from "@mui/material";
import { apiFetch } from "@/lib/auth-api";
import { useAuth } from "./AuthProvider";
import ProfileEditor, { type Account } from "./ProfileEditor";

export type Appointment = {
  id: string;
  status: string;
  appointmentDate: string;
  slotTime: string | null;
  videoCallUrl?: string | null;
  visitType?: "Physical" | "Online" | string;
  consultationType?: string;
  doctor: {
    id?: string;
    name: string | null;
    specialization: string | null;
    consultationFee?: number | null;
  } | null;
};
type Profile = Account & {
  appointments?: Appointment[];
  appointmentsError?: string;
};
const ProfileContext = createContext<Profile | null>(null);
const ActionsContext = createContext<{
  edit: () => void;
  refresh: () => Promise<void>;
}>({ edit: () => {}, refresh: async () => {} });
export function useAccountProfile() {
  const p = useContext(ProfileContext);
  if (!p) throw new Error("Account profile must be loaded.");
  return p;
}
export const useProfileActions = () => useContext(ActionsContext);
export default function AccountProfile({
  children,
}: {
  children: ReactNode;
}) {
  const { session } = useAuth();
  const [state, setState] = useState<{ profile?: Profile; error?: string }>({});
  const [retry, setRetry] = useState(0);
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const [revision, setRevision] = useState(0);
  async function load(signal?: AbortSignal) {
    if (!session) return;
    const profile: Profile = await (
      await apiFetch("/auth/me", { signal })
    ).json();
    if (profile.id !== session.userId || profile.role !== session.role)
      throw new Error("Your account changed. Please sign in again.");
    if (["patient", "student"].includes(session.role)) {
      try {
        profile.appointments = await (
          await apiFetch("/appointments/my-appointments", { signal })
        ).json();
      } catch (e) {
        if (signal?.aborted) return;
        profile.appointmentsError =
          e instanceof Error ? e.message : "Appointments could not be loaded.";
      }
    }
    if (!signal?.aborted) setState({ profile });
  }
  useEffect(() => {
    if (!session) return;
    const abort = new AbortController();
    void load(abort.signal).catch((e) => {
      if (!abort.signal.aborted) setState({ error: e.message });
    });
    return () => abort.abort();
    // Loading is tied to the verified session, not local profile edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, retry]);
  if (
    !state.profile ||
    state.profile.id !== session?.userId ||
    state.profile.role !== session?.role
  )
    return (
      <Box sx={{ p: 3, minHeight: "60vh" }}>
        {state.error ? (
          <Alert
            severity="error"
            action={
              <Button
                onClick={() => {
                  setState({});
                  setRetry((n) => n + 1);
                }}
              >
                Retry
              </Button>
            }
          >
            {state.error}
          </Alert>
        ) : (
          <>
            <Skeleton height={70} />
            <Skeleton variant="rounded" height={280} />
          </>
        )}
      </Box>
    );
  const profile = state.profile;
  return (
    <ProfileContext.Provider value={profile}>
      <ActionsContext.Provider
        value={{ edit: () => setOpen(true), refresh: () => load() }}
      >
        <Dialog
          open={open}
          fullWidth
          maxWidth={profile.role === "doctor" ? "md" : "sm"}
        >
          <DialogTitle>Edit my profile</DialogTitle>
          <DialogContent sx={{ pt: "12px !important" }}>
            {open && (
              <ProfileEditor
                key={profile.id}
                account={profile}
                onCancel={() => setOpen(false)}
                onSaved={(fresh) => {
                  setState({ profile: { ...profile, ...fresh } });
                  setOpen(false);
                  setSaved(true);
                  setRevision((n) => n + 1);
                }}
              />
            )}
          </DialogContent>
        </Dialog>
        <Fragment key={revision}>{children}</Fragment>
        <Snackbar
          open={saved}
          autoHideDuration={5000}
          onClose={() => setSaved(false)}
        >
          <Alert severity="success" onClose={() => setSaved(false)}>
            Profile saved and refreshed.
          </Alert>
        </Snackbar>
      </ActionsContext.Provider>
    </ProfileContext.Provider>
  );
}
