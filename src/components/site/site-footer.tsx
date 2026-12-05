import Link from "next/link";
import { pageFrame } from "@/components/ref/page-frame";
import { LISTING_PATH, SCREEN_MAP_PATH, SITE_CONTACT } from "@/lib/site";

/** Only pages this site has. Company, legal and social links join when those pages exist. */
const COLUMNS = [
  {
    title: "Book",
    links: [
      { label: "All billboards", href: LISTING_PATH },
      { label: "Screen map", href: SCREEN_MAP_PATH },
      { label: "Create a quotation", href: "/quote/new" },
      { label: "My campaigns", href: "/orders" },
    ],
  },
  {
    title: "Partners",
    links: [
      { label: "Become a LOKY Partner", href: "/agency/register" },
      { label: "Staff and vendor sign-in", href: "/login" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-[#e7e7e7] bg-white text-[#212121]">
      <div className={`${pageFrame} grid gap-10 py-12 lg:grid-cols-[1.1fr_1.6fr_1.3fr]`}>
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/assets/logo/loky-logo.png" alt="LOKY MEDIA" width={87} height={34} className="h-[34px] w-[87px]" />
          <p className="mt-4 max-w-[34ch] text-[14px] leading-relaxed text-[#4a5565]">
            Digital out-of-home advertising for local brands. Live in Patna and expanding.
          </p>
        </div>

        <nav aria-label="Footer" className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {COLUMNS.map((column) => (
            <div key={column.title}>
              <p className="text-[12px] font-bold tracking-[0.1em] text-[#98a2b3] uppercase">{column.title}</p>
              <ul className="mt-3 flex flex-col gap-2.5">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="text-[14px] font-semibold text-[#212121] hover:text-lk">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className="flex flex-col gap-1.5 text-[14px] leading-relaxed text-[#4a5565]">
          <p className="text-[12px] font-bold tracking-[0.1em] text-[#98a2b3] uppercase">Contact</p>
          <a href={`tel:${SITE_CONTACT.phone.replace(/\s+/g, "")}`} className="w-fit font-bold text-[#212121] hover:text-lk">
            {SITE_CONTACT.phone}
          </a>
          <a href={`mailto:${SITE_CONTACT.email}`} className="w-fit font-bold text-[#212121] hover:text-lk">
            {SITE_CONTACT.email}
          </a>
        </div>
      </div>
      <div className="border-t border-[#f0f0f0]">
        <p className={`${pageFrame} py-4 text-[12px] text-[#64748b]`}>© LOKY MEDIA. All rights reserved.</p>
      </div>
    </footer>
  );
}
