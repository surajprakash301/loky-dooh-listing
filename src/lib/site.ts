/**
 * The public address search engines should use for this deployment. Set NEXT_PUBLIC_SITE_URL where the
 * site is served from another domain, so canonical links, the sitemap and sharing images point at pages
 * that exist there.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://loky-media-web.vercel.app").replace(/\/+$/, "");
export const SITE_NAME = "LOKY MEDIA";

/** Contact details already printed on every quotation. */
export const SITE_CONTACT = { phone: "+91 7091688336", email: "support@lokymedia.com" } as const;

export const LISTING_PATH = "/listing";
export const SCREEN_MAP_PATH = "/listing?view=map";
export const screenPath = (code: string) => `/billboard/${code}`;

export const absoluteUrl = (path: string) => new URL(path, `${SITE_URL}/`).toString();

const ORGANIZATION_ID = `${SITE_URL}/#organization`;
const telephone = SITE_CONTACT.phone.replace(/\s+/g, "");

/** Only facts this project already publishes: no legal name, address or social profiles are on record here. */
export const organizationJsonLd = {
  "@type": "Organization",
  "@id": ORGANIZATION_ID,
  name: SITE_NAME,
  url: `${SITE_URL}/`,
  logo: absoluteUrl("/assets/logo/loky-logo-square.png"),
  email: SITE_CONTACT.email,
  telephone,
  contactPoint: { "@type": "ContactPoint", contactType: "sales", telephone, email: SITE_CONTACT.email, areaServed: "IN" },
};

export const websiteJsonLd = {
  "@type": "WebSite",
  "@id": `${SITE_URL}/#website`,
  name: SITE_NAME,
  url: `${SITE_URL}/`,
  inLanguage: "en-IN",
  publisher: { "@id": ORGANIZATION_ID },
};

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}
