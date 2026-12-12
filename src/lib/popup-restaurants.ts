import "server-only";
import { sql } from "drizzle-orm";
import { restaurants } from "@/db/schema";

export const restaurantDirectoryFields = {
  id: restaurants.id,
  name: restaurants.name,
  city: restaurants.city,
  neighborhood: restaurants.neighborhood,
  address: restaurants.address,
  description: restaurants.description,
  cuisine: restaurants.cuisine,
  facilities: restaurants.facilities,
  mapsUrl: restaurants.mapsUrl,
  minGuests: restaurants.minGuests,
  maxGuests: restaurants.maxGuests,
  priceUnit: restaurants.priceUnit,
  priceInPaisa: restaurants.priceInPaisa,
  priceDetails: restaurants.priceDetails,
  hasPhoto: sql<boolean>`${restaurants.photo} is not null`,
};
