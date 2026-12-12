"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { restaurants } from "@/db/schema";
import { prepareAdminImage } from "@/lib/admin-image";
import { requireRole } from "@/lib/authorization";
import { getDatabase } from "@/lib/database";
import { isPopupId } from "@/lib/popup-rules";
import { parseRupees } from "@/lib/price-rules";

function isMapsLink(value: string) {
  if (!value) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

export async function saveRestaurant(_previous: { message: string }, form: FormData) {
  await requireRole(["administrator"]);
  const input = (key: string) => String(form.get(key) ?? "").trim();
  const id = input("id");
  const priceUnit = input("priceUnit");
  const priceInPaisa = parseRupees(input("price"));
  const minGuests = Number(input("minGuests"));
  const maxGuests = Number(input("maxGuests"));
  const fields = {
    name: input("name"),
    city: input("city"),
    neighborhood: input("neighborhood"),
    address: input("address"),
    description: input("description"),
    cuisine: input("cuisine"),
    facilities: input("facilities"),
    mapsUrl: input("mapsUrl"),
    priceDetails: input("priceDetails"),
    contactName: input("contactName"),
    contactPhone: input("contactPhone"),
    contactEmail: input("contactEmail"),
  };
  const limits = [
    [fields.name, 180], [fields.city, 100], [fields.neighborhood, 100],
    [fields.address, 500], [fields.description, 2000], [fields.cuisine, 160],
    [fields.facilities, 1500], [fields.mapsUrl, 1000], [fields.priceDetails, 1000],
    [fields.contactName, 120], [fields.contactPhone, 40], [fields.contactEmail, 254],
  ] as const;

  if ((id && !isPopupId(id)) || !fields.name || !fields.city || !fields.address ||
      limits.some(([value, max]) => value.length > max) ||
      !Number.isInteger(minGuests) || !Number.isInteger(maxGuests) ||
      minGuests < 1 || maxGuests < minGuests || maxGuests > 10000 ||
      priceInPaisa === null || priceInPaisa < 1 ||
      (priceUnit !== "event" && priceUnit !== "guest")) {
    return { message: "রেস্তোরাঁর নাম, ঠিকানা, অতিথি ধারণক্ষমতা ও মূল্য যাচাই করুন।" };
  }
  if (!isMapsLink(fields.mapsUrl)) return { message: "ম্যাপের জন্য একটি বৈধ HTTPS লিংক দিন।" };
  if (fields.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.contactEmail)) {
    return { message: "যোগাযোগের ইমেল ঠিকানাটি যাচাই করুন।" };
  }

  const upload = form.get("photo");
  let photo: Buffer | undefined;
  if (upload instanceof File && upload.size) {
    try {
      photo = await prepareAdminImage(upload);
    } catch {
      return { message: "৭০০ KB-এর মধ্যে একটি বৈধ JPEG, PNG বা WebP ছবি দিন।" };
    }
  }

  const values = {
    ...fields,
    minGuests,
    maxGuests,
    priceInPaisa,
    priceUnit,
    active: form.get("active") === "on",
    updatedAt: new Date(),
    ...(photo ? { photo } : {}),
  } satisfies typeof restaurants.$inferInsert;
  try {
    const db = getDatabase();
    if (id) {
      const [saved] = await db.update(restaurants).set(values).where(eq(restaurants.id, id))
        .returning({ id: restaurants.id });
      if (!saved) return { message: "রেস্তোরাঁটি পাওয়া যায়নি।" };
      revalidatePath(`/account/restaurants/${id}`);
    } else {
      await db.insert(restaurants).values(values);
    }
    revalidatePath("/admin/restaurants");
    revalidatePath("/account/restaurants");
    revalidatePath("/account/pop-ups");
    return { message: "রেস্তোরাঁর তথ্য সংরক্ষণ হয়েছে।" };
  } catch {
    return { message: "রেস্তোরাঁর তথ্য সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।" };
  }
}
