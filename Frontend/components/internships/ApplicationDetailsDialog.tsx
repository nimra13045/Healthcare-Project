"use client";
import { useEffect, useState } from 'react';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, Stack, Typography } from '@mui/material';
import { readApplicationDetails } from '@/lib/internships-api';
import { apiFetch } from '@/lib/auth-api';

type ApplicationDetails = { id: string; status: string; appliedAt: string; details: null | { name: string; email: string; phone: string; degree: string; university: string; semester: string; motivation: string | null; hasCv: boolean } };
export default function ApplicationDetailsDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const [data, setData] = useState<ApplicationDetails | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  const [cvRetry, setCvRetry] = useState(0);
  const [available, setAvailable] = useState<boolean | null>(null);
  const [downloadsReady, setDownloadsReady] = useState(false);
  const [cvPreviewUrl, setCvPreviewUrl] = useState<string | null>(null);
  const [cvLoading, setCvLoading] = useState(false);
  const [cvError, setCvError] = useState('');

  const handleSafeClose = () => {
    (document.activeElement as HTMLElement | null)?.blur();
    onClose();
  };

  useEffect(() => {
    const abort = new AbortController();
    readApplicationDetails<ApplicationDetails>(id, abort.signal)
      .then(value => {
        if (abort.signal.aborted) return;
        setAvailable(value.available);
        setDownloadsReady(value.available && value.downloadsReady);
        setData(value.available ? value.application : null);
      })
      .catch(e => { if (!abort.signal.aborted) setError(e instanceof Error ? e.message : 'Unable to load application.'); })
      .finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, [id, retry]);

  useEffect(() => {
    if (!downloadsReady || !data?.details?.hasCv) return;
    let active = true;
    let objectUrl: string | null = null;
    setCvLoading(true);
    setCvError('');
    setCvPreviewUrl(null);
    apiFetch(`/internships/applications/${id}/cv`)
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(
            response.status === 503
              ? 'CV preview service is temporarily unavailable (503). Please try again.'
              : 'CV preview is unavailable or access was denied.'
          );
        }
        const contentType = (response.headers.get('content-type') || '').toLowerCase();
        const blob = await response.blob();
        if (blob.size === 0) throw new Error('Empty CV response.');
        if (blob.size > 5 * 1024 * 1024) throw new Error('Unexpected CV size.');
        if (!contentType.includes('pdf') && !contentType.includes('octet-stream')) {
          throw new Error('CV file is not a PDF.');
        }
        const pdfBlob = new Blob([blob], { type: 'application/pdf' });
        objectUrl = URL.createObjectURL(pdfBlob);
        if (active) setCvPreviewUrl(objectUrl);
      })
      .catch((e) => {
        if (active) setCvError(e instanceof Error ? e.message : 'Unable to preview CV.');
      })
      .finally(() => {
        if (active) setCvLoading(false);
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id, downloadsReady, data?.details?.hasCv, cvRetry]);

  async function download() {
    if (!downloadsReady || !data?.details?.hasCv || busy) return;
    setBusy(true); setError('');
    try {
      const response = await apiFetch(`/internships/applications/${id}/cv`);
      if (!response.ok) throw new Error('CV download is unavailable or access was denied.');
      if (!response.headers.get('content-type')?.startsWith('application/pdf')) throw new Error('Unexpected download response.');
      const blob = await response.blob();
      if (blob.size > 5 * 1024 * 1024) throw new Error('Unexpected CV size.');
      const url = URL.createObjectURL(blob), link = document.createElement('a');
      link.href = url; link.download = 'application-cv.pdf'; document.body.appendChild(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to download CV.'); }
    finally { setBusy(false); }
  }
  return <Dialog open fullWidth maxWidth="md" onClose={handleSafeClose} slotProps={{ paper: { sx: { borderRadius: 4 } } }}>
    <DialogTitle sx={{ color: '#15384B', fontWeight: 800 }}>Application details &amp; CV preview</DialogTitle>
    <DialogContent><Stack spacing={2}>
      {loading && <LinearProgress />}
      {!loading && !error && available === false && <Alert severity="info">Application details are not enabled in this demo yet. Your existing application and status remain available in the dashboard.</Alert>}
      {error && <Alert severity="error" action={<Button onClick={() => { setLoading(true); setData(null); setError(''); setRetry(n => n + 1); }}>Retry</Button>}>{error}</Alert>}
      {data && <><Typography>Status: {data.status}</Typography><Typography variant="caption">Application {data.id} · {new Date(data.appliedAt).toLocaleDateString()}</Typography>
        {!data.details ? <Alert severity="info">No additional details or CV were collected for this application.</Alert> : <>
          {(['name', 'email', 'phone', 'degree', 'university', 'semester', 'motivation'] as const).map(key => <Typography key={key} sx={{ overflowWrap: 'break-word', whiteSpace: 'pre-wrap' }}><strong>{key[0].toUpperCase() + key.slice(1)}:</strong> {data.details![key] || 'Not provided'}</Typography>)}
          {data.details.hasCv && (downloadsReady ? (
            <Stack spacing={1.5} sx={{ mt: 1 }}>
              <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#15384B' }}>Uploaded CV (PDF Preview)</Typography>
                <Stack direction="row" spacing={1}>
                  {cvPreviewUrl && (
                    <Button size="small" variant="outlined" component="a" href={cvPreviewUrl} target="_blank" rel="noopener noreferrer">
                      Open in New Tab
                    </Button>
                  )}
                  <Button size="small" variant="outlined" disabled={busy} onClick={() => void download()}>
                    {busy ? 'Downloading…' : 'Download PDF'}
                  </Button>
                </Stack>
              </Stack>
              {cvLoading && <LinearProgress />}
              {cvError && (
                <Alert
                  severity="warning"
                  action={<Button size="small" onClick={() => setCvRetry(n => n + 1)}>Retry</Button>}
                >
                  {cvError}
                </Alert>
              )}
              {cvPreviewUrl && (
                <Box sx={{ border: '1px solid #CBD5E1', borderRadius: 2, overflow: 'hidden', bgcolor: '#F8FAFC' }}>
                  <iframe
                    src={cvPreviewUrl}
                    title="Student CV Preview"
                    style={{ width: '100%', height: 480, border: 'none', display: 'block' }}
                  />
                </Box>
              )}
            </Stack>
          ) : <Alert severity="info">Private CV downloads are not enabled yet.</Alert>)}
        </>}
      </>}
    </Stack></DialogContent>
    <DialogActions><Button onClick={handleSafeClose}>Close</Button></DialogActions>
  </Dialog>;
}