import { describe, it, expect } from "vitest";
import { unzipSync } from "fflate";
import { POST as preview } from "./preview";
import { POST as generate } from "./generate";
import type { APIRoute } from "astro";

function req(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request("http://localhost/api/keychain/x", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

function call(handler: APIRoute, request: Request): Promise<Response> {
  return Promise.resolve(handler({ request } as never) as Response | Promise<Response>);
}

const valid = { text: "MONO", shape: "rounded", widthMm: 50, holeDiameterMm: 5 };

describe("POST /api/keychain/preview", () => {
  it("devuelve SVG con placa + texto (2 paths)", async () => {
    const res = await call(preview, req(valid));
    expect(res.status).toBe(200);
    const svg = await res.text();
    expect(svg).toMatch(/^<svg/);
    expect((svg.match(/<path /g) ?? []).length).toBe(2);
  });

  it("400 con texto vacío", async () => {
    expect((await call(preview, req({ ...valid, text: "" }))).status).toBe(400);
  });

  it("400 con forma inválida", async () => {
    expect((await call(preview, req({ ...valid, shape: "triangle" }))).status).toBe(400);
  });
});

describe("POST /api/keychain/generate", () => {
  it("fmt=3mf → .3mf (firma PK) con nombre de llavero", async () => {
    const res = await call(generate, req({ ...valid, fmt: "3mf" }, { "x-forwarded-for": "11.0.0.1" }));
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("model/3mf");
    expect(res.headers.get("Content-Disposition")).toContain("MONO_llavero.3mf");
    const bytes = new Uint8Array(await res.arrayBuffer());
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
  });

  it("fmt=stl → ZIP con placa + texto (2 STL)", async () => {
    const res = await call(generate, req({ ...valid, fmt: "stl" }, { "x-forwarded-for": "11.0.0.2" }));
    const files = unzipSync(new Uint8Array(await res.arrayBuffer()));
    expect(Object.keys(files).filter((f) => f.endsWith(".stl"))).toHaveLength(2);
  });

  it("rate-limit: segundo request inmediato de la misma IP → 429", async () => {
    const ip = { "x-forwarded-for": "11.0.0.99" };
    expect((await call(generate, req({ ...valid, fmt: "3mf" }, ip))).status).toBe(200);
    expect((await call(generate, req({ ...valid, fmt: "3mf" }, ip))).status).toBe(429);
  });
});
