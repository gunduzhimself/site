import { writeFileSync, readFileSync, existsSync, renameSync } from "node:fs";

const OUT = new URL("../src/data/btc-daily.json", import.meta.url);
const URL_OHLC =
  "https://api.kraken.com/0/public/OHLC?pair=XBTUSD&interval=1";

async function main() {
  const res = await fetch(URL_OHLC, { headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  if (!data || (data.error && data.error.length)) {
    throw new Error("kraken error: " + JSON.stringify(data.error));
  }
  const rows = Object.values(data.result).find(Array.isArray);
  if (!rows || rows.length < 60) throw new Error("no rows");
  // rows: [time, open, high, low, close, vwap, volume, count]
  const days = rows.slice(-120).map(r => ({
    t: new Date(Number(r[0]) * 1000).toISOString(),
    o: Number(r[1]),
    h: Number(r[2]),
    l: Number(r[3]),
    c: Number(r[4]),
    v: Number(r[6]),
  }));
  const json = JSON.stringify(days);
  if (existsSync(OUT) && readFileSync(OUT, "utf8") === json) {
    console.log("unchanged");
    return;
  }
  const tmp = OUT.pathname + ".tmp";
  writeFileSync(tmp, json + "\n");
  renameSync(tmp, OUT.pathname);
  console.log("wrote", days.length, "candles");
}

main().catch(err => {
  console.error("btc update failed, keeping existing file:", err.message);
  process.exit(0);
});
