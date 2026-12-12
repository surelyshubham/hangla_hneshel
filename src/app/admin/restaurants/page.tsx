import Image from "next/image";
import { asc } from "drizzle-orm";
import Link from "@/app/components/pending-link";
import { restaurants } from "@/db/schema";
import { requireRole } from "@/lib/authorization";
import { getDatabase } from "@/lib/database";
import { restaurantDirectoryFields } from "@/lib/popup-restaurants";
import { formatRestaurantRate } from "@/lib/popup-rules";
import RestaurantForm from "./restaurant-form";

export default async function RestaurantsAdmin() {
  await requireRole(["administrator"]);
  const venues = await getDatabase().select({
    ...restaurantDirectoryFields,
    contactName: restaurants.contactName,
    contactPhone: restaurants.contactPhone,
    contactEmail: restaurants.contactEmail,
    active: restaurants.active,
  }).from(restaurants).orderBy(asc(restaurants.name));

  return (
    <>
      <div className="panel-head">
        <h2>রেস্তোরাঁ পরিচালনা</h2>
        <Link className="text-link" href="/admin/pop-ups">ক্যালেন্ডার ও বুকিং →</Link>
      </div>
      <details className="panel popup-editor" open={venues.length === 0}>
        <summary>নতুন রেস্তোরাঁ যোগ করুন</summary>
        <RestaurantForm />
      </details>
      {venues.map(venue => (
        <details className="panel popup-editor" key={venue.id}>
          <summary>
            {venue.name} · {venue.city} · {formatRestaurantRate(venue.priceInPaisa, venue.priceUnit)}
            {venue.active ? "" : " · খসড়া"}
          </summary>
          {venue.hasPhoto && <Image className="popup-venue-photo" src={`/api/restaurants/${venue.id}/photo?admin=1`} width={480} height={300} alt={venue.name} unoptimized />}
          <RestaurantForm restaurant={venue} />
        </details>
      ))}
    </>
  );
}
