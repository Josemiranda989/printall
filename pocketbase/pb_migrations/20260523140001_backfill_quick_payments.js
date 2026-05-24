/// <reference path="../pb_data/types.d.ts" />

/**
 * Retroactivo: las ventas que ya estaban marcadas como pagadas (is_paid=true)
 * con el checkbox NO tienen un pago cargado, así que "Pagos detallados" muestra
 * 0/total. Acá les creamos un pago automático por el total para que las dos
 * vistas coincidan. Solo afecta ventas sin pagos previos.
 */

migrate(
  (app) => {
    const sales = app.findAllRecords("supply_sales");
    const paymentsCol = app.findCollectionByNameOrId("payments");

    for (const sale of sales) {
      if (!sale.get("is_paid")) continue;
      const total = Number(sale.get("total")) || 0;
      if (total <= 0) continue;

      let existing = [];
      try {
        existing = app.findRecordsByFilter(
          "payments",
          "target_type = 'sale' && target_id = {:id}",
          { id: sale.id },
          "",
          1,
          0,
        );
      } catch (e) {
        existing = [];
      }
      if (existing.length > 0) continue;

      const saleDate = sale.get("sale_date");
      const p = new Record(paymentsCol);
      p.set("target_type", "sale");
      p.set("target_id", sale.id);
      p.set("amount", total);
      p.set("method", "otro");
      p.set("paid_at", saleDate ? String(saleDate).slice(0, 10) : new Date().toISOString().slice(0, 10));
      p.set("notes", "Pago migrado (venta ya marcada como pagada)");
      p.set("auto", true);
      app.save(p);
    }
  },
  (app) => {
    try {
      const migrated = app.findRecordsByFilter(
        "payments",
        "auto = true && notes = 'Pago migrado (venta ya marcada como pagada)'",
        {},
        "",
        5000,
        0,
      );
      for (const p of migrated) app.delete(p);
    } catch (e) {
      // nada que revertir
    }
  },
);
