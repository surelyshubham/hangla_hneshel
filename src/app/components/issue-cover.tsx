"use client";

import Image from "next/image";
import { useState } from "react";

export default function IssueCover({ id, title, hasCover }: { id: string; title: string; hasCover: boolean }) {
  const [failed, setFailed] = useState(false);
  if (!hasCover || failed) return <div className="issue-card-placeholder" aria-hidden="true">{title}</div>;
  return <Image className="issue-card-cover" src={`/api/issues/${id}/cover`} alt="" width={600} height={800}
    unoptimized onError={() => setFailed(true)} />;
}
