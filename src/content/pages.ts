/**
 * The website's About, FAQ, Contact and Responsible tourism copy, for the app's own screens.
 *
 * Copied from `frontend/src/locales/en.json` (about.*, faq.*, contact.*, responsible.*) and
 * `frontend/src/constants/company.ts`, word for word. When the website's text changes, change it
 * here too: the two are the same company's pages and must say the same thing. Structured copy
 * (lists of questions, sections, team members) lives here; short labels live in `src/i18n/strings.ts`.
 *
 * The website rebrands every string on the way out (`1Darjeeling` → `aangan`, frontend/src/i18n.ts);
 * `brand()` does the same here, so the copy stays verbatim and still reads the way the site shows it.
 */

/** The legal entity and the one support address (frontend/src/constants/company.ts). */
export const COMPANY = {
  legalName: 'WBIN 1947 Studio LLP',
  /** Empty until the owner supplies it; its line is not shown while empty, as on the website. */
  grievanceOfficer: '',
  grievanceDesignation: '',
  email: 'aanganerp@gmail.com',
};

export const PHONE = '+91 90932 77919';
export const PHONE_TEL = 'tel:+919093277919';
/** WhatsApp chat with the aangan team, on the same number as PHONE (wa.me wants digits only). */
export const WHATSAPP_URL = `https://wa.me/${PHONE.replace(/\D/g, '')}`;
export const INSTAGRAM_URL = 'https://www.instagram.com/aanganerp?dlrf=MWRnZ2tneHBqM2JiaQ%3D%3D';
export const FACEBOOK_URL = 'https://www.facebook.com/profile.php?id=61594349938326';
export const STUDIO_URL = 'https://www.1947.io';

/** The website's rebrand post-processor (frontend/src/i18n.ts), plus its `{{email}}` placeholder. */
export function brand(text: string): string {
  return text
    .replace(/1Darjeeling/gi, 'aangan')
    .replace(/1 Darjeeling/gi, 'aangan')
    .replace(/One Darjeeling/gi, 'aangan')
    .replace(/1darjeeling\.in/gi, 'aanganerp.in')
    .replace(/\{\{email\}\}/g, COMPANY.email);
}

/**
 * "600+" style: the real number of listings on the map, rounded down so it never overstates.
 * Small numbers are shown as they are. (About.tsx `roughCount`.)
 */
export function roughCount(n: number): string {
  const step = n < 20 ? 1 : n < 100 ? 10 : n < 1000 ? 50 : 100;
  const down = Math.floor(n / step) * step;
  return down < n ? `${down}+` : String(n);
}

/* ── About ───────────────────────────────────────────────────────────────── */

export type TeamGroup = 'dreamer' | 'cocreator' | 'advisor' | 'developer' | 'creatives';

