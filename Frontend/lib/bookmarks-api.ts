import { apiFetch, ApiError } from './auth-api';
export type SavedInternship = { id: string; createdAt: string; internship: { title: string; companyName: string; location: string } | null };
export type Bookmarks = { available: boolean; items: SavedInternship[] };
export async function getBookmarks(signal?: AbortSignal): Promise<Bookmarks> {
  let response: Response;
  try { response = await apiFetch('/student/bookmarks', { signal }); }
  catch (error) {
    // Older isolated backend has not loaded the new route yet. Never claim persistence.
    if (error instanceof ApiError && error.status === 404) return { available: false, items: [] };
    throw error;
  }
  const data = await response.json();
  if (typeof data?.available !== 'boolean' || !Array.isArray(data.items)) throw new Error('Invalid bookmarks response.');
  return data;
}
export async function setBookmark(id: string, saved: boolean): Promise<void> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw new Error('Invalid internship address.');
  const response = await apiFetch(`/student/bookmarks/${id}`, { method: saved ? 'PUT' : 'DELETE' });
  const receipt = await response.json();
  if (receipt?.id !== id || receipt.saved !== saved) throw new Error('Bookmark change could not be confirmed. Refresh before retrying.');
}
