/// <reference path="../pb_data/types.d.ts" />

/**
 * Fase 1 del multi-ítem en ventas de insumos.
 *
 * Crea la colección `supply_sale_items` (líneas de una venta) y migra cada
 * `supply_sales` existente a una línea con sus item/quantity/unit_price/color.
 *
 * Los campos item/quantity/unit_price/color de `supply_sales` se DEJAN por ahora
 * (compatibilidad hacia atrás): el código se migra incrementalmente y una
 * migración posterior los elimina una vez verificado todo en producción.
 */

migrate(
  (app) => {
    const supplySales = app.findCollectionByNameOrId("supply_sales");
    const materials = app.findCollectionByNameOrId("materials");

    const items = new Collection({
      type: "base",
      name: "supply_sale_items",
      fields: [
        {
          type: "relation",
          name: "sale",
          required: true,
          collectionId: supplySales.id,
          cascadeDelete: true, // borrar la venta borra sus líneas
          maxSelect: 1,
        },
        {
          type: "relation",
          name: "item",
          required: true,
          collectionId: materials.id,
          cascadeDelete: false,
          maxSelect: 1,
        },
        { type: "number", name: "quantity", required: true, onlyInt: true, min: 1 },
        { type: "number", name: "unit_price", required: true, onlyInt: false, min: 0 },
        { type: "text", name: "color", required: false, max: 100 },
        { type: "autodate", name: "created", onCreate: true, onUpdate: false },
        { type: "autodate", name: "updated", onCreate: true, onUpdate: true },
      ],
      indexes: ["CREATE INDEX idx_supply_sale_items_sale ON supply_sale_items (sale)"],
      listRule: null,
      viewRule: null,
      createRule: null,
      updateRule: null,
      deleteRule: null,
    });
    app.save(items);

    // Migrar datos: una línea por cada venta existente.
    const sales = app.findAllRecords("supply_sales");
    for (const sale of sales) {
      const line = new Record(items);
      line.set("sale", sale.id);
      line.set("item", sale.get("item"));
      line.set("quantity", sale.get("quantity") || 1);
      line.set("unit_price", sale.get("unit_price") || 0);
      line.set("color", sale.get("color") || "");
      app.save(line);
    }
  },
  (app) => {
    const items = app.findCollectionByNameOrId("supply_sale_items");
    app.delete(items);
  },
);
