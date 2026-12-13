import Image from "next/image";
import { asc, eq } from "drizzle-orm";
import Link from "@/app/components/pending-link";
import { restaurants } from "@/db/schema";
import { requireReader } from "@/lib/authorization";
import { getDatabase } from "@/lib/database";
import { restaurantDirectoryFields } from "@/lib/popup-restaurants";
import { formatRestaurantRate } from "@/lib/popup-rules";
import { popupBookingNotice } from "@/lib/popup-data";

const number = new Intl.NumberFormat("bn-IN");

export default async function RestaurantDirectory() {
  const reader = await requireReader();
  const bookingNotice = popupBookingNotice(reader);
  const venues = await getDatabase().select(restaurantDirectoryFields).from(restaurants)
    .where(eq(restaurants.active, true)).orderBy(asc(restaurants.city), asc(restaurants.name));

  return (
    <>
      <h2 className="account-title">পপ-আপের রেস্তোরাঁ</h2>
      <p className="muted">রেস্তোরাঁ বেছে ব্যক্তিগত অনুষ্ঠানের সময়সূচি দেখুন।</p>
      {bookingNotice && <p className="notice">{bookingNotice}</p>}
      <Link className="text-link" href="/account/pop-ups">হ্যাংলা হেঁশেলের নির্ধারিত অনুষ্ঠান দেখুন →</Link>
      {venues.length ? (
        <div className="popup-grid">
          {venues.map(venue => (
            <article className="popup-card" key={venue.id}>
              {venue.hasPhoto && <Image src={`/api/restaurants/${venue.id}/photo`} width={640} height={360} alt="" unoptimized />}
              <div className="popup-card-copy">
                <h3><Link href={`/account/restaurants/${venue.id}`}>{venue.name}</Link></h3>
                <p>{[venue.neighborhood, venue.city].filter(Boolean).join(", ")}</p>
                {venue.cuisine && <p>{venue.cuisine}</p>}
                <p>{number.format(venue.minGuests)}–{number.format(venue.maxGuests)} জন</p>
                <p><strong>{formatRestaurantRate(venue.priceInPaisa, venue.priceUnit)}</strong></p>
                <Link className="text-link" href={`/account/restaurants/${venue.id}`}>বিবরণ ও সময়সূচি →</Link>
              </div>
            </article>
          ))}
        </div>
      ) : <p className="empty-state">এখনো কোনো রেস্তোরাঁ প্রকাশ করা হয়নি।</p>}
    </>
  );
}