export const ABOUT = {
  eyebrow: 'About aangan',
  heroTitle: 'Made in Darjeeling. Use it anywhere.',
  slogan: 'Travel locally.',
  heroBody:
    'aangan connects travellers with the people who live where they travel: the homestay family, the driver who knows every curve, the guide with the old stories, the cafe and the corner shop. It was made in the Darjeeling hills, and it works the same way in any town or village that wants it.',
  stats: [
    { v: '0%', l: 'commission on bookings' },
    { v: '4', l: 'languages' },
  ],
  statPlaces: 'places mapped so far',
  madeIn: 'Made in Mirik, Darjeeling hills',
  /** Home's footer (app only): where aangan is made, and that it works across India, in one line of body copy. */
  homeBody:
    'Made in Mirik, Darjeeling. aangan works anywhere across India: use it to explore and travel locally, wherever you go.',
  missionTitle: 'Why we built this',
  whyHeadline: 'Places were being booked by people who never walked them.',
  missionBody: [
    'Across India, visitors arrive in towns and villages and end up booking through agents who have never walked these ridges. The homestay owner, the driver who knows every switchback, the shop weaving shawls upstairs, the cafe that has served the same breakfast for generations: they are hard to find online, and harder to book.',
    "We put them on one map. No middlemen deciding who gets seen, no commission quietly taken out of a family's earnings.",
  ],
  whyChips: ['No middlemen', 'No hidden commission', 'Providers keep what they earn'],
  reachEyebrow: 'Where it works',
  reachTitle: 'Made here, used anywhere',
  reach: [
    { when: 'Now', t: 'The Darjeeling hills and Sikkim', d: 'Where we live and where we started.' },
    {
      when: 'Next',
      t: 'Wherever you are',
      d: 'If you host, drive, cook or guide anywhere in India, list now. aangan works the same in every town and village.',
    },
    {
      when: 'Always',
      t: 'Built here, for everyone',
      d: 'Every improvement is tested first in the hills, then shared with every place that uses aangan.',
    },
  ],
  pillarsEyebrow: 'What makes it different',
  pillarsTitle: 'Four promises',
  /** One icon per promise, in the order the pillars are listed (About.tsx PILLAR_ICONS). */
  pillars: [
    {
      icon: 'mountain',
      t: 'Made in Darjeeling',
      d: 'Designed and built by a small team in Mirik, with homestay families, drivers and guides from these hills shaping every screen.',
    },
    {
      icon: 'globe',
      t: 'Works anywhere',
      d: 'Nothing in aangan is tied to one town. Any place where local people host, drive, cook or guide can list and be booked the same way.',
    },
    {
      icon: 'home',
      t: 'Local first',
      d: 'Every listing belongs to someone who lives where you travel. They write their own words, set their own price and keep what they earn.',
    },
    {
      icon: 'check',
      t: 'Honest pricing',
      d: 'No commission on any booking, ever. Providers pay one small yearly charge; the price they set is the price you see.',
    },
  ] as const,
  howEyebrow: 'How it works',
  howTitle: 'Three simple steps',
  steps: [
    { t: 'Find', d: 'Browse stays, drivers, guides, cafes, shops, festivals and nature near where you are going.' },
    {
      t: 'Book or visit',
      d: 'Ask to book a homestay, driver or guide in the app. For shops, cafes and events, get directions and go.',
    },
    { t: 'Travel gently', d: "Every place you visit is someone's home. Leave it as you found it." },
  ],
  teamEyebrow: 'Who built this',
  teamHeading: 'The people behind aangan',
  teamLead:
    'We the people of Studio 1947: designers, technologists, storytellers, researchers and strategists, working from Mirik in the Darjeeling hills. Tap a face to know them.',
  groups: {
    dreamer: 'Dreamer of this project',
    cocreator: 'Co-creator',
    advisor: 'Advisor',
    developer: 'Developer',
    creatives: 'Promotion & creatives',
  } as Record<TeamGroup, string>,
  /** The team, in the website's order. Photos: aanganerp.in/media/team/<key>.jpg. */
  team: [
    { key: 'rabi', name: 'Rabi', group: 'dreamer', role: 'Founder & CEO', spec: 'Design & Philosophy' },
    { key: 'dipam', name: 'Dipam', group: 'cocreator', role: 'Co-founder', spec: 'Software & AI Engineer' },
    { key: 'anjali', name: 'Anjali', group: 'cocreator', role: 'Co-founder', spec: 'Human Resources' },
    { key: 'subhendu', name: 'Subhendu', group: 'cocreator', role: 'Co-founder', spec: 'Regional Collaborations' },
    { key: 'pinaki', name: 'Pinaki', group: 'advisor', role: 'Communication Advisor', spec: '' },
    { key: 'subhayu', name: 'Subhayu', group: 'advisor', role: 'Academic Advisor', spec: 'Communication & Research' },
    { key: 'santam', name: 'Santam', group: 'developer', role: 'Chief of Staff', spec: 'Full-Stack Developer' },
    { key: 'soumic', name: 'Soumic', group: 'developer', role: 'Head of Technology', spec: 'Software Engineer' },
    { key: 'nikhilsubba', name: 'Nikhil S', group: 'creatives', role: 'Project Manager', spec: 'Graphic Design & Video Editing' },
    { key: 'rahul', name: 'Rahul', group: 'developer', role: 'Project Manager', spec: 'Film & Front-End Developer' },
    { key: 'dipanjan', name: 'Dipanjan', group: 'creatives', role: 'Motion Design & Video Editor', spec: 'Video Editing' },
  ] as { key: string; name: string; group: TeamGroup; role: string; spec: string }[],
  /** "aangan: {group}" on a team member's profile. */
  teamAangan: 'aangan: {group}',
  teamStudio: 'Studio 1947 · Mirik, Darjeeling',
  tagB: 'Aangan mein aaiye.',
  tag: 'Come into the courtyard.',
  knowStudio: 'Know Studio 1947',
  providersTitle: 'Host, drive, guide or run a shop anywhere?',
  providersBody:
    'If you host guests, drive visitors, pour tea or make things by hand, your work belongs here. Listing takes a few minutes and works the same in every town. List your place, set your price, and travellers who come your way can find you.',
  listCta: 'Add my homestay, car or shop',
};

