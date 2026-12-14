// Sample data for local development. Never run this on the server.
import "dotenv/config";
import { db } from "../src/lib/db";

const samples = [
  {
    slug: "ramadan-food-parcels",
    category: "FUQARA" as const,
    goalCents: 1000000,
    title: {
      en: "Ramadan food parcels",
      ur: "رمضان راشن پیکٹ",
      ar: "طرود رمضان الغذائية",
    },
    description: {
      en: "Sample campaign for local testing: food parcels for families during Ramadan.",
      ur: "مقامی جانچ کے لیے نمونہ مہم: رمضان میں خاندانوں کے لیے راشن۔",
      ar: "حملة تجريبية للاختبار المحلي: طرود غذائية للأسر في رمضان.",
    },
  },
  {
    slug: "orphan-education",
    category: "MASAKIN" as const,
    goalCents: 2500000,
    title: {
      en: "Education for orphans",
      ur: "یتیم بچوں کی تعلیم",
      ar: "تعليم الأيتام",
    },
    description: {
      en: "Sample campaign for local testing: school fees and supplies for children.",
      ur: "مقامی جانچ کے لیے نمونہ مہم: بچوں کی اسکول فیس اور سامان۔",
      ar: "حملة تجريبية للاختبار المحلي: رسوم ولوازم مدرسية للأطفال.",
    },
  },
  {
    slug: "emergency-relief",
    category: "MASAKIN" as const,
    goalCents: 1500000,
    title: {
      en: "Emergency relief",
      ur: "ہنگامی امداد",
      ar: "الإغاثة العاجلة",
    },
    description: {
      en: "Sample campaign for local testing: urgent help after floods and other disasters.",
      ur: "مقامی جانچ کے لیے نمونہ مہم: سیلاب اور دیگر آفات کے بعد فوری مدد۔",
      ar: "حملة تجريبية للاختبار المحلي: مساعدة عاجلة بعد الفيضانات والكوارث.",
    },
  },
];

async function main() {
  await db().setting.upsert({
    where: { key: "guestThresholdCents" },
    create: { key: "guestThresholdCents", value: 50_000 },
    update: {},
  });
  for (const campaign of samples) {
    await db().campaign.upsert({
      where: { slug: campaign.slug },
      update: campaign,
      create: { ...campaign, isActive: true },
    });
  }
  await db().$disconnect();
}

main();
