/// <reference path="../pb_data/types.d.ts" />

/**
 * Agrega `auto` (bool) a `payments`: marca los pagos generados automáticamente
 * al tildar el checkbox "Pagado" de una venta (vs los pagos cargados a mano en
 * "Pagos detallados"). Permite borrar sólo el pago automático cuando se destilda.
 */
migrate(
  (app) => {
    const c = app.findCollectionByNameOrId("payments");
    c.fields.add(new Field({ type: "bool", name: "auto", required: false }));
    app.save(c);
  },
  (app) => {
    const c = app.findCollectionByNameOrId("payments");
    c.fields.removeByName("auto");
    app.save(c);
  },
);
