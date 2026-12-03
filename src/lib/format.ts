export const usd = (value: number | null | undefined, options: { sign?: boolean; decimals?: number } = {}) => {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  const decimals = options.decimals ?? 2;
  const formatted = Math.abs(value).toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  const prefix = value < 0 ? "−" : options.sign && value > 0 ? "+" : "";
  return `${prefix}$${formatted}`;
};

export const cryptoAmount = (value: string | number | null | undefined, asset?: string) => {
  if (value === null || value === undefined || value === "") return "—";
  const number = typeof value === "number" ? value : Number(value);
  if (Number.isNaN(number)) return "—";
  const decimals = number >= 1000 ? 2 : number >= 1 ? 4 : 8;
  return `${number.toLocaleString("en-US", { maximumFractionDigits: decimals })}${asset ? ` ${asset}` : ""}`;
};

export const price = (value: number | null | undefined) => {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  if (value >= 1000) return value.toLocaleString("en-US", { maximumFractionDigits: 2, minimumFractionDigits: 2 });
  if (value >= 1) return value.toLocaleString("en-US", { maximumFractionDigits: 4, minimumFractionDigits: 2 });
  return value.toLocaleString("en-US", { maximumFractionDigits: 6, minimumFractionDigits: 4 });
};

export const pct = (value: number | null | undefined, decimals = 2) => {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value).toFixed(decimals)}%`;
};

export const dateTime = (ms: number | null | undefined) =>
  ms ? new Date(ms).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";

export const dateOnly = (ms: number | null | undefined) =>
  ms ? new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—";

export const timeOnly = (ms: number | null | undefined) =>
  ms ? new Date(ms).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "—";

export function timeAgo(ms: number | null | undefined): string {
  if (!ms) return "—";
  const seconds = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (seconds < 10) return "just now";
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return `${days}d ago`;
}

export function countdown(ms: number, now = Date.now()): string {
  const remaining = Math.max(0, ms - now);
  const totalSeconds = Math.ceil(remaining / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export const shortAddress = (value: string | null | undefined, lead = 8, tail = 6) =>
  !value ? "—" : value.length <= lead + tail ? value : `${value.slice(0, lead)}…${value.slice(-tail)}`;

export const initials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
