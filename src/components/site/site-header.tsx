import Link from "next/link";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { AdvertiserLogin } from "@/components/auth/advertiser-login";
import { pageFrame } from "@/components/ref/page-frame";
import { SiteNav } from "@/components/ref/site-nav";
import { logoutAction } from "@/actions/auth";
import { getSession } from "@/lib/server/auth";
import { homeFor } from "@/lib/session";
import { cn } from "@/lib/utils";

type Variant = "listing" | "detail";

export async function SiteHeader({
  tone = "light",
  className,
}: {
  /** Kept for the pages that pass it; both variants draw the same header. */
  variant?: Variant;
  /** "dark" sits on top of a dark hero (the home page) instead of on its own white bar. */
  tone?: "light" | "dark";
  className?: string;
}) {
  const dark = tone === "dark";
  const session = await getSession();
  const pendingCode = session ? null : ((await cookies()).get("loky_otp_uid")?.value ? ((await cookies()).get("loky_dev_otp")?.value ?? "") : null);
  const initials = session ? session.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase() : "SP";
  const pill = cn(
    "flex h-10 shrink-0 items-center rounded-full border px-4 font-[family-name:var(--font-manrope)] text-[14px] font-semibold leading-none whitespace-nowrap transition-colors sm:text-[15px]",
    dark ? "border-white/25 text-white hover:bg-white/10" : "border-[#e7e7e7] text-[#212121] hover:bg-[#f8f8f8]",
  );
  return (
    <header
      data-site-header
      className={cn(
        "h-[72px] w-full border-b",
        dark ? "absolute inset-x-0 top-0 z-30 border-white/10 text-white" : "sticky top-0 z-[900] border-[#e7e7e7] bg-white text-[#212121]",
        className,
      )}
    >
      <div className={`${pageFrame} relative flex h-full items-center justify-between gap-4`}>
        <Link href="/" className="relative block h-[34px] w-[87px] shrink-0" aria-label="LOKY MEDIA">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={dark ? "/assets/logo/loky-logo-light.svg" : "/assets/logo/loky-logo.png"} alt="LOKY MEDIA" width={87} height={34} className="h-[34px] w-[87px]" />
        </Link>
        <div className="hidden min-w-0 flex-1 justify-center md:flex">
          <Suspense><SiteNav tone={tone} /></Suspense>
        </div>
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {session ? (
            <>
              <Link href={session.role === "customer" ? "/orders" : homeFor(session.role)} className={pill} data-testid="orders-link">
                {session.role === "customer" ? "My campaigns" : "My portal"}
              </Link>
              <Link href={session.role === "customer" ? "/orders" : homeFor(session.role)} title={session.name} className="flex items-center gap-2">
                <span className={cn("grid size-9 place-items-center rounded-full border text-[12px] font-bold", dark ? "border-[#05df72] bg-[#05df72]/15 text-[#05df72]" : "border-lk bg-lk/10 text-lk")}>{initials}</span>
                <span className="hidden text-[14px] font-semibold xl:inline">{session.name.split(" ")[0]}</span>
              </Link>
              <form action={logoutAction}>
                <button type="submit" className={cn("text-[13px] font-semibold whitespace-nowrap", dark ? "text-white/70 hover:text-white" : "text-[#667085] hover:text-[#212121]")}>Sign out</button>
              </form>
            </>
          ) : (
            <>
              <Link href="/orders" className={pill}>My campaigns</Link>
              <Suspense fallback={<span className={cn("block size-9 rounded-full border", dark ? "border-[#05df72]" : "border-lk")} />}>
                <AdvertiserLogin pendingCode={pendingCode} variant="icon" light={dark} />
              </Suspense>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
