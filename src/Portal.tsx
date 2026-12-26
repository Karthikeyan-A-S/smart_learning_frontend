import { ChoosePerson, Lookup, People } from './Directory';
import { Button } from './Button';
import { createPortal } from 'react-dom';
import React, { useState, useEffect, useRef } from 'react';
import {
  Sun,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Activity,
  Info,
  ArrowRight,
  ArrowLeft,
  BookOpen,
  ChevronRight,
  CircuitBoard,
  ClipboardList,
  Cpu,
  FileText,
  GraduationCap,
  Home,
  Image,
  Layers,
  LogOut,
  Menu,
  Plus,
  Users,
  ShieldCheck,
  UserPlus,
  X,
  Trash2,
  ArrowUp,
  ArrowDown,
  Settings2,
  Library,
  Check,
  Pencil,
} from 'lucide-react';
import { CircuitLibrary } from './SavedCircuits';
const ClassroomLesson = React.lazy(() => import('./ClassroomLesson'));
import './portal.css';
import './studio.css';
import './workspace.css';
import './theme.css';
import './palette.css';

type Account = {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'teacher' | 'student';
  registration?: string;
  palette?: keyof typeof palettes;
  active?: boolean;
};
type Experiment = { id: number; title: string; version?: number; published_version?: number };
type Course = { id: number; owner: number; name: string; experiments: Experiment[] };
type Room = { id: number; owner: number; name: string; size: number; code: string };
type School = {
  models: Record<string, string>;
  configured: Record<string, boolean>;

  courses: Course[];
  rooms: Room[];
  manuals: { id: string; name: string; status: string }[];
  scope: string;
  counts: { students: number; rooms: number };
  grants: {
    id: number;
    course: number;
    experiment: number | null;
    target: string;
    room: number | null;
    student: number | null;
  }[];
};
const modes = ['pdf', 'image', 'simulator'];
const route = () => location.hash.slice(1) || 'home';
export async function api(path: string, method = 'GET', body?: unknown) {
  const res = await fetch('/api' + path, {
    method,
    headers: body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {},
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth')) window.dispatchEvent(new Event('session-expired'));
    const error = data?.detail;
    throw Error(
      typeof error === 'string'
        ? error
        : Array.isArray(error)
          ? error.map((x) => x.msg).join(', ')
          : 'Unable to reach the server.',
    );
  }
  return data;
}
const go = (s: string) => {
  location.hash = s;
};
function Logo() {
  return (
    <span className="sl-logo">
      <i className="brand-mark">
        <img src="/smart-learning.png" alt="" />
      </i>
      Smart Learning
    </span>
  );
}
function setTheme(dark: boolean) {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#000000' : '#f8f9fb');
}
setTheme(localStorage.getItem('sl.theme') === 'dark');
function ThemeSwitch() {
  const [dark, setDark] = useState(document.documentElement.dataset.theme === 'dark');
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
  return (
    <button
      type="button"
      className="theme-toggle"
      title={label}
      aria-label={label}
      onClick={() => {
        localStorage.setItem('sl.theme', dark ? 'light' : 'dark');
        setTheme(!dark);
        setDark(!dark);
      }}
    >
      {dark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}
function LampCircuit() {
  const loop =
    'M64 84V51Q64 36 79 36H139l7-10 12 20 12-20 12 20 12-20 12 20 7-10H285Q300 36 300 51V68M300 122V137Q300 152 285 152H79Q64 152 64 137V104';
  return (
    <svg aria-hidden="true" className="lamp-circuit" viewBox="0 0 400 188" fill="none">
      <defs>
        <radialGradient id="lamp-halo">
          <stop stopColor="#ffcc66" stopOpacity=".58" />
          <stop offset=".35" stopColor="#ffb84f" stopOpacity=".19" />
          <stop offset="1" stopColor="#ffc668" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle className="lamp-light" cx="300" cy="95" r="92" fill="url(#lamp-halo)" />
      <g strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.4">
        <path d={loop} stroke="currentColor" />
        <path className="signal-flow" pathLength="100" d={loop} />
        <path d="M44 84H84M54 104H74" stroke="white" strokeWidth="3.5" />
        <path d="M31 72h8m-4-4v8m-4 39h8" stroke="currentColor" strokeWidth="1.8" />
        <g stroke="#ffe5a6">
          <circle cx="300" cy="95" r="27" fill="#ffba4226" />
          <path d="M281 76l38 38m0-38-38 38" strokeWidth="3" />
          {[0, 30, 60, 120, 150, 180, 210, 240, 300, 330].map((angle) => (
            <path key={angle} transform={`rotate(${angle} 300 95)`} d="M339 95h8" strokeWidth="2" />
          ))}
        </g>
      </g>
    </svg>
  );
}

function Wave() {
  return (
    <svg aria-hidden="true" viewBox="0 0 400 185" className="sl-wave">
      <defs>
        <pattern id="grid" width="17" height="17" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1" fill="#fff" opacity=".28" />
        </pattern>
      </defs>
      <rect width="400" height="185" fill="url(#grid)" />
      <g fill="none" strokeWidth="2.5" strokeLinecap="round">
        <path
          stroke="#adadff"
          d="M8 147H65L118 94H155M215 96H260L304 52H392M50 31H90L133 74H158M200 138V175"
        />
        <path stroke="#85ecdc" d="M23 105H62l14-16 14 32 14-32 14 32 14-16h30M238 113h48v29h81" />
        <path className="signal-flow" pathLength="100" d="M8 147H65L118 94H155M244 96H260L304 52H392" />
        <path
          className="signal-flow return-flow"
          pathLength="100"
          d="M50 31H90L133 74H158M244 113h42v29h81"
        />
        <rect x="153" y="49" width="91" height="91" rx="19" fill="#4742ae" stroke="#dcdcff" />
        <path stroke="#98f4d5" strokeWidth="4" d="M168 96h16l10-23 11 45 10-22h15" />
        {[0, 1, 2].map((n) => (
          <path
            key={n}
            stroke="#dfdcff"
            d={'M' + (181 + n * 18) + ' 40v9m0 91v9M144 ' + (77 + n * 18) + 'h9m91 0h9'}
          />
        ))}
        {[
          [65, 147],
          [90, 31],
          [304, 52],
          [286, 142],
        ].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="5" stroke="white" fill="#6259cc" />
        ))}
      </g>
    </svg>
  );
}
function clearLocal() {
  for (const k of ['lab.launch.v2', 'lab.imageJob']) sessionStorage.removeItem(k);
  for (const k of ['fluxbench.savedId', 'fluxbench.circuit.v1']) localStorage.removeItem(k);
}
const Tour = React.lazy(() => import('./Tour'))
function TourLink() {
  const [open, setOpen] = useState(false)
  return <>
    <Button type="button" onClick={() => setOpen(true)}>▶ &nbsp; How it works</Button>
    {open && (
      <React.Suspense fallback={<span role="status">Opening walkthrough…</span>}>
        {createPortal(<Tour close={() => setOpen(false)} />, document.body)}
      </React.Suspense>
    )}
  </>
}
function AboutPipelineHero() {
  const stages = [
    ['1 · PDF Split', '#d19442'],
    ['2 · Clean Scan', '#2b9e8a'],
    ['3 · OCR + YOLO', '#3b9dc2'],
    ['4 · Wire Trace', '#8b7cf6'],
    ['5 · Netlist JSON', '#2b9e8a'],
    ['6 · Lesson AI', '#7679e0'],
    ['7 · ngspice', '#2b9e8a']
  ] as const
  return (
    <section className="about-pipeline-hero" aria-label="Interactive pipeline preview">
      <div className="about-pipeline-top">
        <div>
          <span className="about-pipeline-kicker">Interactive Pipeline Walkthrough</span>
          <h3>From printed PDF flowchart to live circuit lab</h3>
        </div>
        <TourLink />
      </div>
      <svg className="about-pipeline-preview" viewBox="0 0 920 140" aria-hidden="true">
        <defs>
          <linearGradient id="aboutPipeGrad" gradientUnits="userSpaceOnUse" x1="76" y1="68" x2="844" y2="68">
            <stop offset="0%" stopColor="#d19442" />
            <stop offset="20%" stopColor="#2b9e8a" />
            <stop offset="40%" stopColor="#3b9dc2" />
            <stop offset="60%" stopColor="#8b7cf6" />
            <stop offset="80%" stopColor="#2b9e8a" />
            <stop offset="100%" stopColor="#2b9e8a" />
          </linearGradient>
        </defs>
        {/* Top Context Bus Pipe: 1 · PDF Split (76) -> 6 · Lesson AI (716) */}
        <path d="M76 58 V20 Q76 13 84 13 H708 Q716 13 716 20 V58" fill="none" className="about-pipe-casing" strokeWidth="5.5" />
        <path d="M76 58 V20 Q76 13 84 13 H708 Q716 13 716 20 V58" fill="none" stroke="#d19442" strokeOpacity="0.82" strokeWidth="2" strokeDasharray="6 6" className="about-pipe-flow" />
        <rect x="306" y="4" width="180" height="19" rx="9.5" className="about-bus-pill" />
        <text x="396" y="16.5" textAnchor="middle" className="about-bus-label">AIM → CONTEXT PIPE → LESSON AI</text>
        {/* Main Horizontal Chromatic Pipe */}
        <line x1="76" y1="68" x2="844" y2="68" className="about-pipe-casing" strokeWidth="9" strokeLinecap="round" />
        <line x1="76" y1="68" x2="844" y2="68" stroke="url(#aboutPipeGrad)" strokeWidth="3.2" strokeDasharray="8 9" className="about-pipe-flow" />
        {/* Reference Sidetrack */}
        <path d="M76 80 V116 Q76 124 84 124 H182" fill="none" className="about-sidetrack" strokeWidth="1.8" strokeDasharray="4 4" />
        <text x="190" y="128" className="about-muted-label">Tables &amp; printed curves kept separate</text>
        {stages.map(([label, color], i) => {
          const x = 76 + i * 128
          return (
            <g key={label} transform={`translate(${x} 68)`}>
              <circle r="12.5" className="about-node-ring" stroke={color} strokeWidth="2.2" />
              <circle r="4.6" fill={color} />
              <text y="28" textAnchor="middle" className="about-stage-label">{label}</text>
            </g>
          )
        })}
      </svg>
    </section>
  )
}
function About({showTour=true}) {
  return (
    <div className="about-lab">
      <p>
        Smart Learning is an electronics lab where a PDF manual becomes a course of interactive experiments.
        Each lesson connects the theory to a circuit you can run and a graph you can explore.
      </p>
      {showTour && <AboutPipelineHero />}
      <h3>Inside the lab</h3>
      <p>Follow a diagram from the manual into a working circuit. Review detected pins and wiring,
        compare a printed graph with simulated results and explore how component values affect the readings.</p>
      <h3>Students</h3>
      <p>
        Open lessons shared by your teacher, test circuit values and save your own simulations. Published
        instructions stay read-only.
      </p>
      <h3>Teachers</h3>
      <p>
        Create courses and classrooms, enroll students and share experiments. Upload PDFs or circuit images,
        write or generate lessons and publish your own material.
      </p>
      <h3>Administrators</h3>
      <p>
        Manage all courses and classrooms, change account roles, transfer ownership and configure lesson
        generation.
      </p>
    </div>
  );
}
function Auth({ setup, onLogin }) {
  const [mode, setMode] = useState(setup ? 'setup' : 'login'),
    [error, fail] = useState(''),
    [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    fail('');
    try {
      await api('/auth/' + mode, 'POST', Object.fromEntries(new FormData(e.currentTarget)));
      clearLocal();
      go('home');
      await onLogin();
    } catch (e) {
      fail(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="sl-auth">
      <ThemeSwitch />
      <section>
        <Logo />
        <div>
          <Wave />
          <h1>
            From circuit theory
            <br />
            to hands-on practice.
          </h1>
          <p>Study your lab manual, explore a circuit and test your ideas in the simulator.</p>
        </div>
        <small>Electronics laboratory</small>
      </section>
      <form onSubmit={submit} className="sl-form">
        <Logo />
        <TourLink />
        <details className="about-link">
          <summary>About Smart Learning and user roles</summary>
          <About showTour={false} />
        </details>
        <div className="sl-kicker">{mode === 'setup' ? 'First use' : 'Smart Learning'}</div>
        <h1>
          {mode === 'setup'
            ? 'Set up your admin account'
            : mode === 'login'
              ? 'Welcome back'
              : 'Create your account'}
        </h1>
        {mode === 'setup' && (
          <label>
            Setup code
            <input required name="code" type="password" />
            <small>Open backend/data/first-admin-code.txt on the server to get your one-time code.</small>
          </label>
        )}
        {mode !== 'login' && (
          <label>
            Full name
            <input name="name" autoComplete="name" required />
          </label>
        )}
        {mode === 'register' && (
          <>
            <label>
              Account type
              <select name="account_type">
                <option value="student">Student</option>
                <option value="teacher">Teacher</option>
              </select>
            </label>
            <label>
              Register number (optional)
              <input name="registration" />
            </label>
          </>
        )}
        <label>
          Email address
          <input type="email" name="email" autoComplete="email" required />
        </label>
        <label>
          Password
          <input
            type="password"
            name="password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            minLength={8}
            placeholder="At least 8 characters"
            required
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <Button disabled={busy}>
          {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'} <ArrowRight size={17} />
        </Button>
        {mode !== 'setup' && (
          <button
            type="button"
            className="sl-link"
            onClick={() => {
              fail('');
              setMode(mode === 'login' ? 'register' : 'login');
            }}
          >
            {mode === 'login' ? 'Student or teacher? Create an account' : 'Already registered? Sign in'}
          </button>
        )}
      </form>
    </div>
  );
}

export default function Portal({ Tools }) {
  const [auth, setAuth] = useState<{ user: Account; setup: boolean }>(),
    [error, fail] = useState('');
  const load = () =>
    api('/auth/me')
      .then(setAuth)
      .catch((e) => fail(e.message));
  useEffect(() => {
    load();
    const expire = () => {
      clearLocal();
      setAuth({ user: null, setup: false });
    };
    window.addEventListener('session-expired', expire);
    return () => window.removeEventListener('session-expired', expire);
  }, []);
  if (!auth)
    return (
      <div className="sl-loading">
        {error || 'Opening Smart Learning…'} {error && <button onClick={load}>Retry</button>}
      </div>
    );
  if (!auth.user) return <Auth setup={auth.setup} onLogin={load} />;
  return <Workspace me={auth.user} Tools={Tools} onProfile={(user) => setAuth({ ...auth, user })} />;
}

const defaultWidth = 216;
const minWidth = 210;
function SidebarDivider() {
  const divider = useRef<HTMLDivElement>(null);
  const drag = useRef<number | null>(null);
  const limit = () => Math.min(420, Math.floor(window.innerWidth * 0.36));
  const [max, setMax] = useState(limit);
  const [preferred, setPreferred] = useState(
    () => Number(localStorage.getItem('sl.sidebarWidth')) || defaultWidth,
  );
  const width = Math.min(max, Math.max(minWidth, preferred));
  useEffect(() => {
    const resized = () => setMax(limit());
    window.addEventListener('resize', resized);
    return () => window.removeEventListener('resize', resized);
  }, []);
  React.useLayoutEffect(() => {
    divider.current.parentElement.style.setProperty('--sidebar-width', width + 'px');
  }, [width]);
  function resize(next: number) {
    setPreferred(Math.round(Math.max(minWidth, Math.min(max, next))));
  }
  useEffect(() => {
    if (drag.current === null) localStorage.setItem('sl.sidebarWidth', String(preferred));
  }, [preferred]);
  return (
    <div
      className="sidebar-divider"
      ref={divider}
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label="Resize sidebar"
      aria-controls="workspace-sidebar"
      aria-valuemin={minWidth}
      aria-valuemax={max}
      aria-valuenow={width}
      aria-valuetext={width + ' pixels'}
      onDoubleClick={() => resize(defaultWidth)}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        drag.current = e.clientX - width;
        e.currentTarget.setPointerCapture(e.pointerId);
        e.currentTarget.classList.add('dragging');
      }}
      onPointerMove={(e) => {
        if (drag.current !== null && e.currentTarget.hasPointerCapture(e.pointerId))
          resize(e.clientX - drag.current);
      }}
      onLostPointerCapture={(e) => {
        drag.current = null;
        e.currentTarget.classList.remove('dragging');
        localStorage.setItem('sl.sidebarWidth', String(preferred));
      }}
      onKeyDown={(e) => {
        const step = e.shiftKey ? 32 : 8;
        const next = {
          ArrowLeft: width - step,
          ArrowRight: width + step,
          Home: minWidth,
          End: max,
          Enter: defaultWidth,
        }[e.key];
        if (next !== undefined) {
          e.preventDefault();
          resize(next);
        }
      }}
    />
  );
}

// Name, primary, highlight, circuit ink on light and dark surfaces.
const palettes = {
  violet: ['Violet', '#734fd5', '#ccbaff', '#8060cc', '#cbb7ff'],
  ocean: ['Ocean', '#1375ba', '#8bcaff', '#157eae', '#7ed5ff'],
  jade: ['Jade', '#09816b', '#80e6c7', '#139274', '#67e4ba'],
  iris: ['Iris', '#565ccc', '#b8bcff', '#566dc9', '#aebfff'],
  lagoon: ['Lagoon', '#007b8f', '#82deec', '#098996', '#66dce3'],
  forest: ['Forest', '#437f49', '#aee29f', '#4c894f', '#a4df97'],
  plum: ['Plum', '#a0439f', '#edafec', '#ab549b', '#efafe0'],
  ruby: ['Ruby', '#c13754', '#ffa8b8', '#c64762', '#ff9bad'],
  copper: ['Copper', '#b34f2e', '#ffb08e', '#bb6138', '#ffb582'],
  slate: ['Slate', '#536881', '#bed1e9', '#547693', '#abcee7'],
} as const;

function applyPalette(key: keyof typeof palettes) {
  const [, accent, light, wire, luminousWire] = palettes[key];
  const root = document.documentElement;
  root.style.setProperty('--brand', accent);
  root.style.setProperty('--glow', light);
  root.style.setProperty('--wire-light', wire);
  root.style.setProperty('--wire-dark', luminousWire);
  root.dataset.palette = key;
}

function ProfileFields({ me }: { me: Account }) {
  const [email, setEmail] = useState(me.email);
  const [palette, select] = useState(me.palette || 'violet');
  React.useLayoutEffect(() => {
    applyPalette(palette);
    return () => applyPalette(me.palette || 'violet');
  }, [palette]);
  return (
    <>
      <label>
        Display name
        <input autoFocus name="name" required maxLength={100} defaultValue={me.name} />
      </label>
      <label>
        Email address
        <input type="email" name="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      {email.trim().toLowerCase() !== me.email && (
        <label>
          Current password to change email
          <input type="password" name="password" autoComplete="current-password" required maxLength={256} />
        </label>
      )}
      <label>
        Register number
        <input name="registration" maxLength={50} defaultValue={me.registration || ''} />
      </label>
      <fieldset className="palette-options">
        <legend>Website palette</legend>
        <div>
          {(Object.keys(palettes) as Array<keyof typeof palettes>).map((key) => {
            const [name, accent, light] = palettes[key];
            return (
              <label key={key}>
                <input
                  type="radio"
                  name="palette"
                  checked={palette === key}
                  value={key}
                  onChange={() => select(key)}
                />
                <span
                  style={{ background: 'linear-gradient(120deg,' + accent + ' 60%,' + light + ' 60%)' }}
                />
                {name}
              </label>
            );
          })}
        </div>
      </fieldset>
    </>
  );
}

