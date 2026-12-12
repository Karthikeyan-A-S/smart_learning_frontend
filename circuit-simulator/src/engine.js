export async function runDeck(createEngine, deck) {
  const log = [];
  const m = await createEngine({
    noInitialRun: true,
    print: (s) => log.push(s),
    printErr: (s) => log.push(s),
  });
  m.FS.writeFile(
    "/proc/meminfo",
    "MemTotal:       1048576 kB\nMemFree:         524288 kB\nMemAvailable:    524288 kB\n",
  );
  m.FS.writeFile("/circuit.cir", deck);
  const args = ["ngspice", "-b", "/circuit.cir"];
  const ptr = m.stackAlloc(4 * (args.length + 1));
  args.forEach((a, i) => {
    m.HEAPU32[(ptr >>> 2) + i] = m.stringToUTF8OnStack(a);
  });
  m.HEAPU32[(ptr >>> 2) + args.length] = 0;
  try {
    m._main(args.length, ptr);
  } catch (e) {
    if (e.status !== 0) throw Error(log.slice(-22).join(" "));
  }
  if (
    log.some((s) =>
      /simulation interrupted|singular matrix|timestep too small|simulation\(s\) aborted/i.test(
        s,
      ),
    )
  )
    throw Error(
      "Simulation failed. Check the return path and source connections.",
    );
  let data;
  try {
    data = m.FS.readFile("/trace.dat", { encoding: "utf8" });
  } catch {
    throw Error(
      "Ngspice could not produce a transient trace. Check the circuit wiring.",
    );
  }
  const rows = data
    .trim()
    .split(/\r?\n/)
    .map((line) => line.trim().split(/\s+/).map(Number));
  const outputs = deck
    .match(/^wrdata \/trace\.dat (.+)$/m)?.[1]
    .trim()
    .split(/\s+/);
  if (
    rows.length < (/^op$/m.test(deck) ? 1 : 2) ||
    !outputs ||
    rows.some(
      (row) => row.length !== outputs.length + 1 || !row.every(Number.isFinite),
    )
  )
    throw Error("Ngspice returned no valid samples for this analysis.");
  return rows;
}
