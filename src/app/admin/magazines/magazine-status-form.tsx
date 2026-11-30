"use client";

import { useActionState } from "react";
import { PendingLabel } from "@/app/components/loading-indicator";
import { changeMagazineStatus } from "../actions";

export default function MagazineStatusForm({ id, status }: { id: string; status: string }) {
  const [state, action, pending] = useActionState(changeMagazineStatus, { message: "" });
  return <form action={action}>
    <input type="hidden" name="id" value={id} />
    <input type="hidden" name="status" value={status === "published" ? "draft" : "published"} />
    <button className="btn light" disabled={pending}><PendingLabel pending={pending} label="পরিবর্তন হচ্ছে…">{status === "published" ? "খসড়া করুন" : "প্রকাশ করুন"}</PendingLabel></button>
    {state.message && <small role="status">{state.message}</small>}
  </form>;
}
