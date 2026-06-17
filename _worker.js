// _worker.js — Cloudflare Pages "advanced mode"
// Routes /api/data to the Airtable proxy. Falls back to static assets (index.html, etc.) for everything else.
// Required env vars (set in Cloudflare Pages → Settings → Variables and Secrets):
//   AIRTABLE_TOKEN  (Secret)    — your pat... read-only token
//   AIRTABLE_BASE   (Plaintext) — appjUSrk1HyF2lRGY

const MONTHLY_TABLE = "Monthly%20Performance";
const DAILY_TABLE = "Daily%20Performance";

async function fetchAllRecords(baseId, table, token) {
  const records = [];
  let offset = null;
  do {
    const url = new URL(`https://api.airtable.com/v0/${baseId}/${table}`);
    url.searchParams.set("pageSize", "100");
    if (offset) url.searchParams.set("offset", offset);
    const r = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok) {
      const body = await r.text();
      throw new Error(`Airtable ${r.status}: ${body.slice(0, 200)}`);
    }
    const data = await r.json();
    records.push(...data.records);
    offset = data.offset || null;
  } while (offset);
  return records;
}

async function handleApiData(env) {
  const headers = {
    "content-type": "application/json",
    "cache-control": "public, max-age=300",
    "access-control-allow-origin": "*"
  };

  if (!env.AIRTABLE_TOKEN || !env.AIRTABLE_BASE) {
    return new Response(
      JSON.stringify({ error: "Missing AIRTABLE_TOKEN or AIRTABLE_BASE env var" }),
      { status: 500, headers }
    );
  }

  try {
    const [monthly, daily] = await Promise.all([
      fetchAllRecords(env.AIRTABLE_BASE, MONTHLY_TABLE, env.AIRTABLE_TOKEN),
      fetchAllRecords(env.AIRTABLE_BASE, DAILY_TABLE, env.AIRTABLE_TOKEN)
    ]);

    const tabsByMonth = {};
    for (const rec of monthly) {
      const f = rec.fields;
      const key = f["Month"];
      if (!key) continue;
      tabsByMonth[key] = {
        tab: `${f["Source"] || "Fiverr"} ${key}`,
        src: f["Source"] || "Fiverr",
        y: f["Year"],
        m: f["Month Num"],
        daily: [],
        s: {
          messages_received: f["Messages Received"] ?? null,
          meeting_link_sent: f["Meeting Links Sent"] ?? null,
          call_booked: f["Calls Booked"] ?? null,
          call_attended: f["Calls Attended"] ?? null,
          qualified: f["Qualified"] ?? null,
          closed: f["Closed"] ?? null,
          ads_cost: f["Ads Cost"] ?? null,
          malik_cost: f["Malik Cost"] ?? null,
          other_costs: f["Exchanges Cost"] ?? null,
          total_cost: f["Total Cost"] ?? null
        }
      };
    }

    for (const rec of daily) {
      const f = rec.fields;
      const monthKey = f["Month"];
      if (!monthKey || !tabsByMonth[monthKey]) continue;
      tabsByMonth[monthKey].daily.push({
        date: f["Date"],
        messages: f["Messages"] ?? null,
        briefs_sent: f["Briefs Sent"] ?? null,
        meeting_links: f["Meeting Links"] ?? null,
        calls_booked: f["Calls Booked"] ?? null,
        calls_attended: f["Calls Attended"] ?? null,
        qualified: f["Qualified"] ?? null,
        clients_converted: f["Closed"] ?? null
      });
    }

    for (const k of Object.keys(tabsByMonth)) {
      tabsByMonth[k].daily.sort((a, b) => (a.date || "").localeCompare(b.date || ""));
    }

    const tabs = Object.values(tabsByMonth).sort((a, b) =>
      (a.y - b.y) || (a.m - b.m)
    );

    return new Response(
      JSON.stringify({ tabs, fetched_at: new Date().toISOString() }),
      { headers }
    );
  } catch (e) {
    return new Response(
      JSON.stringify({ error: e.message || String(e) }),
      { status: 500, headers }
    );
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/data") {
      return handleApiData(env);
    }
    // Fall back to static assets (index.html, etc.)
    return env.ASSETS.fetch(request);
  }
};
