import React, { useState, useEffect } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { TableKit } from '@tiptap/extension-table';
import Mathematics from '@tiptap/extension-mathematics';
import 'katex/dist/katex.min.css';
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  Send,
  Save,
  FileText,
  Pencil,
  Plus,
  Minus,
  Table,
  Heading2,
  Bold,
  Italic,
  ListOrdered,
  List,
  Sigma,
  Undo2,
  Redo2,
  Sparkles,
} from 'lucide-react';
import { Figures } from './Lesson';
import { api } from './Portal';

function paragraphs(value: string) {
  return {
    type: 'doc',
    content: value
      .split('\n')
      .map((line) => ({ type: 'paragraph', content: line ? [{ type: 'text', text: line }] : [] })),
  };
}

export default function ClassroomLesson({ id, course, staff, refresh }) {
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
  return <Reader {...{ id, course, staff, refresh, data }} />;
}

function Reader({ id, course, staff, refresh, data }) {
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
  const editor = useEditor({
    editable: staff,
    extensions: [StarterKit.configure({ link: { openOnClick: false } }), TableKit, Mathematics],
    content: data.content.type === 'doc' ? data.content : paragraphs(data.content.text || ''),
    onUpdate: () => mark(true),
    editorProps: { attributes: { 'aria-label': 'Lesson content' } },
  });
  useEffect(() => {
    editor?.setEditable(!preview && !busy, false);
  }, [editor, preview, busy]);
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
  if (!editor) return null;
  async function save(publish: boolean) {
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
        content: editor.getJSON(),
        publish,
        version,
        share_pdf: pdf,
      });
      setVersion(result.version);
      if (publish) setLive(result.version);
      mark(false);
      await refresh();
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  async function generate() {
    if (
      !editor.isEmpty &&
      !confirm('Replace the editor content with generated text? You can undo before saving.')
    )
      return;
    wait(true);
    fail('');
    try {
      const result = await api(path + '/' + provider, 'POST');
      editor.commands.setContent(paragraphs(result.text));
      mark(true);
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  const button = (label, Icon, run) => (
    <button className="sl-icon" title={label} aria-label={label} onClick={run}>
      <Icon />
    </button>
  );
  const chain = () => editor.chain().focus();
  if (sim)
    return (
      <div className="sl-simulation">
        <button className="sl-back" onClick={() => launch('')}>
          <ArrowLeft />
          Return to lesson
        </button>
        <iframe title="Interactive circuit simulator" src={sim} />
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
              <button className="sl-primary" disabled={busy || !title.trim()} onClick={() => save(true)}>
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
      {error && <p role="alert">{error}</p>}
      <article className="sl-paper">
        {!preview && (
          <>
            <div className="sl-actions sl-ai">
              <select aria-label="Lesson model" value={provider} onChange={(e) => choose(e.target.value)}>
                <option value="gemini">Gemini</option>
                <option value="groq">Groq</option>
              </select>
              <button disabled={busy || (!!data.job && !data.can_review)} onClick={generate}>
                <Sparkles />
                Generate lesson
              </button>
              <button
                onClick={() =>
                  chain()
                    .insertContent(
                      [
                        'Aim',
                        'Apparatus',
                        'Theory',
                        'Procedure',
                        'Observations',
                        'Calculations',
                        'Result',
                        'Viva questions',
                      ].flatMap((text) => [
                        { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text }] },
                        { type: 'paragraph' },
                      ]),
                    )
                    .run()
                }
              >
                Insert lab template
              </button>
            </div>
            <div className="sl-toolbar">
              {button('Heading', Heading2, () => chain().toggleHeading({ level: 2 }).run())}
              {button('Bold', Bold, () => chain().toggleBold().run())}
              {button('Italic', Italic, () => chain().toggleItalic().run())}
              {button('Bullets', List, () => chain().toggleBulletList().run())}
              {button('Numbered list', ListOrdered, () => chain().toggleOrderedList().run())}
              {button('Insert equation', Sigma, () => {
                const latex = prompt('Equation in LaTeX', 'V = IR');
                if (latex) chain().insertInlineMath({ latex }).run();
              })}
              {button('Insert table', Table, () =>
                chain().insertTable({ rows: 4, cols: 3, withHeaderRow: true }).run(),
              )}
              {button('Add table row', Plus, () => chain().addRowAfter().run())}
              {button('Remove table row', Minus, () => chain().deleteRow().run())}
              {button('Undo', Undo2, () => chain().undo().run())}
              {button('Redo', Redo2, () => chain().redo().run())}
            </div>
          </>
        )}
        <EditorContent editor={editor} />
        {preview && editor.isEmpty && <small>Use the experiment resources below.</small>}
      </article>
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
        <a href={'#pdf/' + data.job + '/0'} className="sl-back">
          Review source diagrams <ArrowRight size={16} />
        </a>
      )}
      {!!data.figures.length && (
        <Figures
          experiment={{ figures: data.figures, text: '' }}
          readOnly
          onLaunch={(net) =>
            launch(
              '/simulator/index.html#' +
                new URLSearchParams({ lesson: JSON.stringify(net), id: crypto.randomUUID(), revision: '0' }),
            )
          }
        />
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
