import React, { useState, useEffect, useMemo, useRef } from "react";
import { createRoot } from "react-dom/client";
import { deviceKinds, isDevice, parameter } from "./semiconductors";
import { deviceLab, labName, waveformGuide } from "./deviceLabs";
import {
  Activity,
  AudioWaveform,
  BookOpen,
  Check,
  CircuitBoard,
  Crosshair,
  Download,
  FilePlus,
  FolderOpen,
  GripVertical,
  Hand,
  Layers,
  Minus,
  MousePointer2,
  Move,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Save,
  Search,
  Settings2,
  Spline,
  Square,
  Trash2,
  Undo2,
  Upload,
  X,
  Maximize2, Minimize2,
} from "lucide-react";
import Schematic, { SymbolShape } from "./Schematic";
import TransistorPanel from "./TransistorPanel";
import type { Curve } from "./bjt";
import Waveform, { cutoffHz, type Rows, type Trace } from "./Waveform";
import {
  Circuit,
  Kind,
  example,
  fmt,
  kinds,
  pins, isBjt,
  isMeter,
  amplifier,
  prefix,
  type Drive,
  names,
  units,
  makePart,
  prepare,
  validate,
} from "./circuit";
import {
  MIN_ZOOM,
  MAX_ZOOM,
  centerPan,
  fitView,
  tidyCircuit, displayCircuit, mirrorPart,
} from "./layout";
import type { Point } from "./routing";
import "./style.css";
const storage = "fluxbench.circuit.v1";
const layoutStorage = "fluxbench.layout.v2";
type PanelId = "library" | "editor" | "inspector" | "analysis";
type CollapsiblePanel = "library" | "inspector";
type GridMode = "3-1" | "1-3" | "2x2" | "4-col";
type WorkbenchLayout = {
  gridMode: GridMode;
  order: [PanelId, PanelId, PanelId, PanelId];
  collapsed: Partial<Record<CollapsiblePanel, boolean>>;
  colWidths: [number, number];
  twoTopPct: number;
  twoBotPct: number;
  fourPcts: [number, number, number, number];
  topHeight: number;
  bottomHeight: number;
};
const ALL_PANELS: PanelId[] = ["library", "editor", "inspector", "analysis"];
const GRID_MODES: [GridMode, string, string][] = [
  ["3-1", "3+1", "3 columns top, 1 wide bottom"],
  ["1-3", "1+3", "1 wide top, 3 columns bottom"],
  ["2x2", "2×2", "2×2 grid"],
  ["4-col", "4 col", "4 columns side by side"],
];
function GridGlyph({ mode }: { mode: GridMode }) {
  return (
    <svg viewBox="0 0 16 14" width="15" height="13" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
      {mode === "3-1" && (
        <>
          <rect x="1" y="1" width="4" height="6" rx="1" />
          <rect x="6" y="1" width="4" height="6" rx="1" />
          <rect x="11" y="1" width="4" height="6" rx="1" />
          <rect x="1" y="8.5" width="14" height="4.5" rx="1" />
        </>
      )}
      {mode === "1-3" && (
        <>
          <rect x="1" y="1" width="14" height="4.5" rx="1" />
          <rect x="1" y="7" width="4" height="6" rx="1" />
          <rect x="6" y="7" width="4" height="6" rx="1" />
          <rect x="11" y="7" width="4" height="6" rx="1" />
        </>
      )}
      {mode === "2x2" && (
        <>
          <rect x="1" y="1" width="6.2" height="5.2" rx="1" />
          <rect x="8.8" y="1" width="6.2" height="5.2" rx="1" />
          <rect x="1" y="7.8" width="6.2" height="5.2" rx="1" />
          <rect x="8.8" y="7.8" width="6.2" height="5.2" rx="1" />
        </>
      )}
      {mode === "4-col" && (
        <>
          <rect x="1" y="1" width="2.6" height="12" rx="0.8" />
          <rect x="4.8" y="1" width="2.6" height="12" rx="0.8" />
          <rect x="8.6" y="1" width="2.6" height="12" rx="0.8" />
          <rect x="12.4" y="1" width="2.6" height="12" rx="0.8" />
        </>
      )}
    </svg>
  );
}
const DEFAULT_LAYOUT: WorkbenchLayout = {
  gridMode: "3-1",
  order: ["library", "editor", "inspector", "analysis"],
  collapsed: {},
  colWidths: [228, 260],
  twoTopPct: 24,
  twoBotPct: 48,
  fourPcts: [18, 36, 20, 26],
  topHeight: 455,
  bottomHeight: 278,
};
const clamp = (n: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, n));
function loadLayout(): WorkbenchLayout {
  try {
    const raw = localStorage.getItem(layoutStorage);
    if (!raw) return DEFAULT_LAYOUT;
    const p = JSON.parse(raw);
    const modes: GridMode[] = ["3-1", "1-3", "2x2", "4-col"];
    const order =
      Array.isArray(p.order) &&
      p.order.length === 4 &&
      new Set(p.order).size === 4 &&
      p.order.every((id: unknown) => ALL_PANELS.includes(id as PanelId))
        ? (p.order as [PanelId, PanelId, PanelId, PanelId])
        : DEFAULT_LAYOUT.order;
    const four =
      Array.isArray(p.fourPcts) &&
      p.fourPcts.length === 4 &&
      p.fourPcts.every((n: unknown) => Number.isFinite(n) && Number(n) >= 10)
        ? (p.fourPcts as [number, number, number, number])
        : DEFAULT_LAYOUT.fourPcts;
    return {
      gridMode: modes.includes(p.gridMode) ? p.gridMode : DEFAULT_LAYOUT.gridMode,
      order,
      collapsed: {
        library: Boolean(p.collapsed?.library),
        inspector: Boolean(p.collapsed?.inspector),
      },
      colWidths: [
        clamp(Number(p.colWidths?.[0]) || 228, 175, 440),
        clamp(Number(p.colWidths?.[1]) || 260, 185, 460),
      ],
      twoTopPct: clamp(Number(p.twoTopPct) || 24, 15, 85),
      twoBotPct: clamp(Number(p.twoBotPct) || 48, 15, 85),
      fourPcts: four,
      topHeight: clamp(Number(p.topHeight) || 455, 260, 780),
      bottomHeight: clamp(Number(p.bottomHeight) || 278, 220, 620),
    };
  } catch {
    return DEFAULT_LAYOUT;
  }
}
function initial() {
  const lesson = new URLSearchParams(window.location.hash.slice(1)).get("lesson");
  if (lesson) return displayCircuit(validate(JSON.parse(lesson)));
  try {
    const s = localStorage.getItem(storage);
    return s ? validate(JSON.parse(s)) : example();
  } catch {
    return example();
  }
}
function download(name: string, data: string, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function NumericInput({
  value,
  valid = () => true,
  onCommit,
  onInvalid,
}: {
  value: number;
  valid?: (n: number) => boolean;
  onCommit: (n: number) => void;
  onInvalid?: () => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const formatted = String(value);
  useEffect(() => {
    const el = ref.current;
    if (el && document.activeElement !== el) el.value = formatted;
  }, [formatted]);
  return (
    <input
      ref={ref}
      type="number"
      step="any"
      defaultValue={formatted}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
      onChange={(e) => {
        const v = e.target.valueAsNumber;
        if (Number.isFinite(v) && valid(v) && v !== value) onCommit(v);
      }}
      onBlur={(e) => {
        const v = e.target.valueAsNumber;
        if (!Number.isFinite(v) || !valid(v)) {
          e.target.value = formatted;
          onInvalid?.();
        } else if (v !== value) {
          onCommit(v);
        }
      }}
    />
  );
}
function IconBtn({
  label,
  onClick,
  children,
  active = false,
  disabled = false,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  active?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      title={label}
      aria-label={label}
      disabled={disabled}
      className={"iconbtn " + (active ? "active" : "")}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
function WorkbenchControls() {
  const frame = window.frameElement as HTMLIFrameElement | null;
  const target = frame || document.documentElement;
  const host = target.ownerDocument;
  const [full, setFull] = useState(false);
  useEffect(() => {
    const sync = () => setFull(host.fullscreenElement === target || target.hasAttribute("data-expanded"));
    const restore = (event: KeyboardEvent) => {
      if (event.key === "Escape" && target.hasAttribute("data-expanded")) {
        target.removeAttribute("data-expanded");
        sync();
      }
    };
    host.addEventListener("fullscreenchange", sync);
    window.addEventListener("keydown", restore);
    host.addEventListener("keydown", restore);
    sync();
    return () => {
      host.removeEventListener("fullscreenchange", sync);
      window.removeEventListener("keydown", restore);
      host.removeEventListener("keydown", restore);
      target.removeAttribute("data-expanded");
    };
  }, [target, host]);
  async function toggle() {
    if (host.fullscreenElement === target) {
      await host.exitFullscreen();
    } else if (full) {
      target.removeAttribute("data-expanded");
      setFull(false);
    } else {
      try {
        await target.requestFullscreen();
      } catch {
        // Some embedded browsers only support expanding within the tab.
        if (frame) {
          frame.setAttribute("data-expanded", "");
          setFull(true);
        }
      }
    }
  }
  const label = full ? "Exit full screen" : "Full screen";
  return <button className="workbench-full" title={label} aria-label={label} aria-pressed={full} onClick={toggle}>
    {full ? <Minimize2 /> : <Maximize2 />}<span>{label}</span>
  </button>;
}
function App() {
  const [c, setC] = useState<Circuit>(initial);
  const [sel, select] = useState("R1"),
    [tool, setTool] = useState("select"),
    [zoom, setZoom] = useState(() => fitView(c).zoom),
    [pan, setPan] = useState<Point>(() => fitView(c).pan),
    [query, setQuery] = useState(""),
    [tab, setTab] = useState("Waveforms"),
    [dialog, setDialog] = useState(""),
    [jsonText, setJsonText] = useState(""),
    [importError, setImportError] = useState(""),
    [msg, setMsg] = useState(""),
    [live, setLive] = useState(true),
    [epoch, rerun] = useState(0),
    [running, setRunning] = useState(false),
    [sampleRows, data] = useState<Rows>([]),
    [sampleDeck, setSampleDeck] = useState(""),
    [error, setError] = useState(""),
    [expanded, expand] = useState(false),
    [stamp, setStamp] = useState(""),
    [saved, markSaved] = useState(false);
  const [ac, setAC] = useState(false),
    [revealed, reveal] = useState(false);
  const [layout, setLayout] = useState<WorkbenchLayout>(loadLayout);
  const [dragPanel, setDragPanel] = useState<PanelId | null>(null);
  const [dropTarget, setDropTarget] = useState<PanelId | null>(null);
  const benchRef = useRef<HTMLDivElement>(null);
  const row2Ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    try {
      localStorage.setItem(layoutStorage, JSON.stringify(layout));
    } catch {
      /* ignore storage quota errors */
    }
  }, [layout]);
  function swapPanels(a: PanelId, b: PanelId) {
    if (a === b) return;
    setLayout((prev) => {
      const next = [...prev.order] as [PanelId, PanelId, PanelId, PanelId];
      const ia = next.indexOf(a),
        ib = next.indexOf(b);
      if (ia >= 0 && ib >= 0) [next[ia], next[ib]] = [next[ib], next[ia]];
      return { ...prev, order: next };
    });
  }
  function toggleCollapse(id: CollapsiblePanel) {
    setLayout((prev) => ({
      ...prev,
      collapsed: { ...prev.collapsed, [id]: !prev.collapsed[id] },
    }));
  }
  function resetView() {
    setLayout(DEFAULT_LAYOUT);
    try {
      localStorage.removeItem(layoutStorage);
    } catch {
      /* ignore */
    }
    const view = fitView(c);
    setZoom(view.zoom);
    setPan(view.pan);
    expand(false);
    setMsg("View and layout reset.");
  }
  function startResize(
    mode:
      | "col0"
      | "col1"
      | "twoTop"
      | "twoBot"
      | "four0"
      | "four1"
      | "four2"
      | "topH"
      | "bottomH",
    e: React.PointerEvent<HTMLDivElement>,
  ) {
    e.preventDefault();
    const startX = e.clientX,
      startY = e.clientY,
      startLayout = layout,
      benchW = benchRef.current?.getBoundingClientRect().width ?? 1200,
      row2W = row2Ref.current?.getBoundingClientRect().width ?? 1200;
    const horiz = mode !== "topH" && mode !== "bottomH";
    document.body.classList.add(horiz ? "resizing-ew" : "resizing-ns");
    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX,
        dy = ev.clientY - startY;
      setLayout((prev) => {
        if (mode === "col0") {
          const maxW = Math.max(175, Math.min(440, benchW - prev.colWidths[1] - 280));
          return {
            ...prev,
            colWidths: [clamp(startLayout.colWidths[0] + dx, 175, maxW), prev.colWidths[1]],
          };
        }
        if (mode === "col1") {
          const maxW = Math.max(185, Math.min(460, benchW - prev.colWidths[0] - 280));
          return {
            ...prev,
            colWidths: [prev.colWidths[0], clamp(startLayout.colWidths[1] - dx, 185, maxW)],
          };
        }
        if (mode === "twoTop") {
          const deltaPct = (dx / Math.max(300, benchW)) * 100;
          return { ...prev, twoTopPct: clamp(startLayout.twoTopPct + deltaPct, 15, 85) };
        }
        if (mode === "twoBot") {
          const deltaPct = (dx / Math.max(300, row2W)) * 100;
          return { ...prev, twoBotPct: clamp(startLayout.twoBotPct + deltaPct, 15, 85) };
        }
        if (mode === "four0" || mode === "four1" || mode === "four2") {
          const idx = mode === "four0" ? 0 : mode === "four1" ? 1 : 2;
          const pctDelta = (dx / Math.max(400, benchW)) * 100;
          const base = [...startLayout.fourPcts] as [number, number, number, number];
          const pairSum = base[idx] + base[idx + 1];
          const nextA = clamp(base[idx] + pctDelta, 12, pairSum - 12);
          base[idx] = nextA;
          base[idx + 1] = pairSum - nextA;
          return { ...prev, fourPcts: base };
        }
        if (mode === "topH") {
          return { ...prev, topHeight: clamp(startLayout.topHeight + dy, 260, 780) };
        }
        return { ...prev, bottomHeight: clamp(startLayout.bottomHeight + dy, 220, 620) };
      });
    };
    const onUp = () => {
      document.body.classList.remove("resizing-ew", "resizing-ns");
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }
  function panelDragProps(id: PanelId) {
    return {
      onDragOver: (e: React.DragEvent) => {
        if (!e.dataTransfer.types.includes("application/x-fluxbench-panel")) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        if (dropTarget !== id) setDropTarget(id);
      },
      onDragLeave: (e: React.DragEvent) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setDropTarget((cur) => (cur === id ? null : cur));
        }
      },
      onDrop: (e: React.DragEvent) => {
        const src = e.dataTransfer.getData("application/x-fluxbench-panel") as PanelId;
        setDragPanel(null);
        setDropTarget(null);
        if (src && ALL_PANELS.includes(src)) {
          e.preventDefault();
          swapPanels(src, id);
        }
      },
    };
  }
  function headerDragProps(id: PanelId) {
    return {
      draggable: true,
      title: "Drag to move or swap panel",
      onDragStart: (e: React.DragEvent) => {
        if ((e.target as HTMLElement).closest("button")) {
          e.preventDefault();
          return;
        }
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("application/x-fluxbench-panel", id);
        setDragPanel(id);
      },
      onDragEnd: () => {
        setDragPanel(null);
        setDropTarget(null);
      },
    };
  }
  const back = useRef<Circuit[]>([]),
    forward = useRef<Circuit[]>([]),
    upload = useRef<HTMLInputElement>(null);
  const worker = useRef<Worker | null>(null),
    prev = useRef(""),
    lastRun = useRef(-1);
  const part = c.parts.find((p) => p.id === sel);
  const q =
    c.parts.find((p) => p.id === c.transistor) ??
    c.parts.find((p) => isBjt(p.k));
  const biasTab = !!q && (tab === "Q-point" || tab === "DC sweep");
  const analysis = biasTab ? (tab === "Q-point" ? "op" : "dc") : "normal";
  const acInput =
    c.parts.find((p) => p.id === c.acSource) ??
    c.parts.find((p) => p.k === "V");
  const [curves, setCurves] = useState<Curve[]>([]);
  function edit(next: Circuit) {
    back.current = [...back.current.slice(-59), c];
    forward.current = [];
    markSaved(false);
    setC(next);
  }
  function history(undo: boolean) {
    const from = undo ? back : forward,
      to = undo ? forward : back;
    const next = from.current.pop();
    if (next) {
      to.current.push(c);
      setC(next);
      markSaved(false);
    }
  }
  function add(k: Kind, x = 120 + ((c.parts.length * 50) % 380), y = 180) {
    let n = 1;
    while (c.parts.some((p) => p.id === prefix(k) + n)) n++;
    const p = makePart(k, n, x, y);
    edit({
      ...c,
      parts: [...c.parts, p],
      transistor: isBjt(k) ? p.id : c.transistor,
    });
    select(p.id);
    if (isBjt(k)) {
      setTab("Q-point");
      setAC(false);
    }
    setTool("select");
  }
  function remove() {
    if (!part) return;
    const ids = part.id + ".";
    edit({
      ...c,
      parts: c.parts.filter((p) => p !== part),
      transistor: c.transistor === part.id ? undefined : c.transistor,
      acSource: c.acSource === part.id ? undefined : c.acSource,
      dcSource: c.dcSource === part.id ? undefined : c.dcSource,
      currents: (c.currents ?? []).filter((id) => id !== part.id),
      wires: c.wires.filter(
        ([a, b]) => !a.startsWith(ids) && !b.startsWith(ids),
      ),
      probe: c.probe.startsWith(ids) ? "" : c.probe,
    });
    select("");
    if (isBjt(part.k) && c.parts.filter((p) => isBjt(p.k)).length === 1) {
      setTab("Waveforms");
      setAC(false);
    }
  }
  const prepared = useMemo(() => {
    try {
      return { ...prepare(c, ac, analysis), error: "" };
    } catch (e) {
      return { deck: "", rc: null, error: (e as Error).message };
    }
  }, [c, ac, analysis]);
  const load = "load" in prepared ? (prepared.load ?? null) : null;
  const rows = sampleDeck === prepared.deck ? sampleRows : [];
  useEffect(() => reveal(false), [prepared.deck, tab]);
  useEffect(() => {
    if (!msg) return;
    const id = setTimeout(() => setMsg(""), 3500);
    return () => clearTimeout(id);
  }, [msg]);
  useEffect(() => {
    if (!dialog && !expanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (dialog) setDialog("");
      else if (expanded) expand(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dialog, expanded]);
  useEffect(() => {
    const key = prepared.deck || prepared.error,
      changed = key !== prev.current,
      requested = lastRun.current !== epoch;
    prev.current = key;
    lastRun.current = epoch;
    if (changed) {
      data([]);
      setStamp("");
    }
    if (prepared.error) {
      setError(prepared.error);
      setRunning(false);
      return;
    }
    setError("");
    if (!live && !requested) {
      setRunning(false);
      return;
    }
    setRunning(true);
    let timer: ReturnType<typeof setTimeout>, job: Worker | undefined;
    const start = setTimeout(() => {
      job = new Worker(new URL("./simulation.worker.ts", import.meta.url), {
        type: "module",
      });
      worker.current = job;
      function finish() {
        clearTimeout(timer);
        job?.terminate();
        worker.current = null;
        setRunning(false);
      }
      job.onmessage = (e) => {
        finish();
        if (e.data.error) {
          setError(e.data.error);
          data([]);
        } else {
          setSampleDeck(prepared.deck);
          setCurves(e.data.curves ?? []);
          data(e.data.rows);
          setStamp("Run complete");
        }
      };
      job.onerror = (e) => {
        finish();
        setError(e.message || "Could not start Ngspice.");
        data([]);
      };
      timer = setTimeout(() => {
        finish();
        setError("Simulation timed out. Check values and connections.");
        data([]);
      }, 15000);
      job.postMessage({
        deck: prepared.deck,
        q: analysis === "op" ? q : null,
        load,
      });
    }, 180);
    return () => {
      clearTimeout(start);
      clearTimeout(timer);
      job?.terminate();
      worker.current = null;
    };
  }, [prepared.deck, prepared.error, epoch, live]);
  const [saving,setSaving] = useState(false);
  const [saveError,setSaveError] = useState("");
  const [target,setTarget] = useState(()=>{
    const params = new URLSearchParams(location.hash.slice(1));
    return {id:params.get("id") || crypto.randomUUID(),revision:Number(params.get("revision") || 0)};
  });
  const latest = useRef(c);
  latest.current = c;
  async function save() {
    setSaving(true);
    setSaveError("");
    try {
      const response=await fetch("/api/circuits/saved/"+encodeURIComponent(target.id)+"?revision="+target.revision,{
        method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(c)
      });
      const result=await response.json();
      if(!response.ok)throw Error(typeof result.detail==="string"?result.detail:"Could not save the circuit.");
      setTarget({id:result.id,revision:result.revision});
      try {localStorage.setItem(storage,JSON.stringify(c));localStorage.setItem("fluxbench.savedId",result.id)} catch { /* Backend save succeeded. */ }
      markSaved(latest.current===c);
      setMsg("Simulation passed. Saved version "+result.revision+".");
      window.parent.postMessage({type:"circuit-saved",id:result.id,revision:result.revision,netlist:c},location.origin);
    } catch(e) {
      setSaveError("Not saved. "+(e instanceof Error?e.message:"Check the backend connection."));
    } finally {
      setSaving(false);
    }
  }
  function openCircuit(next: Circuit) {
    setTarget({id:crypto.randomUUID(),revision:0});
    setSaveError("");
    const view = fitView(next);
    edit(next);
    select(
      (
        next.parts.find((p) => isDevice(p.k)) ??
        next.parts.find((p) => p.k === "R")
      )?.id ?? "",
    );
    setTool("select");
    setZoom(view.zoom);
    setPan(view.pan);
    setDialog("");
    setTab(next.parts.some((p) => isBjt(p.k)) ? "Q-point" : "Waveforms");
    setAC(false);
  }
  function zoomAroundCenter(nextZoom: number) {
    const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, nextZoom));
    const ratio = clamped / zoom;
    setPan({ x: pan.x * ratio, y: pan.y * ratio });
    setZoom(clamped);
  }
  function importText(text: string) {
    if (new Blob([text]).size > 500000)
      throw Error("Circuit JSON exceeds the 500 KB limit.");
    openCircuit(tidyCircuit(validate(JSON.parse(text.trim()))));
  }
  async function importFile(f: File) {
    try {
      if (f.size > 500000)
        throw Error("Choose a circuit file smaller than 500 KB.");
      importText(await f.text());
    } catch (e) {
      setMsg((e as Error).message);
    }
  }
  const model = prepared.rc;
  const probes = c.currents ?? [];
  const voltmeters = useMemo(
    () => c.parts.filter((p) => p.k === "VM"),
    [c.parts],
  );
  const ammeters = useMemo(
    () => c.parts.filter((p) => p.k === "AM"),
    [c.parts],
  );
  const meters = useMemo(
    () => [...voltmeters, ...ammeters],
    [voltmeters, ammeters],
  );
  const readings = useMemo(() => {
    const map: Record<string, number> = {};
    if (ac || biasTab || !rows.length) return map;
    const last = rows.at(-1)!;
    const base = 3 + probes.length;
    voltmeters.forEach((p, i) => {
      const v = last[base + i];
      if (Number.isFinite(v)) map[p.id] = v;
    });
    ammeters.forEach((p, i) => {
      const v = last[base + voltmeters.length + i];
      if (Number.isFinite(v)) map[p.id] = v;
    });
    return map;
  }, [ac, biasTab, rows, probes.length, voltmeters, ammeters]);
  const deviceKind = c.parts.map((p) => p.k).find(isDevice);
  const meterColors = ["#0d7c99", "#9e5397", "#b46218", "#3f65b5"];
  const traces: Trace[] = ac
    ? [
        { name: "Gain", unit: "dB", color: "#087b69" },
        { name: "Phase", unit: "°", color: "#7258aa", dashed: true },
      ]
    : [
        { name: "Vin", unit: "V", color: "#588cc0", dashed: true },
        { name: "Vout", unit: "V", color: "#087b69" },
        ...probes.map((id, i) => ({
          name: "I(" + id + ")",
          unit: "A",
          color: ["#bc621b", "#99577f", "#5467ac", "#7a7121"][i % 4],
          dashed: i % 2 === 1,
        })),
        ...voltmeters.map((p, i) => ({
          name: "V(" + p.id + ")",
          unit: "V",
          color: meterColors[i % meterColors.length],
        })),
        ...ammeters.map((p, i) => ({
          name: probes.includes(p.id)
            ? "I(" + p.id + " · meter)"
            : "I(" + p.id + ")",
          unit: "A",
          color: meterColors[(voltmeters.length + i) % meterColors.length],
          dashed: true,
        })),
      ];
  const plotRows = useMemo(
    () =>
      ac
        ? rows.map(([f, re, im]) => {
            const mag = Math.hypot(re, im);
            return [
              f,
              20 * Math.log10(mag),
              mag ? (Math.atan2(im, re) * 180) / Math.PI : NaN,
            ];
          })
        : rows,
    [ac, rows],
  );
  const cutoff = ac && model ? cutoffHz(plotRows, model.gain) : null;
  function toggleProbe(id: string) {
    edit({
      ...c,
      currents: probes.includes(id)
        ? probes.filter((p) => p !== id)
        : [...probes, id],
    });
  }
  const valueScale = part?.k === "R" ? 1000 : part?.k === "C" ? 1e-6 : 1;
  const valueUnit =
    part && isDevice(part.k)
      ? parameter(part.k)[1]
      : part && isBjt(part.k)
        ? "β"
        : part?.k === "R"
          ? "kΩ"
          : part?.k === "C"
            ? "µF"
            : "V";
  function setValue(value: number) {
    if (!part || !Number.isFinite(value) || (!["V","Switch","I"].includes(part.k) && value <= 0))
      return;
    edit({
      ...c,
      parts: c.parts.map((p) =>
        p === part ? { ...p, value: value * valueScale } : p,
      ),
    });
  }
  const status = running
    ? "Simulating"
    : error
      ? "Check circuit"
      : stamp || "Ready to run";
  const filter = kinds.filter((k) =>
    names[k].toLowerCase().includes(query.toLowerCase()),
  );
  const tools = [
    ["select", "Select", MousePointer2],
    ["pan", "Pan", Hand],
    ["wire", "Connect terminals", Spline],
    ["route", "Adjust wires", Move],
    ["probe", "Place voltage probe", Crosshair],
    ["current", "Probe component current", Activity],
    ["erase", "Remove wire", Trash2],
  ] as const;
  const isCollapsed = (id: PanelId) =>
    (id === "library" || id === "inspector") && Boolean(layout.collapsed[id]);
  function isWideSlot(id: PanelId) {
    return (
      (layout.gridMode === "3-1" || layout.gridMode === "1-3") &&
      layout.order[3] === id
    );
  }
  const panelCls = (id: PanelId, base: string) =>
    base +
    (isWideSlot(id) ? " wide-panel" : " slot-panel") +
    (isCollapsed(id) ? " is-collapsed" : "") +
    (dragPanel === id ? " dragging-panel" : "") +
    (dropTarget === id && dragPanel !== id ? " drop-target" : "");
  const panels: Record<PanelId, React.ReactNode> = {
    library: (
      <aside
        key="library"
        className={panelCls("library", "library")}
        {...panelDragProps("library")}
      >
        {isCollapsed("library") && !isWideSlot("library") ? (
          <button
            className="collapsed-rail"
            onClick={() => toggleCollapse("library")}
            title="Expand Components"
            aria-label="Expand Components"
          >
            <PanelLeftOpen size={16} />
            <Layers size={16} />
            <span>Components</span>
          </button>
        ) : (
          <>
            <div className="panelhead" {...headerDragProps("library")}>
              <h2>
                <GripVertical className="panel-grip" />
                <Layers />
                Components
              </h2>
              <IconBtn
                label={
                  isCollapsed("library")
                    ? "Expand Components"
                    : "Minimize Components"
                }
                onClick={() => toggleCollapse("library")}
              >
                {isCollapsed("library") ? (
                  <PanelLeftOpen />
                ) : (
                  <PanelLeftClose />
                )}
              </IconBtn>
            </div>
            {!isCollapsed("library") && (
              <div className="library-body">
          <label className="search">
            <Search />
            <input
              placeholder="Find component"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <div className="library-groups">
            {(
              [
                ["Passive", ["R", "C", "L", "Rheostat", "Switch"]],
                ["Sources", ["V","I","OpAmp"]],
                ["Meters", ["VM", "AM"]],
                ["Transistors", ["NPN", "PNP", "NMOS", "PMOS","JFET","PJFET","UJT"]],
                ["Diodes", ["Silicon", "Schottky", "Zener", "LED"]],
                ["Thyristors", ["SCR", "SensitiveSCR"]],
                ["Connections", ["G"]],
              ] as [string, Kind[]][]
            ).map(
              ([group, ks]) =>
                ks.some((k) => filter.includes(k)) && (
                  <section key={group}>
                    <h3>{group}</h3>
                    {ks
                      .filter((k) => filter.includes(k))
                      .map((k) => (
                        <button
                          className="component"
                          key={k}
                          draggable
                          onDragStart={(e) => e.dataTransfer.setData("part", k)}
                          onClick={() => add(k)}
                        >
                          <svg viewBox="-44 -42 88 84">
                            <SymbolShape kind={k} />
                          </svg>
                          <span>{names[k]}</span>
                          <Plus size={13} />
                        </button>
                      ))}
                  </section>
                ),
            )}
            {!filter.length && <p>No matching components.</p>}
          </div>
          <div className="libfoot">
            <MousePointer2 />
            Click or drag to place
          </div>
        </div>
            )}
          </>
        )}
      </aside>
    ),
    editor: (
      <section
        key="editor"
        className={panelCls("editor", "editor")}
        {...panelDragProps("editor")}
      >
        <div className="panelhead" {...headerDragProps("editor")}>
          <h2>
            <GripVertical className="panel-grip" />
            <CircuitBoard />
            Schematic
          </h2>
          <div className="iconrow">
            <IconBtn
              label="Undo"
              disabled={!back.current.length}
              onClick={() => history(true)}
            >
              <Undo2 />
            </IconBtn>
            <IconBtn
              label="Redo"
              disabled={!forward.current.length}
              onClick={() => history(false)}
            >
              <Redo2 />
            </IconBtn>
          </div>
        </div>
        <div className="canvas">
          <div className="toolstrip">
            {tools.map(([key, label, Icon]) => (
              <IconBtn
                key={key}
                label={label}
                active={tool === key}
                onClick={() => setTool(key)}
              >
                <Icon />
              </IconBtn>
            ))}
          </div>
          <Schematic
            c={c}
            sel={sel}
            tool={tool}
            zoom={zoom}
            pan={pan}
            onViewChange={(z, p) => {
              setZoom(z);
              setPan(p);
            }}
            choose={select}
            edit={edit}
            add={add}
            setTool={setTool}
            message={setMsg}
            readings={readings}
          />
          <div className="canvasfoot">
            <span>
              {tool === "wire"
                ? "Select a terminal, then a wire or terminal"
                : tool === "current"
                  ? "Click a component to plot its current"
                  : tool === "route"
                    ? "Drag a wire segment to reroute"
                    : tool === "probe"
                      ? "Select a terminal to probe"
                      : tool === "erase"
                        ? "Click a wire to remove it"
                        : c.parts.length +
                          " parts · " +
                          c.wires.length +
                          " wires"}
            </span>
            <div>
              <IconBtn
                label="Zoom out"
                onClick={() => zoomAroundCenter(zoom - 0.1)}
              >
                <Minus />
              </IconBtn>
              <button
                onClick={() => {
                  setZoom(1);
                  setPan(centerPan(c, 1));
                }}
              >
                {Math.round(zoom * 100)}%
              </button>
              <IconBtn
                label="Zoom in"
                onClick={() => zoomAroundCenter(zoom + 0.1)}
              >
                <Plus />
              </IconBtn>
              <IconBtn
                label="Fit circuit to view"
                onClick={() => {
                  const view = fitView(c);
                  setZoom(view.zoom);
                  setPan(view.pan);
                }}
              >
                <Maximize2 />
              </IconBtn>
            </div>
          </div>
        </div>
      </section>
    ),
    inspector: (
      <aside
        key="inspector"
        className={panelCls("inspector", "inspector")}
        {...panelDragProps("inspector")}
      >
        {isCollapsed("inspector") && !isWideSlot("inspector") ? (
          <button
            className="collapsed-rail"
            onClick={() => toggleCollapse("inspector")}
            title="Expand Inspector"
            aria-label="Expand Inspector"
          >
            <PanelRightOpen size={16} />
            <Settings2 size={16} />
            <span>Inspector</span>
          </button>
        ) : (
          <>
            <div className="panelhead" {...headerDragProps("inspector")}>
              <h2>
                <GripVertical className="panel-grip" />
                <Settings2 />
                Inspector
              </h2>
              <IconBtn
                label={
                  isCollapsed("inspector")
                    ? "Expand Inspector"
                    : "Minimize Inspector"
                }
                onClick={() => toggleCollapse("inspector")}
              >
                {isCollapsed("inspector") ? (
                  <PanelRightOpen />
                ) : (
                  <PanelRightClose />
                )}
              </IconBtn>
            </div>
            {!isCollapsed("inspector") && (
              <div className="inspector-scroll">
          {part ? (
            <div className="properties" key={part.id}>
              <div className="selected-title">
                <span className="symbolbox">
                  <svg viewBox="-42 -42 84 84">
                    <SymbolShape kind={part.k} />
                  </svg>
                </span>
                <div>
                  <strong>{names[part.k]}</strong>
                  <small>{part.id}</small>
                </div>
              </div>
              {isMeter(part.k) && (
                <div className="meter-info">
                  <div className="meter-live">
                    <span>Reading</span>
                    <strong
                      key={
                        part.id in readings
                          ? String(readings[part.id])
                          : "none"
                      }
                      className={part.id in readings ? "meter-updated" : ""}
                    >
                      {part.id in readings
                        ? fmt(readings[part.id], units[part.k])
                        : "—"}
                    </strong>
                  </div>
                  <div className="meter-meta">
                    <span>Polarity</span>
                    <b>a (+) → b (−)</b>
                  </div>
                  <div className="meter-meta">
                    <span>Ideal impedance</span>
                    <b>{part.k === "VM" ? "∞ Ω (1 TΩ)" : "~0 Ω (1 µΩ)"}</b>
                  </div>
                </div>
              )}
              {part.k==="Switch" && <label className="field">Switch position<select value={part.value} onChange={e=>setValue(+e.target.value)}><option value={0}>Open</option><option value={1}>Closed</option></select></label>}
              {part.k !== "Switch" && part.k !== "G" && !isMeter(part.k) && (
                <label className="field">
                  {isDevice(part.k)
                    ? parameter(part.k)[0]
                    : part.k === "R"
                      ? "Resistance"
                      : part.k === "C"
                        ? "Capacitance"
                        : isBjt(part.k)
                          ? "Nominal forward gain"
                          : part.drive && part.drive !== "step"
                            ? "Signal amplitude"
                            : "Step amplitude"}
                  <span>
                    <NumericInput
                      key={part.id + "-val"}
                      value={Number((part.value / valueScale).toPrecision(12))}
                      valid={(v) => ["V","I"].includes(part.k) || v > 0}
                      onCommit={setValue}
                      onInvalid={() => setMsg("Enter a valid component value.")}
                    />
                    <b>{valueUnit}</b>
                  </span>
                </label>
              )}
              {part.k === "V" && (
                <label className="field">
                  DC bias
                  <span>
                    <NumericInput
                      key={part.id + "-bias"}
                      value={part.bias ?? 0}
                      onCommit={(v) =>
                        edit({
                          ...c,
                          parts: c.parts.map((p) =>
                            p === part ? { ...p, bias: v } : p,
                          ),
                        })
                      }
                    />
                    <b>V</b>
                  </span>
                </label>
              )}
              {part.k === "V" && (
                <>
                  <label className="field">
                    Source waveform
                    <select
                      value={part.drive ?? "step"}
                      onChange={(e) =>
                        edit({
                          ...c,
                          parts: c.parts.map((p) =>
                            p === part
                              ? { ...p, drive: e.target.value as Drive }
                              : p,
                          ),
                        })
                      }
                    >
                      <option value="step">Step</option>
                      <option value="sine">Sine</option>
                      <option value="square">Square pulse</option>
                      <option value="trigger">Gate trigger pulse</option>
                    </select>
                  </label>
                  {part.drive && part.drive !== "step" && (
                    <label className="field">
                      Frequency (Hz)
                      <NumericInput
                        key={part.id + "-freq"}
                        value={part.frequency ?? 100}
                        valid={(hz) => hz > 0}
                        onCommit={(hz) =>
                          edit({
                            ...c,
                            parts: c.parts.map((p) =>
                              p === part ? { ...p, frequency: hz } : p,
                            ),
                          })
                        }
                      />
                    </label>
                  )}
                </>
              )}
              <div className="edit-actions">
                <button
                  onClick={() =>
                    edit({
                      ...c,
                      parts: c.parts.map((p) =>
                        p === part
                          ? { ...p, rotation: (p.rotation + 90) % 360 }
                          : p,
                      ),
                    })
                  }
                >
                  <RotateCw />
                  Rotate
                </button>
                {pins(part).length===3 && <button aria-pressed={!!part.mirrored}
                  title="Reflect the symbol and its pin locations, keeping electrical connections"
                  onClick={()=>edit(mirrorPart(c,part.id))}>
                  Mirror
                </button>}
                <IconBtn label="Delete selected component" onClick={remove}>
                  <Trash2 />
                </IconBtn>
              </div>
              {part.k !== "G" && !isMeter(part.k) && (
                <button
                  className="probe-button"
                  onClick={() => toggleProbe(part.id)}
                >
                  <Activity />
                  {probes.includes(part.id)
                    ? "Remove current probe"
                    : "Probe current"}
                </button>
              )}
            </div>
          ) : (
            <p className="properties">Select a component to edit it.</p>
          )}
          <section className="simsettings">
            <h3>Simulation</h3>
            {ac && (
              <label className="field">
                AC input source
                <select
                  value={acInput?.id ?? ""}
                  onChange={(e) => edit({ ...c, acSource: e.target.value })}
                >
                  {c.parts
                    .filter((p) => p.k === "V")
                    .map((p) => (
                      <option key={p.id}>{p.id}</option>
                    ))}
                </select>
              </label>
            )}
            {ac ? (
              <div className="sweep-settings">
                {["Start frequency", "Stop frequency"].map((label, i) => (
                  <label key={label} className="field">
                    {label}
                    <span>
                      <input
                        type="number"
                        key={(c.sweep ?? [1, 100000])[i]}
                        defaultValue={(c.sweep ?? [1, 100000])[i]}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") e.currentTarget.blur();
                        }}
                        onBlur={(e) => {
                          const next: [number, number] = [
                            ...(c.sweep ?? [1, 100000]),
                          ];
                          next[i] = e.target.valueAsNumber;
                          try {
                            validate({ ...c, sweep: next });
                            if (next[i] !== (c.sweep ?? [1, 100000])[i])
                              edit({ ...c, sweep: next });
                          } catch {
                            e.target.value = String(
                              (c.sweep ?? [1, 100000])[i],
                            );
                            setMsg(
                              "Enter increasing limits between 1 µHz and 1 THz.",
                            );
                          }
                        }}
                      />
                      <b>Hz</b>
                    </span>
                  </label>
                ))}
              </div>
            ) : (
              <label className="field">
                Time window
                <select
                  value={c.duration}
                  onChange={(e) =>
                    edit({ ...c, duration: Number(e.target.value) })
                  }
                >
                  {[
                    ...new Set([
                      0.001,
                      0.005,
                      0.01,
                      0.02,
                      0.05,
                      0.1,
                      1,
                      c.duration,
                    ]),
                  ]
                    .sort((a, b) => a - b)
                    .map((n) => (
                      <option key={n} value={n}>
                        {fmt(n, "s")}
                      </option>
                    ))}
                </select>
              </label>
            )}
            <label className="toggle">
              Live updates
              <input
                type="checkbox"
                checked={live}
                onChange={(e) => setLive(e.target.checked)}
              />
            </label>
          </section>
        </div>
            )}
          </>
        )}
      </aside>
    ),
    analysis: (
      <section
        key="analysis"
        className={panelCls("analysis", "analysis" + (expanded ? " expanded" : ""))}
        {...panelDragProps("analysis")}
      >
        <div className="panelhead" {...headerDragProps("analysis")}>
          <h2>
            <GripVertical className="panel-grip" />
            <Activity />
            Signal analysis
          </h2>
          <div className="iconrow">
            <span className="status">
              <i
                className={
                  "statusdot " + (error ? "warn" : running ? "running" : "")
                }
              />
              {status}
            </span>
            <IconBtn
              label={expanded ? "Restore panel" : "Maximize panel"}
              onClick={() => expand(!expanded)}
            >
              {expanded ? <X /> : <Maximize2 />}
            </IconBtn>
          </div>
        </div>
        <div className="tabs">
          {[
            "Waveforms",
            ...(q ? ["Q-point", "DC sweep"] : []),
            "Frequency sweep",
            "Calculations",
            "SPICE netlist",
          ].map((t) => (
            <button
              key={t}
              className={tab === t ? "current" : ""}
              onClick={() => {
                setTab(t);
                if (
                  [
                    "Waveforms",
                    "Frequency sweep",
                    "DC sweep",
                    "Q-point",
                  ].includes(t)
                )
                  setAC(t === "Frequency sweep");
              }}
            >
              {t}
            </button>
          ))}
          {!biasTab && (
            <button
              className="csv"
              disabled={!rows.length}
              onClick={() =>
                download(
                  ac ? "frequency-sweep.csv" : "waveform.csv",
                  [
                    ac ? "frequency_Hz" : "time_s",
                    ...traces.map((t) => t.name + "_" + t.unit),
                  ].join(",") +
                    "\n" +
                    plotRows
                      .map((r) =>
                        r.map((v) => (Number.isFinite(v) ? v : "")).join(","),
                      )
                      .join("\n"),
                  "text/csv",
                )
              }
            >
              <Download />
              CSV
            </button>
          )}
        </div>
        {biasTab && q ? (
          <TransistorPanel
            key={[tab, q.id, c.dcSource, ...(c.dcRange ?? [])].join("-")}
            c={c}
            edit={edit}
            q={q}
            rows={rows}
            curves={curves}
            load={load}
            dc={analysis === "dc"}
            status={
              error ||
              (running
                ? "Solving transistor bias…"
                : "Run simulation to inspect the bias.")
            }
          />
        ) : tab === "Waveforms" || tab === "Frequency sweep" ? (
          <div className="analysisbody tab-panel" key={tab}>
            <div className="chart">
              {rows.length > 0 ? (
                <Waveform
                  key={tab}
                  rows={plotRows}
                  traces={traces}
                  ac={ac}
                  marker={revealed ? cutoff : null}
                />
              ) : (
                <div className="empty">
                  <Activity />
                  {error ||
                    (running
                      ? "Calculating response…"
                      : "Run the simulation to inspect the signals.")}
                </div>
              )}
            </div>
            <div className="measure">
              <h3>Measurements</h3>
              {ac ? (
                <>
                  <label>
                    Input source <b>{acInput?.id}</b>
                  </label>
                  <button
                    className="probe-button"
                    disabled={!rows.length}
                    onClick={() => reveal(!revealed)}
                  >
                    {revealed ? "Hide cutoff" : "Show cutoff"}
                  </button>
                  {revealed && (
                    <p role="status">
                      {!model
                        ? "Cutoff requires a recognized RC low-pass circuit."
                        : cutoff === null
                          ? "The sweep range does not contain the cutoff."
                          : "Cutoff · " + fmt(cutoff, "Hz", 4)}
                    </p>
                  )}
                </>
              ) : (
                <>
                  <label>
                    {deviceKind ? "Output peak-to-peak" : "Time constant"}{" "}
                    <b>
                      {deviceKind && rows.length
                        ? fmt(
                            rows.reduce(
                              (m, r) => Math.max(m, r[2]),
                              -Infinity,
                            ) -
                              rows.reduce(
                                (m, r) => Math.min(m, r[2]),
                                Infinity,
                              ),
                            "V",
                          )
                        : model
                          ? fmt(model.tau, "s")
                          : "—"}
                    </b>
                  </label>
                  <label>
                    Final sample{" "}
                    <b>{rows.length ? fmt(rows.at(-1)![2], "V") : "—"}</b>
                  </label>
                </>
              )}
              <label>
                Output probe <b>{c.probe || "—"}</b>
              </label>
              {!ac &&
                meters.map((m) => (
                  <label key={m.id} className="meter-readout">
                    <span>
                      {m.id} ({m.k === "VM" ? "a−b" : "a→b"})
                    </span>
                    <b
                      key={m.id in readings ? String(readings[m.id]) : "none"}
                      className={m.id in readings ? "meter-updated" : ""}
                    >
                      {m.id in readings
                        ? fmt(readings[m.id], units[m.k])
                        : "—"}
                    </b>
                  </label>
                ))}
              {!ac &&
                probes.map((id) => (
                  <label key={id}>
                    I({id}) ·{" "}
                    {id.startsWith("Q")
                      ? "into collector"
                      : id.startsWith("M")
                        ? "into drain"
                        : /^[DX]/.test(id)
                          ? "into anode"
                          : "a → b"}
                    <button
                      aria-label={"Remove probe " + id}
                      onClick={() => toggleProbe(id)}
                    >
                      ×
                    </button>
                  </label>
                ))}
            </div>
          </div>
        ) : tab === "Calculations" ? (
          <div className="math tab-panel" key="Calculations">
            {model ? (
              <>
                <strong>Capacitor charging</strong>
                <p>
                  τ = R equivalent × C = {fmt(model.r, "Ω")} ×{" "}
                  {fmt(model.c, "F")} = {fmt(model.tau, "s")}
                </p>
                <p>
                  Vout(t) = Vfinal × (1 − e<sup>−t/τ</sup>). At one time
                  constant the ideal capacitor reaches{" "}
                  {fmt(model.v * (1 - Math.exp(-1)), "V")}, or 63.2% of the
                  final output voltage.
                </p>
                <small>
                  Ideal RC calculation · The waveform uses Ngspice samples.
                </small>
              </>
            ) : (
              <p>
                {deviceKind
                  ? waveformGuide(deviceKind)
                  : "Probe the capacitor in a grounded series RC charging circuit to see its worked equations."}
              </p>
            )}
          </div>
        ) : (
          <pre className="tab-panel" key="netlist">{prepared.deck || prepared.error}</pre>
        )}
      </section>
    ),
  };
  const threeColsTemplate = (() => {
    const [a, b, d] = [layout.order[0], layout.order[1], layout.order[2]];
    const t0 = isCollapsed(a) ? "44px" : `${layout.colWidths[0]}px`;
    const t2 = isCollapsed(d) ? "44px" : `${layout.colWidths[1]}px`;
    const t1 = isCollapsed(b) ? "44px" : "minmax(240px, 1fr)";
    if (isCollapsed(b) && !isCollapsed(a))
      return `minmax(240px, 1fr) 7px ${t0} 7px ${t2}`;
    return `${t0} 7px ${t1} 7px ${t2}`;
  })();
  const twoColTemplate = (leftId: PanelId, rightId: PanelId, pct: number) => {
    if (isCollapsed(leftId) && !isCollapsed(rightId))
      return "44px 7px minmax(200px, 1fr)";
    if (isCollapsed(rightId) && !isCollapsed(leftId))
      return "minmax(200px, 1fr) 7px 44px";
    if (isCollapsed(leftId) && isCollapsed(rightId))
      return "44px 7px 44px";
    return `minmax(160px, ${pct}%) 7px minmax(160px, 1fr)`;
  };
  const fourColTemplate = (() => {
    const ids = layout.order;
    const tracks = ids.map((id, i) =>
      isCollapsed(id)
        ? "44px"
        : `minmax(150px, ${layout.fourPcts[i]}fr)`,
    );
    return tracks.join(" 7px ");
  })();
  const threeColRow = (
    <div
      key="bench"
      ref={benchRef}
      className="bench"
      style={
        {
          gridTemplateColumns: threeColsTemplate,
          "--bench-h": `${layout.topHeight}px`,
        } as React.CSSProperties
      }
    >
      {panels[layout.order[0]]}
      <div
        className="splitter splitter-v"
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize left panel"
        onPointerDown={(e) => startResize("col0", e)}
      />
      {panels[layout.order[1]]}
      <div
        className="splitter splitter-v"
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize right panel"
        onPointerDown={(e) => startResize("col1", e)}
      />
      {panels[layout.order[2]]}
    </div>
  );
  const widePanelId = layout.order[3];
  const wideNode = (
    <div
      key="wide"
      className={
        "wide-slot" + (isCollapsed(widePanelId) ? " wide-collapsed" : "")
      }
      style={
        {
          "--wide-h": `${layout.bottomHeight}px`,
        } as React.CSSProperties
      }
    >
      {panels[widePanelId]}
    </div>
  );
  return (
    <div className="app">
      <header>
        <div className="brand">
          <span className="brandmark">
            <AudioWaveform size={24} />
          </span>
          Workbench
        </div>
        <span className="brand-sub">Circuit simulator</span>
        <div className="head-actions">
          <WorkbenchControls />
          <button aria-label="Circuits" title="Circuits" onClick={() => setDialog("library")}>
            <FolderOpen />
            Circuits
          </button>
          <button aria-label="Lab guide" title="Lab guide" onClick={() => setDialog("guide")}>
            <BookOpen />
            Lab guide
          </button>
        </div>
      </header>
      <main>
        <div className="titlebar">
          <div>
            <div className="eyebrow">
              <span
                className={
                  "statusdot " + (error ? "warn" : running ? "running" : "")
                }
              />
              Electronics workbench
            </div>
            <h1>{c.name}</h1>
          </div>
          <div className="run-actions">
            <div className="layout-switch" role="group" aria-label="Grid layout">
              {GRID_MODES.map(([mode, shortLabel, title]) => (
                <button
                  key={mode}
                  type="button"
                  className={layout.gridMode === mode ? "active" : ""}
                  title={title}
                  aria-label={title}
                  aria-pressed={layout.gridMode === mode}
                  onClick={() => setLayout((p) => ({ ...p, gridMode: mode }))}
                >
                  <GridGlyph mode={mode} />
                  <span>{shortLabel}</span>
                </button>
              ))}
            </div>
            <button
              className="secondary"
              onClick={resetView}
              title="Reset panel arrangement, sizes, and schematic zoom"
            >
              <RotateCcw size={16} />
              Reset view
            </button>
            <button className="secondary" disabled={saving || saved} onClick={save}>
              {saved ? <Check /> : <Save />}
              {saving ? "Simulating…" : saved ? "Saved" : "Save circuit"}
            </button>
            <button
              className="primary"
              onClick={() => {
                if (running) {
                  setLive(false);
                  worker.current?.terminate();
                  setRunning(false);
                  setStamp("Stopped");
                } else rerun(epoch + 1);
              }}
            >
              {running ? (
                <Square size={16} />
              ) : (
                <Play size={16} fill="currentColor" />
              )}
              {running ? "Stop run" : "Run simulation"}
            </button>
          </div>
        </div>
        {(saveError || error) && <div className="simulation-error" role="alert">
          <strong>{saveError ? "Save failed" : "Simulation error"}</strong>
          <span>{saveError || error}</span>
          {c.parts.filter(p=>(saveError||error).split(/[^a-zA-Z0-9]+/).includes(p.id)).slice(0,1).map(p=>
            <button key={p.id} onClick={()=>{select(p.id);setTool("select");setZoom(1);setPan({x:320-p.x,y:160-p.y})}}>Locate {p.id}</button>)}
          {saveError && <button aria-label="Dismiss save error" onClick={()=>setSaveError("")}><X size={16}/></button>}
        </div>}
        {layout.gridMode === "3-1" && (
          <>
            {threeColRow}
            <div
              className="splitter splitter-h"
              role="separator"
              aria-orientation="horizontal"
              aria-label="Resize workbench height"
              onPointerDown={(e) => startResize("topH", e)}
            />
            {wideNode}
            {!expanded && (
              <div
                className="splitter splitter-h"
                role="separator"
                aria-orientation="horizontal"
                aria-label="Resize bottom panel height"
                onPointerDown={(e) => startResize("bottomH", e)}
              />
            )}
          </>
        )}
        {layout.gridMode === "1-3" && (
          <>
            {wideNode}
            {!expanded && (
              <div
                className="splitter splitter-h"
                role="separator"
                aria-orientation="horizontal"
                aria-label="Resize upper panel height"
                onPointerDown={(e) => startResize("bottomH", e)}
              />
            )}
            {threeColRow}
            <div
              className="splitter splitter-h"
              role="separator"
              aria-orientation="horizontal"
              aria-label="Resize workbench height"
              onPointerDown={(e) => startResize("topH", e)}
            />
          </>
        )}
        {layout.gridMode === "2x2" && (
          <>
            <div
              ref={benchRef}
              className="bench bench-2x2"
              style={
                {
                  gridTemplateColumns: twoColTemplate(
                    layout.order[0],
                    layout.order[1],
                    layout.twoTopPct,
                  ),
                  "--bench-h": `${layout.topHeight}px`,
                } as React.CSSProperties
              }
            >
              {panels[layout.order[0]]}
              <div
                className="splitter splitter-v"
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize top row split"
                onPointerDown={(e) => startResize("twoTop", e)}
              />
              {panels[layout.order[1]]}
            </div>
            <div
              className="splitter splitter-h"
              role="separator"
              aria-orientation="horizontal"
              aria-label="Resize top row height"
              onPointerDown={(e) => startResize("topH", e)}
            />
            <div
              ref={row2Ref}
              className="bench bench-2x2"
              style={
                {
                  gridTemplateColumns: twoColTemplate(
                    layout.order[2],
                    layout.order[3],
                    layout.twoBotPct,
                  ),
                  "--bench-h": `${layout.bottomHeight}px`,
                } as React.CSSProperties
              }
            >
              {panels[layout.order[2]]}
              <div
                className="splitter splitter-v"
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize bottom row split"
                onPointerDown={(e) => startResize("twoBot", e)}
              />
              {panels[layout.order[3]]}
            </div>
            <div
              className="splitter splitter-h"
              role="separator"
              aria-orientation="horizontal"
              aria-label="Resize bottom row height"
              onPointerDown={(e) => startResize("bottomH", e)}
            />
          </>
        )}
        {layout.gridMode === "4-col" && (
          <>
            <div
              ref={benchRef}
              className="bench bench-4col"
              style={
                {
                  gridTemplateColumns: fourColTemplate,
                  "--bench-h": `${Math.max(layout.topHeight, 500)}px`,
                } as React.CSSProperties
              }
            >
              {panels[layout.order[0]]}
              <div
                className="splitter splitter-v"
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize column 1"
                onPointerDown={(e) => startResize("four0", e)}
              />
              {panels[layout.order[1]]}
              <div
                className="splitter splitter-v"
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize column 2"
                onPointerDown={(e) => startResize("four1", e)}
              />
              {panels[layout.order[2]]}
              <div
                className="splitter splitter-v"
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize column 3"
                onPointerDown={(e) => startResize("four2", e)}
              />
              {panels[layout.order[3]]}
            </div>
            <div
              className="splitter splitter-h"
              role="separator"
              aria-orientation="horizontal"
              aria-label="Resize workbench height"
              onPointerDown={(e) => startResize("topH", e)}
            />
          </>
        )}
        <footer>
          <span>
            <i className="statusdot" />
            Ngspice 46
          </span>
          <span>
            {biasTab ? tab : ac ? "AC frequency sweep" : "Transient analysis"}
          </span>
          <span className="footright">Local workspace</span>
        </footer>
      </main>
      {msg && !saveError && (
        <div className="toast" role="status">
          {msg}
          <button aria-label="Dismiss" onClick={() => setMsg("")}>
            <X />
          </button>
        </div>
      )}
      <input
        hidden
        type="file"
        accept=".json,application/json"
        ref={upload}
        onChange={(e) => {
          if (e.target.files?.[0]) void importFile(e.target.files[0]);
          e.target.value = "";
        }}
      />
      {dialog && (
        <div className="scrim" onClick={() => setDialog("")}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={dialog === "guide" ? "Lab guide" : "Circuit files"}
            className="dialog"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="panelhead">
              <h2>
                {dialog === "guide"
                  ? q
                    ? "Transistor lab guide"
                    : deviceKind
                      ? "Semiconductor lab guide"
                      : "RC lab guide"
                  : dialog === "import" ? "Import JSON" : "Circuit files"}
              </h2>
              <IconBtn label="Close" onClick={() => setDialog("")}>
                <X />
              </IconBtn>
            </div>
            {dialog === "import" ? (
              <form className="json-import" onSubmit={(event) => {
                event.preventDefault();
                try {
                  importText(jsonText);
                  setJsonText("");
                } catch (error) {
                  setImportError((error as Error).message);
                }
              }}>
                <button type="button" className="secondary" onClick={() => upload.current?.click()}><Upload />Choose JSON file</button>
                <label htmlFor="circuit-json">Or paste a circuit JSON object</label>
                <textarea id="circuit-json" autoFocus rows={9} spellCheck={false}
                  value={jsonText} aria-invalid={Boolean(importError)}
                  aria-describedby={importError ? "import-error" : undefined}
                  onChange={e => {setJsonText(e.target.value);setImportError("");}} />
                {importError && <p id="import-error" role="alert">{importError}</p>}
                <button className="primary" disabled={!jsonText.trim()}>Import pasted JSON</button>
              </form>
            ) : dialog === "guide" && q ? (
              <ol>
                <li>
                  Use Q-point to inspect the selected device. In the amplifier
                  examples V1 drives the base through R1, while V2 supplies the
                  collector through R2.
                </li>
                <li>
                  Change the nominal gain in the transistor inspector. Compare
                  the simulated terminal currents and the ratio IC / IB.
                </li>
                <li>
                  Under DC sweep choose V1 or V2. Click the curve to preview a
                  point, then select Use this bias to set that source on the
                  schematic.
                </li>
                <li>
                  Open Frequency sweep to measure gain and phase at the applied
                  bias. The AC input selector is independent of the DC sweep
                  source.
                </li>
              </ol>
            ) : dialog === "guide" && deviceKind ? (
              <ol>
                <li>{waveformGuide(deviceKind)}</li>
                <li>
                  Move the waveform cursor to compare voltage and current at the
                  same instant. Click a trace name to hide or show it.
                </li>
              </ol>
            ) : dialog === "guide" ? (
              <ol>
                <li>
                  Start with the RC charging circuit, or place a step source,
                  resistor, capacitor, and ground.
                </li>
                <li>
                  Use the wire tool to connect source positive to the resistor,
                  then the resistor to the capacitor. Connect both return
                  terminals to ground.
                </li>
                <li>
                  Probe the capacitor’s upper terminal. Move the waveform cursor
                  to 1 ms to measure about 3.16 V with the default values.
                </li>
                <li>
                  Change R1 to 2 kΩ and find the same voltage again. Compare
                  your measurement with the Calculations tab.
                </li>
                <li>
                  To load the filter, add a 1 kΩ resistor. Start a wire at each
                  of its terminals and finish on the output and return wires. A
                  dot marks each junction.
                </li>
                <li>
                  Select a component and choose Probe current. Add a second
                  probe and move the time cursor to compare both readings.
                  Positive current flows from terminal a to b.
                </li>
                <li>
                  Open Frequency sweep to measure gain and phase. Estimate the
                  cutoff with the cursor, then select Show cutoff to check it.
                </li>
              </ol>
            ) : (
              <div className="filemenu">
                {deviceKinds.filter(k=>!["OpAmp","UJT","I","Switch","L","Rheostat"].includes(k)).map((k) => (
                  <button key={k} onClick={() => openCircuit(deviceLab(k))}>
                    <Activity />
                    {labName(k)}
                  </button>
                ))}
                {(["NPN", "PNP"] as const).map((k) => (
                  <button key={k} onClick={() => openCircuit(amplifier(k))}>
                    <Activity />
                    Open {k} amplifier example
                  </button>
                ))}
                <button onClick={() => openCircuit(example())}>
                  <Activity />
                  Open RC charging example
                </button>
                <button
                  onClick={() =>
                    openCircuit({
                      version: 1,
                      name: "Untitled circuit",
                      parts: [],
                      wires: [],
                      probe: "",
                      duration: 0.005,
                    })
                  }
                >
                  <FilePlus />
                  New empty circuit
                </button>
                <button
                  onClick={() => {
                    try {
                      const s = localStorage.getItem(storage);
                      if (!s) throw Error("No saved circuit yet.");
                      openCircuit(validate(JSON.parse(s)));
                    } catch (e) {
                      setMsg((e as Error).message);
                    }
                  }}
                >
                  <FolderOpen />
                  Open local save
                </button>
                <button onClick={() => {setJsonText("");setImportError("");setDialog("import");}}>
                  <Upload />
                  Import JSON
                </button>
                <button
                  onClick={() =>
                    download(
                      "circuit.json",
                      JSON.stringify(c, null, 2),
                      "application/json",
                    )
                  }
                >
                  <Download />
                  Export JSON
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
