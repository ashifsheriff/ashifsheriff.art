// Cloudflare Worker for ashifsheriff.art
//
// Everything is served as static files, except /api/products, which reads the
// shop's Google Sheet (published as CSV) so pieces can be marked
// available / reserved / sold / hidden from the sheet without a redeploy.
//
// Configure the sheet with the SHEET_CSV_URL variable in wrangler.jsonc
// (Google Sheets → File → Share → Publish to web → the shop tab → CSV).

const CACHE_SECONDS = 60;
const STATUSES = new Set(["available", "reserved", "sold", "hidden"]);
// Only Razorpay payment pages are accepted as buy links.
const BUY_URL = /^https:\/\/(rzp\.io|pages\.razorpay\.com)\//i;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/api/products") {
      return products(request, env, ctx);
    }
    return env.ASSETS.fetch(request);
  },
};

async function products(request, env, ctx) {
  if (!env.SHEET_CSV_URL) {
    return json({ error: "sheet not configured" }, 503, 0);
  }

  const cache = caches.default;
  const cacheKey = new Request(new URL("/api/products", request.url).toString());
  const cached = await cache.match(cacheKey);
  if (cached) return cached;

  let csv;
  try {
    const res = await fetch(env.SHEET_CSV_URL, { cf: { cacheTtl: 0 } });
    if (!res.ok) throw new Error(`sheet returned ${res.status}`);
    csv = await res.text();
  } catch (err) {
    return json({ error: "could not read sheet" }, 502, 0);
  }

  const items = toProducts(parseCsv(csv));
  if (items.length === 0) {
    return json({ error: "sheet has no products" }, 502, 0);
  }

  const response = json(items, 200, CACHE_SECONDS);
  ctx.waitUntil(cache.put(cacheKey, response.clone()));
  return response;
}

export function toProducts(rows) {
  if (rows.length < 2) return [];
  const header = rows[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, "_"));
  const col = (row, name) => {
    const i = header.indexOf(name);
    return i === -1 ? "" : (row[i] || "").trim();
  };

  const out = [];
  const seen = new Set();
  for (const row of rows.slice(1)) {
    const id = col(row, "id").toLowerCase().replace(/[^a-z0-9-]/g, "");
    const name = col(row, "name");
    if (!id || !name || seen.has(id)) continue;
    seen.add(id);

    // Unrecognised status = not for sale, so a typo never opens a sale.
    let status = col(row, "status").toLowerCase();
    if (!STATUSES.has(status)) status = "reserved";
    if (status === "hidden") continue;

    const price = Number(col(row, "price").replace(/[^0-9.]/g, ""));
    const buyUrl = col(row, "buy_url");

    out.push({
      id,
      name,
      type: col(row, "type"),
      price: Number.isFinite(price) && price > 0 ? Math.round(price) : null,
      status,
      buy_url: BUY_URL.test(buyUrl) ? buyUrl : "",
      images: col(row, "images").split(",").map((s) => s.trim()).filter(Boolean),
      description: col(row, "description"),
      dimensions: col(row, "dimensions"),
      material: col(row, "material"),
    });
  }
  return out;
}

// Minimal RFC 4180 CSV parser (quoted fields, escaped quotes, newlines in quotes).
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += c;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((f) => f.trim() !== ""));
}

function json(body, status, maxAge) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": maxAge ? `public, max-age=${maxAge}` : "no-store",
    },
  });
}
