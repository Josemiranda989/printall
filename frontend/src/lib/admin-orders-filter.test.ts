import { describe, it, expect } from "vitest";
import {
  buildOrdersFilter,
  excludePendingClose,
  buildPendingCloseFilter,
} from "./admin-orders-filter";

describe("buildOrdersFilter — ocultar finalizados (entregados Y pagados)", () => {
  it("por default oculta entregados+pagados", () => {
    expect(buildOrdersFilter({})).toContain('status != "delivered" || is_paid != true');
  });

  it("con show_finalized no agrega esa exclusión", () => {
    expect(buildOrdersFilter({ show_finalized: true })).not.toContain("is_paid != true");
  });
});

describe("excludePendingClose — qué queda en la tabla principal", () => {
  it("excluye los terminados (completed) y los entregados sin pagar", () => {
    const cond = excludePendingClose("");
    expect(cond).toContain('status != "completed"');
    expect(cond).toContain('status != "delivered" || is_paid = true');
  });

  it("se combina con un filtro base con &&", () => {
    expect(excludePendingClose('status = "pending"')).toContain("&&");
  });
});

describe("buildPendingCloseFilter — tabla 'Pendientes de cierre'", () => {
  const filter = buildPendingCloseFilter({});

  it("incluye TODOS los completed sin importar el pago", () => {
    // Este es el fix: un completed PAGADO (falta entregar) sigue pendiente.
    expect(filter).toContain('status = "completed"');
    expect(filter).toMatch(/status = "completed"\s*\|\|/);
  });

  it("incluye los entregados solo si NO están pagados", () => {
    expect(filter).toContain('status = "delivered" && is_paid = false');
  });

  it("NO incluye los entregados+pagados (esos son finalizados)", () => {
    // No debe haber una condición que acepte delivered con is_paid = true.
    expect(filter).not.toContain('status = "delivered" && is_paid = true');
  });

  it("ignora los filtros de status y paid del usuario (los fija la tabla)", () => {
    const withUserFilters = buildPendingCloseFilter({ status: "pending", paid: "yes" });
    expect(withUserFilters).toContain('status = "completed"');
    // el status del usuario (pending) no debe pisar la condición fija
    expect(withUserFilters).not.toContain('status = "pending"');
  });

  it("respeta otros filtros generales (ej. cliente)", () => {
    const withClient = buildPendingCloseFilter({ client: "abc123" });
    expect(withClient).toContain('client = "abc123"');
  });
});
