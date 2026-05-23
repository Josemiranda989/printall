import { describe, expect, it } from "vitest";
import { extractSupplySaleMultiFromForm } from "./admin-supply-sales";

describe("extractSupplySaleMultiFromForm", () => {
  function fdMulti(
    header: Record<string, string>,
    lines: Array<Partial<Record<"item" | "quantity" | "unit_price" | "color", string>>>,
  ): FormData {
    const f = new FormData();
    for (const [k, v] of Object.entries(header)) f.append(k, v);
    for (const l of lines) {
      f.append("item", l.item ?? "");
      f.append("quantity", l.quantity ?? "");
      f.append("unit_price", l.unit_price ?? "");
      f.append("color", l.color ?? "");
    }
    return f;
  }

  const baseHeader = {
    customer_name: "Juan",
    sale_date: "2026-05-23",
    status: "reservado",
  };

  it("extrae la cabecera y varias líneas válidas", () => {
    const form = fdMulti(baseHeader, [
      { item: "mat_vaso", quantity: "1", unit_price: "1000", color: "" },
      { item: "mat_pla", quantity: "2", unit_price: "8000", color: "negro" },
      { item: "mat_petg", quantity: "1", unit_price: "9000", color: "rojo" },
    ]);
    const { header, lines, errors } = extractSupplySaleMultiFromForm(form);
    expect(errors).toEqual({});
    expect(header.customer_name).toBe("Juan");
    expect(lines).toHaveLength(3);
    expect(lines[1]).toEqual({
      item: "mat_pla",
      quantity: 2,
      unit_price: 8000,
      color: "negro",
    });
  });

  it("ignora las filas vacías (sin item)", () => {
    const form = fdMulti(baseHeader, [
      { item: "mat_vaso", quantity: "1", unit_price: "1000" },
      { item: "", quantity: "", unit_price: "" },
    ]);
    const { lines, errors } = extractSupplySaleMultiFromForm(form);
    expect(errors).toEqual({});
    expect(lines).toHaveLength(1);
  });

  it("exige al menos una línea", () => {
    const form = fdMulti(baseHeader, [{ item: "", quantity: "", unit_price: "" }]);
    const { errors } = extractSupplySaleMultiFromForm(form);
    expect(errors.lines).toBeDefined();
  });

  it("reporta error de cantidad inválida indexado por línea", () => {
    const form = fdMulti(baseHeader, [
      { item: "mat_vaso", quantity: "1", unit_price: "1000" },
      { item: "mat_pla", quantity: "0", unit_price: "8000" },
    ]);
    const { errors } = extractSupplySaleMultiFromForm(form);
    expect(errors.quantity_1).toBeDefined();
  });

  it("reporta error de precio negativo indexado por línea", () => {
    const form = fdMulti(baseHeader, [
      { item: "mat_vaso", quantity: "1", unit_price: "-5" },
    ]);
    const { errors } = extractSupplySaleMultiFromForm(form);
    expect(errors.unit_price_0).toBeDefined();
  });

  it("usa 'reservado' por defecto y valida la cabecera", () => {
    const form = fdMulti({ customer_name: "", sale_date: "" }, [
      { item: "mat_vaso", quantity: "1", unit_price: "1000" },
    ]);
    const { header, errors } = extractSupplySaleMultiFromForm(form);
    expect(header.status).toBe("reservado");
    expect(errors.customer_name).toBeDefined();
    expect(errors.sale_date).toBeDefined();
  });
});
