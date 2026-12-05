/* One-off: creates the booking tables (booking_orders, order_payment_attempts, order_events, employee_codes)
   on databases made before bookings existed. Only creates what is missing; never changes or drops a table. Safe to re-run. */
import type { Model, ModelStatic } from "sequelize";
import { sequelize } from "../src/db/models";
import "../src/db/quote-models";
import { BookingOrder, EmployeeCode, OrderEvent, OrderPaymentAttempt } from "../src/db/order-models";

async function main() {
  const models: ModelStatic<Model>[] = [BookingOrder, OrderPaymentAttempt, OrderEvent, EmployeeCode];
  for (const model of models) {
    await model.sync();
    console.log(`${model.getTableName()} ready (${await model.count()} rows)`);
  }
  await sequelize.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
