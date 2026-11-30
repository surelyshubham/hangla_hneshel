import type { ReactNode } from "react";

export function LoadingIndicator({ label = "লোড হচ্ছে…", compact = false }: { label?: string; compact?: boolean }) {
  return <span className={`loading-indicator${compact ? " is-compact" : ""}`}><progress className="loading-spinner" aria-label={label} /><span>{label}</span></span>;
}
export function PendingLabel({ pending, label = "অপেক্ষা করুন…", children }: { pending: boolean; label?: string; children: ReactNode }) {
  return pending ? <LoadingIndicator compact label={label} /> : children;
}
