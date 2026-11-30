"use client";
import NextLink, { useLinkStatus } from "next/link";
import type { ComponentProps } from "react";
import { LoadingIndicator } from "./loading-indicator";

function LinkFeedback() {
  const {pending}=useLinkStatus();
  return pending ? <span className="navigation-loading"><LoadingIndicator compact label="পৃষ্ঠা লোড হচ্ছে…" /></span> : null;
}
export default function PendingLink({children,...props}:ComponentProps<typeof NextLink>) {
  return <NextLink {...props}>{children}<LinkFeedback /></NextLink>;
}
