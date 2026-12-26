import React from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { TableKit } from '@tiptap/extension-table';
import Mathematics from '@tiptap/extension-mathematics';
import {
  AlignJustify,
  AlignLeft,
  PaintBucket,
  Baseline,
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
  GripVertical,
  ArrowUp,
  ArrowDown,
  Trash2,
  MoveHorizontal,
  MoveVertical,
  ChevronUp,
  ChevronDown,
} from 'lucide-react';
import { Figures } from './Lesson';

export const lessonExtensions = [
  StarterKit.configure({ link: { openOnClick: false } }),
  TableKit,
  Mathematics,
];
// Existing generated lessons have seven fields separated by empty paragraphs.
// Leave custom documents intact, including marks, tables and math nodes.
function sections(nodes) {
  const groups: any[][] = [];
  let current: any[] = [];
  for (const node of nodes) {
    if (node.type !== 'paragraph') return null;
    if (node.content?.length) current.push(node);
    else if (current.length) {
      groups.push(current);
      current = [];
    }
  }
  if (current.length) groups.push(current);
  const startsWithQuestion = groups[0]?.[0]?.content?.some((n) => n.text?.includes('?'));
  return groups.length === 7 && startsWithQuestion ? groups : null;
}

function Toolbar({ editor }) {
  const button = (label, Icon, run) => (
    <button
      className="sl-icon"
      title={label}
      onMouseDown={(e) => e.preventDefault()}
      aria-label={label}
      onClick={run}
    >
      <Icon />
    </button>
  );
  const chain = () => editor.chain().focus();
  return (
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
  );
}

const alignment = (block) => block.align || (block.tone === 'intro' ? 'left' : 'justify');
// Preserve saved size keys while showing the actual reading size in the ribbon.
const readingSizes = new Map([[16, 14], [18, 15], [20, 16], [22, 17], [24, 18], [28, 20], [32, 24]]);
export function textBlock(heading = '', nodes: any[] = [{ type: 'paragraph' }], x = 0, w = 12) {
  return { id: crypto.randomUUID(), heading, nodes, x, w, h: 0, size: 18 };
}
export function makeBlocks(content, figures) {
  if (content.type === 'lessonBlocks') return content.blocks;
  const nodes =
    content.content ||
    (content.text || '')
      .split('\n')
      .map((text) => ({ type: 'paragraph', content: text ? [{ type: 'text', text }] : [] }));
  const groups = sections(nodes);
  const circuit = figures.some((f) => f.kind === 'circuit');
  const graph = figures.some((f) => f.kind === 'graph' || (f.kind === 'circuit' && f.netlist));
  const media = (kind, w) => ({ ...textBlock('', [], 0, w), kind });
  const blocks: any[] = [];
  if (groups) {
    blocks.push({ ...textBlock('', groups[0]), tone: 'intro' }, textBlock('Key idea', groups[1]));
    for (const [i, label] of [
      'Try it',
      'What to observe',
      'Why it happens',
      'Make a prediction',
      'Real-world application',
    ].entries()) {
      if (i === 0 && circuit) blocks.push(media('circuit', 7));
      if (i === 2 && graph) blocks.push(media('graph', 7));
      const side = i < 2 ? circuit : i < 4 && graph;
      blocks.push({
        ...textBlock(label, groups[i + 2], side ? 7 : 0, side ? 5 : 12),
        tone: ['green', 'gold', 'blue', 'purple', 'green'][i],
      });
    }
  } else {
    for (const n of nodes) {
      if (!blocks.length || n.type === 'heading') blocks.push(textBlock('', []));
      blocks[blocks.length - 1].nodes.push(n);
    }
    if (!blocks.length) blocks.push(textBlock());
    if (circuit) blocks.splice(1, 0, media('circuit', graph ? 6 : 12));
    if (graph) blocks.splice(circuit ? 2 : 1, 0, { ...media('graph', circuit ? 6 : 12), x: circuit ? 6 : 0 });
  }
  return blocks;
}

function Writing({ b, patch, preview, busy, chosen, setEditor }) {
  const edit = React.useRef(patch);
  edit.current = patch;
  const editor = useEditor({
    extensions: lessonExtensions,
    editable: !preview && !busy,
    content: { type: 'doc', content: b.nodes },
    onUpdate: ({ editor }) => edit.current({ nodes: editor.getJSON().content }),
    editorProps: { attributes: { 'aria-label': 'Lesson content' } },
  });
  React.useEffect(() => {
    editor?.setEditable(!preview && !busy, false);
  }, [editor, preview, busy]);
  React.useLayoutEffect(() => {
    if (chosen) setEditor(editor);
  }, [editor, chosen, setEditor]);
  return (
    <>
      {b.heading && <h2>{b.heading}</h2>}
      <EditorContent editor={editor} />
    </>
  );
}

