/* One-off: makes vouchers personal. Adds vouchers.code (unique), vouchers.user_id and vouchers.used_at on
   databases created before codes existed. Older vouchers were open to everyone; they get a code so they
   show in the admin list, stay unassigned (nobody can redeem them) and are marked used if a quotation
   already carries them. Safe to re-run. */
import { randomInt } from "node:crypto";
import { sequelize } from "../src/db/models";
import { CustomerQuotation, Voucher } from "../src/db/quote-models";

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const newCode = () => `LOKY-${Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("")}`;

async function main() {
  const pg = sequelize.getDialect() === "postgres";
  const cols = await sequelize.getQueryInterface().describeTable("vouchers");
  const add: [string, string][] = [
    ["code", "VARCHAR(24) NULL"],
    ["user_id", "INTEGER NULL"],
    ["used_at", pg ? "TIMESTAMP(3) WITH TIME ZONE NULL" : "DATETIME(3) NULL"],
  ];
  for (const [name, type] of add) {
    if (name in cols) continue;
    await sequelize.query(`ALTER TABLE vouchers ADD COLUMN ${name} ${type}`);
    console.log("added vouchers." + name);
  }
  const indexes = (await sequelize.getQueryInterface().showIndex("vouchers")) as { name: string }[];
  if (!indexes.some((i) => i.name === "vouchers_code_unique")) {
    await sequelize.query("CREATE UNIQUE INDEX vouchers_code_unique ON vouchers (code)");
    console.log("added unique index vouchers_code_unique");
  }
  const old = await Voucher.findAll({ where: { code: null } });
  for (const v of old) {
    const used = await CustomerQuotation.findOne({ where: { voucherId: v.id }, order: [["createdAt", "ASC"]] });
    await v.update({ code: newCode(), usedAt: used ? used.createdAt : null });
    console.log(`voucher #${v.id} "${v.title}" → ${v.code}${used ? " (already used)" : " (unassigned: cannot be redeemed)"}`);
  }
  console.log(`vouchers ready (${await Voucher.count()} rows, ${old.length} given a code)`);
  await sequelize.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
