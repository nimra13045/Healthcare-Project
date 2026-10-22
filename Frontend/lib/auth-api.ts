export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL?.trim() ||
  (process.env.NODE_ENV === "development"
    ? "http://localhost:3001"
    : "https://healthcare-project-production-cace.up.railway.app")
).replace(/\/+$/, "");

export async function authFetch(url: string, options: RequestInit): Promise<Response> {
  if (typeof window !== "undefined" && new URL(url).origin === window.location.origin) {
    throw new Error("The API address points to the website. Set NEXT_PUBLIC_API_URL to the backend address (locally http://localhost:3001) and restart the frontend.");
  }
  let response: Response;
  try {
    response = await fetch(url, options);
  } catch {
    throw new Error("Cannot connect to the API. Start the backend and check NEXT_PUBLIC_API_URL (locally http://localhost:3001).");
  }
  if (response.status === 404 || !response.headers.get("content-type")?.includes("application/json")) {
    throw new Error("The authentication API was not found. Check the backend address and restart both servers. This is not a password error.");
  }
  return response;
}
