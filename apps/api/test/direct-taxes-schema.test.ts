import { eq, sql } from "drizzle-orm";
import type pg from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import { createDb, type Db } from "../src/db/client.js";
import { directTaxes, users } from "../src/db/schema.js";
import { seed } from "../src/db/seed.js";
import { resetDomain } from "./helpers.js";

type NewDirectTax = typeof directTaxes.$inferInsert;

describe("tabela direct_taxes", () => {
  let pool: pg.Pool;
  let db: Db;
  let base: NewDirectTax;

  beforeAll(() => {
    ({ pool, db } = createDb(inject("databaseUrl")));
  });

  beforeEach(async () => {
    await resetDomain(db);
    await seed(db, ["Usuário A", "Usuário B"]);
    const [person] = await db.select().from(users).where(eq(users.name, "Usuário A"));
    base = {
      householdId: person!.householdId,
      paidByUserId: person!.id,
      paidByJoint: false,
      createdByUserId: person!.id,
      taxType: "ipva",
      sphere: "estadual",
      paymentDocument: "dae",
      paymentDate: "2026-10-15",
      principalCents: 100000,
    };
  });

  afterAll(async () => {
    await pool.end();
  });

  it("CA-003-02: o banco calcula o total = principal + multa + juros", async () => {
    const [row] = await db
      .insert(directTaxes)
      .values({ ...base, fineCents: 2000, interestCents: 500 })
      .returning();
    expect(row!.totalCents).toBe(102500);

    const [updated] = await db
      .update(directTaxes)
      .set({ fineCents: 0 })
      .where(eq(directTaxes.id, row!.id))
      .returning();
    expect(updated!.totalCents).toBe(100500);
  });

  it("CA-003-03: multa e juros ficam R$ 0,00 quando não informados", async () => {
    const [row] = await db.insert(directTaxes).values(base).returning();
    expect(row!.fineCents).toBe(0);
    expect(row!.interestCents).toBe(0);
    expect(row!.totalCents).toBe(100000);
    expect(row!.paymentDate).toBe("2026-10-15");
    expect(row!.deletedAt).toBeNull();
  });

  it("R3: o total não pode ser gravado à mão", async () => {
    await expect(
      db.execute(sql`
        insert into direct_taxes (household_id, paid_by_user_id, created_by_user_id, tax_type,
          sphere, payment_document, payment_date, principal_cents, total_cents)
        values (${base.householdId}, ${base.paidByUserId}, ${base.createdByUserId}, 'ipva',
          'estadual', 'dae', '2026-10-15', 100000, 1)
      `),
    ).rejects.toThrow();
  });

  it("recusa principal zero e multa ou juros negativos", async () => {
    await expect(db.insert(directTaxes).values({ ...base, principalCents: 0 })).rejects.toThrow();
    await expect(db.insert(directTaxes).values({ ...base, fineCents: -1 })).rejects.toThrow();
    await expect(db.insert(directTaxes).values({ ...base, interestCents: -1 })).rejects.toThrow();
  });

  it("competência só no primeiro dia do mês", async () => {
    await db.insert(directTaxes).values({ ...base, referencePeriod: "2026-09-01" });
    await expect(
      db.insert(directTaxes).values({ ...base, referencePeriod: "2026-09-15" }),
    ).rejects.toThrow();
  });

  it("quem pagou: pessoa ou conjunto, nunca os dois nem nenhum", async () => {
    await db.insert(directTaxes).values({ ...base, paidByUserId: null, paidByJoint: true });
    await expect(db.insert(directTaxes).values({ ...base, paidByJoint: true })).rejects.toThrow();
    await expect(
      db.insert(directTaxes).values({ ...base, paidByUserId: null, paidByJoint: false }),
    ).rejects.toThrow();
  });
});
