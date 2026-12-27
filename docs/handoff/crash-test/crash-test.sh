#!/bin/bash
# PR 132 on Windows: start a run, refuse a second, kill only the runner, status, resume.
D="C:/Users/arynb/AppData/Local/Temp/claude/s/865600110489/scratchpad/crash"
BIN="$1"; E="$D/out"; mkdir -p "$E"; cd "$D/app" || exit 1
say() { echo "[$(date +%T)] $*" | tee -a "$E/log.txt"; }
snap() { powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$D/snap.ps1" -Out "$E/$1.jsonl" -Seconds "${2:-0}"; }
say "first run"
node "$BIN" run --cards T-0001 --go > "$E/run1.txt" 2>&1 &
for i in $(seq 1 240); do
  n=$(powershell.exe -NoProfile -Command '@(Get-CimInstance Win32_Process | Where-Object { $_.Name -eq "node.exe" -and $_.CommandLine -match "src.slo[w].mjs" }).Count' | tr -d '\r')
  [ "${n:-0}" != "0" ] && break; grep -q '^run stopped\|· run stopped' "$E/run1.txt" && break; sleep 1
done
say "slow command running: ${n:-0}"
[ "${n:-0}" = "0" ] && { say "the builder never got to the slow command"; tail -5 "$E/run1.txt"; exit 1; }
cp .rachetari/run-procs.json "$E/procs-before.json"; cat "$E/procs-before.json"
say "second run while the first is alive"
node "$BIN" run --cards T-0001 --go > "$E/run2.txt" 2>&1; say "second run: exit $?"; tail -2 "$E/run2.txt"
node "$BIN" run --resume --go > "$E/run2r.txt" 2>&1; say "second run with --resume: exit $?"; tail -2 "$E/run2r.txt"
say "status while alive"; node "$BIN" status | tee "$E/status-alive.txt"
snap before-kill
R=$(node -p 'JSON.parse(require("fs").readFileSync(".rachetari/run-procs.json","utf8")).runner.pid')
say "killing only the runner, pid $R"
powershell.exe -NoProfile -Command "Stop-Process -Id $R -Force; Start-Sleep -Milliseconds 300; if (Get-Process -Id $R -ErrorAction SilentlyContinue) { 'still there' } else { 'gone' }"
say "status right after"; node "$BIN" status | tee "$E/status-crashed.txt"
snap after-kill
cp .rachetari/run-procs.json "$E/procs-after-kill.json"
say "resume"
snap during-resume 75 &
node "$BIN" run --resume --go > "$E/run3.txt" 2>&1; say "resume: exit $?"
grep -E '^·|^  T-' "$E/run3.txt" | cut -c1-400
wait; snap end
say "status at the end"; node "$BIN" status
