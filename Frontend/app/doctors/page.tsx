import { redirect } from "next/navigation";

export default async function DoctorsRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const params = await searchParams;
  const q = params?.q?.trim();
  redirect(q ? `/finddoctor?q=${encodeURIComponent(q)}` : "/finddoctor");
}
