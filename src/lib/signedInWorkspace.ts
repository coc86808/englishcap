import type { Lang } from "@/lib/i18n";

export type GreetingKey =
  | "wsGreetingMorning"
  | "wsGreetingAfternoon"
  | "wsGreetingEvening";

export function getFirstName(fullName?: string | null): string {
  const cleaned = (fullName || "").trim();
  if (!cleaned) return "Student";
  return cleaned.split(/\s+/)[0] || "Student";
}

export function getTimeGreetingKey(hour: number): GreetingKey {
  const h = Number.isFinite(hour) ? ((hour % 24) + 24) % 24 : 10;
  if (h >= 5 && h < 12) return "wsGreetingMorning";
  if (h >= 12 && h < 17) return "wsGreetingAfternoon";
  return "wsGreetingEvening";
}

export function formatAcademicLine(profile?: {
  college?: string;
  hscBatch?: string;
  group?: string;
} | null): string {
  if (!profile) return "";
  const parts = [profile.college, profile.hscBatch, profile.group]
    .map((p) => (p || "").trim())
    .filter(Boolean);
  return parts.join(" · ");
}

export function formatOrderStatusMeta(status: string): {
  label: string;
  tone: "amber" | "green" | "blue" | "danger" | "neutral";
} {
  switch (String(status || "").toUpperCase()) {
    case "PENDING":
      return { label: "Pending", tone: "amber" };
    case "PAYMENT_VERIFIED":
      return { label: "Payment Verified", tone: "blue" };
    case "PRINTING":
      return { label: "Printing", tone: "blue" };
    case "SHIPPED":
      return { label: "Shipped", tone: "green" };
    case "DELIVERED":
      return { label: "Delivered", tone: "green" };
    case "CANCELLED":
      return { label: "Cancelled", tone: "danger" };
    default:
      return { label: status || "Processing", tone: "neutral" };
  }
}

export function formatShortRelativeDate(iso: string, lang: Lang = "en"): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return "";
  const diffMs = Date.now() - ts;
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 2) return lang === "bn" ? "এইমাত্র" : "Just now";
  if (diffMins < 60) return lang === "bn" ? `${diffMins} মি. আগে` : `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return lang === "bn" ? `${diffHours} ঘ. আগে` : `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return lang === "bn" ? `${diffDays} দিন আগে` : `${diffDays}d ago`;
  return new Date(ts).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", {
    day: "numeric",
    month: "short",
  });
}
