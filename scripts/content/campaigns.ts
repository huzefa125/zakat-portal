/**
 * Campaign text in English, Urdu and Arabic, with a zakat category, campaign
 * type, photo and goal. Used by campaign-content.ts (rewrites existing
 * campaigns) and seed-campaigns.ts (creates example campaigns).
 */

export type Text = { en: string; ur: string; ar: string };
export type Content = {
  title: Text;
  story: Text;
  category: string;
  /** CampaignType slug, for organizations' campaigns. */
  type: string | null;
  image: string;
  goalCents: number;
};

const water = (place: Text): Content => ({
  title: {
    en: `Clean water wells for ${place.en}`,
    ur: `${place.ur} کے لیے صاف پانی کے کنویں`,
    ar: `آبار مياه نظيفة في ${place.ar}`,
  },
  story: {
    en: `Families in ${place.en} walk up to two hours a day to fetch water from an open pond, and children fall ill from what they drink. This campaign drills three deep wells with hand pumps, each serving about 120 families.\n\nEvery well is tested before it opens, and a local committee is trained to keep it working. Your Zakat pays for drilling, the pump, a concrete platform and the first year of repairs.\n\n$50 gives one family clean water for a year. $500 pays for a pump. $2,700 pays for a whole well.`,
    ur: `${place.ur} کے خاندان روزانہ دو گھنٹے تک پیدل چل کر کھلے تالاب سے پانی لاتے ہیں، اور بچے یہی پانی پی کر بیمار ہو جاتے ہیں۔ اس مہم سے ہینڈ پمپ والے تین گہرے کنویں کھودے جائیں گے، ہر کنواں تقریباً 120 خاندانوں کے کام آئے گا۔\n\nہر کنویں کا پانی کھلنے سے پہلے جانچا جاتا ہے، اور ایک مقامی کمیٹی کو اس کی دیکھ بھال سکھائی جاتی ہے۔ آپ کی زکوٰۃ سے کھدائی، پمپ، پختہ چبوترہ اور پہلے سال کی مرمت ہوگی۔\n\n50 ڈالر ایک خاندان کو سال بھر صاف پانی دیتے ہیں۔ 500 ڈالر سے ایک پمپ اور 2,700 ڈالر سے پورا کنواں بنتا ہے۔`,
    ar: `تمشي الأسر في ${place.ar} حتى ساعتين يوميًا لجلب الماء من بركة مكشوفة، ويمرض الأطفال مما يشربون. تحفر هذه الحملة ثلاث آبار عميقة بمضخات يدوية، تخدم كل بئر نحو 120 أسرة.\n\nتُفحص مياه كل بئر قبل افتتاحها، وتُدرَّب لجنة محلية على صيانتها. تغطي زكاتك الحفر والمضخة والقاعدة الإسمنتية وإصلاحات السنة الأولى.\n\n50 دولارًا توفر الماء النظيف لأسرة لمدة عام، و500 دولار ثمن مضخة، و2,700 دولار تكلفة بئر كاملة.`,
  },
  category: "FUQARA",
  type: "food-and-water",
  image: "/images/kids-play.jpg",
  goalCents: 800_000,
});

const places: Text[] = [
  { en: "Tharparkar villages", ur: "تھرپارکر کے دیہات", ar: "قرى ثارباركار" },
  { en: "Sylhet villages", ur: "سلہٹ کے دیہات", ar: "قرى سيلهيت" },
  { en: "Turkana villages", ur: "ترکانہ کے دیہات", ar: "قرى توركانا" },
  { en: "Zinder villages", ur: "زِنڈر کے دیہات", ar: "قرى زيندر" },
];

