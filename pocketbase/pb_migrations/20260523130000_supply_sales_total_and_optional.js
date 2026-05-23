/// <reference path="../pb_data/types.d.ts" />

/**
 * Fase 3 del multi-ítem: prepara `supply_sales` para ser sólo cabecera.
 *
 * - Agrega `total` (number): suma de las líneas, denormalizado para que el
 *   ledger/dashboard/reporte lean un solo campo sin expandir líneas.
 * - Hace `item`, `quantity`, `unit_price` OPCIONALES: las ventas nuevas guardan
 *   sus ítems en `supply_sale_items`, no en la cabecera.
 * - Pobla `total` de las ventas existentes con su unit_price × quantity.
 *
 * Los campos viejos siguen existiendo (compat) y se eliminan en la fase final.
 */

migrate(
  (app) => {
    const c = app.findCollectionByNameOrId("supply_sales");

    c.fields.add(new Field({ type: "number", name: "total", required: false, min: 0 }));
    c.fields.getByName("item").required = false;
    c.fields.getByName("quantity").required = false;
    c.fields.getByName("unit_price").required = false;
    app.save(c);

    const sales = app.findAllRecords("supply_sales");
    for (const s of sales) {
      const total = (s.get("unit_price") || 0) * (s.get("quantity") || 0);
      s.set("total", total);
      app.save(s);
    }
  },
  (app) => {
    const c = app.findCollectionByNameOrId("supply_sales");
    c.fields.removeByName("total");
    c.fields.getByName("item").required = true;
    c.fields.getByName("quantity").required = true;
    c.fields.getByName("unit_price").required = true;
    app.save(c);
  },
);