function Workspace({
  me,
  Tools,
  onProfile,
}: {
  me: Account;
  Tools: any;
  onProfile: (user: Account) => void;
}) {
  React.useLayoutEffect(() => {
    applyPalette(me.palette || 'violet');
    return () => {
      delete document.documentElement.dataset.palette;
    };
  }, [me]);

  const [path, setPath] = useState(route),
    [school, setSchool] = useState<School>(),
    [menu, toggle] = useState(false);
  const [compact, setCompact] = useState(() => localStorage.getItem('sl.compact') === 'yes');
  const [error, fail] = useState(''),
    [busy, setBusy] = useState(false),
    [note, notify] = useState('');
  const [dialog, setDialog] = useState<React.ReactNode>(null);
  const [view, key, sub] = path.split('/'),
    staff = me.role !== 'student',
    admin = me.role === 'admin';
  const tool = modes.includes(view) && (staff || view !== 'pdf');
  const course = school?.courses.find((c) =>
    view === 'lesson' ? c.experiments.some((e) => e.id === +key) : c.id === +key,
  );
  const room = school?.rooms.find((r) => r.id === +key);
  const latest = useRef(0);
  const [revision, revised] = useState(0);
  const [filter, search] = useState('');
  const scope =
    staff && ['pdf', 'access', 'rooms', 'room', 'settings', 'course'].includes(view)
      ? view + '?key=' + (['access', 'room'].includes(view) ? Number(key) || 0 : 0)
      : '';
  const catalog = useRef<any>(null);
  async function refresh(reload = true) {
    const n = ++latest.current;
    try {
      const [base, extra] = await Promise.all([
        reload || !catalog.current ? api('/school') : catalog.current,
        scope ? api('/school/details/' + scope) : {},
      ]);
      if (n !== latest.current) return;
      catalog.current = base;
      setSchool({ rooms: [], grants: [], manuals: [], ...base, ...extra, scope });
    } catch (e) {
      if (n === latest.current) fail(e.message);
    }
  }
  useEffect(() => {
    const update = () => {
      setPath(route());
      search('');
      toggle(false);
      setDialog(null);
      fail('');
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', update);
    return () => {
      window.removeEventListener('hashchange', update);
    };
  }, []);
  useEffect(() => {
    refresh(false);
  }, [scope]);
  useEffect(() => {
    const update = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, [scope]);
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => notify(''), 3500);
    return () => clearTimeout(t);
  }, [note]);
  async function change(path, body?, method = 'POST', next?) {
    setBusy(true);
    fail('');
    try {
      const result = await api('/school/' + path, method, body);
      await refresh();
      revised((n) => n + 1);
      setDialog(null);
      if (next) go(typeof next === 'function' ? next(result) : next);
      else notify('Changes saved');
      return result;
    } catch (e) {
      fail(e.message);
    } finally {
      setBusy(false);
    }
  }
  const close = () => {
    fail('');
    setDialog(null);
  };
  function form(title: string, fields: React.ReactNode, save: (body: any) => void, label = 'Save') {
    fail('');
    setDialog(
      <form
        className="sl-form"
        onSubmit={(e) => {
          e.preventDefault();
          const data = Object.fromEntries(new FormData(e.currentTarget));
          if (e.currentTarget.querySelector('.choose-person input[type="hidden"][value=""]')) {
            fail('Select a search result first.');
            return;
          }
          save(data);
        }}
      >
        <div className="sl-row">
          <h2>{title}</h2>
          <button className="sl-icon" type="button" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {fields}
        <Button>{label}</Button>
      </form>,
    );
  }
  function editProfile() {
    form(
      'Edit profile',
      <ProfileFields me={me} />,
      async (body) => {
        setBusy(true);
        fail('');
        try {
          onProfile(await api('/auth/me', 'PATCH', body));
          close();
          notify('Profile saved');
        } catch (e) {
          fail(e.message);
        } finally {
          setBusy(false);
        }
      },
      'Save profile',
    );
  }
  function group(kind: string, obj?: Course | Room) {
    const label = kind === 'courses' ? 'course' : 'classroom';
    form(
      (obj ? 'Rename ' : 'New ') + label,
      <label>
        Name
        <input name="name" required maxLength={150} defaultValue={obj?.name} />
      </label>,
      (b) =>
        change(
          'groups/' + kind + (obj ? '/' + obj.id : ''),
          b,
          obj ? 'PATCH' : 'POST',
          obj ? null : (r) => (kind === 'courses' ? 'course/' : 'room/') + r.id,
        ),
      obj ? 'Save' : 'Create ' + label,
    );
  }
  if (!school || school.scope !== scope)
    return (
      <div className="sl-loading">
        {error || 'Loading your courses…'} {error && <button onClick={() => refresh()}>Retry</button>}
      </div>
    );
  const { courses, rooms, grants, manuals } = school;
  const links = [
    ['home', 'Dashboard', Home],
    ['courses', 'My courses', BookOpen],
    ...(staff
      ? [
          ['rooms', 'Classrooms', Users],
          ['pdf', 'PDF library', FileText],
        ]
      : []),
    ...(admin
      ? [
          ['accounts', 'People', ShieldCheck],
          ['settings', 'Administration', Settings2],
        ]
      : []),
    ['about', 'About', Info],
  ] as const;
  const tools = [
    ['image', 'Circuit Image', Image],
    ['simulator', 'Simulator', Cpu],
  ] as const;
  const nav = ([id, label, Icon]) => (
    <a
      key={id}
      aria-label={label}
      title={label}
      href={'#' + id}
      className={
        view === id ||
        (id === 'rooms' && view === 'room') ||
        (id === 'courses' && ['course', 'lesson', 'access'].includes(view))
          ? 'selected'
          : ''
      }
    >
      <Icon size={18} />
      <span>{label}</span>
    </a>
  );
  function cards() {
    return courses.length ? (
      <div className="sl-cards">
        {courses
          .filter((c) => matches(c.name))
          .map((c, i) => (
            <a key={c.id} href={'#course/' + c.id} className={'sl-card tone' + (i % 3)}>
              <span className="sl-tile">
                {i % 3 === 1 ? <Activity /> : i % 3 === 2 ? <Layers /> : <CircuitBoard />}
              </span>
              <h3>{c.name}</h3>
              <div className="sl-row">
                <span>
                  {c.experiments.length} experiment{c.experiments.length !== 1 ? 's' : ''}
                </span>
                <ArrowRight size={19} />
              </div>
            </a>
          ))}
      </div>
    ) : (
      <div className="sl-empty">
        <Library />
        <h3>{staff ? 'Create your first course' : 'Your courses will appear here'}</h3>
        <p>
          {staff
            ? 'Group lab experiments into a course, then share it with a classroom or individual students.'
            : 'Your teacher hasn’t shared a course yet. You can still try the simulator or upload a circuit image.'}
        </p>
        {staff ? (
          <Button onClick={() => group('courses')}>Create course</Button>
        ) : (
          <a className="sl-primary" href="#simulator">
            Open simulator
          </a>
        )}
      </div>
    );
  }
  function grant(c: Course, mode: string) {
    form(
      'Share ' + c.name,
      <>
        <label>
          Material
          <select name="experiment">
            <option value="">Entire course, including future publications</option>
            {c.experiments.map((e) => (
              <option key={e.id} value={e.id}>
                {e.title}
              </option>
            ))}
          </select>
        </label>
        {mode === 'room' ? (
          <label>
            Classroom
            <select name="room" required>
              <option value="">Choose classroom</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.code}) · {r.size} students
                </option>
              ))}
            </select>
          </label>
        ) : (
          <ChoosePerson name="student" />
        )}
        <small>Only published experiments will appear to students.</small>
      </>,
      (b) =>
        change('grants', {
          ...b,
          course: c.id,
          experiment: Number(b.experiment) || null,
          room: Number(b.room) || null,
        }),
      'Grant access',
    );
  }
  function addManual(c: Course) {
    form(
      'Import from PDF',
      <>
        <label>
          Processed manual
          <select name="job" required>
            <option value="">Select a PDF</option>
            {manuals
              .filter((m) => m.status === 'succeeded')
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} · {m.id.slice(0, 5)}
                </option>
              ))}
          </select>
        </label>
        <small>Import this manual as one experiment with all its lessons and diagrams.</small>
        <a className="sl-link" href="#pdf">
          Upload or review a PDF →
        </a>
      </>,
      (b) => change('courses/' + c.id + '/experiments', b),
      'Import experiment',
    );
  }
  const status = (e: Experiment) =>
    !e.published_version ? 'Draft' : e.published_version === e.version ? 'Published' : 'Unpublished edits';
  const header = (title, action?) => (
    <div className="sl-row sl-heading">
      <h1>{title}</h1>
      {action}
    </div>
  );
  const back = (to, label) => (
    <a className="sl-back" href={'#' + to}>
      <ArrowLeft size={16} />
      <span>{label}</span>
    </a>
  );
  async function removeMember(m: Account) {
    try {
      const paths = await api('/school/accounts/' + m.id + '/access');
      const remaining = paths.filter((p) => p.room !== room.id).map((p) => p.course_name);
      if (
        confirm(
          'Remove ' +
            m.name +
            ' from ' +
            room.name +
            '? ' +
            (remaining.length
              ? 'Other grants remain for ' + [...new Set(remaining)].join(', ') + '.'
              : 'Their account and personal circuits will stay.'),
        )
      )
        change('rooms/' + room.id + '/members/' + m.id, undefined, 'DELETE');
    } catch (e) {
      fail(e.message);
    }
  }
  const matches = (...values: string[]) =>
    values.join(' ').toLowerCase().includes(filter.trim().toLowerCase());
  const find = (label: string) => (
    <input
      type="search"
      className="filter-field"
      aria-label={label}
      placeholder={label}
      value={filter}
      onChange={(e) => search(e.target.value)}
    />
  );
  function screen() {
    if (view === 'about')
      return (
        <>
          {header('About Smart Learning')}
          <article className="sl-paper">
            <About />
          </article>
        </>
      );
    if (tool)
      return (
        <CircuitLibrary>
          <Tools role={me.role} key={view} manuals={manuals} refresh={refresh} />
        </CircuitLibrary>
      );
    if (view === 'lesson' && course)
      return (
        <CircuitLibrary enabled={false}>
          <ClassroomLesson
            role={me.role}
            key={key}
            id={+key}
            course={course}
            staff={staff}
            refresh={refresh}
          />
        </CircuitLibrary>
      );
    if (view === 'experiments') {
      const items = courses
        .flatMap((c) => c.experiments.map((e) => ({ ...e, course: c.name })))
        .filter((e) => matches(e.title, e.course));
      return (
        <>
          {header('Experiments', find('Search experiments or courses'))}
          <div className="sl-list">
            {items.map((e) => (
              <a key={e.id} href={'#lesson/' + e.id}>
                <span className="sl-grow">
                  {e.title}
                  <small>{e.course}</small>
                </span>
                <ArrowRight />
              </a>
            ))}
          </div>
          {!items.length && (
            <p className="sl-empty">
              No experiments found. <a href="#courses">Open courses</a>
            </p>
          )}
        </>
      );
    }
    if (view === 'students' && admin)
      return (
        <>
          {header('Students')}
          <People studentsOnly {...{ me, courses, change, revision }} />
        </>
      );
    if (view === 'students' && staff)
      return (
        <>
          {header('Students')}
          <Lookup kind="students">
            {(p) => (
              <section className="person-card">
                <strong>{p.name}</strong>
                <small>
                  {p.email} {p.registration}
                </small>
                <a className="sl-link" href="#rooms">
                  Manage classrooms <ArrowRight size={15} />
                </a>
              </section>
            )}
          </Lookup>
        </>
      );
    if (view === 'import' && staff)
      return (
        <>
          {back('pdf/' + key + '/' + sub, 'Back to PDF')}
          {header('Add all lessons as one experiment')}
          <div className="sl-list">
            {courses.map((c) => (
              <button
                key={c.id}
                onClick={() =>
                  change(
                    'courses/' + c.id + '/experiments',
                    { job: key },
                    'POST',
                    (r) => 'lesson/' + r.ids[0],
                  )
                }
              >
                {c.name}
                <Plus />
              </button>
            ))}
          </div>
          {!courses.length && <Button onClick={() => group('courses')}>Create course</Button>}
        </>
      );
    if (view === 'course' && course)
      return (
        <>
          {back('courses', 'My courses')}
          {header(
            course.name,
            staff && (
              <>
                <button
                  className="sl-icon"
                  aria-label="Rename course"
                  onClick={() => group('courses', course)}
                >
                  <Pencil />
                </button>
                <button
                  className="delete-course"
                  onClick={() =>
                    confirm(
                      'Delete course "' +
                        course.name +
                        '" and all ' +
                        course.experiments.length +
                        ' experiments, lesson versions and access assignments? This cannot be undone. Original PDF files and classrooms will remain.',
                    ) && change('courses/' + course.id, undefined, 'DELETE', 'courses')
                  }
                >
                  <Trash2 size={16} />
                  Delete course
                </button>
              </>
            ),
          )}
          {staff && (
            <div className="sl-actions">
              <Button
                onClick={() =>
                  form(
                    'New experiment',
                    <label>
                      Title
                      <input name="title" required />
                    </label>,
                    (b) => change('courses/' + key + '/experiments', b, 'POST', (r) => 'lesson/' + r.ids[0]),
                    'Create draft',
                  )
                }
              >
                <Plus />
                New experiment
              </Button>
              <button onClick={() => addManual(course)}>
                <FileText />
                Import PDF
              </button>
              <a href={'#access/' + key}>
                <Users />
                Manage access
              </a>
            </div>
          )}
          <h2>Experiments</h2>
          <div className="sl-list">
            {course.experiments.map((e, i) => (
              <div key={e.id}>
                <a className="sl-grow" href={'#lesson/' + e.id}>
                  <b className="sl-num">{String(i + 1).padStart(2, '0')}</b>
                  {e.title}
                </a>
                {staff && (
                  <>
                    <span className={'sl-pill ' + (e.published_version ? 'live' : '')}>{status(e)}</span>
                    <button
                      className="sl-icon"
                      aria-label="Move up"
                      disabled={!i}
                      onClick={() => change('experiments/' + e.id + '/up')}
                    >
                      <ArrowUp />
                    </button>
                    <button
                      className="sl-icon"
                      aria-label="Move down"
                      disabled={i === course.experiments.length - 1}
                      onClick={() => change('experiments/' + e.id + '/down')}
                    >
                      <ArrowDown />
                    </button>
                    <button
                      className="sl-icon"
                      aria-label="Remove experiment"
                      onClick={() =>
                        confirm(
                          'Delete ' +
                            e.title +
                            ' and its lesson history from this course? The source PDF will stay.',
                        ) && change('experiments/' + e.id, undefined, 'DELETE')
                      }
                    >
                      <Trash2 />
                    </button>
                  </>
                )}
                <a href={'#lesson/' + e.id} aria-label="Open experiment">
                  <ChevronRight />
                </a>
              </div>
            ))}
          </div>
          {!course.experiments.length && (
            <p className="sl-empty">Add your first experiment or import a processed PDF.</p>
          )}
        </>
      );
    if (view === 'access' && staff && course)
      return (
        <>
          {back('course/' + key, course.name)}
          {header('Manage access')}
          <div className="sl-actions">
            <Button onClick={() => grant(course, 'room')}>
              <Users />
              Assign classroom
            </Button>
            <button onClick={() => grant(course, 'student')}>
              <UserPlus />
              Assign student
            </button>
          </div>
          {find('Search assignments by student, classroom or class ID')}
          <div className="sl-list">
            {grants
              .filter(
                (g) =>
                  g.course === course.id && matches(g.target, rooms.find((r) => r.id === g.room)?.code || ''),
              )
              .map((g) => (
                <div key={g.id}>
                  <div className="sl-grow">
                    <strong>{g.target}</strong>
                    <small>
                      {g.room ? 'Classroom' : 'Student'} ·{' '}
                      {g.experiment
                        ? course.experiments.find((e) => e.id === g.experiment)?.title
                        : 'Entire course'}
                    </small>
                  </div>
                  <button
                    className="sl-link"
                    onClick={() =>
                      confirm('Revoke this assignment? Other grants still apply.') &&
                      change('grants/' + g.id, undefined, 'DELETE')
                    }
                  >
                    Revoke
                  </button>
                </div>
              ))}
          </div>
          {!grants.some((g) => g.course === course.id) && (
            <p className="sl-empty">This course is private. Choose a classroom or student to share it.</p>
          )}
        </>
      );
    if (view === 'rooms' && staff)
      return (
        <>
          {header(
            'Classrooms',
            <Button onClick={() => group('classrooms')}>
              <Plus />
              New classroom
            </Button>,
          )}
          {find('Find a classroom by name or class ID')}
          <div className="sl-list">
            {rooms
              .filter((r) => matches(r.name, r.code))
              .map((r) => (
                <a key={r.id} href={'#room/' + r.id}>
                  <Users />
                  {r.name}
                  <span className="room-code">{r.code}</span>
                  <small>{r.size} students</small>
                  <ChevronRight />
                </a>
              ))}
          </div>
          {!rooms.length && (
            <p className="sl-empty">Create a classroom to enroll students and share courses.</p>
          )}
        </>
      );
    if (view === 'room' && room && staff)
      return (
        <>
          {back('rooms', 'Classrooms')} <span className="room-code">Class ID {room.code}</span>
          {header(
            room.name,
            <button
              className="sl-icon"
              aria-label="Rename classroom"
              onClick={() => group('classrooms', room)}
            >
              <Pencil />
            </button>,
          )}
          <div className="sl-actions">
            <Button
              onClick={() =>
                form(
                  'Add student',
                  <ChoosePerson name="name" />,
                  (b) => change('rooms/' + key + '/members', b),
                  'Enroll student',
                )
              }
            >
              <UserPlus />
              Add student
            </Button>
          </div>
          <h2>Students · {room.size}</h2>
          <Lookup kind="members" room={room.id} revision={revision}>
            {(m) => (
              <div className="directory-row" key={m.id}>
                <div>
                  <strong>{m.name}</strong>
                  <small>
                    {m.email} {m.registration}
                  </small>
                </div>
                <button className="sl-link" onClick={() => removeMember(m)}>
                  Remove
                </button>
              </div>
            )}
          </Lookup>
          <h2>Shared material</h2>
          <div className="sl-list">
            {grants
              .filter((g) => g.room === room.id)
              .map((g) => (
                <a key={g.id} href={'#access/' + g.course}>
                  {courses.find((c) => c.id === g.course)?.name} ·{' '}
                  {g.experiment ? 'One experiment' : 'Entire course'}
                  <ChevronRight />
                </a>
              ))}
          </div>
        </>
      );
    if (view === 'accounts' && admin)
      return (
        <>
          {header(
            'People',
            <button
              className="sl-primary"
              onClick={() =>
                form(
                  'New account',
                  <>
                    <label>
                      Full name
                      <input name="name" required />
                    </label>
                    <label>
                      Email
                      <input type="email" required name="email" />
                    </label>
                    <label>
                      Register number (optional)
                      <input name="registration" />
                    </label>
                    <label>
                      Password
                      <input type="password" required minLength={8} name="password" />
                    </label>
                    <label>
                      Role
                      <select name="role">
                        <option>student</option>
                        <option>teacher</option>
                        <option>admin</option>
                      </select>
                    </label>
                  </>,
                  (b) => change('accounts', b),
                  'Create account',
                )
              }
            >
              <Plus />
              New account
            </button>,
          )}
          <People {...{ me, courses, change, revision }} />
        </>
      );
    if (view === 'settings' && admin)
      return (
        <>
          {header('Administration')}
          <form
            className="sl-paper sl-form"
            onSubmit={(e) => {
              e.preventDefault();
              change('models', Object.fromEntries(new FormData(e.currentTarget)), 'PUT');
            }}
          >
            <h2>Lesson generation</h2>
            {Object.entries(school.models).map(([provider, model]) => (
              <label key={provider}>
                {provider === 'groq' ? 'Groq' : 'Gemini'} model
                <input required name={provider} defaultValue={model} />
                <small>
                  {school.configured[provider]
                    ? 'API key configured'
                    : 'Configure the API key in backend/.env to enable generation.'}
                </small>
              </label>
            ))}
            <Button>Save models</Button>
          </form>
          {find('Search courses, class IDs and PDF names')}
          <h2>Course and classroom owners</h2>
          <div className="sl-list">
            {[...courses, ...rooms]
              .filter((item) => matches(item.name, 'code' in item ? item.code : ''))
              .map((item) => {
                const type = 'code' in item ? 'classrooms' : 'courses';
                return (
                  <div key={type + item.id}>
                    <strong>{item.name}</strong>
                    <small>{type === 'courses' ? 'Course' : 'Classroom'}</small>
                    <button
                      className="sl-link"
                      onClick={() =>
                        form(
                          'Transfer ' + item.name,
                          <>
                            <ChoosePerson name="owner" staff />
                            <small>Assignments stay in place. Source PDFs remain with the uploader.</small>
                          </>,
                          (b) => change('owner/' + type + '/' + item.id + '/' + b.owner, undefined, 'PUT'),
                          'Transfer',
                        )
                      }
                    >
                      Transfer ownership
                    </button>
                  </div>
                );
              })}
          </div>
          <h2>Saved circuit library</h2>
          <Lookup kind="circuits" placeholder="Search circuits by title, owner or ID">
            {(item) => (
              <a
                className="directory-row"
                target="_blank"
                rel="noreferrer"
                href={'/api/school/admin/netlists/' + item.owner + '/' + item.id}
              >
                <strong>{item.name || item.id}</strong>
                <small>
                  {item.creator} - Revision {item.revision}
                </small>
                View netlist
              </a>
            )}
          </Lookup>
          <h2>PDF processing</h2>
          <div className="sl-list">
            {manuals
              .filter((m) => matches(m.name))
              .map((m) => (
                <a key={m.id} href={'#pdf/' + m.id + '/0'}>
                  {m.name}
                  <span className="sl-pill">{m.status}</span>
                </a>
              ))}
          </div>
        </>
      );
    if (view === 'courses')
      return (
        <>
          {header(
            'My courses',
            staff && (
              <Button onClick={() => group('courses')}>
                <Plus />
                New course
              </Button>
            ),
          )}
          {find('Search courses')}
          {cards()}
        </>
      );
    if (view !== 'home')
      return (
        <>
          {back('home', 'Dashboard')}
          <p className="sl-empty">This page is unavailable for your account.</p>
        </>
      );
    return (
      <>
        <div className="sl-welcome">
          <div>
            <div className="sl-kicker">{me.role} workspace</div>
            <h1>Welcome, {me.name.split(' ')[0]}</h1>
            <p>
              {staff
                ? 'Prepare an experiment or share a course with your students.'
                : 'Open an experiment or try a circuit in the simulator.'}
            </p>
            <a href={staff ? '#pdf' : '#simulator'}>
              {staff ? 'Open PDF library' : 'Open simulator'}
              <ArrowRight size={16} />
            </a>
          </div>
          <LampCircuit />
        </div>
        {staff && (
          <div className="sl-stats">
            {[
              [BookOpen, 'Courses', courses.length],
              [ClipboardList, 'Experiments', courses.reduce((sum, c) => sum + c.experiments.length, 0)],
              [Users, 'Classrooms', school.counts?.rooms || 0],
              [GraduationCap, 'Students', school.counts?.students || 0],
            ].map(([Icon, label, n]: any) => (
              <a
                key={label}
                href={
                  '#' +
                  {
                    Courses: 'courses',
                    Experiments: 'experiments',
                    Classrooms: 'rooms',
                    Students: 'students',
                  }[label]
                }
              >
                <Icon />
                <span>{label}</span>
                <b>{n}</b>
              </a>
            ))}
          </div>
        )}
        <div className="sl-row">
          <h2>My courses</h2>
          {staff && (
            <Button onClick={() => group('courses')}>
              <Plus />
              New course
            </Button>
          )}
        </div>
        {cards()}
        <h2>Lab tools</h2>
        <div className="sl-actions">{tools.map(nav)}</div>
      </>
    );
  }
  return (
    <div className={'sl-app ' + (compact ? 'compact ' : '') + (menu ? 'menu-open' : '')}>
      {menu && <button className="sl-shade" aria-label="Close menu" onClick={() => toggle(false)} />}
      <div className="sl-side" id="workspace-sidebar">
        <a href="#home">
          <Logo />
        </a>
        <nav>{links.map(nav)}</nav>
        <div className="sl-kicker">Lab tools</div>
        <nav>{tools.map(nav)}</nav>
        {!!courses.length && <div className="sl-kicker">Courses</div>}
        <div className="sl-tree">
          {courses.map((c) => (
            <details key={c.id} open={course?.id === c.id || undefined}>
              <summary>
                <ChevronRight size={15} />
                {c.name}
              </summary>
              <a href={'#course/' + c.id}>Course overview</a>
              {c.experiments.map((e, i) => (
                <a
                  className={view === 'lesson' && +key === e.id ? 'current' : ''}
                  key={e.id}
                  href={'#lesson/' + e.id}
                >
                  {i + 1}. {e.title}
                </a>
              ))}
            </details>
          ))}
        </div>
        <div className="sl-person">
          <button
            className="profile-trigger"
            aria-label="Edit profile"
            title="Edit profile and website palette"
            onClick={editProfile}
          >
            <span>{me.name[0].toUpperCase()}</span>
            <span className="profile-name">
              <strong>{me.name}</strong>
              <small>{me.role}</small>
            </span>
          </button>
          <button
            title="Sign out"
            className="sl-icon"
            onClick={async () => {
              try {
                await api('/auth/session', 'DELETE');
                clearLocal();
                go('home');
                location.reload();
              } catch (e) {
                fail(e.message);
              }
            }}
          >
            <LogOut />
          </button>
        </div>
      </div>
      <SidebarDivider />
      <div className="sl-work">
        <div className="sl-bar">
          <button
            className="rail-toggle"
            aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
            title={compact ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!compact}
            onClick={() => {
              localStorage.setItem('sl.compact', compact ? 'no' : 'yes');
              setCompact(!compact);
            }}
          >
            {compact ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
          </button>
          <button className="sl-icon" aria-label="Open menu" onClick={() => toggle(true)}>
            <Menu />
          </button>
          <span>Workspace</span>
          <ChevronRight size={15} />
          <b>
            {
              {
                home: 'Dashboard',
                courses: 'My courses',
                course: 'Course overview',
                access: 'Access',
                lesson: 'Experiment',
                rooms: 'Classrooms',
                room: 'Classroom',
                accounts: 'People',
                about: 'About',
                experiments: 'Experiments',
                students: 'Students',
                pdf: 'PDF library',
                image: 'Circuit Image',
                simulator: 'Simulator',
                settings: 'Administration',
                import: 'Import',
              }[view]
            }
          </b>
          <ThemeSwitch />
        </div>
        {error && !dialog && (
          <p role="alert" onClick={() => fail('')}>
            {error}
          </p>
        )}
        {note && (
          <div className="sl-toast" role="status">
            <Check size={17} />
            {note}
          </div>
        )}
        <div className={tool ? 'sl-tools' : 'sl-content'}>
          <React.Suspense fallback={<p>Opening lesson...</p>}>{screen()}</React.Suspense>
        </div>
      </div>
      {dialog && (
        <div
          className="sl-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !busy) close();
          }}
        >
          <div
            className="sl-modal"
            role="dialog"
            aria-modal="true"
            onKeyDown={(e) => {
              if (e.key === 'Escape') close();
            }}
          >
            <fieldset disabled={busy}>{dialog}</fieldset>
            {error && <p role="alert">{error}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
