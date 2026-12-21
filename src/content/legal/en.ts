import type { LegalContent } from "./types";

const en: LegalContent = {
  privacy: {
    title: "Privacy Policy",
    intro:
      'This policy explains what personal information [ORG LEGAL NAME] ("we", "us") collects when you use this website, why we collect it, and the choices you have.',
    sections: [
      {
        heading: "Who we are",
        body: [
          "This website is run by [ORG LEGAL NAME], [ORG ADDRESS]. For any question about your information, email [PRIVACY EMAIL] or use our contact page.",
        ],
      },
      {
        heading: "What we collect",
        body: [
          "We collect only what we need to take your donation, send your receipt and run your account:",
          [
            "Your name and email address, when you donate or create an account.",
            "Your donation details: amount, date, campaign or zakat category, the fees on it, and the language you used.",
            "Your password, stored only as a secure one-way hash. We cannot read it.",
            "Sign-in records: the time, your IP address and your browser type. We use them to protect accounts and delete them after 90 days.",
            "Messages you send through our contact form.",
          ],
          "We never see or store your full card or bank details. Payments are handled by Stripe.",
        ],
      },
      {
        heading: "How we use it",
        body: [
          [
            "To process your donation and send your receipt.",
            "To show your past gifts and annual statements on your My Donations page.",
            "To answer your messages.",
            "To keep the site secure and stop fraud and abuse.",
            "To meet our legal, tax and accounting duties.",
          ],
          "We do not sell your personal information, and we do not share it for advertising.",
        ],
      },
      {
        heading: "Who we share it with",
        body: [
          "We share information only with the services that help us run this site, and only what each one needs:",
          [
            "Stripe, which processes payments. Stripe's own privacy policy applies to the payment details you give it.",
            "Our email provider, which delivers receipts, account emails and replies.",
            "Cloudflare Turnstile, which checks that forms are filled in by a person and not a bot.",
            "Cloudinary, which stores campaign photos and the documents organizations send us when they apply.",
            "Our hosting and database providers, which store the site's data.",
          ],
          "If you give to a campaign run by an organization, that organization can see your name, the amount and the date of your gift. It does not see your email address or payment details.",
          "We may also share information when the law requires it, or to protect our rights, our donors or the public.",
        ],
      },
      {
        heading: "Cookies",
        body: [
          "We use a small number of cookies that the site needs to work: one keeps you signed in, one remembers your language, and one remembers that you signed up here until you verify your email. We do not use advertising or tracking cookies. Cloudflare Turnstile may set its own cookies to tell people from bots.",
        ],
      },
      {
        heading: "How long we keep it",
        body: [
          "We keep donation records for as long as US tax and accounting law requires, usually seven years. Sign-in records are deleted after 90 days. Account details are kept until you ask us to close your account, except for donation records we must keep.",
        ],
      },
      {
        heading: "Your choices and rights",
        body: [
          "You can ask us to show you, correct or delete the personal information we hold about you, or to close your account. Email [PRIVACY EMAIL]. We may need to confirm it is really you first. Depending on the state you live in, such as California, you may have further rights under state law, and we will honor them. We will not treat you differently for using these rights.",
        ],
      },
      {
        heading: "Security",
        body: [
          "We protect your information with encrypted connections, hashed passwords, limited staff access and two-step sign-in for our administrators. No system is perfectly secure, so please use a strong password that you do not use anywhere else.",
        ],
      },
      {
        heading: "Children",
        body: [
          "This site is not meant for children under 13, and we do not knowingly collect their information. If you believe a child has given us information, contact us and we will delete it.",
        ],
      },
      {
        heading: "Changes to this policy",
        body: [
          "If we change this policy, we will post the new version here and update the date at the top. If a change is significant, we will tell account holders by email.",
        ],
      },
    ],
  },
  terms: {
    title: "Terms of Use",
    intro:
      "These terms apply when you use this website or donate through it. By using the site or making a donation, you agree to them. If you do not agree, please do not use the site.",
    sections: [
      {
        heading: "About us",
        body: [
          "This website is run by [ORG LEGAL NAME], [ORG ADDRESS]. You can reach us at [CONTACT EMAIL] or through our contact page.",
        ],
      },
      {
        heading: "Who can donate",
        body: [
          "You must be at least 18 years old, or have a parent or guardian's permission, to donate. You must use a payment method you are allowed to use.",
        ],
      },
      {
        heading: "All donations are final",
        body: [
          "Every donation is final once it is made. We do not give refunds, for any reason, including donations made by mistake or for the wrong amount. Please check the amount and the campaign before you pay.",
        ],
      },
      {
        heading: "How your donation is used",
        body: [
          "We use your donation for the campaign or zakat category you choose. If a campaign is fully funded, ends or can no longer go ahead, we will use your donation for the closest similar need within the same zakat category.",
          "Some campaigns are run by partner organizations. We review each organization before its campaigns are listed, but we cannot guarantee the results of any campaign.",
        ],
      },
      {
        heading: "Zakat and your intention",
        body: [
          "You are responsible for your own intention (niyyah) and for deciding whether a payment counts as zakat. Our zakat calculator gives an estimate to help you. It is not a religious ruling. If you are unsure, please ask a scholar you trust.",
        ],
      },
      {
        heading: "Fees",
        body: [
          "Each gift carries a card processing fee charged by Stripe, and may carry a platform fee that helps run this site. For an ordinary gift, both fees are taken out of the amount you give, and the donate page shows how much reaches the cause before you pay. For Zakat al-Fitr, Fidya and Kaffarah, the fees are added on top, so the full amount reaches those in need. The card fee shown is an estimate; Stripe charges some cards a little more. Fees are part of your payment and are also final.",
        ],
      },
      {
        heading: "Receipts and taxes",
        body: [
          "We email a receipt for every donation. Signed-in donors can download receipts and annual statements at any time from My Donations.",
          '[TAX STATUS: state here whether donations are tax-deductible, for example "[ORG LEGAL NAME] is a 501(c)(3) tax-exempt organization, EIN [EIN]. Donations are tax-deductible to the extent allowed by law." Delete this line if it does not apply.]',
          "Please ask a tax adviser about your own situation.",
        ],
      },
      {
        heading: "Your account",
        body: [
          "Keep your password private and tell us at once if you think someone else has used your account. You are responsible for what happens in your account. We may suspend accounts that break these terms.",
        ],
      },
      {
        heading: "Using the site properly",
        body: [
          "You agree not to misuse the site. That includes trying to break in, testing stolen cards, sending spam, or interfering with how the site works.",
        ],
      },
      {
        heading: "Limits of our responsibility",
        body: [
          'We work hard to keep the site accurate and available, but we provide it "as is" and cannot promise it will always be error-free or online. As far as the law allows, we are not liable for indirect or consequential losses from using the site.',
        ],
      },
      {
        heading: "Governing law",
        body: [
          "These terms are governed by the laws of the State of [STATE] and the federal laws of the United States.",
        ],
      },
      {
        heading: "Changes to these terms",
        body: [
          "We may update these terms. The new version applies from the date shown at the top of this page. Donations already made stay under the terms in force when you made them.",
        ],
      },
    ],
  },
};

export default en;
