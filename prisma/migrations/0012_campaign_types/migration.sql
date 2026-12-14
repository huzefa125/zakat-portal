-- Kinds of campaign, managed by admins.
CREATE TABLE "CampaignType" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" JSONB NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CampaignType_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CampaignType_slug_key" ON "CampaignType"("slug");
CREATE INDEX "CampaignType_sortOrder_idx" ON "CampaignType"("sortOrder");

ALTER TABLE "Campaign" ADD COLUMN "typeId" TEXT;
CREATE INDEX "Campaign_typeId_idx" ON "Campaign"("typeId");
ALTER TABLE "Campaign" ADD CONSTRAINT "Campaign_typeId_fkey" FOREIGN KEY ("typeId") REFERENCES "CampaignType"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- A starting list; admins can rename, reorder, hide or delete these.
INSERT INTO "CampaignType" ("id", "slug", "name", "sortOrder", "updatedAt") VALUES
  ('ctype_help_a_child', 'help-a-child', '{"en":"Help a child","ur":"بچے کی مدد","ar":"ساعد طفلًا"}', 10, CURRENT_TIMESTAMP),
  ('ctype_orphan_care', 'orphan-care', '{"en":"Orphan care","ur":"یتیموں کی کفالت","ar":"كفالة الأيتام"}', 20, CURRENT_TIMESTAMP),
  ('ctype_education', 'education', '{"en":"Education","ur":"تعلیم","ar":"التعليم"}', 30, CURRENT_TIMESTAMP),
  ('ctype_health', 'health', '{"en":"Health and medical","ur":"صحت اور علاج","ar":"الصحة والعلاج"}', 40, CURRENT_TIMESTAMP),
  ('ctype_food_water', 'food-and-water', '{"en":"Food and water","ur":"خوراک اور پانی","ar":"الغذاء والماء"}', 50, CURRENT_TIMESTAMP),
  ('ctype_emergency', 'emergency-relief', '{"en":"Emergency relief","ur":"ہنگامی امداد","ar":"الإغاثة العاجلة"}', 60, CURRENT_TIMESTAMP),
  ('ctype_shelter', 'shelter', '{"en":"Shelter and housing","ur":"رہائش","ar":"المأوى والسكن"}', 70, CURRENT_TIMESTAMP),
  ('ctype_community', 'community', '{"en":"Community and mosques","ur":"کمیونٹی اور مساجد","ar":"المجتمع والمساجد"}', 80, CURRENT_TIMESTAMP);
