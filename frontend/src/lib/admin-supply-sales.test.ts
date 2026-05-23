import { describe, expect, it } from "vitest";
import {
  extractSupplySaleFromForm,
  extractSupplySaleMultiFromForm,
} from "./admin-supply-sales";

function fd(entries: Record<string, string>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) f.append(k, v);
  return f;
}

describe("extractSupplySaleFromForm", () => {
  it("extrae todos los campos válidos", () => {
    const form = fd({
      customer_name: "Juan Pérez",
      customer_whatsapp: "3815551234",
      item: "mat_001",
      quantity: "3",
      unit_price: "1500",
      status: "entregado",
      is_paid: "on",
      color: "negro",
      sale_date: "2026-05-14",
      delivery_date: "2026-05-15",
      notes: "Entregado en mano",
    });

    const { data, errors } = extractSupplySaleFromForm(form);

    expect(errors).toEqual({});
    expect(data).toEqual({
      customer_name: "Juan Pérez",
      customer_whatsapp: "3815551234",
      item: "mat_001",
      quantity: 3,
      unit_price: 1500,
      status: "entregado",
      is_paid: true,
      color: "negro",
      sale_date: "2026-05-14",
      delivery_date: "2026-05-15",
      notes: "Entregado en mano",
    });
  });

  it("usa 'reservado' como status por defecto si no se provee", () => {
    const form = fd({
      customer_name: "Ana",
      item: "mat_001",
      quantity: "1",
      unit_price: "500",
      sale_date: "2026-05-14",
    });
    const { data, errors } = extractSupplySaleFromForm(form);
    expect(errors).toEqual({});
    expect(data.status).toBe("reservado");
  });

  it("rechaza customer_name vacío", () => {
    const form = fd({
      item: "mat_001",
      quantity: "1",
      unit_price: "500",
      sale_date: "2026-05-14",
    });
    const { errors } = extractSupplySaleFromForm(form);
    expect(errors.customer_name).toBeDefined();
  });

  it("rechaza item vacío", () => {
    const form = fd({
      customer_name: "Ana",
      quantity: "1",
      unit_price: "500",
      sale_date: "2026-05-14",
    });
    const { errors } = extractSupplySaleFromForm(form);
    expect(errors.item).toBeDefined();
  });

  it("rechaza sale_date vacía", () => {
    const form = fd({
      customer_name: "Ana",
      item: "mat_001",
      quantity: "1",
      unit_price: "500",
    });
    const { errors } = extractSupplySaleFromForm(form);
    expect(errors.sale_date).toBeDefined();
  });

  it("rechaza quantity menor a 1", () => {
    const form = fd({
      customer_name: "Ana",
      item: "mat_001",
      quantity: "0",
      unit_price: "500",
      sale_date: "2026-05-14",
    });
    const { errors } = extractSupplySaleFromForm(form);
    expect(errors.quantity).toBeDefined();
  });

  it("rechaza quantity no entera", () => {
    const form = fd({
      customer_name: "Ana",
      item: "mat_001",
      quantity: "2.5",
      unit_price: "500",
      sale_date: "2026-05-14",
    });
    const { errors } = extractSupplySaleFromForm(form);
    expect(errors.quantity).toBeDefined();
  });

  it("rechaza unit_price negativo", () => {
    const form = fd({
      customer_name: "Ana",
      item: "mat_001",
      quantity: "1",
      unit_price: "-100",
      sale_date: "2026-05-14",
    });
    const { errors } = extractSupplySaleFromForm(form);
    expect(errors.unit_price).toBeDefined();
  });

  it("rechaza status inválido", () => {
    const form = fd({
      customer_name: "Ana",
      item: "mat_001",
      quantity: "1",
      unit_price: "500",
      status: "pagado",
      sale_date: "2026-05-14",
    });
    const { errors } = extractSupplySaleFromForm(form);
    expect(errors.status).toBeDefined();
  });

  it("trata is_paid ausente como false (checkbox no marcado)", () => {
    const form = fd({
      customer_name: "Ana",
      item: "mat_001",
      quantity: "1",
      unit_price: "500",
      sale_date: "2026-05-14",
    });
    const { data } = extractSupplySaleFromForm(form);
    expect(data.is_paid).toBe(false);
  });
});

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
