ALTER TABLE "categories" ADD COLUMN "parent_id" uuid;--> statement-breakpoint
ALTER TABLE "categories" ADD CONSTRAINT "categories_parent_id_categories_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "categories" ADD CONSTRAINT "categories_parent_not_self" CHECK ("categories"."parent_id" <> "categories"."id");
--> statement-breakpoint
INSERT INTO "categories" ("slug", "name") VALUES
  ('indian', 'ভারতীয় রান্না'),
  ('chinese-thai', 'চীনা ও থাই রান্না'),
  ('continental', 'কন্টিনেন্টাল রান্না'),
  ('japanese', 'জাপানি রান্না'),
  ('korean', 'কোরীয় রান্না'),
  ('italian', 'ইতালীয় রান্না'),
  ('tibetan', 'তিব্বতি রান্না'),
  ('tex-mex', 'টেক্স-মেক্স'),
  ('mediterranean', 'ভূমধ্যসাগরীয় রান্না'),
  ('exotic', 'ব্যতিক্রমী রান্না'),
  ('healthy-cooking', 'স্বাস্থ্যকর রান্না'),
  ('chefs-corner', 'শেফের আঙিনা'),
  ('hensheler-bhanumati', 'হেঁশেলের ভানুমতী'),
  ('baked-roasted-grilled', 'বেকড, রোস্টেড ও গ্রিলড'),
  ('biryani', 'বিরিয়ানি'),
  ('dessert', 'মিষ্টান্ন'),
  ('street-food', 'পথের খাবার'),
  ('mothers-kitchen', 'মায়ের হেঁশেল'),
  ('bengali-food', 'বাঙালি রান্না'),
  ('hangla-tv', 'হ্যাংলা টিভি'),
  ('team-hangla', 'টিম হ্যাংলা')
ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
INSERT INTO "categories" ("slug", "name", "parent_id")
SELECT child.slug, child.name, parent.id
FROM (VALUES
  ('indian', 'mughlai', 'মোগলাই'),
  ('indian', 'punjabi', 'পাঞ্জাবি'),
  ('indian', 'south-indian', 'দক্ষিণ ভারতীয়'),
  ('indian', 'gujarati', 'গুজরাটি'),
  ('indian', 'rajasthani', 'রাজস্থানি'),
  ('indian', 'maithili', 'মৈথিলি'),
  ('indian', 'marathi', 'মারাঠি'),
  ('indian', 'odia', 'ওড়িয়া'),
  ('indian', 'goan', 'গোয়ান'),
  ('indian', 'kashmiri', 'কাশ্মীরি'),
  ('indian', 'lucknowi', 'লখনউই'),
  ('mediterranean', 'lebanese', 'লেবাননি'),
  ('mediterranean', 'turkish', 'তুর্কি'),
  ('mediterranean', 'persian', 'পারস্যের রান্না'),
  ('exotic', 'tribal-cooking', 'আদিবাসী রান্না'),
  ('exotic', 'coastal-cooking', 'উপকূলীয় রান্না'),
  ('exotic', 'himalayan-cooking', 'হিমালয়ের রান্না'),
  ('healthy-cooking', 'oil-free', 'তেল ছাড়া রান্না'),
  ('healthy-cooking', 'soup', 'স্যুপ'),
  ('healthy-cooking', 'salad', 'সালাদ'),
  ('healthy-cooking', 'stew', 'স্টু'),
  ('healthy-cooking', 'protein-platter', 'প্রোটিনসমৃদ্ধ প্ল্যাটার'),
  ('healthy-cooking', 'high-fiber-food', 'আঁশসমৃদ্ধ খাবার'),
  ('mothers-kitchen', 'mothers-home-cooking', 'মায়ের হাতের রান্না'),
  ('mothers-kitchen', 'leftover-cooking', 'বাসি খাবার দিয়ে রান্না'),
  ('bengali-food', 'bengali-fish', 'মাছ'),
  ('bengali-food', 'bengali-meat', 'মাংস'),
  ('bengali-food', 'bengali-eggs', 'ডিম'),
  ('bengali-food', 'khichuri', 'খিচুড়ি'),
  ('bengali-food', 'bengali-dal', 'ডাল'),
  ('bengali-food', 'bengali-pickles-chutneys', 'আচার-চাটনি'),
  ('bengali-food', 'bengali-sweets', 'মিষ্টি'),
  ('bengali-food', 'bengali-vegetarian', 'নিরামিষ'),
  ('bengali-food', 'bengali-fried-food', 'ভাজাভুজি'),
  ('bengali-food', 'bengali-greens', 'শাক'),
  ('bengali-food', 'pithe-payesh', 'পিঠে-পায়েস'),
  ('bengali-food', 'bhog-recipes', 'ভোগের রান্না')
) AS child(parent_slug, slug, name)
JOIN "categories" AS parent ON parent.slug = child.parent_slug AND parent.parent_id IS NULL
ON CONFLICT ("slug") DO NOTHING;
