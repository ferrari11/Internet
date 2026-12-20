import { PACKAGES, CONFIG } from "./data"; // chuyển dữ liệu từ server.ts sang đây

export default {
  async fetch(req: Request, env: { ASSETS: Fetcher }) {
    const { pathname } = new URL(req.url);

    if (pathname === "/api/packages") return Response.json({ packages: PACKAGES });
    if (pathname === "/api/config")   return Response.json(CONFIG);

    if (pathname === "/api/leads" && req.method === "POST") {
      const body = await req.json();
      // TODO: lưu lead (D1 / KV / gửi Google Sheet...) theo logic trong server.ts
      return Response.json({ success: true, lead_id: crypto.randomUUID() });
    }

    if (pathname.startsWith("/api/"))
      return Response.json({ error: "Not found" }, { status: 404 });

    return env.ASSETS.fetch(req);
  },
};