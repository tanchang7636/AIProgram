import { pgTable, serial, timestamp, varchar, jsonb, index } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"



export const healthCheck = pgTable("health_check", {
	id: serial().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
});

/** 云同步：用户记录（user_key 主键，data 为整份 rocket100.v1 数据 JSON） */
export const rocketRecords = pgTable(
  "rocket_records",
  {
    userKey: varchar("user_key", { length: 64 }).primaryKey(),
    data: jsonb("data").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
  },
  (table) => [index("rocket_records_updated_at_idx").on(table.updatedAt)]
);

/** 云同步：换设备恢复用的 6 位同步码 → user_key */
export const rocketSyncCodes = pgTable(
  "rocket_sync_codes",
  {
    code: varchar("code", { length: 12 }).primaryKey(),
    userKey: varchar("user_key", { length: 64 }).notNull().references(() => rocketRecords.userKey, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
  },
  (table) => [index("rocket_sync_codes_user_key_idx").on(table.userKey)]
);