function Tile({ b, index, total, patch, move, preview, busy, children, chosen, pick, setEditor }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const gesture = (event, resize) => {
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    const grid = ref.current.parentElement.parentElement;
    const unit = (grid.clientWidth + parseFloat(getComputedStyle(grid).columnGap)) / 12;
    const sx = event.clientX,
      sy = event.clientY,
      base = ref.current.offsetHeight;
    const start = ref.current.getBoundingClientRect();
    const mobile = grid.clientWidth < 740;
    const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
    const hint = grid.querySelector<HTMLElement>('.placement');
    const scroll = window.scrollY;
    let delta = {};
    handle.onpointermove = (e) => {
      const dx = Math.round((e.clientX - sx) / unit);
      const dy = e.clientY - sy + window.scrollY - scroll;
      if (resize) {
        if (resize === 'left') {
          const x = clamp(b.x + dx, 0, b.x + b.w - 4);
          delta = { x, w: b.w + b.x - x };
        } else if (resize === 'right') {
          delta = { w: clamp(b.w + dx, 4, 12 - b.x) };
        } else if (resize === 'top') {
          const top = Math.round(
            (start.top - grid.getBoundingClientRect().top - (window.scrollY - scroll)) / 8,
          );
          const y = clamp(top + Math.round(dy / 8), 0, top + Math.max(0, Math.floor((base - 64) / 8)));
          delta = { y, h: base + (top - y) * 8 };
        } else delta = { h: Math.max(64, Math.round(base + dy)) };
        patch(delta);
      } else {
        const x = mobile ? b.x : clamp(b.x + dx, 0, 12 - b.w);
        const y = Math.max(0, start.top - grid.getBoundingClientRect().top + dy - (window.scrollY - scroll));
        hint.style.cssText =
          'display:block;left:' +
          (mobile ? 0 : x * unit) +
          'px;top:' +
          y +
          'px;width:' +
          start.width +
          'px;height:' +
          base +
          'px';
        delta = { x, y: mobile ? 0 : Math.round(y / 8) };
      }
    };
    handle.onpointerup = (e) => {
      if (!resize && Object.keys(delta).length) {
        const tiles = Array.from(grid.querySelectorAll<HTMLElement>(':scope > .tile'));
        const target = tiles.findIndex((t) => {
          const r = t.getBoundingClientRect();
          return e.clientY >= r.top && e.clientY <= r.bottom && e.clientX >= r.left && e.clientX <= r.right;
        });
        const after = tiles.findIndex((t) => t.getBoundingClientRect().top > e.clientY);
        const to = target >= 0 ? target : after < 0 ? total - 1 : after > index ? after - 1 : after;
        move(to, target >= 0 && target !== index ? { ...delta, y: 0 } : delta);
      }
      handle.onlostpointercapture();
    };
    handle.onlostpointercapture = () => {
      hint.style.cssText = '';
      handle.onpointermove = handle.onpointerup = handle.onlostpointercapture = null;
    };
  };
  return (
    <div
      className={'tile' + (chosen && !preview ? ' chosen' : '')}
      onPointerDown={() => !preview && pick(b.id)}
      onFocus={() => !preview && pick(b.id)}
      style={{ gridColumn: b.x + 1 + ' / span ' + b.w }}
    >
      <div
        ref={ref}
        className={
          'block-body ' +
          (b.kind || 'sl-paper') +
          ' ' +
          (b.tone || '') +
          (b.tone === 'intro' ? ' study-intro' : '')
        }
        style={
          {
            minHeight: b.h || undefined,
            '--alignment': alignment(b),
            '--paper': b.paper,
            '--letters': b.letters,
            '--original-ink': b.letters,
            backgroundColor: b.paper,
            '--reading': (readingSizes.get(b.size) ?? 15) + 'px',
            '--visual': b.h ? Math.max(160, b.h - 160) + 'px' : 'auto',
          } as React.CSSProperties
        }
      >
        {b.kind ? children : <Writing {...{ b, patch, preview, busy, chosen, setEditor }} />}
      </div>
      {!preview && (
        <>
          <button
            className="grip"
            aria-label="Move section"
            title="Drag to move"
            onPointerDown={(e) => gesture(e, false)}
          >
            <GripVertical />
          </button>
          {['left', 'right', 'top', 'bottom'].map((side) => (
            <button
              key={side}
              className={'edge ' + side}
              aria-label={'Resize ' + side + ' edge'}
              title={'Drag ' + side + ' edge'}
              onPointerDown={(e) => gesture(e, side)}
            >
              {side === 'left' || side === 'right' ? <MoveHorizontal /> : <MoveVertical />}
            </button>
          ))}
        </>
      )}
    </div>
  );
}

