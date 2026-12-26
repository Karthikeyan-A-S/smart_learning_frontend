import React, { useState, useEffect } from 'react';

import StudyView, { makeBlocks, textBlock } from './StudyView';

import 'katex/dist/katex.min.css';
import { ArrowLeft, ArrowRight, Eye, Send, Save, FileText, ImagePlus, Pencil, Sparkles } from 'lucide-react';
import './builder.css';
import { api } from './Portal';

function paragraphs(value: string) {
  return {
    type: 'doc',
    content: value
      .split('\n')
      .map((line) => ({ type: 'paragraph', content: line ? [{ type: 'text', text: line }] : [] })),
  };
}

export default function ClassroomLesson({ id, course, staff, role, refresh }) {
  const [data, setData] = useState<any>(),
    [error, fail] = useState('');
  useEffect(() => {
    let live = true;
    api('/school/experiments/' + id)
      .then((v) => {
        if (live) setData(v);
      })
      .catch((e) => {
        if (live) fail(e.message);
      });
    return () => {
      live = false;
    };
  }, [id]);
  if (!data) return <p>{error || 'Opening lesson…'}</p>;
  return <Reader {...{ id, course, staff, role, refresh, data }} />;
}

function Reader({ id, course, staff, role, refresh, data }) {
  const [title, setTitle] = useState(data.title),
    [preview, setPreview] = useState(!staff);
  const [version, setVersion] = useState(data.version),
    [live, setLive] = useState(data.published_version);
  const [pdf, setPdf] = useState(staff && !data.can_review ? false : data.share_pdf),
    [busy, wait] = useState(false),
    [error, fail] = useState('');
  const [provider, choose] = useState('gemini'),
    [dirty, mark] = useState(false),
    [sim, launch] = useState('');
  const path = '/school/experiments/' + id;
  const index = course.experiments.findIndex((e) => e.id === id);
  const [page, turn] = useState(0);
  const [assets, setAssets] = useState(data.figures);
  const [lessons, setLessons] = useState<any[]>(() =>
    (data.content.lessons || [data.content]).map((item, i) => {
      const figureIds =
        item.figureIds || data.figures.filter((f) => !f.id.startsWith('upload-')).map((f) => f.id);
      return {
        title: item.title || 'Lesson ' + (i + 1),
        figureIds,
        type: 'lessonBlocks',
        blocks: makeBlocks(
          item,
          data.figures.filter((f) => figureIds.includes(f.id)),
        ),
      };
    }),
  );
  const { blocks, figureIds } = lessons[page];
  const figures = assets.filter((f) => figureIds.includes(f.id));
  const update = (next) => {
    setLessons((prev) =>
      prev.map((entry, i) =>
        i !== page ? entry : { ...entry, blocks: typeof next === 'function' ? next(entry.blocks) : next },
      ),
    );
    mark(true);
  };
  const upload = React.useRef<HTMLInputElement>(null);
  const [tracing, trace] = useState(false);
  async function attach(file) {
    if (!file) return;
    wait(true);
    trace(true);
    fail('');
    try {
      const form = new FormData();
      form.append('file', file);
      const fig = await api(path + '/images', 'POST', form);
      setAssets((prev) => [...prev, fig]);
      const block = { ...textBlock('', []), kind: 'circuit', uploadId: fig.id };
      update((prev) => [...prev, block]);
      requestAnimationFrame(() =>
        document.querySelector('.board .tile:last-child')?.scrollIntoView({ block: 'center' }),
      );
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
      trace(false);
    }
  }
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    const link = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest('a[href^="#"]') && !confirm('Leave without saving your changes?'))
        e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    document.addEventListener('click', link);
    return () => {
      window.removeEventListener('beforeunload', warn);
      document.removeEventListener('click', link);
    };
  }, [dirty]);

  async function save(publish: boolean, correction?: any) {
    if (
      publish &&
      !confirm(
        'Publish this version to everyone with access?' +
          (pdf ? ' Full-course readers will also get the entire source PDF.' : ''),
      )
    )
      return;
    wait(true);
    fail('');
    try {
      const result = await api(path, 'PUT', {
        title: title.trim(),
        correction,
        content: lessons.length === 1 ? lessons[0] : { lessons },
        publish,
        version,
        share_pdf: pdf,
      });
      if (correction)
        setAssets((prev) =>
          prev.map((f) => (f.id === correction.figure ? { ...f, netlist: correction.netlist } : f)),
        );
      setVersion(result.version);
      if (publish) setLive(result.version);
      mark(false);
      await refresh();
    } catch (e) {
      if (correction) throw e;
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  async function generate() {
    if (
      blocks.some((b) => b.heading || b.nodes?.some((n) => n.content?.length)) &&
      !confirm('Replace the editor content with generated text?')
    )
      return;
    wait(true);
    fail('');
    try {
      const result = await api(path + '/' + provider + '?lesson=' + page, 'POST');
      update([...makeBlocks(paragraphs(result.text), figures), ...blocks.filter((item) => item.uploadId)]);
      mark(true);
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  const startSimulation = (net) =>
    launch(
      '/simulator/index.html#' +
        new URLSearchParams({
          lesson: JSON.stringify(net),
          id: crypto.randomUUID(),
          revision: '0',
        }),
    );
  if (sim)
    return (
      <div className="sl-simulation" role="dialog" aria-modal="true" aria-label="Circuit workspace">
        <div className="sim-return">
          <button className="sl-back" onClick={() => launch('')}>
            <ArrowLeft />
            Return to lesson
          </button>
          <strong>{title}</strong>
        </div>
        <iframe allowFullScreen data-role={role} title="Interactive circuit simulator" src={sim} />
      </div>
    );
  return (
    <section className="sl-reader">
      <div className="sl-row">
        <a href={'#course/' + course.id} className="sl-back">
          <ArrowLeft size={16} />
          {course.name}
        </a>
        {staff && (
          <span className={'sl-pill ' + (live ? 'live' : '')}>
            {dirty
              ? 'Unsaved changes'
              : live === version
                ? 'Published'
                : live
                  ? 'Unpublished edits'
                  : 'Draft'}
          </span>
        )}
      </div>
      <div className="sl-kicker">
        Experiment {index + 1} of {course.experiments.length}
      </div>
      {preview ? (
        <h1>{title}</h1>
      ) : (
        <input
          className="sl-title"
          aria-label="Experiment title"
          maxLength={200}
          value={title}
          onChange={(e) => {
            mark(true);
            setTitle(e.target.value);
          }}
        />
      )}
      {error && <p role="alert">{error}</p>}
      {lessons.length > 1 && (
        <nav className="lesson-switch" aria-label="Experiment lessons">
          {lessons.map((item, i) => (
            <button
              key={i}
              aria-current={i === page ? 'page' : undefined}
              disabled={busy}
              onClick={() => turn(i)}
            >
              <small>Lesson {i + 1}</small>
              {item.title}
            </button>
          ))}
        </nav>
      )}
      {tracing && <p role="status">Tracing the circuit image...</p>}
      <StudyView
        key={page}
        actions={
          <>
            {' '}
            {staff && (
              <div className="sl-actions">
                <button disabled={busy} onClick={() => setPreview(!preview)}>
                  {preview ? <Pencil /> : <Eye />}
                  {preview ? 'Back to editor' : 'Student preview'}
                </button>
                {!preview && (
                  <>
                    <button disabled={busy || !title.trim()} onClick={() => save(false)}>
                      <Save />
                      Save draft
                    </button>
                    <button
                      className="sl-primary"
                      disabled={busy || !title.trim()}
                      onClick={() => save(true)}
                    >
                      <Send />
                      Publish
                    </button>
                    {live && (
                      <button
                        disabled={busy}
                        onClick={async () => {
                          if (!confirm('Hide the published lesson from all students?')) return;
                          try {
                            await api(path + '/unpublish', 'POST');
                            setLive(null);
                            await refresh();
                          } catch (e) {
                            fail(e.message);
                          }
                        }}
                      >
                        Unpublish
                      </button>
                    )}
                  </>
                )}
              </div>
            )}
          </>
        }
        insertTools={
          <>
            {' '}
            {!preview && (
              <div className="sl-actions sl-ai">
                <input
                  hidden
                  type="file"
                  ref={upload}
                  accept="image/png,image/jpeg"
                  aria-label="Upload circuit image"
                  onChange={(e) => {
                    attach(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
                <button onClick={() => upload.current.click()} disabled={busy}>
                  <ImagePlus />
                  Circuit image
                </button>
                <select aria-label="Lesson model" value={provider} onChange={(e) => choose(e.target.value)}>
                  <option value="gemini">Gemini</option>
                  <option value="groq">Groq</option>
                </select>
                <button disabled={busy || (!!data.job && !data.can_review)} onClick={generate}>
                  <Sparkles />
                  Generate lesson
                </button>

                <button
                  disabled={busy}
                  onClick={() =>
                    update([
                      ...blocks.filter(
                        (b) =>
                          b.kind ||
                          b.heading ||
                          b.nodes.some((n) => n.content?.length || n.type !== 'paragraph'),
                      ),
                      ...[
                        'Aim',
                        'Apparatus',
                        'Theory',
                        'Procedure',
                        'Observations',
                        'Calculations',
                        'Result',
                        'Viva questions',
                      ].map((t) => textBlock(t)),
                    ])
                  }
                >
                  Insert lab template
                </button>
              </div>
            )}
          </>
        }
        {...{ blocks, update, preview, busy }}
        figures={figures}
        lessonReview={{
          load: (fid) => api(path + '/images/' + fid + '/review', 'POST'),
          save: (fix) => save(false, fix),
        }}
        uploads={assets.filter((f) => f.id.startsWith('upload-'))}
        onLaunch={startSimulation}
      />
      {!preview && data.can_review && data.job && (
        <label className="sl-share">
          <input
            type="checkbox"
            checked={pdf}
            onChange={(e) => {
              setPdf(e.target.checked);
              mark(true);
            }}
          />
          Include the entire original PDF for students with full course access
        </label>
      )}
      {((!preview && data.can_review && data.job) || pdf) && (
        <a className="sl-back" target="_blank" rel="noreferrer" href={'/api' + path + '/pdf'}>
          <FileText size={17} />
          Open original PDF
        </a>
      )}
      {!preview && data.can_review && data.job && (
        <a href={'#pdf/' + data.job + '/' + page} className="sl-back">
          Review source diagrams <ArrowRight size={16} />
        </a>
      )}
      <div className="sl-row sl-steps">
        {index > 0 ? (
          <a href={'#lesson/' + course.experiments[index - 1].id}>← Previous experiment</a>
        ) : (
          <span />
        )}
        {index < course.experiments.length - 1 && (
          <a href={'#lesson/' + course.experiments[index + 1].id}>Next experiment →</a>
        )}
      </div>
    </section>
  );
}
