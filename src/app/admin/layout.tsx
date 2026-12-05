import { PortalShell } from "@/components/portal/shell";
import { requireRole } from "@/lib/server/auth";

export const metadata = { title: "Admin — Loky Media" };

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const session = await requireRole("admin");
  return (
    <PortalShell
      session={session}
      title="Admin"
      nav={[
        { href: "/admin/orders", label: "Orders", sub: "Bookings & payments", icon: "review" },
        { href: "/admin/vendors", label: "Vendor onboarding", sub: "Pending · Approved · Rejected", icon: "review" },
        { href: "/admin/agencies", label: "Agencies", sub: "Partners & commissions", icon: "users" },
        { href: "/admin/vouchers", label: "Vouchers", sub: "Quotation discounts", icon: "list" },
        { href: "/admin/coupons", label: "Coupons", sub: "Agency promo codes", icon: "list" },
        { href: "/admin/employee-codes", label: "Employee codes", sub: "Who placed an order", icon: "users" },
        { href: "/admin/staff", label: "Staff accounts", sub: "Admins & representatives", icon: "users" },
      ]}
    >
      {children}
    </PortalShell>
  );
}
