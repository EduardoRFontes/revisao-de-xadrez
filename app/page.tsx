import { headers } from "next/headers";
import { App } from "@/components/App";
import type { Lang } from "@/lib/i18n";

// Language detection: Vercel's geolocation header tells the visitor's
// country — Brazil gets Portuguese, everywhere else English. Without the
// header (local dev, other hosts) the client falls back to
// navigator.language. A manual PT/EN choice saved in localStorage wins
// over both.
export default async function Page() {
  const country = (await headers()).get("x-vercel-ip-country");
  const initialLang: Lang | null = country ? (country === "BR" ? "pt" : "en") : null;
  return <App initialLang={initialLang} />;
}
