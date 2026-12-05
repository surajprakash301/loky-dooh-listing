import { toggleEmployeeCodeAction } from "@/actions/orders";
import { CopyCode } from "@/components/admin/copy-code";
import { EmployeeCodeCreate } from "@/components/admin/employee-code-create";
import { PageHeader, Panel } from "@/components/portal/shell";
import { BookingOrder, EmployeeCode } from "@/db";
import { formatDateLong } from "@/lib/format";
import { requireRole } from "@/lib/server/auth";

export const metadata = { title: "Employee codes — Loky Media Admin" };

export default async function EmployeeCodesPage() {
  await requireRole("admin");
  const codes = await EmployeeCode.findAll({ order: [["createdAt", "DESC"]] });
  const orders = codes.length ? await BookingOrder.findAll({ where: { employeeCode: codes.map((c) => c.code) }, attributes: ["employeeCode"] }) : [];
  const used = new Map<string, number>();
  for (const o of orders) used.set(o.employeeCode!, (used.get(o.employeeCode!) ?? 0) + 1);

  return (
    <>
      <PageHeader title="Employee codes" subtitle="A team member adds their code while booking for a customer, so the order records who placed it. Codes give no discount." actions={<EmployeeCodeCreate />} />
      <div className="px-6 py-6 md:px-8">
        <Panel title={`Codes (${codes.length})`}>
          {codes.length === 0 ? (
            <p className="py-10 text-center text-[14px] text-ink-soft">No employee codes yet. Use “Add employee code” to make the first one.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-[13.5px]" data-testid="employee-code-table">
                <thead className="text-[11px] font-semibold tracking-wide text-v-muted uppercase">
                  <tr><th className="py-2 pr-3 text-left">Code</th><th className="py-2 pr-3 text-left">Team member</th><th className="py-2 pr-3 text-left">Orders</th><th className="py-2 pr-3 text-left">Status</th><th className="py-2 text-right">Actions</th></tr>
                </thead>
                <tbody>
                  {codes.map((c) => (
                    <tr key={c.id} className="border-t border-v-line align-top" data-testid={`employee-code-row-${c.id}`}>
                      <td className="py-3 pr-3"><CopyCode code={c.code} /></td>
                      <td className="py-3 pr-3"><p className="font-semibold">{c.name}</p><p className="text-[11.5px] text-v-muted">Added {formatDateLong(c.createdAt)}</p></td>
                      <td className="py-3 pr-3 tabular-nums">{used.get(c.code) ?? 0}</td>
                      <td className="py-3 pr-3">
                        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide whitespace-nowrap uppercase ${c.isActive ? "bg-v-chip text-v-deep" : "bg-v-line text-v-muted"}`}><span className="size-1.5 rounded-full bg-current" /> {c.isActive ? "Active" : "Inactive"}</span>
                      </td>
                      <td className="py-3 text-right"><form action={toggleEmployeeCodeAction.bind(null, c.id)}><button className="font-semibold whitespace-nowrap text-v-deep hover:underline">{c.isActive ? "Mark inactive" : "Mark active"}</button></form></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}
