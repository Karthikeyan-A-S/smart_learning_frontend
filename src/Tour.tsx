import React, { useEffect, useRef, useState } from 'react'
import { Maximize, Minimize, Pause, Play, RotateCcw, SkipBack, SkipForward, X } from 'lucide-react'
import LiveDiode from './LiveDiode'
import PipelineTrack from './PipelineTrack'
import Story from './Story'
import { chapters, scenes } from './tourScenes'
import './tour.css'

const last = scenes.length - 1
const starts: number[] = [0]
scenes.forEach((s, i) => starts.push(starts[i] + (s.duration || 1)))

export default function Tour({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const main = useRef<HTMLDivElement>(null)

  const [time, seek] = useState(0)
  const [playing, play] = useState(false)
  const [speed, rate] = useState(1)
  const [advanced, change] = useState(false)
  const [full, expand] = useState(false)
  const [visible, show] = useState(false)

  const step = Math.max(0, Math.min(last, starts.findIndex(t => t > time) - 1))
  const live = step === last
  const duration = Math.max(0.01, starts[step + 1] - starts[step])
  const progress = Math.max(0, Math.min(1, (time - starts[step]) / duration))
  const scene = scenes[step]

  function go(n: number) {
    change(false)
    seek(starts[Math.max(0, Math.min(n, last))])
  }

  useEffect(() => {
    const node = dialog.current!
    node.showModal()
    const sync = () => expand(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', sync)
    return () => {
      document.removeEventListener('fullscreenchange', sync)
      if (node.open) node.close()
    }
  }, [])

  useEffect(() => {
    main.current?.scrollTo(0, 0)
  }, [step])

  useEffect(() => {
    if (live) {
      play(false)
      return
    }
    if (!playing) return
    let start = performance.now()
    let id: number
    function tick(now: number) {
      const dt = Math.max(0, Math.min(100, now - start))
      start = now
      seek(t => Math.min(starts[last], t + (dt * speed) / 1000))
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [playing, speed, live])

  async function fullscreen() {
    show(false)
    frame.current?.focus()
    if (document.fullscreenElement) {
      await document.exitFullscreen()
      return
    }
    if (full) {
      expand(false)
      return
    }
    try {
      await frame.current!.requestFullscreen()
    } catch {
      expand(true)
    }
  }

  function toggle() {
    change(false)
    if (live) go(0)
    play(!playing)
  }

  return (
    <dialog
      className="tour-shell"
      ref={dialog}
      aria-label="How it works"
      onCancel={e => {
        e.preventDefault()
        if (full) void fullscreen()
        else close()
      }}
      onKeyDown={e => {
        if (e.key === 'Tab') show(true)
        if ((e.target as HTMLElement).matches('input, select') || e.altKey || e.ctrlKey) return
        if (e.key === 'ArrowRight') go(step + 1)
        if (e.key === 'ArrowLeft') go(step - 1)
        if (e.key === ' ' && !(e.target as HTMLElement).closest('button')) {
          e.preventDefault()
          toggle()
        }
      }}
    >
      <div
        className={`tour-frame${full ? ' tour-wide' : ''}${full && !visible ? ' tour-hidden' : ''}${live ? ' tour-live' : ''}`}
        style={{ '--stage-accent': scene.accent } as React.CSSProperties}
        onPointerMove={e => {
          if (!full || e.pointerType !== 'mouse' || e.buttons) return
          const bottom = e.currentTarget.getBoundingClientRect().bottom - e.clientY
          show(bottom < (visible ? 220 : 80) || !!(e.target as HTMLElement).closest('header,footer'))
        }}
        onPointerLeave={() => {
          if (full) show(false)
        }}
        onPointerDown={e => {
          if (full && e.pointerType !== 'mouse' && !(e.target as HTMLElement).closest('button, input, select')) {
            show(!visible)
          }
        }}
        ref={frame}
        tabIndex={-1}
      >
        <header>
          <div className="tour-brand">
            <strong>How it works</strong>
            <span className="tour-subtitle">PDF Flowchart → Circuit Pipeline → Live Simulator</span>
          </div>
          <button type="button" aria-pressed={advanced} onClick={() => { play(false); change(!advanced) }}>
            Advanced
          </button>
          <button type="button" onClick={fullscreen} aria-label={full ? 'Exit full screen' : 'Full screen'}>
            {full ? <Minimize /> : <Maximize />}
          </button>
          <button type="button" aria-label="Close walkthrough" onClick={close}>
            <X />
          </button>
        </header>

        <PipelineTrack step={step} progress={progress} onSelect={go} />

        <div
          className="tour-main"
          ref={main}
          onClick={e => {
            if (
              !live &&
              !advanced &&
              !(e.target as HTMLElement).closest('button, input, label, .story-controls') &&
              e.detail &&
              matchMedia('(pointer:fine)').matches
            ) {
              frame.current?.focus()
              toggle()
            }
          }}
        >
          {live ? (
            <div className="tour-finale">
              <div className="tour-finale-head">
                <small>Scene {scenes.length} of {scenes.length}</small>
                <h2>{scene.title}</h2>
                <p>{scene.story[0]} {scene.story[1]}</p>
              </div>
              <LiveDiode />
              <p className="tour-finale-note">
                {scene.story[2]} {advanced && scene.detail}
              </p>
            </div>
          ) : (
            <Story
              key={step}
              step={step}
              progress={progress}
              advanced={advanced}
              start={() => {
                frame.current?.focus()
                play(true)
              }}
              compare={() => {
                play(false)
              }}
            />
          )}
        </div>

        <footer>
          <div className="tour-player">
            <button type="button" aria-label="Previous scene" disabled={!step} onClick={() => go(step - 1)}>
              <SkipBack />
            </button>
            <button
              type="button"
              className="tour-play"
              aria-label={live ? 'Replay tour' : playing ? 'Pause' : 'Play'}
              onClick={toggle}
            >
              {playing ? <Pause /> : <Play />}
            </button>
            <button type="button" aria-label="Next scene" disabled={live} onClick={() => go(step + 1)}>
              <SkipForward />
            </button>
            <button
              type="button"
              aria-label="Replay scene"
              disabled={live}
              onClick={() => {
                go(step)
                play(true)
              }}
            >
              <RotateCcw />
            </button>
            <input
              type="range"
              aria-label="Scene timeline"
              min="0"
              max={starts[last]}
              value={time}
              step=".1"
              aria-valuetext={scene.title}
              onChange={e => {
                change(false)
                seek(+e.target.value)
              }}
            />
            <select aria-label="Playback speed" value={speed} onChange={e => rate(+e.target.value)}>
              {[0.5, 0.75, 1, 1.5, 2].map(n => (
                <option key={n} value={n}>
                  {n}×
                </option>
              ))}
            </select>
          </div>
          <nav aria-label="Tour chapters">
            {chapters.map((name, i) => (
              <button
                key={name}
                type="button"
                aria-current={scene.chapter === i ? 'step' : undefined}
                onClick={() => go(scenes.findIndex(s => s.chapter === i))}
              >
                {name}
              </button>
            ))}
            <button type="button" onClick={() => go(last)}>
              Try circuit ↗
            </button>
          </nav>
        </footer>
      </div>
    </dialog>
  )
}
