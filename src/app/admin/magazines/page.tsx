import { desc } from "drizzle-orm";
import { magazines } from "@/db/schema";
import { getDatabase } from "@/lib/database";
import ContentForm, { MagazineDetailsForm } from "../content-form";
import { requireRole } from "@/lib/authorization";
import MagazineStatusForm from "./magazine-status-form";

export const dynamic = "force-dynamic";
export default async function MagazinesAdmin() {
  await requireRole(["administrator"]);
  const items = await getDatabase().select().from(magazines).orderBy(desc(magazines.createdAt));
  return <><h2>ম্যাগাজিন</h2>
    <div className="panel table-scroll"><table className="table" aria-label="ম্যাগাজিন পরিচালনা">
      <thead><tr><th scope="col">ম্যাগাজিন</th><th scope="col">অবস্থা</th><th scope="col">পদক্ষেপ</th></tr></thead>
      <tbody>{items.map(item => <tr key={item.id}><th scope="row">{item.title}</th><td>{item.status === "published" ? "প্রকাশিত" : "খসড়া"}</td>
        <td><details><summary className="text-link">তথ্য সম্পাদনা</summary><MagazineDetailsForm magazine={item} /></details>
          <MagazineStatusForm id={item.id} status={item.status} /></td></tr>)}</tbody>
    </table>{!items.length && <p>এখনো ম্যাগাজিন যোগ করা হয়নি।</p>}</div>
    <details className="panel"><summary>নতুন ম্যাগাজিন যোগ করুন</summary><ContentForm type="magazine" /></details>
  </>;
}