/** Matched in order: the first pattern the slug fits wins. */
export const library: { match: RegExp; content: (n: number) => Content }[] = [
  {
    match: /^ramadan-food-parcels/,
    content: () => ({
      title: {
        en: "Ramadan food parcels",
        ur: "رمضان راشن پیکٹ",
        ar: "طرود رمضان الغذائية",
      },
      story: {
        en: "For many families, Ramadan means fasting all day and still not knowing what will be on the table at iftar. Each food parcel holds rice, flour, lentils, oil, sugar, dates and tea: enough for a family of five for the whole month.\n\nParcels are packed with local suppliers and handed out before the first fast, to widows, the elderly, and families where no one has steady work. Every family is visited first, so your Zakat reaches people who are entitled to it.\n\n$60 feeds one family for the month. $300 feeds five families.",
        ur: "بہت سے خاندانوں کے لیے رمضان کا مطلب ہے سارا دن روزہ اور پھر بھی یہ معلوم نہیں کہ افطار میں کیا ہوگا۔ ہر راشن پیکٹ میں چاول، آٹا، دال، تیل، چینی، کھجوریں اور چائے ہوتی ہے: پانچ افراد کے خاندان کے لیے پورے مہینے کا کھانا۔\n\nپیکٹ مقامی دکانداروں کے ساتھ تیار کیے جاتے ہیں اور پہلے روزے سے پہلے بیواؤں، بزرگوں اور بے روزگار خاندانوں میں تقسیم ہوتے ہیں۔ ہر خاندان سے پہلے ملاقات کی جاتی ہے تاکہ آپ کی زکوٰۃ مستحق تک پہنچے۔\n\n60 ڈالر ایک خاندان کو مہینے بھر کا کھانا دیتے ہیں، 300 ڈالر پانچ خاندانوں کو۔",
        ar: "يعني رمضان لكثير من الأسر صيام النهار كله دون معرفة ما سيكون على مائدة الإفطار. يحتوي كل طرد على الأرز والدقيق والعدس والزيت والسكر والتمر والشاي، ويكفي أسرة من خمسة أفراد طوال الشهر.\n\nتُجهَّز الطرود مع موردين محليين وتوزَّع قبل أول يوم صيام على الأرامل وكبار السن والأسر التي لا عائل لها بعمل ثابت. تُزار كل أسرة أولًا لتصل زكاتك إلى مستحقيها.\n\n60 دولارًا تطعم أسرة طوال الشهر، و300 دولار تطعم خمس أسر.",
      },
      category: "FUQARA",
      type: null,
      image: "/images/meal.jpg",
      goalCents: 1_000_000,
    }),
  },
  {
    match: /^orphan-education/,
    content: () => ({
      title: {
        en: "School for orphans",
        ur: "یتیم بچوں کی تعلیم",
        ar: "تعليم الأيتام",
      },
      story: {
        en: "When a child loses a parent, school is often the first thing to go: fees, uniforms and books become impossible, and many children are sent out to work instead.\n\nThis campaign keeps orphaned children in class for a full school year. Your Zakat pays school fees, two uniforms, shoes, a bag and books, plus a hot meal on school days. A caseworker checks attendance each term and stays in touch with the child's guardian.\n\n$40 pays for a child's books and bag. $300 keeps one child in school for a whole year.",
        ur: "جب کسی بچے کے والدین میں سے کوئی دنیا سے چلا جائے تو اکثر سب سے پہلے اسکول چھوٹتا ہے: فیس، یونیفارم اور کتابیں ناممکن ہو جاتی ہیں اور بہت سے بچوں کو کام پر بھیج دیا جاتا ہے۔\n\nیہ مہم یتیم بچوں کو پورے تعلیمی سال اسکول میں رکھتی ہے۔ آپ کی زکوٰۃ سے فیس، دو یونیفارم، جوتے، بستہ اور کتابیں، اور اسکول کے دنوں میں گرم کھانا دیا جاتا ہے۔ ایک کارکن ہر سہ ماہی حاضری دیکھتا ہے اور سرپرست سے رابطے میں رہتا ہے۔\n\n40 ڈالر سے ایک بچے کی کتابیں اور بستہ، اور 300 ڈالر سے پورا سال کی تعلیم۔",
        ar: "حين يفقد الطفل أحد والديه، غالبًا ما تكون المدرسة أول ما يخسره: تصبح الرسوم والزي والكتب فوق الطاقة، ويُرسَل كثير من الأطفال إلى العمل.\n\nتُبقي هذه الحملة الأطفال الأيتام في مدارسهم عامًا دراسيًا كاملًا. تغطي زكاتك الرسوم وزيّين وحذاءً وحقيبة وكتبًا، ووجبة ساخنة في أيام الدراسة. ويتابع مرشد اجتماعي الحضور كل فصل ويتواصل مع ولي أمر الطفل.\n\n40 دولارًا تغطي كتب الطفل وحقيبته، و300 دولار تبقيه في المدرسة عامًا كاملًا.",
      },
      category: "MASAKIN",
      type: null,
      image: "/images/children.jpg",
      goalCents: 2_500_000,
    }),
  },
  {
    match: /^emergency-relief/,
    content: () => ({
      title: {
        en: "Flood emergency relief",
        ur: "سیلاب کی ہنگامی امداد",
        ar: "إغاثة عاجلة لمتضرري الفيضانات",
      },
      story: {
        en: "When floods sweep through a village, families lose their homes, food stores and livestock in a single night. The first days decide who stays healthy.\n\nThis fund is ready before disaster strikes, so help arrives within 72 hours. Each emergency kit has drinking water, a two-week food pack, a tarpaulin, blankets, a hygiene kit and water purification tablets. Later, families get help to rebuild and replant.\n\n$75 gives a family one emergency kit. $250 shelters and feeds a family for a month.",
        ur: "جب سیلاب کسی گاؤں سے گزرتا ہے تو خاندان ایک ہی رات میں گھر، اناج اور مویشی کھو دیتے ہیں۔ پہلے چند دن طے کرتے ہیں کہ کون صحت مند رہے گا۔\n\nیہ فنڈ آفت سے پہلے تیار رہتا ہے تاکہ 72 گھنٹوں میں مدد پہنچ سکے۔ ہر ہنگامی کِٹ میں پینے کا پانی، دو ہفتوں کا راشن، ترپال، کمبل، صفائی کا سامان اور پانی صاف کرنے کی گولیاں ہوتی ہیں۔ بعد میں گھر دوبارہ بنانے اور کھیتی میں مدد دی جاتی ہے۔\n\n75 ڈالر سے ایک خاندان کی ہنگامی کِٹ، اور 250 ڈالر سے ایک مہینے کا کھانا اور چھت۔",
        ar: "حين تجتاح الفيضانات قرية ما، تفقد الأسر بيوتها ومؤنها ومواشيها في ليلة واحدة، والأيام الأولى هي التي تحدد من يبقى بصحة جيدة.\n\nهذا الصندوق جاهز قبل وقوع الكارثة لتصل المساعدة خلال 72 ساعة. تضم كل حقيبة طوارئ مياه شرب وطعامًا لأسبوعين وغطاءً مشمعًا وبطانيات وأدوات نظافة وأقراص تنقية المياه. ثم تُساعَد الأسر لاحقًا على إعادة البناء والزراعة.\n\n75 دولارًا توفر حقيبة طوارئ لأسرة، و250 دولارًا تؤوي أسرة وتطعمها شهرًا.",
      },
      category: "MASAKIN",
      type: null,
      image: "/images/girl-gift.jpg",
      goalCents: 1_500_000,
    }),
  },
  {
    match: /^debt-relief/,
    content: () => ({
      title: {
        en: "Freedom from debt",
        ur: "قرض سے نجات",
        ar: "التحرر من الديون",
      },
      story: {
        en: "Some families fall into debt through no fault of their own: a hospital bill, a failed harvest, or a loan taken to bury a loved one. Interest grows faster than they can pay, and the debt passes from parents to children.\n\nZakat may be given to people in debt (al-gharimin). This campaign pays debts directly to the lender for families who have been checked by our team, after a review of their papers and income. No money is paid for debts taken for luxury or for anything forbidden.\n\n$200 clears a small debt. $1,000 frees a family from a loan that has held them for years.",
        ur: "کچھ خاندان اپنی غلطی کے بغیر قرض میں پھنس جاتے ہیں: اسپتال کا بل، خراب فصل، یا کسی عزیز کی تدفین کے لیے لیا گیا قرض۔ سود ادائیگی سے تیز بڑھتا ہے اور قرض والدین سے بچوں تک پہنچ جاتا ہے۔\n\nزکوٰۃ مقروض (غارمین) کو دی جا سکتی ہے۔ یہ مہم ہماری ٹیم کی جانچ کے بعد، کاغذات اور آمدنی دیکھ کر، قرض براہِ راست قرض دینے والے کو ادا کرتی ہے۔ عیش یا حرام کام کے لیے لیے گئے قرض ادا نہیں کیے جاتے۔\n\n200 ڈالر سے ایک چھوٹا قرض ختم ہوتا ہے، اور 1,000 ڈالر سے ایک خاندان برسوں کے قرض سے آزاد ہوتا ہے۔",
        ar: "تقع بعض الأسر في الديون دون ذنب منها: فاتورة مستشفى، أو محصول فاشل، أو قرض لدفن عزيز. وتتراكم الفوائد أسرع مما يستطيعون السداد، فينتقل الدين من الآباء إلى الأبناء.\n\nيجوز دفع الزكاة للغارمين. تسدد هذه الحملة الديون مباشرة إلى الدائن عن أسر تحقق منها فريقنا بعد مراجعة أوراقها ودخلها، ولا تُسدَّد ديون الترف أو الحرام.\n\n200 دولار تسدد دينًا صغيرًا، و1,000 دولار تحرر أسرة من قرض أثقلها سنوات.",
      },
      category: "GHARIMIN",
      type: null,
      image: "/images/hero-mosque.jpg",
      goalCents: 500_000,
    }),
  },
  {
    match: /^winter-food-packs/,
    content: () => ({
      title: {
        en: "Winter food packs",
        ur: "سردیوں کے راشن پیک",
        ar: "سلال غذائية للشتاء",
      },
      story: {
        en: "Winter is the hardest season for families on low incomes: heating bills rise and there is less left for food. This campaign gives 200 local families a food pack every week from December to February.\n\nEach pack has fresh vegetables, rice, pasta, beans, milk, eggs and halal meat, chosen with a nutritionist so children get what they need. Families are referred by schools, mosques and social workers, and collect their pack from our pantry or have it delivered if they cannot travel.\n\n$35 fills one weekly pack. $420 feeds a family for the whole winter.",
        ur: "کم آمدنی والے خاندانوں کے لیے سردی سب سے مشکل موسم ہے: ہیٹنگ کا بل بڑھتا ہے اور کھانے کے لیے کم بچتا ہے۔ یہ مہم دسمبر سے فروری تک 200 مقامی خاندانوں کو ہر ہفتے راشن پیک دیتی ہے۔\n\nہر پیک میں تازہ سبزیاں، چاول، پاستا، دالیں، دودھ، انڈے اور حلال گوشت ہوتا ہے، جو غذائی ماہر کی مدد سے چنا جاتا ہے۔ خاندانوں کو اسکول، مساجد اور سماجی کارکن بھیجتے ہیں، اور جو نہ آ سکیں انہیں گھر پہنچایا جاتا ہے۔\n\n35 ڈالر سے ایک ہفتے کا پیک، اور 420 ڈالر سے پوری سردی کا کھانا۔",
        ar: "الشتاء أصعب المواسم على الأسر محدودة الدخل: ترتفع فواتير التدفئة ويقل ما يبقى للطعام. تقدم هذه الحملة سلة غذائية أسبوعية لـ200 أسرة محلية من ديسمبر إلى فبراير.\n\nتضم كل سلة خضارًا طازجة وأرزًا ومعكرونة وبقوليات وحليبًا وبيضًا ولحمًا حلالًا، اختيرت مع أخصائي تغذية ليحصل الأطفال على حاجتهم. تُحال الأسر من المدارس والمساجد والأخصائيين الاجتماعيين، وتُوصَّل السلال لمن لا يستطيع الحضور.\n\n35 دولارًا تملأ سلة أسبوعية، و420 دولارًا تطعم أسرة طوال الشتاء.",
      },
      category: "FUQARA",
      type: "food-and-water",
      image: "/images/meal.jpg",
      goalCents: 500_000,
    }),
  },
  {
    match: /^clean-water-wells/,
    content: (n) => water(places[n % places.length]),
  },
  {
    match: /^(probe|school-kits)/,
    content: () => ({
      title: {
        en: "School kits for children",
        ur: "بچوں کے لیے اسکول کِٹ",
        ar: "حقائب مدرسية للأطفال",
      },
      story: {
        en: "Many children miss the first weeks of school because their parents cannot afford the basics. A school kit changes that on day one.\n\nEach kit has a sturdy backpack, notebooks, pencils, a geometry set, a water bottle and a warm jacket. Kits go to children from families on the lowest incomes, named by their teachers, and are handed out at school so no child is singled out.\n\n$30 gives one child a full kit. $300 equips a whole classroom of ten.",
        ur: "بہت سے بچے اسکول کے پہلے ہفتے اس لیے چھوڑ دیتے ہیں کہ والدین بنیادی چیزیں نہیں خرید سکتے۔ اسکول کِٹ پہلے دن سے یہ بدل دیتی ہے۔\n\nہر کِٹ میں مضبوط بستہ، کاپیاں، پنسلیں، جیومیٹری بکس، پانی کی بوتل اور گرم جیکٹ ہوتی ہے۔ کِٹیں اساتذہ کے بتائے ہوئے کم آمدنی والے خاندانوں کے بچوں کو اسکول میں دی جاتی ہیں تاکہ کوئی بچہ الگ محسوس نہ کرے۔\n\n30 ڈالر سے ایک بچے کی پوری کِٹ، اور 300 ڈالر سے دس بچوں کی جماعت۔",
        ar: "يفوّت كثير من الأطفال الأسابيع الأولى من الدراسة لأن أهلهم لا يقدرون على الأساسيات، والحقيبة المدرسية تغيّر ذلك من اليوم الأول.\n\nتضم كل حقيبة حقيبة ظهر متينة ودفاتر وأقلامًا وأدوات هندسة وقارورة ماء وسترة دافئة. تُعطى لأطفال الأسر الأقل دخلًا بترشيح معلميهم، وتوزَّع في المدرسة حتى لا يُميَّز أي طفل.\n\n30 دولارًا تكفي حقيبة كاملة لطفل، و300 دولار تجهز صفًا من عشرة أطفال.",
      },
      category: "MASAKIN",
      type: "help-a-child",
      image: "/images/children.jpg",
      goalCents: 300_000,
    }),
  },
  {
    match: /^travellers-aid/,
    content: () => ({
      title: {
        en: "Help for stranded travellers",
        ur: "پھنسے ہوئے مسافروں کی مدد",
        ar: "عون المسافرين العالقين",
      },
      story: {
        en: "Workers whose employer vanished, pilgrims who were robbed, students whose money ran out: every week people end up far from home with no way back.\n\nZakat may be given to the stranded traveller (ibn al-sabil), even if they are well off at home. This campaign pays for a ticket home, a safe place to sleep and meals while the journey is arranged. Each case is checked with documents and, where possible, with family back home.\n\n$80 pays for a week of meals and a bed. $350 buys a ticket home.",
        ur: "وہ مزدور جن کا آجر غائب ہو گیا، وہ زائرین جو لُٹ گئے، وہ طالب علم جن کے پیسے ختم ہو گئے: ہر ہفتے کچھ لوگ گھر سے دور بے سہارا رہ جاتے ہیں۔\n\nزکوٰۃ پھنسے ہوئے مسافر (ابن السبیل) کو دی جا سکتی ہے، چاہے وہ اپنے گھر میں صاحبِ حیثیت ہو۔ یہ مہم گھر واپسی کا ٹکٹ، رہنے کی محفوظ جگہ اور سفر کا انتظام ہونے تک کھانا دیتی ہے۔ ہر کیس کاغذات اور جہاں ممکن ہو گھر والوں سے تصدیق کے بعد دیکھا جاتا ہے۔\n\n80 ڈالر سے ایک ہفتے کا کھانا اور بستر، اور 350 ڈالر سے گھر واپسی کا ٹکٹ۔",
        ar: "عمال اختفى صاحب عملهم، وحجاج تعرضوا للسرقة، وطلاب نفد مالهم: كل أسبوع يجد أناس أنفسهم بعيدين عن بيوتهم بلا طريق للعودة.\n\nيجوز إعطاء الزكاة لابن السبيل ولو كان غنيًا في بلده. تغطي هذه الحملة تذكرة العودة ومكانًا آمنًا للمبيت ووجبات حتى ترتيب السفر، ويُتحقَّق من كل حالة بالوثائق ومع الأهل حيث أمكن.\n\n80 دولارًا تغطي أسبوعًا من الطعام والمبيت، و350 دولارًا ثمن تذكرة العودة.",
      },
      category: "IBN_SABIL",
      type: "emergency-relief",
      image: "/images/mosque.jpg",
      goalCents: 200_000,
    }),
  },
  {
    match: /^ramadan-meals/,
    content: () => ({
      title: {
        en: "Iftar meals in Bengaluru",
        ur: "بنگلورو میں افطار کا کھانا",
        ar: "وجبات الإفطار في بنغالورو",
      },
      story: {
        en: "In the poorest neighbourhoods of Bengaluru, daily-wage workers often break their fast with only water and a few dates. This Ramadan we will serve a hot iftar meal to 300 families every evening.\n\nMeals are cooked fresh in a community kitchen with local volunteers: rice, dal or curry with meat, fruit, dates and milk. Families who cannot come, such as the elderly and the sick, get their meal delivered. Leftover food is never thrown away; it goes to night-shift workers nearby.\n\n$2 serves one iftar meal. $60 feeds a family for the whole month.",
        ur: "بنگلورو کی غریب بستیوں میں دیہاڑی دار مزدور اکثر صرف پانی اور چند کھجوروں سے روزہ کھولتے ہیں۔ اس رمضان ہم ہر شام 300 خاندانوں کو گرم افطار دیں گے۔\n\nکھانا مقامی رضاکاروں کے ساتھ کمیونٹی کچن میں تازہ پکایا جاتا ہے: چاول، دال یا گوشت کا سالن، پھل، کھجوریں اور دودھ۔ جو نہ آ سکیں، جیسے بزرگ اور بیمار، انہیں گھر پہنچایا جاتا ہے۔ بچا ہوا کھانا ضائع نہیں ہوتا؛ قریب کے رات کی شفٹ والے مزدوروں کو دیا جاتا ہے۔\n\n2 ڈالر سے ایک افطار، اور 60 ڈالر سے ایک خاندان کا پورا مہینہ۔",
        ar: "في أفقر أحياء بنغالورو، كثيرًا ما يفطر عمال المياومة على الماء وبضع تمرات فقط. في رمضان هذا سنقدم إفطارًا ساخنًا لـ300 أسرة كل مساء.\n\nيُطهى الطعام طازجًا في مطبخ مجتمعي مع متطوعين محليين: أرز وعدس أو مرق باللحم وفاكهة وتمر وحليب. ويُوصَّل الطعام لمن لا يستطيع الحضور من كبار السن والمرضى، ولا يُرمى الفائض بل يُعطى لعمال الورديات الليلية القريبين.\n\nدولاران يقدمان وجبة إفطار، و60 دولارًا تطعم أسرة طوال الشهر.",
      },
      category: "FUQARA",
      type: "food-and-water",
      image: "/images/meal.jpg",
      goalCents: 300_000,
    }),
  },
  {
    match: /^(testing|quran-classes)/,
    content: () => ({
      title: {
        en: "Quran classes for children",
        ur: "بچوں کے لیے قرآن کی کلاسیں",
        ar: "حلقات القرآن للأطفال",
      },
      story: {
        en: "In many villages there is a mosque but no teacher, and children grow up unable to read the Quran. This campaign runs evening Quran and Islamic studies classes for 150 children, taught by qualified teachers.\n\nYour gift pays teachers' salaries, copies of the Quran and textbooks, mats, fans and a light evening snack. Classes are free, open to boys and girls, and held after school so they never replace regular schooling.\n\n$25 gives a child a Quran and books. $120 pays a teacher for a month.",
        ur: "بہت سے دیہات میں مسجد تو ہے مگر استاد نہیں، اور بچے قرآن پڑھنا سیکھے بغیر بڑے ہو جاتے ہیں۔ یہ مہم 150 بچوں کے لیے مستند اساتذہ کے ساتھ شام کی قرآن اور دینی تعلیم کی کلاسیں چلاتی ہے۔\n\nآپ کے عطیے سے اساتذہ کی تنخواہ، قرآن اور کتابیں، چٹائیاں، پنکھے اور شام کا ہلکا ناشتہ دیا جاتا ہے۔ کلاسیں مفت ہیں، لڑکوں اور لڑکیوں دونوں کے لیے، اور اسکول کے بعد ہوتی ہیں تاکہ اسکول کی جگہ نہ لیں۔\n\n25 ڈالر سے ایک بچے کا قرآن اور کتابیں، اور 120 ڈالر سے ایک استاد کی ماہانہ تنخواہ۔",
        ar: "في قرى كثيرة يوجد مسجد ولا يوجد معلم، فيكبر الأطفال دون أن يتعلموا قراءة القرآن. تقيم هذه الحملة حلقات مسائية للقرآن والعلوم الشرعية لـ150 طفلًا بمعلمين مؤهلين.\n\nيغطي تبرعك رواتب المعلمين والمصاحف والكتب والحُصر والمراوح ووجبة مسائية خفيفة. الحلقات مجانية للبنين والبنات، وتُعقد بعد المدرسة حتى لا تحل محلها.\n\n25 دولارًا توفر مصحفًا وكتبًا لطفل، و120 دولارًا راتب معلم لشهر.",
      },
      category: "FI_SABILILLAH",
      type: "education",
      image: "/images/mosque.jpg",
      goalCents: 250_000,
    }),
  },
  {
    match: /^zakat-workers/,
    content: () => ({
      title: {
        en: "Supporting Zakat workers",
        ur: "زکوٰۃ کارکنوں کی معاونت",
        ar: "دعم العاملين على الزكاة",
      },
      story: {
        en: "Behind every Zakat payment are people who visit families, check that they are entitled, and deliver help to their door. In remote villages this work takes days of travel for a single case.\n\nThe Quran names those who work on Zakat (al-amilin) among those it may be given to. This campaign pays the wages and travel of trained field workers, so every family is visited in person and no gift is given without checking.\n\n$60 pays for a week of field visits. $400 pays a worker for a month.",
        ur: "زکوٰۃ کی ہر ادائیگی کے پیچھے وہ لوگ ہوتے ہیں جو خاندانوں سے ملتے ہیں، ان کے مستحق ہونے کی جانچ کرتے ہیں اور مدد ان کے دروازے تک پہنچاتے ہیں۔ دور دراز دیہات میں ایک کیس کے لیے بھی کئی دن کا سفر کرنا پڑتا ہے۔\n\nقرآن نے زکوٰۃ پر کام کرنے والوں (عاملین) کو زکوٰۃ کے مستحقین میں شامل کیا ہے۔ یہ مہم تربیت یافتہ کارکنوں کی تنخواہ اور سفر کا خرچ دیتی ہے، تاکہ ہر خاندان سے خود ملاقات ہو اور کوئی عطیہ جانچ کے بغیر نہ دیا جائے۔\n\n60 ڈالر سے ایک ہفتے کے دورے، اور 400 ڈالر سے ایک کارکن کی ماہانہ تنخواہ۔",
        ar: "وراء كل زكاة تُدفع أناس يزورون الأسر، ويتحققون من استحقاقها، ويوصلون المساعدة إلى بابها. وفي القرى النائية قد تستغرق حالة واحدة أيامًا من السفر.\n\nذكر القرآن العاملين عليها بين مستحقي الزكاة. تغطي هذه الحملة أجور العاملين الميدانيين المدرَّبين ونفقات تنقلهم، لتُزار كل أسرة بنفسها ولا يُعطى أي تبرع دون تحقق.\n\n60 دولارًا تغطي أسبوعًا من الزيارات الميدانية، و400 دولار أجر عامل لمدة شهر.",
      },
      category: "AMILIN",
      type: null,
      image: "/images/girl-gift.jpg",
      goalCents: 400_000,
    }),
  },
  {
    match: /^new-muslims/,
    content: () => ({
      title: {
        en: "Support for new Muslims",
        ur: "نومسلموں کی مدد",
        ar: "رعاية المسلمين الجدد",
      },
      story: {
        en: "Some people who embrace Islam lose the support of their family, their home or their job in the same month. Others simply have no one to teach them how to pray.\n\nZakat may be given to those whose hearts are to be brought closer (al-mu'allafah qulubuhum). This campaign gives new Muslims a mentor, classes in prayer and Quran, and help with rent or food while they get back on their feet.\n\n$50 pays for a month of classes. $300 covers a month's rent for someone who has lost their home.",
        ur: "کچھ لوگ اسلام قبول کرتے ہی ایک ہی مہینے میں خاندان کا سہارا، گھر یا ملازمت کھو دیتے ہیں۔ کچھ کے پاس نماز سکھانے والا بھی کوئی نہیں ہوتا۔\n\nزکوٰۃ ان کو دی جا سکتی ہے جن کے دلوں کو قریب لانا مقصود ہو (مؤلفۃ القلوب)۔ یہ مہم نومسلموں کو ایک رہنما، نماز اور قرآن کی کلاسیں، اور اپنے پیروں پر کھڑے ہونے تک کرائے یا کھانے میں مدد دیتی ہے۔\n\n50 ڈالر سے ایک مہینے کی کلاسیں، اور 300 ڈالر سے گھر کھو دینے والے کا ایک مہینے کا کرایہ۔",
        ar: "يفقد بعض من يعتنقون الإسلام دعم أسرهم أو بيوتهم أو أعمالهم في الشهر نفسه، وآخرون لا يجدون من يعلمهم الصلاة.\n\nيجوز إعطاء الزكاة للمؤلفة قلوبهم. تقدم هذه الحملة للمسلمين الجدد مرشدًا، ودروسًا في الصلاة والقرآن، وعونًا في الإيجار أو الطعام حتى يستقروا.\n\n50 دولارًا تغطي شهرًا من الدروس، و300 دولار إيجار شهر لمن فقد بيته.",
      },
      category: "MUALLAFAH",
      type: null,
      image: "/images/mosque.jpg",
      goalCents: 300_000,
    }),
  },
  {
    match: /^bonded-labour/,
    content: () => ({
      title: {
        en: "Freeing bonded labourers",
        ur: "جبری مزدوروں کی رہائی",
        ar: "تحرير عمال السخرة",
      },
      story: {
        en: "In brick kilns and farms, whole families work to pay off a small loan that never shrinks. Wages are kept low, the debt is passed to the children, and the family cannot leave.\n\nMany scholars count freeing people from bonded labour under al-riqab, the freeing of captives. This campaign pays off the debt with a lawyer present, records the release in writing, and helps the family start again with tools or a small business.\n\n$250 frees one worker. $1,200 frees a whole family and gives them a new start.",
        ur: "اینٹوں کے بھٹوں اور کھیتوں میں پورے خاندان ایک چھوٹا سا قرض اتارنے کے لیے کام کرتے ہیں جو کبھی کم نہیں ہوتا۔ اجرت کم رکھی جاتی ہے، قرض بچوں کو منتقل ہو جاتا ہے، اور خاندان وہاں سے نکل نہیں سکتا۔\n\nبہت سے علماء جبری مشقت سے آزادی کو الرقاب، یعنی غلاموں کو آزاد کرانے، میں شمار کرتے ہیں۔ یہ مہم وکیل کی موجودگی میں قرض ادا کرتی ہے، رہائی کو تحریری طور پر درج کرتی ہے، اور خاندان کو اوزار یا چھوٹے کاروبار سے نئی شروعات میں مدد دیتی ہے۔\n\n250 ڈالر سے ایک مزدور کی رہائی، اور 1,200 ڈالر سے پورے خاندان کی رہائی اور نئی شروعات۔",
        ar: 'في مصانع الطوب والمزارع، تعمل أسر بأكملها لسداد قرض صغير لا ينقص أبدًا. تبقى الأجور زهيدة، وينتقل الدين إلى الأبناء، ولا تستطيع الأسرة المغادرة.\n\nيعدّ كثير من العلماء تحرير عمال السخرة من باب "وفي الرقاب". تسدد هذه الحملة الدين بحضور محامٍ، وتوثّق التحرير كتابةً، وتساعد الأسرة على بداية جديدة بأدوات عمل أو مشروع صغير.\n\n250 دولارًا تحرر عاملًا واحدًا، و1,200 دولار تحرر أسرة كاملة وتمنحها بداية جديدة.',
      },
      category: "RIQAB",
      type: null,
      image: "/images/kids-play.jpg",
      goalCents: 600_000,
    }),
  },
  {
    match: /^eye-camp/,
    content: () => ({
      title: {
        en: "Eye surgery camp",
        ur: "آنکھوں کے آپریشن کا کیمپ",
        ar: "مخيم جراحة العيون",
      },
      story: {
        en: "Cataracts are the most common cause of blindness among the poor, and a 20-minute operation can cure them. Yet for a daily labourer the cost of surgery is several months' income.\n\nThis three-day camp brings eye surgeons to a rural hospital. Every patient is screened, operated on, given glasses and medicine, and checked again a week later. Transport and meals are covered, so no one stays home because of the journey.\n\n$45 restores sight to one eye. $450 pays for ten operations.",
        ur: "موتیا غریبوں میں اندھے پن کی سب سے عام وجہ ہے، اور بیس منٹ کا آپریشن اس کا علاج کر سکتا ہے۔ مگر دیہاڑی دار مزدور کے لیے آپریشن کا خرچ کئی مہینوں کی آمدنی کے برابر ہے۔\n\nیہ تین روزہ کیمپ آنکھوں کے سرجنوں کو ایک دیہی اسپتال لاتا ہے۔ ہر مریض کا معائنہ، آپریشن، عینک اور دوائیں دی جاتی ہیں، اور ایک ہفتے بعد دوبارہ دیکھا جاتا ہے۔ آنے جانے اور کھانے کا خرچ بھی دیا جاتا ہے تاکہ سفر کی وجہ سے کوئی گھر نہ بیٹھا رہے۔\n\n45 ڈالر سے ایک آنکھ کی بینائی واپس آتی ہے، اور 450 ڈالر سے دس آپریشن۔",
        ar: "الساد (الماء الأبيض) أكثر أسباب العمى شيوعًا بين الفقراء، وتعالجه عملية مدتها عشرون دقيقة. لكن تكلفتها تعادل دخل عامل يومي لعدة أشهر.\n\nيجلب هذا المخيم الممتد ثلاثة أيام جراحي عيون إلى مستشفى ريفي. يُفحص كل مريض وتُجرى له العملية ويُعطى نظارة ودواء، ثم يُعاد فحصه بعد أسبوع. وتُغطى تكاليف المواصلات والطعام حتى لا يمنع السفر أحدًا من الحضور.\n\n45 دولارًا تعيد البصر إلى عين واحدة، و450 دولارًا تغطي عشر عمليات.",
      },
      category: "FUQARA",
      type: "health",
      image: "/images/hero-mosque.jpg",
      goalCents: 450_000,
    }),
  },
  {
    match: /^winter-roofs/,
    content: () => ({
      title: {
        en: "Roofs before winter",
        ur: "سردی سے پہلے چھت",
        ar: "سقف قبل الشتاء",
      },
      story: {
        en: "Many families live under roofs of plastic sheeting and broken tin. When winter rain and snow arrive, water pours in, bedding is ruined and children fall sick.\n\nThis campaign repairs roofs before the cold sets in, using local builders and materials. Each home gets a waterproof roof, a sealed door and window, and a warm blanket for every member of the family. Widows and the elderly are helped first.\n\n$120 repairs a roof. $500 makes a whole home safe and warm for winter.",
        ur: "بہت سے خاندان پلاسٹک کی چادروں اور ٹوٹی ہوئی ٹین کی چھتوں کے نیچے رہتے ہیں۔ سردیوں کی بارش اور برف آتے ہی پانی اندر آتا ہے، بستر خراب ہو جاتے ہیں اور بچے بیمار پڑ جاتے ہیں۔\n\nیہ مہم سردی شروع ہونے سے پہلے مقامی مستریوں اور سامان سے چھتوں کی مرمت کرتی ہے۔ ہر گھر کو واٹر پروف چھت، بند ہونے والا دروازہ اور کھڑکی، اور گھر کے ہر فرد کے لیے گرم کمبل ملتا ہے۔ بیواؤں اور بزرگوں کی مدد پہلے کی جاتی ہے۔\n\n120 ڈالر سے ایک چھت کی مرمت، اور 500 ڈالر سے پورا گھر سردی کے لیے محفوظ اور گرم۔",
        ar: "تعيش أسر كثيرة تحت أسقف من الأغطية البلاستيكية والصفيح المكسور. وحين تأتي أمطار الشتاء وثلوجه يتسرب الماء، وتتلف الأفرشة، ويمرض الأطفال.\n\nتصلح هذه الحملة الأسقف قبل حلول البرد بأيدي بنّائين محليين ومواد محلية. يحصل كل بيت على سقف عازل للماء، وباب ونافذة محكمين، وبطانية دافئة لكل فرد من الأسرة، وتُقدَّم الأرامل وكبار السن أولًا.\n\n120 دولارًا تصلح سقفًا، و500 دولار تجعل بيتًا كاملًا آمنًا ودافئًا في الشتاء.",
      },
      category: "MASAKIN",
      type: "shelter",
      image: "/images/mosque.jpg",
      goalCents: 500_000,
    }),
  },
  {
    match: /^orphan-sponsorship/,
    content: () => ({
      title: {
        en: "Sponsor an orphan",
        ur: "یتیم کی کفالت",
        ar: "اكفل يتيمًا",
      },
      story: {
        en: "An orphan raised by a widowed mother or a grandparent often goes without enough food, medicine or warm clothes, even when the family does everything it can.\n\nThis campaign supports orphaned children in their own homes, so they can grow up with their family. Each month the family receives food, school costs and medical care for the child, and a caseworker visits to check on the child's health and progress.\n\n$45 supports a child for a month. $540 supports a child for a whole year.",
        ur: "بیوہ ماں یا دادا دادی کے پاس پلنے والا یتیم بچہ اکثر پورے کھانے، دوا یا گرم کپڑوں سے محروم رہتا ہے، چاہے خاندان اپنی پوری کوشش کرے۔\n\nیہ مہم یتیم بچوں کی ان کے اپنے گھروں میں کفالت کرتی ہے تاکہ وہ اپنے خاندان کے ساتھ پل سکیں۔ ہر مہینے خاندان کو بچے کے لیے کھانا، تعلیمی اخراجات اور علاج ملتا ہے، اور ایک کارکن بچے کی صحت اور ترقی دیکھنے آتا ہے۔\n\n45 ڈالر سے ایک بچے کی ایک مہینے کی کفالت، اور 540 ڈالر سے پورے سال کی۔",
        ar: "كثيرًا ما يفتقر اليتيم الذي تربيه أم أرملة أو جد إلى ما يكفي من الطعام والدواء والملابس الدافئة، مهما بذلت الأسرة.\n\nتكفل هذه الحملة الأطفال الأيتام في بيوتهم ليكبروا بين أهلهم. تتلقى الأسرة كل شهر طعامًا ونفقات الدراسة والرعاية الطبية للطفل، ويزوره مرشد اجتماعي ليطمئن على صحته وتقدمه.\n\n45 دولارًا تكفل طفلًا شهرًا، و540 دولارًا تكفله عامًا كاملًا.",
      },
      category: "MASAKIN",
      type: "orphan-care",
      image: "/images/children.jpg",
      goalCents: 540_000,
    }),
  },
];

/** The content for a campaign's slug, or null. `n` picks among variants. */
export function contentFor(slug: string, n = 0): Content | null {
  return library.find((e) => e.match.test(slug))?.content(n) ?? null;
}
