import { LoadingIndicator } from "@/app/components/loading-indicator";

export default function AccountLoading() {
  return <div className="panel" role="status"><LoadingIndicator label="অ্যাকাউন্টের তথ্য লোড হচ্ছে…" /></div>;
}
