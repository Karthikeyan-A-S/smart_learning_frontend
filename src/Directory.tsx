import React, { useEffect, useState } from 'react';
import { Search, UserRound, Check, ArrowRight, ShieldCheck, X } from 'lucide-react';
import { api } from './Portal';

type Person = {
  id: number;
  name: string;
  registration?: string;
  email: string;
  role: 'admin' | 'teacher' | 'student';
  active: boolean;
};
type Result = Person & { creator: string; revision: number; owner: number };
type LookupProps = {
  kind: 'people' | 'students' | 'members' | 'owners' | 'circuits';
  room?: number;
  revision?: number;
  children: (item: Result) => React.ReactNode;
  placeholder?: string;
};

export function Lookup({ kind, room = 0, revision = 0, children, placeholder }: LookupProps) {
  const [term, setTerm] = useState(''),
    [offset, page] = useState(0),
    [error, fail] = useState('');
  const [result, show] = useState<{ items: Result[]; more: boolean }>();
  const q = term.trim();
  const ready = !!q || kind === 'members';
  useEffect(() => {
    let active = true;
    show(undefined);
    fail('');
    if (!ready) return;
    const timer = setTimeout(async () => {
      try {
        const data = await api(
          '/school/search?' + new URLSearchParams({ kind, q, room: String(room), offset: String(offset) }),
        );
        if (active) show(data);
      } catch (e) {
        if (active) fail(e.message);
      }
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [kind, room, q, offset, revision]);
  return (
    <div className="directory">
      <div className="lookup">
        <Search size={19} />
        <input
          type="search"
          autoComplete="off"
          aria-label={kind === 'circuits' ? 'Search circuits' : 'Search people'}
          placeholder={placeholder || 'Search by name, email or register number'}
          value={term}
          onChange={(e) => {
            page(0);
            setTerm(e.target.value);
          }}
        />
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : !ready ? (
        kind === 'people' && (
          <div className="sl-empty">
            <ShieldCheck />
            <h3>Find an account</h3>
            <p>Search to manage a student’s access, update a role or disable an account.</p>
          </div>
        )
      ) : !result ? (
        <small role="status">Searching…</small>
      ) : (
        <>
          {!result.items.length && <small>{q ? 'No matches found.' : 'No students enrolled.'}</small>}
          <div className="directory-results">
            {result.items.map((item) => (
              <React.Fragment key={item.id + '-' + item.owner}>{children(item)}</React.Fragment>
            ))}
          </div>
          {(offset > 0 || result.more) && (
            <div className="sl-row">
              <button type="button" className="sl-link" disabled={!offset} onClick={() => page(offset - 15)}>
                Previous
              </button>
              <span>Page {offset / 15 + 1}</span>
              <button
                className="sl-link"
                type="button"
                disabled={!result.more}
                onClick={() => page(offset + 15)}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function PersonLabel({ person }: { person: Person }) {
  return (
    <div className="person-label">
      <i>
        <UserRound size={17} />
      </i>
      <div>
        <strong>{person.name}</strong>
        <small>
          {person.email}
          {person.registration ? ' · ' + person.registration : ''}
        </small>
      </div>
    </div>
  );
}

export function ChoosePerson({ name, staff = false }: { name: string; staff?: boolean }) {
  const [selected, pick] = useState<Person>();
  return (
    <div className="choose-person">
      <strong>{staff ? 'New owner' : 'Student'}</strong>
      {selected ? (
        <div className="directory-row">
          <PersonLabel person={selected} />
          <button
            type="button"
            aria-label="Change selection"
            className="sl-icon"
            onClick={() => pick(undefined)}
          >
            <X />
          </button>
        </div>
      ) : (
        <Lookup kind={staff ? 'owners' : 'students'}>
          {(item) => (
            <button type="button" className="directory-row" onClick={() => pick(item)}>
              <PersonLabel person={item} />
              <Check size={16} />
            </button>
          )}
        </Lookup>
      )}
      <input type="hidden" name={name} value={selected ? (staff ? selected.id : selected.email) : ''} />
    </div>
  );
}

function Access({ person, courses, change, revision }) {
  const [assignments, set] = useState<any[]>([]),
    [error, fail] = useState('');
  const [course, select] = useState('');
  useEffect(() => {
    let live = true;
    api('/school/accounts/' + person.id + '/access')
      .then((x) => {
        if (live) set(x);
      })
      .catch((e) => fail(e.message));
    return () => {
      live = false;
    };
  }, [person.id, revision]);
  return (
    <div className="user-access">
      <strong>Course access</strong>
      {error && <p role="alert">{error}</p>}
      {assignments.map((g) => (
        <div className="sl-row" key={g.id}>
          <span>
            {g.course_name} · {g.title || 'Entire course'}
            <small>{g.room ? 'Via ' + g.classroom : 'Direct assignment'}</small>
          </span>
          {g.room ? (
            <a className="sl-link" href={'#room/' + g.room}>
              Classroom <ArrowRight size={14} />
            </a>
          ) : (
            <button
              className="sl-link"
              onClick={() =>
                confirm('Revoke this direct assignment?') && change('grants/' + g.id, undefined, 'DELETE')
              }
            >
              Revoke
            </button>
          )}
        </div>
      ))}
      <form
        className="sl-actions"
        onSubmit={(e) => {
          e.preventDefault();
          change('grants', {
            course: +course,
            experiment: Number(new FormData(e.currentTarget).get('experiment')) || null,
            student: person.email,
          });
        }}
      >
        <select aria-label="Course" required value={course} onChange={(e) => select(e.target.value)}>
          <option value="">Choose a course</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select key={course} aria-label="Material" name="experiment">
          <option value="">Entire course</option>
          {courses
            .find((c) => c.id === +course)
            ?.experiments.map((e) => (
              <option key={e.id} value={e.id}>
                {e.title}
              </option>
            ))}
        </select>
        <button className="sl-primary" disabled={!course}>
          Grant access
        </button>
      </form>
    </div>
  );
}

export function People({ me, courses, change, revision, studentsOnly = false }) {
  const [open, pick] = useState<number>();
  return (
    <Lookup kind={studentsOnly ? 'students' : 'people'} revision={revision}>
      {(person) => (
        <section className="person-card">
          <div className="directory-row">
            <PersonLabel person={person} />
            <div className="person-controls">
              {person.active && person.role === 'student' && (
                <button className="sl-link" onClick={() => pick(open === person.id ? undefined : person.id)}>
                  {open === person.id ? 'Close access' : 'Manage access'}
                </button>
              )}
              <select
                disabled={person.id === me.id}
                value={person.role}
                aria-label={'Role for ' + person.name}
                onChange={(e) =>
                  confirm('Change role and reset enrollment for ' + person.name + '?') &&
                  change('accounts/' + person.id, { role: e.target.value, active: person.active }, 'PATCH')
                }
              >
                <option>student</option>
                <option>teacher</option>
                <option>admin</option>
              </select>
              <button
                className="sl-link"
                disabled={person.id === me.id}
                onClick={() =>
                  confirm((person.active ? 'Disable ' : 'Enable ') + person.name + '?') &&
                  change('accounts/' + person.id, { role: person.role, active: !person.active }, 'PATCH')
                }
              >
                {person.active ? 'Disable' : 'Enable'}
              </button>
            </div>
          </div>
          {open === person.id && person.active && person.role === 'student' && (
            <Access {...{ person, courses, change, revision }} />
          )}
        </section>
      )}
    </Lookup>
  );
}
