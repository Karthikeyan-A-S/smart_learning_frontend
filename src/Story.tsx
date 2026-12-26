import React, { useState } from 'react'
import { FileText, UploadCloud, GitFork, ArrowRight } from 'lucide-react'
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

  const intro = step === 0 && progress < 0.1
  const upload = clamp(progress * 10)
  const local = step === 0 ? clamp((progress - 0.1) / 0.9) : progress
  const beat = Math.min(2, Math.floor(local * 3))
  const caption = scene.story[beat]

  const enter = clamp(local * 12)
  const exit = step < scenes.length - 1 ? clamp((local - 0.93) / 0.07) : 0
  const slideX = (1 - enter) ** 2 * -26 + exit ** 2 * 26

  const wipeValue = scanWipe ?? (step === 1 ? Math.min(1, Math.max(0, (local - 0.14) / 0.72)) : 0)
  const dotActive = joinDot ?? local > 0.76

  return (
    <div className="story" style={{ '--accent': scene.accent } as React.CSSProperties}>
      <div className="story-grid" />
      <div className="story-aura" />

      {intro && !advanced ? (
        <div className="story-upload">
          <div className="intro-split-preview" aria-hidden="true">
            <div className="sample-page">
              <FileText size={48} />
              <b>PDF</b>
            </div>
            <div className="intro-flow-arrow">
              <GitFork size={22} />
              <span>Flowchart Split</span>
              <ArrowRight size={18} />
            </div>
            <div className="intro-pipe-chip">Main Circuit Pipeline</div>
          </div>

          <small>Interactive pipeline story · 9 stages</small>
          <h2>From lab manual to a live circuit</h2>
          <p>Diode characteristics.pdf · Flowchart split &amp; end-to-end flow</p>

          {progress === 0 ? (
            <button type="button" onClick={start}>
              <UploadCloud size={20} /> Upload sample PDF
            </button>
          ) : (
            <div className="file-progress">
              <progress max={1} value={upload} />
              <span>{upload >= 1 ? 'Splitting page 1 into flowchart…' : `Loading sample… ${Math.floor(upload * 100)}%`}</span>
            </div>
          )}
          <span className="intro-note">Demo walkthrough · Runs locally in your browser</span>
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
              <label className="wipe-control">
                <span>Laser wipe</span>
                <input
                  type="range"
                  aria-label="Scan wipe position"
                  min={0}
                  max={100}
                  value={Math.round(wipeValue * 100)}
                  onChange={e => setScanWipe(+e.target.value / 100)}
                />
              </label>
              <button
                type="button"
                className="story-check"
                onClick={() => {
                  setScanWipe(wipeValue > 0.5 ? 0 : 1)
                  compare()
                }}
              >
                {wipeValue > 0.5 ? 'Show raw scan' : 'Show cleaned scan'}
              </button>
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
