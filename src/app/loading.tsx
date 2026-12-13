import RouteLoading from "@/app/components/route-loading";
import SiteLogo from "@/app/components/site-logo";

export default function Loading() {
  return <>
    <header className="simple-brand-header"><div className="shell"><SiteLogo /></div></header>
    <main className="shell loading-shell"><RouteLoading label="পৃষ্ঠা লোড হচ্ছে…" /></main>
  </>;
}