/* ── FAQ ─────────────────────────────────────────────────────────────────── */

/** Where a FAQ answer's link goes: a screen in the app, or a policy document on the website. */
export type FaqLink = { label: string; to: '/refunds' | '/delete-account' | '/privacy' | '/provider/onboard' };

export type FaqSection = { h: string; items: { q: string; a: string; link?: FaqLink }[] };

export const FAQ = {
  eyebrow: 'Help',
  title: 'Frequently Asked Questions',
  lead: 'Short answers for travellers and hosts. The policies have the full detail.',
  helpTitle: 'Still have a question?',
  helpBody: 'Call or write to us and we will help.',
  sections: [
    {
      h: 'Using aangan',
      items: [
        {
          q: 'What is aangan?',
          a: 'aangan is a local guide and booking-request app for the Darjeeling hills. Find homestays, local drivers, guides, cafés, shops, places to see and events, and send a request straight to the local business. aangan is in Beta.',
        },
        {
          q: 'Does it cost anything to look around?',
          a: 'No. Browsing, searching, saving places and planning a trip are free. You pay aangan only to send a request without the aangan pass (₹1), for the optional pass, or, as a host, for a listing plan.',
        },
        {
          q: 'Which areas does aangan cover?',
          a: 'Mainly the Darjeeling hills and the places around them. Local businesses from anywhere in India can list too.',
        },
      ],
    },
    {
      h: 'Booking',
      items: [
        {
          q: 'How does booking work?',
          a: 'Open a listing, choose your dates or details and send a request. The host checks and accepts or declines. Once they accept, your booking is confirmed and both of you are told.',
        },
        {
          q: 'What is the ₹1 fee?',
          a: 'Sending a request without the aangan pass costs a ₹1 app convenience fee, GST included. It pays for using the app to reach the business, not for the booking, and it is not refunded, even if the host declines or does not answer. If you are charged but the request never goes out, or charged twice, the money comes back automatically.',
          link: { to: '/refunds', label: 'Refunds' },
        },
        {
          q: "When do I get the host's phone number?",
          a: 'When the booking is confirmed. Until then numbers stay hidden on both sides, so nobody is called or messaged before you both agree.',
        },
        {
          q: 'How long does a host have to answer?',
          a: '24 hours. If the host says no or does not answer in that time, the request closes and you can send one to another place.',
        },
        {
          q: 'Do I pay for my stay through aangan?',
          a: 'No. The price of your stay, ride, meal or purchase, and any advance, is paid directly to the business, on their terms. aangan never receives that money, so it cannot refund it.',
        },
      ],
    },
    {
      h: 'aangan pass',
      items: [
        {
          q: 'What is the aangan pass?',
          a: 'An optional pass (the policies call it the Traveller Pass): ₹1 for the first year, then ₹12 a year, GST included. With it, sending requests is free, and hosts see a Member badge on your requests.',
        },
        {
          q: 'Does the pass renew by itself?',
          a: 'No. It lasts one year and never renews automatically, so there is nothing to cancel. You can end it at any time from Membership.',
        },
        {
          q: 'Can I get my money back for the pass?',
          a: 'Yes, in full, if you ask within 7 days of paying. After that it is not refundable.',
        },
      ],
    },
    {
      h: 'Payments and refunds',
      items: [
        {
          q: 'When is money refunded automatically?',
          a: 'When you are charged the ₹1 fee but the request is not sent (for example, its dates were taken while you were paying), and when a technical fault charges you twice. You do not need to ask.',
        },
        {
          q: 'How long does a refund take?',
          a: 'It goes back to the way you paid, through Razorpay, and normally reaches you 5 to 7 working days after we issue it. If you ask us for a refund, we reply within 2 working days and decide within 7.',
        },
        {
          q: 'The host cancelled. Who refunds what I paid them?',
          a: 'The host, under their own cancellation terms, since that money was paid to them. We can help you get in touch, and help you find another place where we can.',
          link: { to: '/refunds', label: 'Refunds' },
        },
      ],
    },
    {
      h: 'Account and privacy',
      items: [
        {
          q: 'How do I sign in?',
          a: 'With your mobile number. We send a one-time code by WhatsApp (or SMS); there are no passwords. You need to be 18 or older to have an account.',
        },
        {
          q: 'How do I delete my account?',
          a: 'From the app or the website, in a few taps, or by writing to us at {{email}}. Deleting is permanent: your account, bookings, saved places, reviews and, for hosts, listings and documents are removed.',
          link: { to: '/delete-account', label: 'Delete Account' },
        },
        {
          q: 'What do you do with my data?',
          a: 'We use it to run your account, your requests and your payments, and we do not sell it. The Privacy Policy lists what we collect, who processes it for us and how long we keep it.',
          link: { to: '/privacy', label: 'Privacy' },
        },
      ],
    },
    {
      h: 'For hosts',
      items: [
        {
          q: 'How do I list my business?',
          a: 'Open List your business and follow the steps: your business, its location, photos, prices and your documents. Nothing is paid at sign-up.',
          link: { to: '/provider/onboard', label: 'List your business' },
        },
        {
          q: 'What does listing cost?',
          a: 'Listing is free until 2 of your bookings are completed. After that each listing needs a listing plan: ₹499 a year for a homestay, driver or guide, or ₹99 a year for a café, each plus 18% GST. Local shops list free.',
        },
        {
          q: 'Why do you check my documents?',
          a: 'So travellers can trust every listing. Your documents are checked before your listing goes live. They are kept private and never shown on your listing.',
        },
        {
          q: 'What happens when I get a booking request?',
          a: "You see it on your Business dashboard and hear about it by WhatsApp or email. Accept or decline within 24 hours, from the dashboard or with the Accept and Decline buttons on the WhatsApp message, or the request closes. Accepting confirms the booking, and you both see each other's numbers.",
        },
        {
          q: 'Does the plan renew automatically?',
          a: 'No. It lasts a year and never renews by itself. Within 7 days of paying, if your listing has not gone live that year, you can have the payment back in full.',
        },
      ],
    },
  ] as FaqSection[],
};

