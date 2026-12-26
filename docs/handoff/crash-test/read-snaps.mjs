import { existsSync, readFileSync } from "node:fs";
const dir = "C:/Users/arynb/AppData/Local/Temp/claude/s/865600110489/scratchpad/crash/out/";
const load = (n) => !existsSync(dir + n + ".jsonl") ? [] : readFileSync(dir + n + ".jsonl", "utf8").replaceAll("\uFEFF", "").trim().split("\n").map((l) => JSON.parse(l));
const short = (p) => `${p.pid}<-${p.ppid} ${p.name} ${p.cmd.replaceAll(/\s+/g, " ").slice(0, 130)}`;
const key = (p) => `${p.pid}@${p.at}`;
const under = (ps, root) => { const kids = (id, at, d = 0) => d > 30 ? [] : ps.filter((p) => p.ppid === id && p.at >= at - 50 && p.pid !== id).flatMap((p) => [p, ...kids(p.pid, p.at, d + 1)]); const r = ps.find((p) => p.pid === root); return r ? kids(r.pid, r.at) : []; };
const before = load("before-kill")[0], after = load("after-kill")[0];
const runner = JSON.parse(readFileSync(dir + "procs-before.json", "utf8")).runner.pid;
const tree = under(before.p, runner);
console.log(`under the runner before the kill (${tree.length}):`); tree.forEach((p) => console.log("  " + short(p)));
const left = tree.filter((p) => after.p.some((q) => key(q) === key(p)));
console.log(`still alive after only the runner was killed (${left.length}):`); left.forEach((p) => console.log("  " + short(p)));
const isBuilder = (p) => /claude/i.test(p.name + p.cmd) && /acceptEdits/.test(p.cmd) && !/cmd\.exe|bash\.exe|sh\.exe/i.test(p.name) && !/overhaul/.test(p.cmd);
for (const s of [...load("during-resume"), ...load("end")]) {
  const old = left.filter((p) => s.p.some((q) => key(q) === key(p)));
  const b = s.p.filter(isBuilder);
  console.log(`${s.t}  old processes alive: ${old.length}${old.length ? ` (${old.map((p) => p.pid).join(",")})` : ""}; builders: ${b.length} (${b.map((p) => p.pid).join(",")}); slow.mjs: ${s.p.filter((p) => p.name === "node.exe" && /slow\.mjs/.test(p.cmd)).map((p) => p.pid).join(",") || "none"}`);
}
