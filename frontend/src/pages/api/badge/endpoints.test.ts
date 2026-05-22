import { describe, it, expect } from "vitest";
import { unzipSync } from "fflate";
import { POST as preview } from "./preview";
import { POST as generate } from "./generate";
import type { APIRoute } from "astro";

function req(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request("http://localhost/api/badge/x", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

function call(handler: APIRoute, request: Request): Promise<Response> {
  return Promise.resolve(handler({ request } as never) as Response | Promise<Response>);
}

const valid = {
  text: "MONO",
  widthMm: 130,
  letterMm: 1,
  gapMm: 2,
  outerMm: 2,
  z1Mm: 0.6,
  z2Mm: 1.2,
  z3Mm: 1.8,
};

describe("POST /api/badge/preview", () => {
  it("devuelve un SVG con 200 para body válido", async () => {
    const res = await call(preview, req(valid));
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("image/svg+xml");
    const svg = await res.text();
    expect(svg).toMatch(/^<svg/);
    expect((svg.match(/<path /g) ?? []).length).toBe(3);
  });

  it("devuelve 400 si el texto está vacío", async () => {
    const res = await call(preview, req({ ...valid, text: "" }));
    expect(res.status).toBe(400);
  });

  it("devuelve 400 con JSON inválido", async () => {
    const bad = new Request("http://localhost/api/badge/preview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{ not json",
    });
    const res = await call(preview, bad);
    expect(res.status).toBe(400);
  });
});

describe("POST /api/badge/generate", () => {
  it("fmt=3mf → devuelve un .3mf (firma PK)", async () => {
    const res = await call(generate, req({ ...valid, fmt: "3mf" }, { "x-forwarded-for": "10.0.0.1" }));
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("model/3mf");
    expect(res.headers.get("Content-Disposition")).toContain("MONO.3mf");
    const bytes = new Uint8Array(await res.arrayBuffer());
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
  });

  it("fmt=stl → ZIP con las 3 capas en STL", async () => {
    const res = await call(generate, req({ ...valid, fmt: "stl" }, { "x-forwarded-for": "10.0.0.2" }));
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("application/zip");
    const files = unzipSync(new Uint8Array(await res.arrayBuffer()));
    const stls = Object.keys(files).filter((f) => f.endsWith(".stl"));
    expect(stls).toHaveLength(3);
  });

  it("fmt=all → ZIP con .3mf + STLs", async () => {
    const res = await call(generate, req({ ...valid, fmt: "all" }, { "x-forwarded-for": "10.0.0.3" }));
    const files = unzipSync(new Uint8Array(await res.arrayBuffer()));
    expect(Object.keys(files).some((f) => f.endsWith(".3mf"))).toBe(true);
    expect(Object.keys(files).filter((f) => f.endsWith(".stl"))).toHaveLength(3);
  });

  it("devuelve 400 si z1 < z2 < z3 no se cumple", async () => {
    const res = await call(
      generate,
      req({ ...valid, z1Mm: 2, z2Mm: 1, z3Mm: 3 }, { "x-forwarded-for": "10.0.0.4" }),
    );
    expect(res.status).toBe(400);
  });

  it("aplica rate-limit: segundo request inmediato de la misma IP → 429", async () => {
    const ip = { "x-forwarded-for": "10.0.0.99" };
    const first = await call(generate, req({ ...valid, fmt: "3mf" }, ip));
    expect(first.status).toBe(200);
    const second = await call(generate, req({ ...valid, fmt: "3mf" }, ip));
    expect(second.status).toBe(429);
  });
});
