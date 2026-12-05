import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { CategoryArt } from "@/components/home/category-art";
import { HeroSearch } from "@/components/home/hero-search";
import { pageFrame } from "@/components/ref/page-frame";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { formatINR } from "@/lib/format";
import { LISTING_PATH, SCREEN_MAP_PATH, SITE_CONTACT, screenPath } from "@/lib/site";

/** One published screen, as the home page shows it. */
export type HomeScreen = {
  code: string;
  locality: string;
  landmark: string | null;
  /** e.g. "25×15 ft" */
  size: string;
  /** e.g. "LED" */
  display: string;
  /** cover photo first */
  images: string[];
  /** Rate for one slot before GST: the monthly package when the screen has one, else the daily rate. */
  rate: { amount: number; per: "month" | "day"; slotSeconds: number } | null;
};

const HERO_PHOTO = "/assets/home/hero-lume-patna.jpg";

/**
 * Screens shown on the home page, in order, with the clearest catalogue photo of each.
 * Several first photos have coloured marker boxes drawn on them. A screen that leaves the
 * catalogue is skipped, and one whose photos change falls back to its main photo.
 */
const FEATURED: { code: string; photo: number | "hero" }[] = [
  { code: "00010", photo: "hero" },
  { code: "00027", photo: 3 },
  { code: "00015", photo: 1 },
  { code: "00017", photo: 2 },
];
const ROADSIDE_PHOTO = { code: "00018", photo: 3 };

const CATEGORY_TABS = [
  { label: "Roadside", icon: "cat-road", live: true },
  { label: "Malls", icon: "cat-mall", live: false },
  { label: "Airport", icon: "cat-airport", live: false },
  { label: "Railway station", icon: "cat-railway", live: false },
  { label: "Shopping complexes", icon: "cat-shopping", live: false },
  { label: "Fuel stations", icon: "cat-fuel", live: false },
];

const COMING_SOON = [
  { id: "mall", title: "Malls", body: "Plan by mall, floor and zone." },
  { id: "airport", title: "Airport", body: "Plan by arrivals and departures." },
  { id: "railway", title: "Railway stations", body: "Plan by entrance, hall and platform." },
] as const;

const STEPS = [
  { title: "Choose your screens", body: "Compare locations, sizes and monthly rates. Add the screens you like to your campaign." },
  { title: "Get your quotation", body: "Pick 1, 3, 6 or 12 months and your ad slot length, and see the price with GST in a quotation." },
  { title: "Send a booking request", body: "Send a booking request from your quotation. The LOKY team checks it and confirms your booking." },
];

const heading = "font-[family-name:var(--font-manrope)] font-bold tracking-[-0.035em]";
const focusDark = "focus-visible:outline-white";

function photoOf(screen: HomeScreen, photo: number | "hero") {
  return photo === "hero" ? HERO_PHOTO : (screen.images[photo] ?? screen.images[0] ?? HERO_PHOTO);
}

const monthlyRates = (screens: HomeScreen[]) => screens.flatMap((screen) => (screen.rate?.per === "month" ? [screen.rate.amount] : []));

function Arrow() {
  return (
    <svg aria-hidden viewBox="0 0 20 20" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 10h12M11 5l5 5-5 5" />
    </svg>
  );
}

function SectionHead({ id, title, children }: { id: string; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
      <h2 id={id} className={`${heading} max-w-[20ch] text-[32px] leading-[1.08] md:text-[44px]`}>
        {title}
      </h2>
      {children}
    </div>
  );
}

