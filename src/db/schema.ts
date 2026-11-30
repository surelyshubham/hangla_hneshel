import {
  boolean,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
  customType,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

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
  email: varchar("email", { length: 320 }).notNull().unique(),
  displayName: varchar("display_name", { length: 160 }).notNull(),
  role: userRole("role").notNull().default("subscriber"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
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
});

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
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
