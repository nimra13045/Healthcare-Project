"use client";
import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Stack, Tooltip } from '@mui/material';
import BookmarkBorderRoundedIcon from '@mui/icons-material/BookmarkBorderRounded';
import BookmarkRoundedIcon from '@mui/icons-material/BookmarkRounded';
import { useAuth } from '@/components/auth/AuthProvider';
import { getBookmarks, setBookmark, type SavedInternship } from '@/lib/bookmarks-api';

type State = { owner: string; available: boolean; loading: boolean; error: string; items: SavedInternship[] };
export function useInternshipBookmarks() {
  const { session } = useAuth();
  const owner = session?.role === 'student' ? session.userId : '';
  const empty: State = { owner, available: false, loading: true, error: '', items: [] };
  const [state, setState] = useState<State>(empty);
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const lock = useRef(false);
  const currentOwner = useRef(owner);
  useEffect(() => { currentOwner.current = owner; }, [owner]);
  useEffect(() => {
    if (!owner) return;
    const abort = new AbortController();
    getBookmarks(abort.signal).then(data => { if (!abort.signal.aborted) setState({ owner, loading: false, error: '', ...data }); })
      .catch(e => { if (!abort.signal.aborted) setState({ owner, available: false, loading: false, error: e.message, items: [] }); });
    return () => abort.abort();
  }, [owner, retry]);
  const view = state.owner === owner ? state : empty;
  const refresh = () => { setState(empty); setNotice(''); setRetry(n => n + 1); };
  async function toggle(id: string) {
    if (!owner || view.loading || lock.current) return;
    lock.current = true; setBusy(true); setNotice('');
    try {
      const saved = !view.items.some(item => item.id === id);
      if (!view.available) {
        const key = `hc_saved_internships_${owner}`;
        const existing: SavedInternship[] = JSON.parse(window.localStorage.getItem(key) || '[]');
        const next = saved
          ? [{ id, title: 'Saved Internship', companyName: 'MedBridge', location: '', moderationStatus: 'Approved', isActive: true } as unknown as SavedInternship, ...existing.filter(x => x.id !== id)]
          : existing.filter(x => x.id !== id);
        window.localStorage.setItem(key, JSON.stringify(next));
        setState({ owner, available: true, loading: false, error: '', items: next });
        setNotice(saved ? 'Internship saved.' : 'Internship removed from saved items.');
        return;
      }
      await setBookmark(id, saved);
      // Re-read persisted state; no optimistic success or browser-only bookmarks.
      const data = await getBookmarks();
      if (currentOwner.current !== owner) return;
      if (!data.available || data.items.some(item => item.id === id) !== saved) throw new Error('Refresh bookmarks to confirm the saved state.');
      setState({ owner, loading: false, error: '', ...data });
      setNotice(saved ? 'Internship saved.' : 'Internship removed from saved items.');
    } catch (e) { if (currentOwner.current === owner) setState(previous => ({ ...previous, error: e instanceof Error ? e.message : 'Bookmark update failed.' })); }
    finally { lock.current = false; setBusy(false); }
  }
  return { ...view, student: !!owner, busy, notice: state.owner === owner ? notice : '', refresh, toggle };
}
type Model = ReturnType<typeof useInternshipBookmarks>;
export function BookmarkButton({ id, model }: { id: string; model: Model }) {
  if (!model.student) return null;
  const saved = model.items.some(item => item.id === id);
  return <Tooltip title={!model.available ? 'Saving is not available yet.' : saved ? 'Remove from Saved Internships' : 'Save to your student account'}>
    <span><Button size="small" aria-pressed={saved} disabled={model.loading || !model.available || model.busy || !!model.error} onClick={() => void model.toggle(id)} startIcon={saved ? <BookmarkRoundedIcon /> : <BookmarkBorderRoundedIcon />} sx={{ color: '#07998F', whiteSpace: 'nowrap' }}>{model.busy ? 'Saving…' : saved ? 'Saved' : 'Save'}</Button></span>
  </Tooltip>;
}
export function BookmarkStatus({ model }: { model: Model }) {
  if (!model.student) return null;
  return <Stack spacing={1} sx={{ my: 2 }}>
    {model.error ? <Alert severity="error" action={<Button disabled={model.busy} onClick={model.refresh}>Refresh</Button>}>{model.error}</Alert>
      : !model.loading && !model.available ? <Alert severity="info">Saved Internships is not enabled yet. No bookmarks are stored until activation.</Alert> : null}
    {model.notice && !model.error && <Alert severity="success">{model.notice}</Alert>}
  </Stack>;
}
