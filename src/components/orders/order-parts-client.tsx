/** The pieces of order-parts that need no server data, so client components can use them too. */
export const orderCard = "rounded-2xl border border-[#e0e0e0] bg-white p-5 md:p-6";

export function TestPaymentNote() {
  return <p className="rounded-lg bg-[#fff4e5] px-3 py-2 text-[12px] font-semibold text-[#b54708]">Test mode: no real money is taken.</p>;
}
