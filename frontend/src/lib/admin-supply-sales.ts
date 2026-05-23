import { SUPPLY_SALE_STATUS_VALUES, type SupplySaleStatus } from "./types";

export const SUPPLY_SALE_NOTES_MAX = 2000;

const VALID_STATUS = new Set<string>(SUPPLY_SALE_STATUS_VALUES);

function str(form: FormData, key: string): string {
  const v = form.get(key);
  return typeof v === "string" ? v.trim() : "";
}

function checkbox(form: FormData, key: string): boolean {
  const v = form.get(key);
  return v === "on" || v === "true" || v === "1";
}

// ─── Extracción del form (varias líneas por venta) ─────────────────────────

/** Una línea del form: un material con cantidad, precio y color. */
export type SupplySaleLineInput = {
  item: string;
  quantity: number;
  unit_price: number;
  color: string;
};

/** Cabecera de la venta (datos compartidos por todas las líneas). */
export type SupplySaleHeaderInput = {
  customer_name: string;
  customer_whatsapp: string;
  status: SupplySaleStatus;
  is_paid: boolean;
  sale_date: string;
  delivery_date: string;
  notes: string;
};

export type ExtractSupplySaleMultiResult = {
  header: SupplySaleHeaderInput;
  lines: SupplySaleLineInput[];
  errors: Record<string, string>;
};

function strAt(values: FormDataEntryValue[], i: number): string {
  const v = values[i];
  return typeof v === "string" ? v.trim() : "";
}

/**
 * Extrae una venta multi-ítem del form. La cabecera son campos simples; las
 * líneas vienen como arrays paralelos (`item`, `quantity`, `unit_price`,
 * `color` repetidos). Las filas sin `item` se ignoran (filas vacías del form
 * dinámico). Los errores de línea se indexan como `quantity_<i>` / `unit_price_<i>`.
 */
export function extractSupplySaleMultiFromForm(
  form: FormData,
): ExtractSupplySaleMultiResult {
  const errors: Record<string, string> = {};

  const customer_name = str(form, "customer_name");
  const customer_whatsapp = str(form, "customer_whatsapp");
  const statusRaw = str(form, "status");
  const is_paid = checkbox(form, "is_paid");
  const sale_date = str(form, "sale_date");
  const delivery_date = str(form, "delivery_date");
  const notes = str(form, "notes");

  if (!customer_name) {
    errors.customer_name = "El nombre del cliente es obligatorio.";
  }
  if (!sale_date) errors.sale_date = "La fecha de venta es obligatoria.";
  if (notes.length > SUPPLY_SALE_NOTES_MAX) {
    errors.notes = `Máximo ${SUPPLY_SALE_NOTES_MAX} caracteres.`;
  }

  let status: SupplySaleStatus = "reservado";
  if (statusRaw) {
    if (!VALID_STATUS.has(statusRaw)) errors.status = "Estado inválido.";
    else status = statusRaw as SupplySaleStatus;
  }

  const items = form.getAll("item");
  const quantities = form.getAll("quantity");
  const prices = form.getAll("unit_price");
  const colors = form.getAll("color");

  const lines: SupplySaleLineInput[] = [];
  for (let i = 0; i < items.length; i++) {
    const item = strAt(items, i);
    if (!item) continue; // fila vacía → la ignoramos

    let quantity = 1;
    const qRaw = strAt(quantities, i);
    if (!qRaw) {
      errors[`quantity_${i}`] = "La cantidad es obligatoria.";
    } else {
      const q = Number(qRaw);
      if (!Number.isInteger(q)) errors[`quantity_${i}`] = "La cantidad debe ser entera.";
      else if (q < 1) errors[`quantity_${i}`] = "La cantidad debe ser al menos 1.";
      else quantity = q;
    }

    let unit_price = 0;
    const pRaw = strAt(prices, i);
    if (!pRaw) {
      errors[`unit_price_${i}`] = "El precio es obligatorio.";
    } else {
      const p = Number(pRaw);
      if (!Number.isFinite(p)) errors[`unit_price_${i}`] = "El precio debe ser un número.";
      else if (p < 0) errors[`unit_price_${i}`] = "El precio no puede ser negativo.";
      else unit_price = p;
    }

    lines.push({ item, quantity, unit_price, color: strAt(colors, i) });
  }

  if (lines.length === 0) {
    errors.lines = "Agregá al menos un ítem a la venta.";
  }

  return {
    header: {
      customer_name,
      customer_whatsapp,
      status,
      is_paid,
      sale_date,
      delivery_date,
      notes,
    },
    lines,
    errors,
  };
}

/**
 * Valida el body de PATCH /admin/api/supply_sales/[id]/status.
 */
export function validateSupplySaleStatusPatch(
  body: unknown,
): { ok: true; status: SupplySaleStatus } | { ok: false; error: string } {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Body inválido." };
  }
  const raw = (body as { status?: unknown }).status;
  if (typeof raw !== "string" || !VALID_STATUS.has(raw)) {
    return { ok: false, error: "Estado inválido." };
  }
  return { ok: true, status: raw as SupplySaleStatus };
}

/**
 * Valida el body de PATCH /admin/api/supply_sales/[id]/paid.
 *
 * A diferencia de orders, supply_sales solo guarda is_paid (no hay paid_amount
 * en la tabla), porque la operación típica es toggle: pagó / no pagó.
 */
export function validateSupplySalePaidPatch(
  body: unknown,
): { ok: true; is_paid: boolean } | { ok: false; error: string } {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Body inválido." };
  }
  const obj = body as { is_paid?: unknown };
  if (typeof obj.is_paid !== "boolean") {
    return { ok: false, error: "Falta is_paid." };
  }
  return { ok: true, is_paid: obj.is_paid };
}