/* ── Contact (a policy document: frontend/src/components/LegalDocument.tsx) ── */

/** One block of a policy document (LegalDocument `Block`). */
export interface LegalBlock {
  h: string;
  p?: string;
  items?: string[];
  note?: string;
  sub?: LegalBlock[];
  /** `officer` marks the grievance card, which also names the officer from COMPANY. */
  contact?: { name: string; email: string; phone?: string; address: string; officer?: boolean };
}

export interface LegalDoc {
  title: string;
  updated: string;
  intro: string[];
  sections: LegalBlock[];
}

const ADDRESS = 'Ward 4, Krishna Nagar, 1-149, Manbir Thapa Road, Mirik, West Bengal 734214';

export const CONTACT: LegalDoc = {
  title: 'Contact Us',
  updated: 'Last updated: August 2026',
  intro: [
    '1Darjeeling is run by WBIN 1947 Studio LLP, a small team based in the Darjeeling hills. Whether you are a traveller with a question about a booking, a local business wanting to be listed, or someone with a complaint, this page tells you how to reach a person.',
    'We read everything that comes in and reply to most messages within 2 working days.',
  ],
  sections: [
    {
      h: '1. General Enquiries',
      p: 'For questions about the Platform, your account, a listing, or a booking:',
      contact: { name: 'aangan, a product of WBIN 1947 Studio LLP', email: '{{email}}', phone: PHONE, address: ADDRESS },
    },
    {
      h: '2. What to Include',
      p: 'A reply is much faster when the first message already carries what we need:',
      items: [
        'The mobile number registered to your account.',
        'The booking or listing this is about, and the date.',
        'What you expected to happen, and what happened instead.',
        'A screenshot, if something on screen looked wrong.',
      ],
      note: 'Please do not send card numbers, CVVs, UPI PINs or passwords. Nobody at 1Darjeeling will ever ask you for them, and anyone who does is not us.',
    },
    {
      h: '3. For Local Businesses',
      p: 'If you run a homestay, drive for visitors, guide, or keep a café or shop and would like to be listed, start from the "For Providers" page (aanganerp.in/provider/onboard), or write to us at the address above. We will guide you through what is needed, including the documents required to verify your business.',
    },
    {
      h: '4. Refunds and Payments',
      p: 'Refund requests, questions about a fee, and reports of a duplicate charge should go to the address above with "Refund" in the subject line. Our Refund & Cancellation Policy sets out what is refundable and the timelines we work to.',
    },
    {
      h: '5. Grievance Redressal',
      p: 'In line with the Consumer Protection (E-Commerce) Rules, 2020 and the Information Technology Rules, complaints that are not resolved through ordinary support can be escalated to our Grievance Officer.',
      items: [
        'Write to the address below with "Grievance" in the subject line.',
        'Every grievance is acknowledged within 48 hours of receipt.',
        'Every grievance is resolved within one month of receipt.',
        'You will be given a reference for your complaint and told the outcome with reasons.',
      ],
      contact: { name: 'Grievance Officer, WBIN 1947 Studio LLP', email: '{{email}}', phone: PHONE, address: ADDRESS, officer: true },
    },
    {
      h: '6. Reporting a Listing or a Safety Concern',
      p: 'If a listing is inaccurate, misleading, or unsafe  or if something happened during a stay or ride that we should know about  tell us at once with "Report" in the subject line. Safety reports are looked at the same day, and we may suspend a listing while we investigate.',
      note: 'If you are in immediate danger, contact the local police first. In India, dial 112.',
    },
    {
      h: '7. Privacy and Your Data',
      p: 'Requests to access, correct or delete your personal data are handled under our Privacy Policy. You can delete your account yourself from your dashboard at any time; write to us if you would like us to do it for you.',
    },
  ],
};

/** The labels LegalDocument's contact card reads from privacy.* on the website. */
export const LEGAL_LABELS = {
  eyebrow: 'Policies',
  officer: 'Grievance Officer:',
  email: 'Email:',
  phone: 'Phone:',
  address: 'Address:',
};

/* ── Responsible tourism ─────────────────────────────────────────────────── */

export const RESPONSIBLE = {
  eyebrow: 'Community pledge',
  title: 'Responsible Tourism',
  intro:
    'Darjeeling is a fragile Himalayan place. Six promises keep it that way. Ask them of yourself and of anyone you travel with.',
  promises: [
    { b: 'Say no to plastic.', t: 'Carry your own bottle, bag and cup.' },
    { b: 'Stay local.', t: 'Choose homestays. Your money reaches the family that hosts you.' },
    { b: 'Respect wildlife.', t: 'Do not feed or chase animals. Watch from far.' },
    { b: 'Save the tea gardens.', t: 'Walk on marked paths only.' },
    { b: 'Honour culture.', t: 'Ask before you photograph monasteries, rituals and people.' },
    { b: 'Keep it quiet.', t: 'Keep noise low. Quiet hours are 8 pm to 6 am.' },
  ],
};
