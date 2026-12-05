import { CreationOptional, DataTypes, ForeignKey, InferAttributes, InferCreationAttributes, Model, NonAttribute } from "sequelize";
import { User, sequelize } from "./models";
import { CustomerQuotation } from "./quote-models";
import type { AttemptState, BookingMethod, OrderStatus } from "@/lib/orders";

const ID = { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true } as const;
const FK = { type: DataTypes.INTEGER, allowNull: false } as const;
const TS = { createdAt: DataTypes.DATE(3), updatedAt: DataTypes.DATE(3) };

/* ---------- booking_orders: an advertiser's booking of one quotation ---------- */
export class BookingOrder extends Model<InferAttributes<BookingOrder>, InferCreationAttributes<BookingOrder>> {
  declare id: CreationOptional<number>;
  /** Shown to the customer and the desk, e.g. LKY-B-2026-00012. */
  declare reference: string;
  declare userId: ForeignKey<User["id"]>;
  declare quotationId: ForeignKey<CustomerQuotation["id"]>;
  /** "q<quotationId>" while the order stands, null once cancelled. Unique, so a quotation can only have one standing order. */
  declare activeKey: string | null;
  declare method: BookingMethod;
  declare status: CreationOptional<OrderStatus>;
  /** YYYY-MM-DD. The campaign runs from startDate to endDate, both included. */
  declare startDate: string;
  declare endDate: string;
  declare contactName: string;
  declare contactPhone: string;
  declare contactEmail: string | null;
  /** The Loky team member who placed the order, frozen here. Gives no discount. */
  declare employeeCode: string | null;
  declare employeeName: string | null;
  /** Whole rupees incl. GST, copied from the quotation when the order was placed. */
  declare total: number;
  declare termsAcceptedAt: Date;
  declare cancelReason: string | null;
  declare paidAt: Date | null;
  declare paidVia: "phonepe" | "offline" | null;
  declare paidReference: string | null;
  declare paidTest: CreationOptional<boolean>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
  declare quotation?: NonAttribute<CustomerQuotation>;
  declare user?: NonAttribute<User>;
  declare attempts?: NonAttribute<OrderPaymentAttempt[]>;
  declare events?: NonAttribute<OrderEvent[]>;
}
BookingOrder.init(
  {
    id: { ...ID },
    reference: { type: DataTypes.STRING(24), allowNull: false, unique: true },
    userId: { ...FK },
    quotationId: { ...FK },
    activeKey: { type: DataTypes.STRING(24), allowNull: true, unique: true },
    method: { type: DataTypes.STRING(12), allowNull: false },
    status: { type: DataTypes.STRING(12), allowNull: false, defaultValue: "requested" },
    startDate: { type: DataTypes.DATEONLY, allowNull: false },
    endDate: { type: DataTypes.DATEONLY, allowNull: false },
    contactName: { type: DataTypes.STRING(120), allowNull: false },
    contactPhone: { type: DataTypes.STRING(20), allowNull: false },
    contactEmail: { type: DataTypes.STRING(191), allowNull: true },
    employeeCode: { type: DataTypes.STRING(32), allowNull: true },
    employeeName: { type: DataTypes.STRING(80), allowNull: true },
    total: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
    termsAcceptedAt: { type: DataTypes.DATE(3), allowNull: false },
    cancelReason: { type: DataTypes.STRING(300), allowNull: true },
    paidAt: { type: DataTypes.DATE(3), allowNull: true },
    paidVia: { type: DataTypes.STRING(12), allowNull: true },
    paidReference: { type: DataTypes.STRING(120), allowNull: true },
    paidTest: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    ...TS,
  },
  { sequelize, modelName: "BookingOrder", tableName: "booking_orders", indexes: [{ fields: ["user_id"] }, { fields: ["quotation_id"] }] },
);

/* ---------- order_payment_attempts: one row per PhonePe checkout opened for an order ---------- */
export class OrderPaymentAttempt extends Model<InferAttributes<OrderPaymentAttempt>, InferCreationAttributes<OrderPaymentAttempt>> {
  declare id: CreationOptional<number>;
  declare orderId: ForeignKey<BookingOrder["id"]>;
  /** Our id for the checkout at PhonePe. */
  declare merchantOrderId: string;
  /** "o<orderId>" while the attempt is pending, null afterwards. Unique, so an order has at most one open checkout. */
  declare openKey: string | null;
  declare amountPaise: number;
  declare test: boolean;
  declare state: CreationOptional<AttemptState>;
  /** Only ever given to the customer who owns the order. */
  declare checkoutUrl: string | null;
  declare transactionId: string | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}
OrderPaymentAttempt.init(
  {
    id: { ...ID },
    orderId: { ...FK },
    merchantOrderId: { type: DataTypes.STRING(60), allowNull: false, unique: true },
    openKey: { type: DataTypes.STRING(24), allowNull: true, unique: true },
    amountPaise: { type: DataTypes.BIGINT, allowNull: false },
    test: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    state: { type: DataTypes.STRING(12), allowNull: false, defaultValue: "pending" },
    checkoutUrl: { type: DataTypes.TEXT, allowNull: true },
    transactionId: { type: DataTypes.STRING(120), allowNull: true },
    ...TS,
  },
  { sequelize, modelName: "OrderPaymentAttempt", tableName: "order_payment_attempts", indexes: [{ fields: ["order_id"] }] },
);

/* ---------- order_events: what happened to an order, oldest first ---------- */
export class OrderEvent extends Model<InferAttributes<OrderEvent>, InferCreationAttributes<OrderEvent>> {
  declare id: CreationOptional<number>;
  declare orderId: ForeignKey<BookingOrder["id"]>;
  declare event: string;
  declare note: CreationOptional<string>;
  /** The staff member who did it. Null when the customer or PhonePe caused the change. */
  declare byName: string | null;
  declare createdAt: CreationOptional<Date>;
}
OrderEvent.init(
  {
    id: { ...ID },
    orderId: { ...FK },
    event: { type: DataTypes.STRING(32), allowNull: false },
    note: { type: DataTypes.STRING(400), allowNull: false, defaultValue: "" },
    byName: { type: DataTypes.STRING(120), allowNull: true },
    createdAt: DataTypes.DATE(3),
  },
  { sequelize, modelName: "OrderEvent", tableName: "order_events", updatedAt: false, indexes: [{ fields: ["order_id"] }] },
);

/* ---------- employee_codes: says which Loky team member placed an order; gives no discount ---------- */
export class EmployeeCode extends Model<InferAttributes<EmployeeCode>, InferCreationAttributes<EmployeeCode>> {
  declare id: CreationOptional<number>;
  declare code: string;
  declare name: string;
  declare isActive: CreationOptional<boolean>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}
EmployeeCode.init(
  {
    id: { ...ID },
    code: { type: DataTypes.STRING(32), allowNull: false, unique: true },
    name: { type: DataTypes.STRING(80), allowNull: false },
    isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    ...TS,
  },
  { sequelize, modelName: "EmployeeCode", tableName: "employee_codes" },
);

BookingOrder.belongsTo(CustomerQuotation, { as: "quotation", foreignKey: "quotationId" });
BookingOrder.belongsTo(User, { as: "user", foreignKey: "userId", constraints: false });
BookingOrder.hasMany(OrderPaymentAttempt, { as: "attempts", foreignKey: "orderId", onDelete: "CASCADE" });
BookingOrder.hasMany(OrderEvent, { as: "events", foreignKey: "orderId", onDelete: "CASCADE" });
OrderPaymentAttempt.belongsTo(BookingOrder, { as: "order", foreignKey: "orderId" });
