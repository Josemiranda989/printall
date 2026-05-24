import { describe, expect, test } from "vitest";
import {
  createMockPB,
  createApiContext,
  jsonRequest,
} from "../../../../../test-utils/admin-api-mocks";
import { PATCH } from "./paid";

describe("PATCH /admin/api/supply_sales/[id]/paid", () => {
  test("is_paid: true → registra un pago automático y deja is_paid true", async () => {
    const pb = createMockPB();
    pb._getCollection("supply_sales").getOne.mockResolvedValue({ id: "ss1", total: 61000 });
    pb._getCollection("supply_sales").update.mockResolvedValue({});
    pb._getCollection("payments")
      .getFullList.mockResolvedValueOnce([]) // existing (antes)
      .mockResolvedValueOnce([{ id: "new", auto: true, amount: 61000 }]); // final
    pb._getCollection("payments").create.mockResolvedValue({});

    const ctx = createApiContext({
      params: { id: "ss1" },
      request: jsonRequest("http://test/api", "PATCH", { is_paid: true }),
      locals: { adminPB: pb },
    });

    const res = await PATCH(ctx);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, is_paid: true });

    const createCall = pb._getCollection("payments").create.mock.calls[0][0];
    expect(createCall.amount).toBe(61000);
    expect(createCall.auto).toBe(true);
    expect(createCall.target_type).toBe("sale");
    expect(pb._getCollection("supply_sales").update).toHaveBeenCalledWith("ss1", {
      is_paid: true,
    });
  });

  test("is_paid: false → borra el pago automático y deja is_paid false", async () => {
    const pb = createMockPB();
    pb._getCollection("supply_sales").getOne.mockResolvedValue({ id: "ss1", total: 61000 });
    pb._getCollection("supply_sales").update.mockResolvedValue({});
    pb._getCollection("payments")
      .getFullList.mockResolvedValueOnce([{ id: "pay_auto", auto: true, amount: 61000 }])
      .mockResolvedValueOnce([]);
    pb._getCollection("payments").delete.mockResolvedValue({});

    const ctx = createApiContext({
      params: { id: "ss1" },
      request: jsonRequest("http://test/api", "PATCH", { is_paid: false }),
      locals: { adminPB: pb },
    });

    const res = await PATCH(ctx);
    expect(res.status).toBe(200);
    expect(pb._getCollection("payments").delete).toHaveBeenCalledWith("pay_auto");
    expect(pb._getCollection("payments").create).not.toHaveBeenCalled();
    expect(pb._getCollection("supply_sales").update).toHaveBeenCalledWith("ss1", {
      is_paid: false,
    });
  });

  test("is_paid: true pero ya cubierto por pagos manuales → no crea pago auto", async () => {
    const pb = createMockPB();
    pb._getCollection("supply_sales").getOne.mockResolvedValue({ id: "ss1", total: 61000 });
    pb._getCollection("supply_sales").update.mockResolvedValue({});
    pb._getCollection("payments").getFullList.mockResolvedValue([
      { id: "m", auto: false, amount: 61000 },
    ]);

    const ctx = createApiContext({
      params: { id: "ss1" },
      request: jsonRequest("http://test/api", "PATCH", { is_paid: true }),
      locals: { adminPB: pb },
    });

    const res = await PATCH(ctx);
    expect(res.status).toBe(200);
    expect(pb._getCollection("payments").create).not.toHaveBeenCalled();
  });

  test("sin auth → 401", async () => {
    const ctx = createApiContext({
      params: { id: "ss1" },
      request: jsonRequest("http://test/api", "PATCH", { is_paid: true }),
      locals: { adminPB: null },
    });
    expect((await PATCH(ctx)).status).toBe(401);
  });

  test("id vacío → 400", async () => {
    const pb = createMockPB();
    const ctx = createApiContext({
      params: { id: "" },
      request: jsonRequest("http://test/api", "PATCH", { is_paid: true }),
      locals: { adminPB: pb },
    });
    expect((await PATCH(ctx)).status).toBe(400);
  });

  test("JSON inválido → 400", async () => {
    const pb = createMockPB();
    const req = new Request("http://test/api", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: "{ broken",
    });
    const ctx = createApiContext({ params: { id: "ss1" }, request: req, locals: { adminPB: pb } });
    expect((await PATCH(ctx)).status).toBe(400);
  });

  test("body sin is_paid → 422", async () => {
    const pb = createMockPB();
    const ctx = createApiContext({
      params: { id: "ss1" },
      request: jsonRequest("http://test/api", "PATCH", {}),
      locals: { adminPB: pb },
    });
    expect((await PATCH(ctx)).status).toBe(422);
  });

  test("is_paid no booleano → 422", async () => {
    const pb = createMockPB();
    const ctx = createApiContext({
      params: { id: "ss1" },
      request: jsonRequest("http://test/api", "PATCH", { is_paid: "yes" }),
      locals: { adminPB: pb },
    });
    expect((await PATCH(ctx)).status).toBe(422);
  });

  test("venta no existe → 404", async () => {
    const pb = createMockPB();
    pb._getCollection("supply_sales").getOne.mockRejectedValue(new Error("not found"));
    const ctx = createApiContext({
      params: { id: "nonexistent" },
      request: jsonRequest("http://test/api", "PATCH", { is_paid: true }),
      locals: { adminPB: pb },
    });
    expect((await PATCH(ctx)).status).toBe(404);
  });

  test("falla al sincronizar el pago → 500", async () => {
    const pb = createMockPB();
    pb._getCollection("supply_sales").getOne.mockResolvedValue({ id: "ss1", total: 61000 });
    pb._getCollection("payments").getFullList.mockRejectedValue(new Error("db error"));
    const ctx = createApiContext({
      params: { id: "ss1" },
      request: jsonRequest("http://test/api", "PATCH", { is_paid: true }),
      locals: { adminPB: pb },
    });
    expect((await PATCH(ctx)).status).toBe(500);
  });
});
