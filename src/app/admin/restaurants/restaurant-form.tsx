"use client";

import { useActionState, useId } from "react";
import { PendingLabel } from "@/app/components/loading-indicator";
import type { restaurants } from "@/db/schema";
import { saveRestaurant } from "./actions";

type Restaurant = Omit<typeof restaurants.$inferSelect, "photo" | "updatedAt">;

export default function RestaurantForm({ restaurant }: { restaurant?: Restaurant }) {
  const [state, action, pending] = useActionState(saveRestaurant, { message: "" });
  const photoHelp = useId();
  return (
    <form action={action} className="content-form popup-form">
      {restaurant && <input name="id" type="hidden" value={restaurant.id} />}
      <fieldset disabled={pending}>
        <legend>রেস্তোরাঁর বিবরণ</legend>
        <label>নাম<input name="name" required maxLength={180} defaultValue={restaurant?.name} /></label>
        <div className="popup-fields">
          <label>শহর<input name="city" required maxLength={100} defaultValue={restaurant?.city} /></label>
          <label>এলাকা<input name="neighborhood" maxLength={100} defaultValue={restaurant?.neighborhood} /></label>
        </div>
        <label>সম্পূর্ণ ঠিকানা<textarea name="address" required maxLength={500} defaultValue={restaurant?.address} /></label>
        <label>ম্যাপের লিংক<input name="mapsUrl" type="url" maxLength={1000} defaultValue={restaurant?.mapsUrl} /></label>
        <label>খাবারের ধরন<input name="cuisine" maxLength={160} defaultValue={restaurant?.cuisine} /></label>
        <label>বিবরণ<textarea name="description" maxLength={2000} defaultValue={restaurant?.description} /></label>
        <label>সুবিধা ও রান্নাঘরের তথ্য<textarea name="facilities" maxLength={1500} defaultValue={restaurant?.facilities} /></label>
        <div className="popup-fields">
          <label>সর্বনিম্ন অতিথি<input name="minGuests" type="number" required min={1} max={10000} defaultValue={restaurant?.minGuests ?? 1} /></label>
          <label>সর্বোচ্চ অতিথি<input name="maxGuests" type="number" required min={1} max={10000} defaultValue={restaurant?.maxGuests} /></label>
        </div>
        <label>{restaurant ? "নতুন ছবি (ঐচ্ছিক)" : "রেস্তোরাঁর ছবি"}
          <input name="photo" type="file" accept="image/jpeg,image/png,image/webp" aria-describedby={photoHelp} />
        </label>
        <small id={photoHelp}>JPEG, PNG বা WebP, সর্বোচ্চ ৭০০ KB।</small>
      </fieldset>
      <fieldset disabled={pending}>
        <legend>ব্যক্তিগত পপ-আপের মূল্য</legend>
        <div className="popup-fields">
          <label>মূল্যের ধরন<select name="priceUnit" defaultValue={restaurant?.priceUnit ?? "event"}>
            <option value="event">প্রতি অনুষ্ঠান</option><option value="guest">প্রতি অতিথি</option>
          </select></label>
          <label>মূল্য (₹)<input name="price" type="number" required min="0.01" step="0.01" max="9999999.99" defaultValue={restaurant ? (restaurant.priceInPaisa / 100).toFixed(2) : undefined} /></label>
        </div>
        <label>মূল্যের মধ্যে যা অন্তর্ভুক্ত<textarea name="priceDetails" maxLength={1000} defaultValue={restaurant?.priceDetails} /></label>
      </fieldset>
      <fieldset disabled={pending}>
        <legend>অ্যাডমিনের জন্য যোগাযোগের তথ্য</legend>
        <label>যোগাযোগের ব্যক্তির নাম<input name="contactName" maxLength={120} defaultValue={restaurant?.contactName} /></label>
        <div className="popup-fields">
          <label>ফোন<input name="contactPhone" type="tel" maxLength={40} defaultValue={restaurant?.contactPhone} /></label>
          <label>ইমেল<input name="contactEmail" type="email" maxLength={254} defaultValue={restaurant?.contactEmail} /></label>
        </div>
      </fieldset>
      <label className="popup-check"><input name="active" type="checkbox" defaultChecked={restaurant?.active} /> রেস্তোরাঁটি পাঠকদের দেখান</label>
      <button className="btn dark" disabled={pending}><PendingLabel pending={pending} label="সংরক্ষণ হচ্ছে…">রেস্তোরাঁ সংরক্ষণ</PendingLabel></button>
      {state.message && <p role="status">{state.message}</p>}
    </form>
  );
}
