import { notFound } from "next/navigation";
import { publishedIssue } from "@/lib/issue-queries";
import PdfReader from "./pdf-reader";
export const dynamic="force-dynamic";
export default async function IssueReader({params}:{params:Promise<{id:string}>}){const {id}=await params;const issue=await publishedIssue(id);if(!issue || !issue.pageCount) notFound();return <PdfReader issue={issue}/>;}