function Hero({ screens, areas }: { screens: HomeScreen[]; areas: string[] }) {
  const displays = [...new Set(screens.map((screen) => screen.display))].sort();
  const sizes = [...new Set(screens.map((screen) => screen.size))].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  return (
    <>
      <section className="relative isolate overflow-hidden rounded-b-[28px] bg-[#05080b] text-white md:rounded-b-[44px]">
        <div className="absolute inset-x-0 bottom-0 -z-10 h-[68%] [mask-image:linear-gradient(to_bottom,transparent,#000_28%)] lg:inset-y-0 lg:right-0 lg:left-auto lg:h-full lg:w-[66%] lg:[mask-image:linear-gradient(to_right,transparent,#000_38%)]">
          <Image
            src={HERO_PHOTO}
            alt="LOKY LED billboard lit up at night above a building in Patna"
            fill
            preload
            sizes="(min-width: 1024px) 66vw, 160vw"
            className="object-cover object-[52%_40%] lg:object-[50%_52%]"
          />
        </div>
        <div aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-52 bg-gradient-to-t from-[#05080b] to-transparent" />

        <div className={`${pageFrame} flex min-h-[720px] flex-col pt-[116px] pb-28 md:min-h-[740px] lg:justify-center lg:pt-[130px] lg:pb-44`}>
          <h1 className={`${heading} text-[40px] leading-[1.02] min-[400px]:text-[44px] sm:text-[60px] lg:text-[76px]`}>
            <span className="block">Digital billboard</span> <span className="block">advertising</span>{" "}
            <span className="block text-[#05df72]">in Patna.</span>
          </h1>
          <p className="mt-5 max-w-[44ch] text-[17px] leading-relaxed text-white/80 md:text-[19px]">
            Choose LED and LCD screens across the city, compare monthly rates and get your quotation online.
          </p>
        </div>
      </section>

      <div className={`${pageFrame} relative z-10 -mt-24 lg:-mt-36`}>
        <nav aria-label="Screen categories" className="scrollbar-hide mx-auto w-fit max-w-full overflow-x-auto rounded-full bg-white p-1.5 shadow-[0_10px_30px_rgba(5,8,11,0.18)]">
          <ul className="flex w-max items-center gap-1">
            {CATEGORY_TABS.map((tab) => (
              <li key={tab.label}>
                <Link
                  href={tab.live ? LISTING_PATH : "#coming-soon"}
                  className={`flex h-11 items-center gap-2 rounded-full px-4 text-[14px] font-bold transition-colors ${
                    tab.live ? "bg-[#101512] text-white" : "text-[#475467] hover:bg-[#f2f5f3]"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/assets/icons/${tab.icon}.svg`} alt="" width={18} height={18} className={`size-[18px] ${tab.live ? "brightness-0 invert" : ""}`} />
                  {tab.label}
                  {tab.live ? null : <span className="text-[12px] font-semibold text-[#667085]">Soon</span>}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mt-3 rounded-[24px] bg-white p-3 shadow-[0_24px_70px_rgba(5,8,11,0.16)] md:rounded-[28px] md:p-4">
          <HeroSearch areas={areas} displays={displays} sizes={sizes} />
        </div>
      </div>
    </>
  );
}

function Facts({ screens, areas }: { screens: HomeScreen[]; areas: string[] }) {
  if (screens.length === 0) return null;
  const monthly = monthlyRates(screens);
  const facts = [
    { value: String(screens.length), label: "locations to book in Patna" },
    { value: String(areas.length), label: "areas to choose from" },
    ...(monthly.length > 0 ? [{ value: `${formatINR(Math.min(...monthly))}/month`, label: "lowest monthly rate, excl. GST" }] : []),
    { value: "1 month", label: "shortest campaign" },
  ];
  return (
    <dl className={`${pageFrame} grid grid-cols-2 gap-x-6 gap-y-7 py-12 md:grid-cols-4 md:py-14`}>
      {facts.map((fact) => (
        <div key={fact.label} className="flex flex-col-reverse justify-end border-l-2 border-lk pl-4">
          <dt className="mt-1 text-[14px] text-[#667085]">{fact.label}</dt>
          <dd className={`${heading} text-[24px] leading-none tabular-nums lg:text-[32px]`}>{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Categories({ screens }: { screens: HomeScreen[] }) {
  const source = screens.find((screen) => screen.code === ROADSIDE_PHOTO.code);
  const photo = source ? photoOf(source, ROADSIDE_PHOTO.photo) : HERO_PHOTO;
  return (
    <section aria-labelledby="categories-title" className="bg-[#080d0a] py-16 text-white md:py-24">
      <div className={pageFrame}>
        <SectionHead id="categories-title" title="On the road today. More places soon.">
          <p className="max-w-[40ch] text-[16px] leading-relaxed text-white/70">
            Roadside screens are ready to book. We plan to add more categories as new locations join.
          </p>
        </SectionHead>

        <div id="coming-soon" className="mt-10 grid scroll-mt-6 gap-4 lg:grid-cols-2">
          <Link href={LISTING_PATH} className={`group relative isolate flex min-h-[380px] flex-col justify-end overflow-hidden rounded-[28px] p-6 md:p-8 lg:min-h-full ${focusDark}`}>
            {/* Catalogue photos can be uploads served by this app or by blob storage, so they are not run through next/image. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photo}
              alt="LOKY digital screens beside a busy Patna road at night"
              loading="lazy"
              decoding="async"
              className="absolute inset-0 -z-20 size-full object-cover transition-transform duration-700 group-hover:scale-[1.03] motion-reduce:transform-none"
            />
            <span aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
            <span className="mb-3 inline-flex w-fit items-center gap-2 rounded-full bg-[#05df72] px-3 py-1 text-[13px] font-bold text-[#03150b]">Available now</span>
            <span className={`${heading} text-[32px] leading-tight md:text-[40px]`}>Roadside screens</span>
            <span className="mt-3 inline-flex items-center gap-2 text-[16px] font-bold">
              See screens and rates <Arrow />
            </span>
          </Link>

          <ul className="grid gap-4">
            {COMING_SOON.map((category) => (
              <li
                key={category.id}
                className="grid grid-cols-[minmax(0,1fr)_42%] items-center gap-4 rounded-[24px] border border-white/10 bg-white/[0.035] p-5 md:px-7"
              >
                <div>
                  <p className="text-[13px] font-semibold text-[#05df72]">Coming soon</p>
                  <h3 className={`${heading} mt-1 text-[22px] leading-tight md:text-[26px]`}>{category.title}</h3>
                  <p className="mt-1.5 text-[14px] leading-snug text-white/65">{category.body}</p>
                </div>
                <CategoryArt id={category.id} />
              </li>
            ))}
          </ul>
        </div>

        <p className="mt-6 text-[15px] leading-relaxed text-white/70">
          Shopping complexes and fuel stations are also planned.{" "}
          <a
            href={`mailto:${SITE_CONTACT.email}?subject=${encodeURIComponent("New screen categories in Patna")}`}
            className={`inline-block py-1 font-bold text-white underline decoration-[#05df72] decoration-2 underline-offset-4 ${focusDark}`}
          >
            Ask for launch updates by email
          </a>
        </p>
      </div>
    </section>
  );
}

function ScreenCard({ screen, photo }: { screen: HomeScreen; photo: string }) {
  return (
    <li className="w-[78%] shrink-0 snap-start sm:w-auto">
      <Link href={screenPath(screen.code)} className="group block rounded-[24px]">
        <div className="relative block aspect-[4/5] overflow-hidden rounded-[24px] bg-[#101512]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photo}
            alt={`${screen.display} advertising screen in ${screen.locality}, Patna`}
            loading="lazy"
            decoding="async"
            className="absolute inset-0 size-full object-cover transition-transform duration-700 group-hover:scale-[1.03] motion-reduce:transform-none"
          />
          <div className="absolute top-4 left-4 rounded-full bg-black/65 px-3 py-1 text-[12px] font-bold text-white">
            {screen.size} {screen.display}
          </div>
        </div>
        <div className="mt-4 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h3 className={`${heading} text-[20px] leading-tight group-hover:text-lk`}>{screen.locality}</h3>
            {screen.landmark ? <div className="mt-1 line-clamp-1 text-[14px] text-[#667085]">{screen.landmark}</div> : null}
          </div>
          {screen.rate ? (
            <div className="shrink-0 text-right">
              <div className="block text-[17px] font-bold tabular-nums">{formatINR(screen.rate.amount)}</div>
              <div className="block text-[12px] text-[#667085]">
                per {screen.rate.per}, {screen.rate.slotSeconds} sec
              </div>
            </div>
          ) : null}
        </div>
      </Link>
    </li>
  );
}

function Screens({ screens, areas }: { screens: HomeScreen[]; areas: string[] }) {
  if (screens.length === 0) return null;
  const featured = FEATURED.flatMap(({ code, photo }) => {
    const screen = screens.find((item) => item.code === code);
    return screen ? [{ screen, photo: photoOf(screen, photo) }] : [];
  });
  const shown = featured.length > 0 ? featured : screens.slice(0, 4).map((screen) => ({ screen, photo: photoOf(screen, 0) }));
  return (
    <section aria-labelledby="screens-title" className="py-16 md:py-24">
      <div className={pageFrame}>
        <SectionHead id="screens-title" title="Digital screens across Patna">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[15px] font-bold">
            <Link href={SCREEN_MAP_PATH} className="py-2 underline decoration-[#d0d5dd] decoration-2 underline-offset-4 hover:decoration-lk">
              View map
            </Link>
            <Link href={LISTING_PATH} className="inline-flex items-center gap-2 py-2 text-lk hover:text-lk-hover">
              View all {screens.length} locations <Arrow />
            </Link>
          </div>
        </SectionHead>
        <ul className="scrollbar-hide -mx-4 mt-8 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 py-1 sm:mx-0 sm:mt-10 sm:grid sm:grid-cols-2 sm:gap-x-5 sm:gap-y-10 sm:overflow-visible sm:p-0 xl:grid-cols-4">
          {shown.map(({ screen, photo }) => (
            <ScreenCard key={screen.code} screen={screen} photo={photo} />
          ))}
        </ul>
        <nav aria-label="Screens by area" className="mt-10 flex flex-wrap items-center gap-2">
          <p className="mr-2 text-[14px] font-semibold text-[#667085]">Browse by area</p>
          {areas.map((area) => (
            <Link
              key={area}
              href={`${LISTING_PATH}?${new URLSearchParams({ area })}`}
              className="inline-flex h-10 items-center rounded-full border border-[#d9dedb] bg-white px-4 text-[14px] font-bold hover:border-lk hover:text-lk"
            >
              {area}
            </Link>
          ))}
        </nav>
      </div>
    </section>
  );
}

function Steps() {
  return (
    <section aria-labelledby="steps-title" className="bg-white py-16 md:py-24">
      <div className={`${pageFrame} grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16`}>
        <div className="flex flex-col items-start">
          <h2 id="steps-title" className={`${heading} max-w-[14ch] text-[32px] leading-[1.08] md:text-[44px]`}>
            How to book a billboard in Patna
          </h2>
          <Link href={LISTING_PATH} className="btn-loky-cta mt-7 inline-flex h-12 items-center gap-2 rounded-full px-6 text-[16px] font-bold">
            Choose screens <Arrow />
          </Link>
        </div>
        <ol className="border-t border-[#e4e7e5]">
          {STEPS.map((step, index) => (
            <li key={step.title} className="grid grid-cols-[40px_minmax(0,1fr)] gap-x-4 border-b border-[#e4e7e5] py-6 md:grid-cols-[64px_minmax(0,1fr)]">
              <span aria-hidden className={`${heading} text-[24px] leading-tight text-lk`}>
                {index + 1}
              </span>
              <div>
                <h3 className={`${heading} text-[21px] leading-tight md:text-[24px]`}>{step.title}</h3>
                <p className="mt-2 max-w-[56ch] text-[16px] leading-relaxed text-[#4a5565]">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Faqs({ screens, areas }: { screens: HomeScreen[]; areas: string[] }) {
  const monthly = monthlyRates(screens);
  const faqs: { question: string; answer: ReactNode }[] = [
    ...(monthly.length > 0
      ? [
          {
            question: "How much does billboard advertising cost in Patna?",
            answer: `Listed LOKY rates currently start at ${formatINR(Math.min(...monthly))} per month and go up to ${formatINR(Math.max(...monthly))} per month for one ad slot, before GST. The price depends on the location, the length of your ad slot and how many months you book.`,
          },
        ]
      : []),
    ...(areas.length > 0
      ? [
          {
            question: "Where are LOKY's screens in Patna?",
            answer: `You can currently choose screens in ${new Intl.ListFormat("en-IN").format(areas)}. The map shows where each one is.`,
          },
        ]
      : []),
    {
      question: "How long can a campaign run?",
      answer: "You can get a quotation for 1, 3, 6 or 12 months. LOKY checks each booking request before confirming it.",
    },
    {
      question: "How do I book a screen?",
      answer:
        "Add the screens you like to your campaign and create a quotation. You sign in with your mobile number and a one-time code, then send a booking request from the quotation. The LOKY team confirms the booking with you.",
    },
  ];
  return (
    <section aria-labelledby="faq-title" className="py-16 md:py-24">
      <div className={`${pageFrame} grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16`}>
        <div>
          <h2 id="faq-title" className={`${heading} text-[32px] leading-[1.08] md:text-[44px]`}>
            Questions, answered
          </h2>
          <a
            href={`tel:${SITE_CONTACT.phone.replace(/\s+/g, "")}`}
            className="mt-6 inline-flex h-12 items-center rounded-full border border-[#cfd6d2] bg-white px-6 text-[16px] font-bold hover:border-lk hover:text-lk"
          >
            Call LOKY on {SITE_CONTACT.phone}
          </a>
        </div>
        <div className="border-t border-[#dfe4e1]">
          {faqs.map((faq) => (
            <details key={faq.question} className="group border-b border-[#dfe4e1]">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-[18px] font-bold [&::-webkit-details-marker]:hidden">
                <h3>{faq.question}</h3>
                <svg
                  aria-hidden
                  viewBox="0 0 20 20"
                  className="size-5 shrink-0 text-lk transition-transform group-open:rotate-45 motion-reduce:transition-none"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                >
                  <path d="M10 4v12M4 10h12" />
                </svg>
              </summary>
              <p className="max-w-[62ch] pb-6 text-[16px] leading-relaxed text-[#4a5565]">{faq.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function HomePage({ screens }: { screens: HomeScreen[] }) {
  const areas = [...new Set(screens.map((screen) => screen.locality))].sort((a, b) => a.localeCompare(b));
  return (
    <div className="relative min-h-screen bg-[#f7f9f8] text-[#101512]">
      <SiteHeader tone="dark" />
      <main>
        <Hero screens={screens} areas={areas} />
        <Facts screens={screens} areas={areas} />
        <Categories screens={screens} />
        <Screens screens={screens} areas={areas} />
        <Steps />
        <Faqs screens={screens} areas={areas} />
      </main>
      <SiteFooter />
    </div>
  );
}