export default function StudyView({
  uploads,
  lessonReview,
  actions,
  insertTools,
  blocks,
  update,
  preview,
  busy,
  figures,
  onLaunch,
}) {
  // Each occupied column reserves enough rows for the full measured content.
  // A drop in blank space sets a minimum row. Taller upstream items push it down.
  const board = React.useRef<HTMLDivElement>(null);
  const positions = blocks.map((b) => [b.id, b.x, b.w, b.y || 0].join(':')).join(',');
  React.useLayoutEffect(() => {
    const tiles = Array.from(board.current.querySelectorAll<HTMLElement>(':scope > .tile'));
    function arrange() {
      const next = Array(12).fill(0);
      const heights = tiles.map((t) =>
        Math.ceil((t.firstElementChild.getBoundingClientRect().height + 12) / 8),
      );
      tiles.forEach((tile, i) => {
        const { x, w, y } = blocks[i];
        const top = Math.max(y || 0, ...next.slice(x, x + w));
        tile.style.gridRow = top + 1 + ' / span ' + heights[i];
        next.fill(top + heights[i], x, x + w);
      });
    }
    const observer = new ResizeObserver(arrange);
    tiles.forEach((t) => observer.observe(t.firstElementChild));
    arrange();
    return () => observer.disconnect();
  }, [positions]);
  const [selected, select] = React.useState(null);
  const active = figures.find((f) => f.id === selected) || figures.find((f) => f.kind === 'circuit');

  const [id, pick] = React.useState(null);
  const [editor, setEditor] = React.useState(null);
  const [mini, minimize] = React.useState(() => localStorage.getItem('sl.ribbon') === 'compact');
  const [insert, showInsert] = React.useState(false);
  const index = Math.max(
    0,
    blocks.findIndex((item) => item.id === id),
  );
  const b = blocks[index];
  function operations(b, index) {
    const patch = (changes) =>
      update((prev) => prev.map((item) => (item.id === b.id ? { ...item, ...changes } : item)));
    const move = (to, changes) =>
      update((prev) => {
        const list = [...prev];
        const [item] = list.splice(index, 1);
        list.splice(to, 0, { ...item, y: 0, ...changes });
        return list;
      });

    return { patch, move };
  }
  const { patch, move } = operations(b, index);
  function add(kind = '') {
    const next = { ...textBlock(), kind };
    update([...blocks, next]);
    pick(next.id);
    showInsert(false);
    requestAnimationFrame(() => {
      const el = board.current?.querySelector<HTMLElement>('.tile:last-child');
      el?.scrollIntoView({ block: 'center' });
      el?.querySelector<HTMLElement>('.tiptap')?.focus({ preventScroll: true });
    });
  }
  function toggle(value) {
    minimize(value);
    localStorage.setItem('sl.ribbon', value ? 'compact' : 'open');
  }
  return (
    <div className="builder" inert={busy || undefined}>
      {preview ? (
        actions
      ) : (
        <div className="lesson-ribbon" role="region" aria-label="Lesson ribbon">
          <div className="ribbon-header">
            <button
              aria-label={mini ? 'Expand ribbon' : 'Minimize ribbon'}
              title={mini ? 'Expand ribbon' : 'Minimize ribbon'}
              aria-expanded={!mini}
              onClick={() => toggle(!mini)}
            >
              {mini ? <ChevronDown /> : <ChevronUp />}
            </button>
            <button
              aria-pressed={!insert && !mini}
              onClick={() => {
                showInsert(false);
                toggle(false);
              }}
            >
              Home
            </button>
            <button
              aria-pressed={insert && !mini}
              onClick={() => {
                showInsert(true);
                toggle(false);
              }}
            >
              Insert
            </button>
            {actions}
          </div>
          {!mini && (
            <div className="ribbon-row" role="toolbar" aria-label="Lesson tools">
              <button className="sl-primary" onClick={() => add()}>
                <Plus />
                Add section
              </button>
              {['circuit', 'graph'].map(
                (kind) =>
                  !blocks.some((b) => b.kind === kind) &&
                  figures.some((f) => f.kind === kind || (kind === 'graph' && f.netlist)) && (
                    <button key={kind} onClick={() => add(kind)}>
                      Add {kind}
                    </button>
                  ),
              )}

              {insert
                ? insertTools
                : b && (
                    <>
                      <label className="shade" title="Box color">
                        <PaintBucket />
                        <i style={{ backgroundColor: b.paper }} />
                        <select
                          aria-label="Box color"
                          style={{ backgroundColor: b.paper }}
                          value={b.paper || ''}
                          onChange={(e) => patch({ paper: e.target.value })}
                        >
                          {Object.entries({
                            '': 'Default',
                            '#ffffff': 'White',
                            '#ecf5ff': 'Sky',
                            '#edf9f2': 'Mint',
                            '#fff6df': 'Honey',
                            '#f4efff': 'Lavender',
                            '#ffeff0': 'Rose',
                            '#eef2f6': 'Slate',
                          }).map(([color, label]) => (
                            <option key={label} style={{ backgroundColor: color }} value={color}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="shade" title="Text color">
                        <Baseline />
                        <i style={{ backgroundColor: b.letters }} />
                        <select
                          aria-label="Text color"
                          style={{ color: b.letters }}
                          value={b.letters || ''}
                          onChange={(e) => patch({ letters: e.target.value })}
                        >
                          {Object.entries({
                            '': 'Default',
                            '#182d44': 'Navy',
                            '#18568b': 'Blue',
                            '#145943': 'Pine',
                            '#723811': 'Umber',
                            '#56388a': 'Plum',
                            '#9a2440': 'Berry',
                            '#222222': 'Ink',
                          }).map(([color, label]) => (
                            <option key={label} style={{ color }} value={color}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </label>
                      {!b.kind && (
                        <>
                          <input
                            aria-label="Section heading"
                            placeholder="Section heading"
                            value={b.heading}
                            onChange={(e) => patch({ heading: e.target.value })}
                          />
                          <select
                            aria-label="Font size"
                            value={readingSizes.get(b.size) ?? 15}
                            onChange={(e) => patch({ size: +e.target.selectedOptions[0].dataset.size })}
                          >
                            {Array.from(readingSizes, ([n, pixels]) => (
                              <option key={n} value={pixels} data-size={n}>
                                {pixels} px
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            title={alignment(b) === 'left' ? 'Justify text' : 'Align left'}
                            aria-label={alignment(b) === 'left' ? 'Justify text' : 'Align left'}
                            onClick={() => patch({ align: alignment(b) === 'left' ? 'justify' : 'left' })}
                          >
                            {alignment(b) === 'left' ? <AlignLeft /> : <AlignJustify />}
                          </button>
                        </>
                      )}
                      {b.kind && <strong>{b.kind === 'graph' ? 'Graph' : 'Circuit diagram'}</strong>}
                      <div className="ribbon-commands">
                        {!b.kind && editor && !editor.isDestroyed && <Toolbar editor={editor} />}
                        <button title="Move up" disabled={!index} onClick={() => move(index - 1, {})}>
                          <ArrowUp />
                        </button>
                        <button
                          title="Move down"
                          disabled={index === blocks.length - 1}
                          onClick={() => move(index + 1, {})}
                        >
                          <ArrowDown />
                        </button>
                        <button
                          title="Remove section"
                          onClick={() => {
                            if (confirm('Remove this section from the lesson?'))
                              update(blocks.filter((item) => item.id !== b.id));
                          }}
                        >
                          <Trash2 />
                        </button>
                      </div>
                    </>
                  )}
            </div>
          )}
        </div>
      )}
      <div ref={board} className={'board study-view ' + (preview ? 'published' : 'editing')}>
        <div className="placement" />
        {blocks.map((b, index) => {
          const { patch, move } = operations(b, index);
          return (
            <Tile
              key={b.id}
              {...{
                b,
                index,
                total: blocks.length,
                preview,
                busy,
                patch,
                move,
                chosen: id === b.id || (!blocks.some((item) => item.id === id) && index === 0),
                pick,
                setEditor,
              }}
            >
              {b.kind && (
                <Figures
                  key={b.kind === 'graph' ? active?.id : 'circuit'}
                  experiment={{
                    figures: b.uploadId
                      ? uploads.filter((f) => f.id === b.uploadId)
                      : b.kind === 'graph'
                        ? figures.filter((f) => f === active || f.kind === 'graph')
                        : figures,
                    text: '',
                    figure_ref: active?.id,
                  }}
                  readOnly
                  lessonReview={b.uploadId && !preview ? lessonReview : null}
                  display={b.kind}
                  onCircuitChange={select}
                  onLaunch={onLaunch}
                />
              )}
            </Tile>
          );
        })}
      </div>
    </div>
  );
}
