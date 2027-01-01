import {
  type AnyPgColumn,
  bigint,
  boolean,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
  customType,
  check,
  uniqueIndex,
  primaryKey,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { authUser } from "./auth-schema";

export const userRole = pgEnum("user_role", ["subscriber", "editor", "administrator"]);
export const contentStatus = pgEnum("content_status", ["draft", "published", "archived"]);
const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() { return "bytea"; },
  toDriver(value) { return value; },
  fromDriver(value) { return value; },
});

export const advertisements = pgTable("advertisements", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: varchar("title", { length: 160 }).notNull(),
  destinationUrl: text("destination_url").notNull(),
  imageData: bytea("image_data").notNull(),
  active: boolean("active").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex("advertisements_one_active").on(table.active).where(sql`${table.active} = true`)]);

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  authUserId: text("auth_user_id").references(() => authUser.id),
  email: varchar("email", { length: 320 }).notNull().unique(),
  displayName: varchar("display_name", { length: 160 }).notNull(),
  role: userRole("role").notNull().default("subscriber"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [uniqueIndex("users_auth_user_id_unique").on(table.authUserId)]);

export const sitePages = pgTable("site_pages", {
  slug: varchar("slug", { length: 80 }).primaryKey(),
  title: varchar("title", { length: 160 }).notNull(),
  summary: varchar("summary", { length: 300 }).notNull(),
  body: text("body").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const magazines = pgTable("magazines", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: varchar("title", { length: 200 }).notNull(),
  slug: varchar("slug", { length: 220 }).notNull().unique(),
  description: text("description").notNull().default(""),
  coverImageUrl: text("cover_image_url"),
  status: contentStatus("status").notNull().default("draft"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const issues = pgTable("issues", {
  id: uuid("id").defaultRandom().primaryKey(),
  magazineId: uuid("magazine_id").notNull().references(() => magazines.id),
  title: varchar("title", { length: 200 }).notNull(),
  slug: varchar("slug", { length: 220 }).notNull().unique(),
  issueNumber: integer("issue_number").notNull(),
  pdfObjectKey: text("pdf_object_key"),
  pageCount: integer("page_count").notNull().default(0),
  previewPageCount: integer("preview_page_count").notNull().default(4),
  isPremium: boolean("is_premium").notNull().default(true),
  priceInPaisa: integer("price_in_paisa").notNull().default(0),
  status: contentStatus("status").notNull().default("draft"),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const issuePdfs = pgTable("issue_pdfs", {
  issueId: uuid("issue_id").primaryKey().references(() => issues.id, { onDelete: "cascade" }),
  data: bytea("data").notNull(),
});

export const homeIssueSections = pgTable("home_issue_sections", {
  kind: varchar("kind", { length: 12, enum: ["newest", "bestsellers"] }).primaryKey(),
  automatic: boolean("automatic").notNull().default(false),
}, table => [
  check("home_issue_section_kind", sql`${table.kind} IN ('newest', 'bestsellers')`),
  check("home_issue_section_automatic", sql`NOT ${table.automatic} OR ${table.kind} = 'newest'`),
]);

export const homeIssueSelections = pgTable("home_issue_selections", {
  section: varchar("section", { length: 12, enum: ["newest", "bestsellers"] })
    .notNull().references(() => homeIssueSections.kind, { onDelete: "cascade" }),
  issueId: uuid("issue_id").notNull().references(() => issues.id, { onDelete: "cascade" }),
  position: integer("position").notNull(),
}, table => [
  primaryKey({ columns: [table.section, table.issueId] }),
  uniqueIndex("home_issue_selections_section_position_unique").on(table.section, table.position),
]);
// These records are not created by checkout until verified provider integration is implemented.
export const issueEntitlements = pgTable("issue_entitlements", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().references(() => authUser.id, { onDelete: "cascade" }),
  issueId: uuid("issue_id").notNull().references(() => issues.id),
  grantedAt: timestamp("granted_at", { withTimezone: true }).notNull().defaultNow(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
}, table => [uniqueIndex("issue_entitlements_user_issue_unique").on(table.userId,table.issueId)]);

export const subscriptions = pgTable("subscriptions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().references(() => authUser.id, { onDelete: "cascade" }),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  sourceOrderId: uuid("source_order_id").unique().references((): AnyPgColumn => paymentOrders.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const subscriptionPlans = pgTable("subscription_plans", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: varchar("title", { length: 120 }).notNull(),
  format: varchar("format", { length: 8, enum: ["online", "print"] }).notNull().default("online"),
  durationMonths: integer("duration_months").notNull(),
  priceInPaisa: integer("price_in_paisa").notNull(),
  active: boolean("active").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const paymentOrders = pgTable("payment_orders", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").references(() => authUser.id),
  guestEmail: varchar("guest_email", { length: 254 }),
  kind: varchar("kind",{length:20}).notNull(),
  issueId: uuid("issue_id").references(() => issues.id),
  planId: uuid("plan_id").references(() => subscriptionPlans.id),
  title: varchar("title",{length:200}).notNull(),
  durationMonths: integer("duration_months"),
  environment: varchar("environment", { length: 12, enum: ["sandbox", "production"] }),
  amountPaisa: integer("amount_paisa").notNull(),
  status: varchar("status",{length:20}).notNull().default("pending"),
  paidAt: timestamp("paid_at",{withTimezone:true}),
  createdAt: timestamp("created_at",{withTimezone:true}).notNull().defaultNow(),
}, table => [
  check("payment_orders_has_owner", sql`${table.userId} is not null or (${table.kind} in ('issue', 'print_plan') and ${table.guestEmail} is not null)`),
  check("print_order_is_guest", sql`${table.kind} <> 'print_plan' or (${table.userId} is null and ${table.planId} is not null and ${table.durationMonths} is not null and ${table.durationMonths} = 12)`),
  index("payment_orders_guest_email_idx").on(table.guestEmail).where(sql`${table.userId} is null and ${table.status} = 'paid'`),
]);
export const printDeliveries = pgTable("print_deliveries", {
  orderId: uuid("order_id").primaryKey().references(() => paymentOrders.id, { onDelete: "cascade" }),
  recipient: varchar("recipient", { length: 120 }).notNull(),
  phone: varchar("phone", { length: 10 }).notNull(),
  address: varchar("address", { length: 300 }).notNull(),
  city: varchar("city", { length: 100 }).notNull(),
  state: varchar("state", { length: 100 }).notNull(),
  pin: varchar("pin", { length: 6 }).notNull(),
});
export const printDispatches = pgTable("print_dispatches", {
  id: uuid("id").defaultRandom().primaryKey(),
  orderId: uuid("order_id").notNull().references(() => printDeliveries.orderId, { onDelete: "cascade" }),
  issueTitle: varchar("issue_title", { length: 160 }).notNull(),
  tracking: varchar("tracking", { length: 100 }).notNull().default(""),
  dispatchedAt: timestamp("dispatched_at", { withTimezone: true }).notNull().defaultNow(),
  notifiedAt: timestamp("notified_at", { withTimezone: true }),
  lastAttemptAt: timestamp("last_attempt_at", { withTimezone: true }),
}, table => [uniqueIndex("print_dispatches_order_issue_key").on(table.orderId, sql`lower(${table.issueTitle})`)]);
export const issuePaymentReceipts = pgTable("issue_payment_receipts", {
  orderId: uuid("order_id").primaryKey().references(() => paymentOrders.id, { onDelete: "cascade" }),
  recipient: varchar("recipient", { length: 320 }).notNull(),
  guest: boolean("guest").notNull(),
  sandbox: boolean("sandbox").notNull(),
  lastAttemptAt: timestamp("last_attempt_at", { withTimezone: true }),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  providerId: text("provider_id"),
});
export const issueReleases = pgTable("issue_releases", {
  id: uuid("id").defaultRandom().primaryKey(),
  issueId: uuid("issue_id").notNull().references(() => issues.id, { onDelete: "cascade" }),
  pdfDigest: varchar("pdf_digest", { length: 64 }).notNull(),
  kind: varchar("kind", { length: 12, enum: ["first", "revision", "baseline"] }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [uniqueIndex("issue_releases_pdf_key").on(table.issueId, table.pdfDigest)]);

export const issueReleaseNotices = pgTable("issue_release_notices", {
  id: uuid("id").defaultRandom().primaryKey(),
  releaseId: uuid("release_id").notNull().references(() => issueReleases.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => authUser.id, { onDelete: "cascade" }),
  lastAttemptAt: timestamp("last_attempt_at", { withTimezone: true }),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  skippedAt: timestamp("skipped_at", { withTimezone: true }),
}, table => [uniqueIndex("issue_release_notices_reader_key").on(table.releaseId, table.userId)]);
export const issueCovers = pgTable("issue_covers", {
  issueId: uuid("issue_id").primaryKey().references(() => issues.id, { onDelete: "cascade" }),
  imageData: bytea("image_data").notNull(),
});
export const heroSlides = pgTable("hero_slides", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: varchar("title", { length: 160 }).notNull(),
  description: text("description").notNull().default(""),
  linkText: varchar("link_text", { length: 80 }).notNull().default(""),
  href: text("href").notNull().default(""),
  position: integer("position").notNull().default(0),
  active: boolean("active").notNull().default(false),
  imageData: bytea("image_data").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const pdfUploads = pgTable("pdf_uploads", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id),
  size: integer("size").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const pdfUploadChunks = pgTable("pdf_upload_chunks", {
  id: uuid("id").defaultRandom().primaryKey(),
  uploadId: uuid("upload_id").notNull().references(() => pdfUploads.id, { onDelete:"cascade" }),
  part: integer("part").notNull(),
  data: bytea("data").notNull(),
}, table=>[uniqueIndex("pdf_upload_part_unique").on(table.uploadId,table.part)]);

export const categories = pgTable("categories", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  slug: varchar("slug", { length: 200 }).notNull().unique(),
  parentId: uuid("parent_id").references((): AnyPgColumn => categories.id, { onDelete: "restrict" }),
}, table => [
  check("categories_parent_not_self", sql`${table.parentId} <> ${table.id}`),
]);

export const menuItems = pgTable("menu_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  label: varchar("label", { length: 120 }).notNull(),
  href: text("href").notNull(),
  parentId: uuid("parent_id"),
  position: integer("position").notNull().default(0),
});

export const contentImages = pgTable("content_images", {
  id: uuid("id").defaultRandom().primaryKey(),
  imageData: bytea("image_data").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const blogPosts = pgTable("blog_posts", {
  id: uuid("id").defaultRandom().primaryKey(),
  authorId: uuid("author_id").notNull().references(() => users.id),
  title: varchar("title", { length: 220 }).notNull(),
  slug: varchar("slug", { length: 240 }).notNull().unique(),
  excerpt: text("excerpt").notNull().default(""),
  body: text("body").notNull().default(""),
  bodyFormat: varchar("body_format", { length: 10 }).notNull().default("plain"),
  categoryId: uuid("category_id").references(() => categories.id, { onDelete: 'set null' }),
  status: contentStatus("status").notNull().default("draft"),
  plannedPublishOn: date("planned_publish_on"),
  scheduledPublishAt: timestamp("scheduled_publish_at", { withTimezone: true }),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [
  check("blog_posts_schedule_requires_draft", sql`${table.scheduledPublishAt} IS NULL OR ${table.status} = 'draft'`),
]);

export const homeStorySections = pgTable("home_story_sections", {
  id: uuid("id").defaultRandom().primaryKey(),
  kind: varchar("kind", { length: 10, enum: ["featured", "latest", "category"] }).notNull(),
  categoryId: uuid("category_id").references(() => categories.id, { onDelete: "cascade" }).unique(),
  position: integer("position").notNull(),
}, table => [
  check("home_story_section_kind", sql`(${table.kind} = 'category' AND ${table.categoryId} IS NOT NULL) OR
    (${table.kind} IN ('featured', 'latest') AND ${table.categoryId} IS NULL)`),
  uniqueIndex("home_story_sections_one_fixed_kind").on(table.kind).where(sql`${table.categoryId} IS NULL`),
]);

export const homeFeaturedStories = pgTable("home_featured_stories", {
  postId: uuid("post_id").primaryKey().references(() => blogPosts.id, { onDelete: "cascade" }),
  position: integer("position").notNull(),
});

export const restaurantPriceUnit = pgEnum("restaurant_price_unit", ["event", "guest"]);

export const restaurants = pgTable("restaurants", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 180 }).notNull(),
  city: varchar("city", { length: 100 }).notNull(),
  neighborhood: varchar("neighborhood", { length: 100 }).notNull().default(""),
  address: text("address").notNull(),
  description: text("description").notNull().default(""),
  cuisine: varchar("cuisine", { length: 160 }).notNull().default(""),
  facilities: text("facilities").notNull().default(""),
  mapsUrl: text("maps_url").notNull().default(""),
  minGuests: integer("min_guests").notNull().default(1),
  maxGuests: integer("max_guests").notNull(),
  priceUnit: restaurantPriceUnit("price_unit").notNull().default("event"),
  priceInPaisa: integer("price_in_paisa").notNull(),
  priceDetails: text("price_details").notNull().default(""),
  contactName: varchar("contact_name", { length: 120 }).notNull().default(""),
  contactPhone: varchar("contact_phone", { length: 40 }).notNull().default(""),
  contactEmail: varchar("contact_email", { length: 254 }).notNull().default(""),
  photo: bytea("photo"),
  active: boolean("active").notNull().default(false),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [
  check("restaurants_capacity_check", sql`${table.minGuests} > 0 AND ${table.maxGuests} >= ${table.minGuests}`),
  check("restaurants_price_check", sql`${table.priceInPaisa} > 0`),
]);

export const popupSlotKind = pgEnum("popup_slot_kind", ["private", "event"]);
export const popupBookingStatus = pgEnum("popup_booking_status", ["awaiting_deposit", "confirmed", "cancelled", "expired", "pending_approval", "declined"]);

export const popupSlots = pgTable("popup_slots", {
  id: uuid("id").defaultRandom().primaryKey(),
  restaurantId: uuid("restaurant_id").notNull().references(() => restaurants.id),
  kind: popupSlotKind("kind").notNull(),
  title: varchar("title", { length: 180 }).notNull(),
  description: text("description").notNull().default(""),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
  capacity: integer("capacity").notNull(),
  ticketPriceInPaisa: integer("ticket_price_in_paisa").notNull().default(0),
  depositInPaisa: integer("deposit_in_paisa").notNull().default(0),
  active: boolean("active").notNull().default(false),
}, table => [
  index("popup_slots_restaurant_starts_at_idx").on(table.restaurantId, table.startsAt),
  check("popup_slots_time_check", sql`${table.startsAt} < ${table.endsAt}`),
  check("popup_slots_capacity_check", sql`${table.capacity} > 0 AND (${table.kind} = 'event' OR ${table.capacity} = 1)`),
  check("popup_slots_price_check", sql`${table.ticketPriceInPaisa} >= 0 AND ${table.depositInPaisa} >= 0 AND (${table.kind} = 'private' OR ${table.depositInPaisa} <= ${table.ticketPriceInPaisa})`),
]);

export const popupBookings = pgTable("popup_bookings", {
  id: uuid("id").defaultRandom().primaryKey(),
  slotId: uuid("slot_id").notNull().references(() => popupSlots.id),
  userId: text("user_id").notNull().references(() => authUser.id),
  paymentOrderId: uuid("payment_order_id").references(() => paymentOrders.id),
  partySize: integer("party_size").notNull(),
  phone: varchar("phone", { length: 10 }).notNull(),
  purpose: varchar("purpose", { length: 140 }).notNull().default(""),
  requirements: text("requirements").notNull().default(""),
  totalInPaisa: bigint("total_in_paisa", { mode: "number" }).notNull(),
  depositInPaisa: integer("deposit_in_paisa").notNull().default(0),
  approvalRequired: boolean("approval_required").notNull().default(false),
  gatewayFeeInPaisa: integer("gateway_fee_in_paisa").notNull().default(0),
  reviewedBy: uuid("reviewed_by").references(() => users.id),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  reviewReason: text("review_reason").notNull().default(""),
  status: popupBookingStatus("status").notNull(),
  holdUntil: timestamp("hold_until", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [
  index("popup_bookings_user_created_idx").on(table.userId, table.createdAt),
  index("popup_bookings_slot_status_idx").on(table.slotId, table.status),
  uniqueIndex("popup_bookings_payment_order_unique").on(table.paymentOrderId),
  check("popup_bookings_party_price_check", sql`${table.partySize} > 0 AND ${table.totalInPaisa} >= ${table.depositInPaisa} AND ${table.depositInPaisa} >= 0`),
  check("popup_bookings_deposit_hold_check", sql`${table.status} <> 'awaiting_deposit' OR (${table.holdUntil} IS NOT NULL AND ${table.depositInPaisa} > 0)`),
]);

export const popupReplacements = pgTable("popup_replacements", {
  id: uuid("id").defaultRandom().primaryKey(),
  bookingId: uuid("booking_id").notNull().references(() => popupBookings.id),
  originalSlotId: uuid("original_slot_id").notNull().references(() => popupSlots.id),
  slotId: uuid("slot_id").notNull().references(() => popupSlots.id),
  partySize: integer("party_size").notNull(),
  phone: varchar("phone", { length: 10 }).notNull(),
  purpose: varchar("purpose", { length: 140 }).notNull().default(""),
  requirements: text("requirements").notNull().default(""),
  totalInPaisa: bigint("total_in_paisa", { mode: "number" }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("pending"),
  reviewedBy: uuid("reviewed_by").references(() => users.id),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  reviewReason: text("review_reason").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [uniqueIndex("popup_replacements_one_pending").on(table.bookingId).where(sql`${table.status} = 'pending'`)]);

export const popupRefunds = pgTable("popup_refunds", {
  id: uuid("id").defaultRandom().primaryKey(),
  bookingId: uuid("booking_id").notNull().references(() => popupBookings.id),
  paymentOrderId: uuid("payment_order_id").notNull().unique().references(() => paymentOrders.id),
  amountPaisa: integer("amount_paisa").notNull(),
  reason: varchar("reason", { length: 60 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("queued"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [check("popup_refund_positive", sql`${table.amountPaisa} > 0`)]);

export const popupNotices = pgTable("popup_notices", {
  key: varchar("key", { length: 100 }).primaryKey(),
  bookingId: uuid("booking_id").notNull().references(() => popupBookings.id),
  kind: varchar("kind", { length: 30 }).notNull(),
  recipient: text("recipient").notNull(),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  attempts: integer("attempts").notNull().default(0),
  lastAttemptAt: timestamp("last_attempt_at", { withTimezone: true }),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  providerId: text("provider_id"),
});
