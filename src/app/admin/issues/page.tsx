import { requireRole } from "@/lib/authorization";
export default async function IssuesAdmin() {
  await requireRole(["administrator"]);
  return <><div className="panel-head"><div><h2>ম্যাগাজিনের সংখ্যা</h2><span className="muted">PDF, প্রিভিউ সীমা ও মূল্য পরিচালনা</span></div></div><div className="panel"><h2>সংখ্যা পরিচালনা</h2><p className="muted">PDF আপলোড ও সংখ্যা প্রকাশের সুবিধা পরবর্তী ধাপে চালু হবে।</p></div></>;
}
