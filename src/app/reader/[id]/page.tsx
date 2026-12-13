import { notFound } from "next/navigation";
import { publishedIssue } from "@/lib/issue-queries";
import PdfReader from "./pdf-reader";
import { getProductCheckoutAccess } from "@/lib/authorization";
import { productCheckoutConfigured } from "@/lib/cashfree";
import { hasReaderAccess } from "@/lib/reader-access";
export const dynamic="force-dynamic";
export default async function IssueReader({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [issue, checkout] = await Promise.all([publishedIssue(id), getProductCheckoutAccess("issue")]);
  if (!issue) notFound();
  const hasAccess = issue.isPremium ? await hasReaderAccess(id) : false;
  return <PdfReader issue={issue} hasAccess={hasAccess} checkout={checkout} subscriptionEnabled={productCheckoutConfigured("plan")}/>;
}
