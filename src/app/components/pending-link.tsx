"use client";
import NextLink, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";
import { LoadingIndicator } from "./loading-indicator";

function LinkFeedback() {
  const {pending}=useLinkStatus();
  return pending ? <span className="navigation-loading"><LoadingIndicator compact label="পৃষ্ঠা লোড হচ্ছে…" /></span> : null;
}
export default function PendingLink({children, onNavigate, ...props}:ComponentProps<typeof NextLink>) {
  const pathname = usePathname();
  const plainCurrentPath = typeof props.href === "string" && props.href === pathname;
  return <NextLink {...props} onNavigate={event => {
    onNavigate?.(event);
    if (typeof props.href !== "string") return;
    const current = new URL(window.location.href);
    if (new URL(props.href, current).href === current.href) event.preventDefault();
  }}>{children}{!plainCurrentPath && <LinkFeedback />}</NextLink>;
}
