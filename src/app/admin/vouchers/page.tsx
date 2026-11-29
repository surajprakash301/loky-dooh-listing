import { deleteVoucherAction, toggleVoucherAction } from "@/actions/vouchers";
import { CopyCode } from "@/components/admin/copy-code";
import { VoucherForm } from "@/components/admin/voucher-form";
import { PageHeader, Panel } from "@/components/portal/shell";
import { CustomerQuotation, User, Voucher } from "@/db";
import { formatDateLong } from "@/lib/format";
import { requireRole } from "@/lib/server/auth";

export const metadata = { title: "Vouchers — Loky Media Admin" };

export default async function VouchersPage() {
  await requireRole("admin");
  const vouchers = await Voucher.findAll({ order: [["createdAt", "DESC"]] });
  const ids = vouchers.map((v) => v.id);
  const userIds = Array.from(new Set(vouchers.map((v) => v.userId).filter((id): id is number => id != null)));
  const [users, quotations] = await Promise.all([
    userIds.length ? User.findAll({ where: { id: userIds }, attributes: ["id", "name", "phone", "email"] }) : [],
    ids.length ? CustomerQuotation.findAll({ where: { voucherId: ids }, attributes: ["id", "number", "voucherId"] }) : [],
  ]);
  const userOf = new Map(users.map((u) => [u.id, u]));
  const quotationOf = new Map(quotations.map((q) => [q.voucherId, q]));

  return (
    <>
      <PageHeader title="Vouchers" subtitle="Each voucher is made for one advertiser and works once. Send them the code; they enter it while creating a quotation." />
      {/* side by side only on wide screens; below that the form sits on top so the five-column table keeps its full width */}
      <div className="grid gap-6 px-6 py-6 md:px-8 2xl:grid-cols-[minmax(0,1fr)_420px]">
        <Panel title={`Vouchers (${vouchers.length})`}>
          {vouchers.length === 0 ? (
            <p className="py-8 text-center text-[14px] text-ink-soft">No vouchers yet. Create the first one on the right.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-[13.5px]" data-testid="voucher-table">
                <thead className="text-[11px] font-semibold tracking-wide text-v-muted uppercase">
                  <tr><th className="py-2 pr-3 text-left">Code</th><th className="py-2 pr-3 text-left">Advertiser</th><th className="py-2 pr-3 text-left">Voucher</th><th className="py-2 pr-3 text-left">Status</th><th className="py-2 text-right">Actions</th></tr>
                </thead>
                <tbody>
                  {vouchers.map((v) => {
                    const u = v.userId != null ? userOf.get(v.userId) : undefined;
                    const q = quotationOf.get(v.id);
                    const used = !!v.usedAt || !!q;
                    const status = used ? "Used" : v.isActive ? "Active" : "Inactive";
                    return (
                      <tr key={v.id} className="border-t border-v-line align-top" data-testid={`voucher-row-${v.id}`}>
                        <td className="py-3 pr-3">{v.code ? <CopyCode code={v.code} /> : <span className="text-v-muted">No code</span>}</td>
                        <td className="py-3 pr-3">
                          {u ? (
                            <>
                              <p className="font-semibold">{u.name}</p>
                              <p className="text-[12.5px] text-ink-soft">{[u.phone, u.email].filter(Boolean).join(" · ")}</p>
                            </>
                          ) : (
                            <span className="text-v-muted">{v.userId == null ? "Not assigned" : "Advertiser removed"}</span>
                          )}
                        </td>
                        <td className="py-3 pr-3">
                          <p className="font-semibold">{v.title} <span className="whitespace-nowrap text-v-deep">· {Number(v.discountPct)}% off</span></p>
                          {v.subtitle && <p className="text-[12.5px] text-ink-soft">{v.subtitle}</p>}
                          <p className="mt-0.5 text-[11.5px] text-v-muted">Created {formatDateLong(v.createdAt)}</p>
                        </td>
                        <td className="py-3 pr-3">
                          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide whitespace-nowrap uppercase ${status === "Active" ? "bg-v-chip text-v-deep" : status === "Used" ? "bg-v-orange-tint text-v-rust" : "bg-v-line text-v-muted"}`}>
                            <span className="size-1.5 rounded-full bg-current" /> {status}
                          </span>
                          {used && <p className="mt-1 text-[11.5px] whitespace-nowrap text-v-muted">{q ? `On ${q.number}` : ""}{v.usedAt ? `${q ? " · " : ""}${formatDateLong(v.usedAt)}` : ""}</p>}
                        </td>
                        <td className="py-3">
                          <div className="flex justify-end gap-3 whitespace-nowrap">
                            {!used && <form action={toggleVoucherAction.bind(null, v.id)}><button className="font-semibold text-v-deep hover:underline">{v.isActive ? "Mark inactive" : "Mark active"}</button></form>}
                            <form action={deleteVoucherAction.bind(null, v.id)}><button className="font-semibold text-v-red hover:underline">Delete</button></form>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
        <div className="order-first 2xl:order-last"><Panel title="New voucher"><div className="max-w-[640px]"><VoucherForm /></div></Panel></div>
      </div>
    </>
  );
}
