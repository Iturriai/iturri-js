#!/usr/bin/env node
// iturri CLI — query the verified market-data catalog from the terminal.
//   iturri catalog
//   iturri bars BTC 1h --start 2024-01-01 --end 2024-02-01
//   iturri features SPY 1d_split --start 2026-06-01
//   iturri bundle crypto

import { catalog, bars, features, bundle } from "./index.mjs";

const [cmd, ...rest] = process.argv.slice(2);
const flags = {};
const args = [];
for (let i = 0; i < rest.length; i++)
  rest[i].startsWith("--") ? (flags[rest[i].slice(2)] = rest[++i]) : args.push(rest[i]);

const out = (x) => console.log(JSON.stringify(x, null, 1));

try {
  if (cmd === "catalog") {
    const c = await catalog();
    const syms = Object.entries(c.symbols).map(([s, v]) =>
      `${s.padEnd(6)} ${v.asset.padEnd(7)} ${Object.keys(v.tfs).join(" ")}`);
    console.log(`iturri catalog · ${syms.length} symbols · generated ${c.generated}\n`);
    console.log(syms.join("\n"));
  } else if (cmd === "bars") {
    const rows = await bars(args[0], args[1], flags);
    for (const r of rows.slice(0, Number(flags.limit ?? 20)))
      console.log(r.timestamp.toISOString().slice(0, 16), r.open, r.high, r.low,
        r.close, r.volume, r.quality);
    if (rows.length > 20 && !flags.limit) console.log(`… ${rows.length} rows total (--limit N)`);
  } else if (cmd === "features") {
    out(await features(args[0], args[1], flags));
  } else if (cmd === "bundle") {
    out(await bundle(args[0]));
  } else {
    console.log("usage: iturri <catalog|bars|features|bundle> [args] [--start --end --limit]");
    process.exit(cmd ? 1 : 0);
  }
} catch (e) {
  console.error(String(e.message ?? e));
  process.exit(1);
}
