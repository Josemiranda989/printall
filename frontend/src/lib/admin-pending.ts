import type PocketBase from "pocketbase";
import { orderBalanceDue, type Order } from "./types";
import { getOrderContext, renderTemplate, type WhatsAppTemplate } from "./admin-templates";
import { getWhatsAppUrl } from "./pocketbase";

/**
 * Item de cobranza — pedido entregado con saldo pendiente. Incluye datos
 * crudos + helpers ya resueltos (mensaje renderizado, link wa.me) para que el
 * componente del listado sea puramente visual.
 *
 * Cobranzas solo trackea pedidos entregados sin pagar: representa trabajo
 * terminado esperando cobro. Las ventas de insumos (`supply_sales`) ya no
 * aparecen acá — no tienen estado "entregado" y se manejan en su propio
 * flujo cuando aplique.
 */
export type PendingPayment = {
  type: "order";
  id: string;
  customer_name: string;
  customer_whatsapp: string;
  label: string;
  total: number;
  paid: number;
  saldo: number;
  created: string;
  days_old: number;
  href: string;
  reminder_body: string | null;
  reminder_href: string | null;
};

/**
 * Devuelve la lista combinada de pedidos + ventas con saldo pendiente > 0,
 * ordenada por días desde creación (más viejos primero — más urgentes).
 *
 * Cada item viene con `reminder_body` (template renderizado server-side) y
 * `reminder_href` (link wa.me listo para clickear). Si no hay teléfono o no
 * hay template aplicable, esos campos vienen como null.
 *
 * Para mantener el "default template" simple sin hardcodear nombres, buscamos
 * por el primer template tipo `order` o `sale` cuyo nombre contenga "pago"
 * o "recordatorio" (case-insensitive). Si no hay, se ofrece el primero del
 * scope. Si tampoco hay, queda null.
 */
export async function fetchPendingPayments(pb: PocketBase): Promise<PendingPayment[]> {
  // Solo pedidos entregados sin pagar — el resto (en producción, sin entregar)
  // no se trackea en cobranzas porque todavía no es "deuda" del cliente.
  // Expandimos `client` porque varios pedidos viejos tienen `customer_whatsapp`
  // vacío en el snapshot pero sí tienen relación al cliente con teléfono cargado.
  const [orders, allTemplates] = await Promise.all([
    pb.collection("orders").getFullList({
      filter: "is_paid = false && status = 'delivered'",
      sort: "-created",
      batch: 500,
      expand: "client",
    }) as unknown as Promise<(Order & { expand?: { client?: { whatsapp?: string } } })[]>,
    pb.collection("whatsapp_templates").getFullList({
      sort: "name",
    }) as unknown as Promise<WhatsAppTemplate[]>,
  ]);

  /** Snapshot tiene prioridad; fallback al WhatsApp del cliente relacionado. */
  function resolveWhatsApp(
    snapshot: string | undefined,
    expand: { client?: { whatsapp?: string } } | undefined,
  ): string {
    if (snapshot && snapshot.trim() !== "") return snapshot;
    return expand?.client?.whatsapp ?? "";
  }

  // Elegir un template "default" para recordatorio de pedido.
  // Preferimos los que tengan "pago" o "recordatorio" en el nombre.
  function pickReminderTemplate(): WhatsAppTemplate | null {
    const applicable = allTemplates.filter(
      (t) => t.applies_to === "order" || t.applies_to === "any",
    );
    const preferred = applicable.find((t) =>
      /pago|recordator/i.test(t.name),
    );
    return preferred ?? applicable[0] ?? null;
  }

  const orderTemplate = pickReminderTemplate();

  const now = Date.now();
  function daysSince(iso: string): number {
    const t = new Date(iso).getTime();
    if (isNaN(t)) return 0;
    return Math.max(0, Math.floor((now - t) / (1000 * 60 * 60 * 24)));
  }

  function buildReminder(
    template: WhatsAppTemplate | null,
    context: Record<string, string | undefined>,
    whatsapp: string,
  ): { body: string | null; href: string | null } {
    if (!template) return { body: null, href: null };
    const body = renderTemplate(template.body, context);
    const phone = (whatsapp ?? "").replace(/\D/g, "");
    const href = phone ? getWhatsAppUrl(phone, body) : null;
    return { body, href };
  }

  const items: PendingPayment[] = [];

  for (const o of orders) {
    const saldo = orderBalanceDue(o);
    if (saldo <= 0) continue;
    const total = (o.unit_price ?? 0) * (o.units_ordered ?? 0);
    const paid = o.paid_amount ?? 0;
    const whatsapp = resolveWhatsApp(o.customer_whatsapp, o.expand);
    const ctx = getOrderContext(o);
    const reminder = buildReminder(orderTemplate, ctx, whatsapp);
    items.push({
      type: "order",
      id: o.id,
      customer_name: o.customer_name,
      customer_whatsapp: whatsapp,
      label: o.project_name,
      total,
      paid,
      saldo,
      created: o.created,
      days_old: daysSince(o.created),
      href: `/admin/pedidos/${o.id}`,
      reminder_body: reminder.body,
      reminder_href: reminder.href,
    });
  }

  // Más viejos primero (urgentes). Empate → mayor saldo.
  items.sort((a, b) => {
    if (b.days_old !== a.days_old) return b.days_old - a.days_old;
    return b.saldo - a.saldo;
  });

  return items;
}

/** Totales agregados para mostrar en el header de la pantalla. */
export type PendingTotals = {
  count: number;
  total_saldo: number;
  count_overdue_7d: number;
  count_no_whatsapp: number;
};

export function summarizePending(items: PendingPayment[]): PendingTotals {
  let total_saldo = 0;
  let count_overdue_7d = 0;
  let count_no_whatsapp = 0;
  for (const it of items) {
    total_saldo += it.saldo;
    if (it.days_old >= 7) count_overdue_7d++;
    if (!it.customer_whatsapp) count_no_whatsapp++;
  }
  return {
    count: items.length,
    total_saldo,
    count_overdue_7d,
    count_no_whatsapp,
  };
}
