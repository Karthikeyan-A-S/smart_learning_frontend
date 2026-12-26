import React, { useState } from 'react'
import { FileText, ArrowRight, PackageCheck } from 'lucide-react'
import TourArt, { clamp } from './TourArt'
import { scenes } from './tourScenes'

interface StoryProps {
  step: number
  progress: number
  advanced: boolean
  start: () => void
  compare: () => void
}

export default function Story({ step, progress, advanced, start, compare }: StoryProps) {
  const scene = scenes[step]
  const [scanWipe, setScanWipe] = useState<number | undefined>(undefined)
  const [joinDot, setJoinDot] = useState<boolean | undefined>(undefined)
  const [netlistGroup, setNetlistGroup] = useState<'parts' | 'wires' | 'probe' | null>(null)
  const [dragOver, setDragOver] = useState(false)

  const intro = step === 0 && progress < 0.14
  const dropT = clamp(progress / 0.08)
  const launchT = clamp((progress - 0.07) / 0.07)
  const local = step === 0 ? clamp((progress - 0.14) / 0.86) : progress
  const beat = Math.min(2, Math.floor(local * 3))
  const caption = scene.story[beat]

  const enter = clamp(local * 12)
  const exit = step < scenes.length - 1 ? clamp((local - 0.93) / 0.07) : 0
  const slideX = (1 - enter) ** 2 * -26 + exit ** 2 * 26

  const wipeValue = scanWipe ?? (step === 1 ? local : 0)
  const dotActive = joinDot ?? local > 0.76

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    setDragOver(false)
    if (progress === 0) start()
  }

  const prevScene = scenes[Math.max(0, step - 1)]
  const nextScene = scenes[Math.min(scenes.length - 1, step + 1)]

  return (
    <div
      className="story"
      style={
        {
          '--accent': scene.accent,
          '--prev-accent': prevScene.accent,
          '--next-accent': nextScene.accent
        } as React.CSSProperties
      }
    >
      <div className="story-grid" />
      <div className="story-aura" />

      {intro && !advanced ? (
        <div className="story-upload">
          <small>Interactive pipeline story · 9 stages</small>
          <h2>From lab manual to a live circuit</h2>
          <p>Drop the sample PDF into the pipeline box to watch the flowchart split and run</p>

          <div className="drop-workbench">
            {/* Draggable / Clickable Sample PDF */}
            <button
              type="button"
              className={`drop-source-pdf${progress > 0 ? ' is-dropping' : ''}`}
              draggable={progress === 0}
              aria-label="Drag or click sample PDF into box"
              onDragStart={e => {
                e.dataTransfer.setData('text/plain', 'sample-pdf')
                e.dataTransfer.effectAllowed = 'move'
              }}
              onClick={() => {
                if (progress === 0) start()
              }}
              style={
                progress > 0
                  ? {
                      transform: `translate(${dropT * 195}px, ${-Math.sin(dropT * Math.PI) * 32}px) scale(${1 - dropT * 0.35}) rotate(${-5 * (1 - dropT)}deg)`,
                      opacity: 1 - clamp((dropT - 0.75) / 0.25)
                    }
                  : undefined
              }
            >
              <div className="sample-page">
                <FileText size={42} />
                <b>PDF</b>
              </div>
              <span className="pdf-file-name">Diode characteristics.pdf</span>
              <span className="pdf-drag-hint">Drag or click →</span>
            </button>

            <div className="drop-connector" aria-hidden="true">
              <ArrowRight size={20} />
            </div>

            {/* Target Pipeline Drop Box */}
            <button
              type="button"
              className={`drop-intake-box${dragOver ? ' is-over' : ''}${progress > 0 ? ' is-active' : ''}`}
              aria-label="Drop sample PDF"
              onDragOver={e => {
                e.preventDefault()
                if (!dragOver) setDragOver(true)
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={() => {
                if (progress === 0) start()
              }}
            >
              {progress === 0 ? (
                <>
                  <div className="drop-box-slot" aria-hidden="true">
                    <span>Drop PDF on this box</span>
                  </div>
                  <strong>{dragOver ? 'Release to start pipeline!' : 'Pipeline Intake Box'}</strong>
                  <span className="drop-box-sub">Starts Flowchart Split → Circuit Pipeline</span>
                </>
              ) : (
                <div className="drop-box-received">
                  <PackageCheck size={28} />
                  <strong>{dropT < 0.85 ? 'Receiving Diode characteristics.pdf…' : 'PDF in box · Building pipeline…'}</strong>
                  <progress max={1} value={dropT >= 0.85 ? launchT : dropT} />
                </div>
              )}
            </button>

            <div className="drop-pipe-outlet" aria-hidden="true">
              <span className={`drop-pipe-beam${dropT >= 0.8 ? ' is-flowing' : ''}`} />
              <span className="drop-pipe-chip">Pipeline</span>
            </div>
          </div>

          <span className="intro-note">Animation walkthrough · Drag the PDF onto the box or click to run</span>
        </div>
      ) : (
        <>
          <div className="story-heading">
            <div className="story-heading-left">
              <small>Scene {step + 1} of {scenes.length}</small>
              <h2>{scene.title}</h2>
            </div>
            <div className="story-heading-right">
              <span className="story-method">{scene.method}</span>
              <div className="story-highlights">
                {scene.highlights.map(tag => (
                  <span key={tag} className="story-chip">{tag}</span>
                ))}
              </div>
            </div>
          </div>

          <div
            className="story-picture"
            style={{
              transform: `translateX(${slideX}px) scale(${1 - 0.03 * (1 - enter) ** 2})`,
              opacity: 1 - 0.45 * exit
            }}
          >
            <TourArt
              step={step}
              progress={local}
              scanWipe={scanWipe}
              joinDot={joinDot}
              netlistGroup={netlistGroup}
              onNetlistHover={setNetlistGroup}
            />
          </div>

          {/* Step-specific interactive mini-controls */}
          {step === 1 && (
            <div className="story-controls" onClick={e => e.stopPropagation()}>
              {(
                [
                  ['1. Gray', 0.12],
                  ['2. Contrast', 0.44],
                  ['3. Denoise', 0.7],
                  ['4. Deskew', 0.98]
                ] as const
              ).map(([label, pos]) => {
                const activeSub =
                  (pos === 0.12 && wipeValue < 0.24) ||
                  (pos === 0.44 && wipeValue >= 0.24 && wipeValue < 0.5) ||
                  (pos === 0.7 && wipeValue >= 0.5 && wipeValue < 0.75) ||
                  (pos === 0.98 && wipeValue >= 0.75)
                return (
                  <button
                    key={label}
                    type="button"
                    className={`story-check${activeSub ? ' is-selected' : ''}`}
                    onClick={() => {
                      setScanWipe(pos)
                      compare()
                    }}
                  >
                    {label}
                  </button>
                )
              })}
              <label className="wipe-control">
                <span>Step progress</span>
                <input
                  type="range"
                  aria-label="Preprocessing progress"
                  min={0}
                  max={100}
                  value={Math.round(wipeValue * 100)}
                  onChange={e => setScanWipe(+e.target.value / 100)}
                />
              </label>
            </div>
          )}

          {step === 5 && (
            <div className="story-controls" onClick={e => e.stopPropagation()}>
              <button
                type="button"
                className="story-check"
                onClick={() => {
                  setJoinDot(!dotActive)
                  compare()
                }}
              >
                {dotActive ? 'Switch to bridge (unjoined)' : 'Join wires at dot'}
              </button>
            </div>
          )}

          {step === 6 && (
            <div className="story-controls" onClick={e => e.stopPropagation()}>
              {(['parts', 'wires', 'probe'] as const).map(grp => (
                <button
                  key={grp}
                  type="button"
                  className={`story-check${netlistGroup === grp ? ' is-selected' : ''}`}
                  onClick={() => setNetlistGroup(netlistGroup === grp ? null : grp)}
                >
                  Highlight {grp}
                </button>
              ))}
            </div>
          )}

          <div className="story-caption">
            <strong key={caption}>{caption}</strong>
          </div>
        </>
      )}

      {advanced && (
        <div className="story-notes" tabIndex={0}>
          <small>Inside the pipeline · {scene.method}</small>
          <h2>{scene.title}</h2>
          <p>{scene.story.join(' ')}</p>
          <p>{scene.detail}</p>
          <div className="story-highlights">
            {scene.highlights.map(tag => (
              <span key={tag} className="story-chip">{tag}</span>
            ))}
          </div>
          <small className="notes-hint">Press Advanced again to return to the pipeline</small>
        </div>
      )}
    </div>
  )
}
