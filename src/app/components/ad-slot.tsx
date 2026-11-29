type AdSlotProps = { className?: string };

export default function AdSlot({ className = "" }: AdSlotProps) {
  return <aside className={`ad-space ${className}`} aria-label="বিজ্ঞাপনের স্থান">
    <span>বিজ্ঞাপন</span>
    <p>আপনার ব্র্যান্ডের জন্য সংরক্ষিত স্থান</p>
    <small>এখানে বিজ্ঞাপন প্রদর্শিত হবে</small>
  </aside>;
}
