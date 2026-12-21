import { Button } from './Button';
import React, { useState, useEffect, useRef } from 'react';
import {
  Activity,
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

type Account = {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'teacher' | 'student';
  registration?: string;
  active?: boolean;
};
type Experiment = { id: number; title: string; version?: number; published_version?: number };
type Course = { id: number; owner: number; name: string; experiments: Experiment[] };
type Room = { id: number; owner: number; name: string; members: Account[] };
type School = {
  models: Record<string, string>;
  configured: Record<string, boolean>;
  circuits: { id: string; owner: number; creator: string; name: string; revision: number }[];
  courses: Course[];
  rooms: Room[];
  manuals: { id: string; name: string; status: string }[];
  users: Account[];
  grants: {
    id: number;
    course: number;
    experiment: number | null;
    target: string;
    room: number | null;
    student: number | null;
  }[];
  audit: { name: string; action: string; detail: string; created: string }[];
};
const modes = ['pdf', 'image', 'simulator'];
const route = () => location.hash.slice(1) || 'home';
export async function api(path: string, method = 'GET', body?: unknown) {
  const res = await fetch('/api' + path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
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
      <i>
        <Activity size={22} />
      </i>
      Smart Learning
    </span>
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
        <div className="sl-kicker">{mode === 'setup' ? 'First use' : 'Smart Learning'}</div>
        <h1>
          {mode === 'setup'
            ? 'Set up your admin account'
            : mode === 'login'
              ? 'Welcome back'
              : 'Create a student account'}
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
          <label>
            Register number (optional)
            <input name="registration" />
          </label>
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
            {mode === 'login' ? 'New student? Create an account' : 'Already registered? Sign in'}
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
  return (
    <CircuitLibrary>
      <Workspace me={auth.user} Tools={Tools} />
    </CircuitLibrary>
  );
}

function Workspace({ me, Tools }: { me: Account; Tools: any }) {
  const [path, setPath] = useState(route),
    [school, setSchool] = useState<School>(),
    [menu, toggle] = useState(false);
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
  async function refresh() {
    const n = ++latest.current;
    try {
      const next = await api('/school');
      if (n === latest.current) setSchool(next);
    } catch (e) {
      fail(e.message);
    }
  }
  useEffect(() => {
    const update = () => {
      setPath(route());
      toggle(false);
      setDialog(null);
      fail('');
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', update);
    window.addEventListener('focus', refresh);
    return () => {
      window.removeEventListener('hashchange', update);
      window.removeEventListener('focus', refresh);
    };
  }, []);
  useEffect(() => {
    refresh();
  }, [path]);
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
          save(Object.fromEntries(new FormData(e.currentTarget)));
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
  if (!school)
    return (
      <div className="sl-loading">
        {error || 'Loading your courses…'} {error && <button onClick={refresh}>Retry</button>}
      </div>
    );
  const { courses, rooms, grants, manuals, users } = school;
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
          ['activity', 'Activity', ClipboardList],
          ['settings', 'Administration', Settings2],
        ]
      : []),
  ] as const;
  const tools = [
    ['image', 'Circuit Image', Image],
    ['simulator', 'Simulator', Cpu],
  ] as const;
  const nav = ([id, label, Icon]) => (
    <a
      key={id}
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
      {label}
    </a>
  );
  function cards() {
    return courses.length ? (
      <div className="sl-cards">
        {courses.map((c, i) => (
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
                  {r.name} · {r.members.length} students
                </option>
              ))}
            </select>
          </label>
        ) : (
          <label>
            Student email or register number
            <input required name="student" />
          </label>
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
        <small>
          Import all sections as separate drafts. For a single experiment, open it in the PDF library and
          choose Add to course.
        </small>
        <a className="sl-link" href="#pdf">
          Upload or review a PDF →
        </a>
      </>,
      (b) => change('courses/' + c.id + '/experiments', b),
      'Import experiments',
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
      {label}
    </a>
  );
  const removeMember = (m: Account) => {
    const other = grants.filter(
      (g) =>
        g.student === m.id ||
        (g.room !== room.id && rooms.some((r) => r.id === g.room && r.members.some((x) => x.id === m.id))),
    );
    const names = [...new Set(other.map((g) => courses.find((c) => c.id === g.course)?.name))];
    if (
      confirm(
        'Remove ' +
          m.name +
          ' from ' +
          room.name +
          '? ' +
          (names.length
            ? 'Other grants remain for ' + names.join(', ') + '.'
            : 'Their account and personal circuits will stay.'),
      )
    )
      change('rooms/' + room.id + '/members/' + m.id, undefined, 'DELETE');
  };
  function screen() {
    if (tool) return <Tools key={view} manuals={manuals} refresh={refresh} />;
    if (view === 'lesson' && course)
      return <ClassroomLesson key={key} id={+key} course={course} staff={staff} refresh={refresh} />;
    if (view === 'import' && staff)
      return (
        <>
          {back('pdf/' + key + '/' + sub, 'Back to PDF')}
          {header('Add experiment to course')}
          <div className="sl-list">
            {courses.map((c) => (
              <button
                key={c.id}
                onClick={() =>
                  change(
                    'courses/' + c.id + '/experiments',
                    { job: key, index: +sub },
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
              <button className="sl-icon" aria-label="Rename course" onClick={() => group('courses', course)}>
                <Pencil />
              </button>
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
          <div className="sl-list">
            {grants
              .filter((g) => g.course === course.id)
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
          <div className="sl-list">
            {rooms.map((r) => (
              <a key={r.id} href={'#room/' + r.id}>
                <Users />
                {r.name}
                <small>{r.members.length} students</small>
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
          {back('rooms', 'Classrooms')}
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
                  <label>
                    Email or register number
                    <input name="name" required />
                    <small>The student must have a Smart Learning account.</small>
                  </label>,
                  (b) => change('rooms/' + key + '/members', b),
                  'Enroll student',
                )
              }
            >
              <UserPlus />
              Add student
            </Button>
          </div>
          <h2>Students · {room.members.length}</h2>
          <div className="sl-list">
            {room.members.map((m) => (
              <div key={m.id}>
                <strong>{m.name}</strong>
                <small>
                  {m.email} {m.registration}
                </small>
                <button className="sl-link" onClick={() => removeMember(m)}>
                  Remove
                </button>
              </div>
            ))}
          </div>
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
          <div className="sl-list">
            {users.map((a) => (
              <div key={a.id}>
                <div className="sl-grow">
                  <strong>{a.name}</strong>
                  <small>
                    {a.email} {a.registration}
                  </small>
                </div>
                <select
                  disabled={a.id === me.id}
                  value={a.role}
                  aria-label={'Role for ' + a.name}
                  onChange={(e) =>
                    confirm('Change role and reset enrollment for ' + a.name + '?') &&
                    change('accounts/' + a.id, { role: e.target.value, active: a.active }, 'PATCH')
                  }
                >
                  <option>student</option>
                  <option>teacher</option>
                  <option>admin</option>
                </select>
                <button
                  className="sl-link"
                  disabled={a.id === me.id}
                  onClick={() =>
                    confirm((a.active ? 'Disable ' : 'Enable ') + a.name + '?') &&
                    change('accounts/' + a.id, { role: a.role, active: !a.active }, 'PATCH')
                  }
                >
                  {a.active ? 'Disable' : 'Enable'}
                </button>
              </div>
            ))}
          </div>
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
          <h2>Course and classroom owners</h2>
          <div className="sl-list">
            {[...courses, ...rooms].map((item) => {
              const type = 'members' in item ? 'classrooms' : 'courses';
              return (
                <div key={type + item.id}>
                  <strong>{item.name}</strong>
                  <small>{type === 'courses' ? 'Course' : 'Classroom'}</small>
                  <select
                    aria-label={'Owner of ' + item.name}
                    value={item.owner}
                    onChange={(e) =>
                      confirm(
                        'Transfer ownership? Existing assignments will stay. Source PDFs stay with their uploader.',
                      ) && change('owner/' + type + '/' + item.id + '/' + e.target.value, undefined, 'PUT')
                    }
                  >
                    {users
                      .filter((a) => a.role !== 'student' && (a.active || a.id === item.owner))
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                  </select>
                </div>
              );
            })}
          </div>
          <h2>Saved circuit library</h2>
          <div className="sl-list">
            {school.circuits.map((item) => (
              <a
                key={item.owner + item.id}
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
            ))}
          </div>
          <h2>PDF processing</h2>
          <div className="sl-list">
            {manuals.map((m) => (
              <a key={m.id} href={'#pdf/' + m.id + '/0'}>
                {m.name}
                <span className="sl-pill">{m.status}</span>
              </a>
            ))}
          </div>
        </>
      );
    if (view === 'activity' && admin)
      return (
        <>
          {header('Recent activity')}
          <div className="sl-list">
            {school.audit.map((a, i) => (
              <div key={i}>
                <strong>{a.name}</strong>
                <span>
                  {a.action} · {a.detail}
                </span>
                <small>{new Date(a.created).toLocaleString()}</small>
              </div>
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
          <Wave />
        </div>
        {staff && (
          <div className="sl-stats">
            {[
              [BookOpen, 'Courses', courses.length],
              [ClipboardList, 'Experiments', courses.reduce((sum, c) => sum + c.experiments.length, 0)],
              [Users, 'Classrooms', rooms.length],
              [
                GraduationCap,
                'Students',
                admin
                  ? users.filter((a) => a.role === 'student').length
                  : new Set(rooms.flatMap((r) => r.members.map((m) => m.id))).size,
              ],
            ].map(([Icon, label, n]: any) => (
              <div key={label}>
                <Icon />
                <span>{label}</span>
                <b>{n}</b>
              </div>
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
    <div className={'sl-app ' + (menu ? 'menu-open' : '')}>
      {menu && <button className="sl-shade" aria-label="Close menu" onClick={() => toggle(false)} />}
      <div className="sl-side">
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
          <span>{me.name[0].toUpperCase()}</span>
          <div>
            <strong>{me.name}</strong>
            <small>{me.role}</small>
          </div>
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
      <div className="sl-work">
        <div className="sl-bar">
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
                pdf: 'PDF library',
                image: 'Circuit Image',
                simulator: 'Simulator',
                activity: 'Activity',
                settings: 'Administration',
                import: 'Import',
              }[view]
            }
          </b>
          <small>{me.role}</small>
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
