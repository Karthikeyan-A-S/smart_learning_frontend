import React,{useEffect,useRef,useState} from 'react'
import {Maximize,Minimize,Pause,Play,SkipBack,SkipForward,RotateCcw,X} from 'lucide-react'
import Story from './Story'
import {chapters,scenes} from './tourScenes'
import LiveDiode from './LiveDiode'
import './tour.css'

const last=scenes.length-1
const starts=[0]
scenes.forEach((_,i)=>starts.push(starts[i]+(i===10?21:i===6?14:i===0?12:8.5)))
export default function Tour({close}:{close:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null), frame=useRef<HTMLDivElement>(null), main=useRef<HTMLDivElement>(null)
  const [time,seek]=useState(0), [playing,play]=useState(false)
  const [speed,rate]=useState(1), [advanced,change]=useState(false), [full,expand]=useState(false)
  const [visible,show]=useState(false)
  const step=starts.findIndex(t=>t>time)-1, live=step===last
  const duration=starts[step+1]-starts[step], progress=(time-starts[step])/duration
  const [chapter,title,,a,b,c,detail]=scenes[step]
  const beat=Math.min(2,Math.floor(progress*3))
  function go(n:number){change(false);seek(starts[Math.max(0,Math.min(n,last))])}
  useEffect(()=>{
    const node=dialog.current!
    node.showModal()
    const sync=()=>expand(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange',sync)
    return ()=>{document.removeEventListener('fullscreenchange',sync);node.close()}
  },[])
  useEffect(()=>{main.current?.scrollTo(0,0)},[step])
  useEffect(()=>{
    if(live){play(false);return}
    if(!playing)return
    let start=performance.now(),id:number
    function tick(now:number){
      // A frame timestamp can precede the effect that scheduled it.
      const dt=Math.max(0,Math.min(100,now-start))
      start=now
      seek(t=>Math.min(starts[last],t+dt*speed/1000))
      id=requestAnimationFrame(tick)
    }
    id=requestAnimationFrame(tick)
    return ()=>cancelAnimationFrame(id)
  },[playing,speed,live])
  async function fullscreen(){
    show(false)
    frame.current?.focus()
    if(document.fullscreenElement){await document.exitFullscreen();return}
    if(full){expand(false);return}
    try{await frame.current!.requestFullscreen()}catch{expand(true)}
  }
  function toggle(){change(false);if(live)go(0);play(!playing)}
  return (<dialog className="tour-shell" ref={dialog} aria-label="How it works" onCancel={e=>{e.preventDefault();if(full)void fullscreen();else close()}}
    onKeyDown={e=>{
      if(e.key==='Tab')show(true)
      if((e.target as HTMLElement).matches('input, select')||e.altKey||e.ctrlKey)return
      if(e.key==='ArrowRight')go(step+1)
      if(e.key==='ArrowLeft')go(step-1)
      if(e.key===' '&&!(e.target as HTMLElement).closest('button')){e.preventDefault();toggle()}
    }}>
    <div className={'tour-frame'+(full?' tour-wide':'')+(full&&!visible?' tour-hidden':'')+(live?' tour-live':'')}
      onPointerMove={e=>{
        if(!full||e.pointerType!=='mouse'||e.buttons)return
        const bottom=e.currentTarget.getBoundingClientRect().bottom-e.clientY
        show(bottom<(visible?200:80)||!!(e.target as HTMLElement).closest('header,footer'))
      }}
      onPointerLeave={()=>{if(full)show(false)}}
      onPointerDown={e=>{if(full&&e.pointerType!=='mouse'&&!(e.target as HTMLElement).closest('button, input, select'))show(!visible)}}
      ref={frame} tabIndex={-1}>
      <header><strong>How it works</strong>
        <button aria-pressed={advanced} onClick={()=>{play(false);change(!advanced)}}>Advanced</button>
        <button onClick={fullscreen} aria-label={full?'Exit full screen':'Full screen'}>{full?<Minimize/>:<Maximize/>}</button>
        <button aria-label="Close walkthrough" onClick={close}><X/></button>
      </header>
      <div className="tour-main" ref={main} onClick={e=>{
        if(!live&&!advanced&&!(e.target as HTMLElement).closest('button')&&e.detail&&matchMedia('(pointer:fine)').matches){
          frame.current?.focus()
          toggle()
        }
      }}>
        {live?<div className="tour-finale">
          <small>Scene 13 of 13</small><h2>{title}</h2>
          <p>{a} {b}</p><LiveDiode/>
          <p>{c} {advanced&&detail}</p>
        </div>:<Story start={()=>{frame.current?.focus();play(true)}} key={step} step={step} progress={progress} advanced={advanced}
          compare={()=>{play(false);seek(starts[step]+(beat===2?0:.9)*duration)}}/>}
      </div>
      <footer>
        <div className="tour-player">
          <button aria-label="Previous scene" disabled={!step} onClick={()=>go(step-1)}><SkipBack/></button>
          <button className="tour-play" aria-label={live?'Replay tour':playing?'Pause':'Play'} onClick={toggle}>{playing?<Pause/>:<Play/>}</button>
          <button aria-label="Next scene" disabled={live} onClick={()=>go(step+1)}><SkipForward/></button>
          <button aria-label="Replay scene" disabled={live} onClick={()=>{go(step);play(true)}}><RotateCcw/></button>
          <input type="range" aria-label="Scene timeline" min="0" max={starts[last]} value={time} step=".1" aria-valuetext={title} onChange={e=>{change(false);seek(+e.target.value)}}/>
          <select aria-label="Playback speed" value={speed} onChange={e=>rate(+e.target.value)}>{[.5,.75,1,1.5,2].map(n=><option key={n} value={n}>{n}×</option>)}</select>
        </div>
        <nav aria-label="Tour chapters">{chapters.map((name,i)=><button key={name} aria-current={chapter===i?'step':undefined} onClick={()=>go(scenes.findIndex(s=>s[0]===i))}>{name}</button>)}
        <button onClick={()=>go(last)}>Try circuit ↗</button></nav>
      </footer>
    </div>
  </dialog>)
}
