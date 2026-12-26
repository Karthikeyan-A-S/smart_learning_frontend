import React,{useEffect,useRef,useState} from 'react'
import {Maximize,Minimize,Pause,Play,SkipBack,SkipForward,RotateCcw,X} from 'lucide-react'
import TourArt from './TourArt'
import {chapters,scenes} from './tourScenes'
import LiveDiode from './LiveDiode'
import './tour.css'

const last=scenes.length-1
const duration=18
export default function Tour({close}:{close:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null), frame=useRef<HTMLDivElement>(null), main=useRef<HTMLDivElement>(null)
  const [time,seek]=useState(0), [playing,play]=useState(()=>!matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [speed,rate]=useState(1), [advanced,change]=useState(false), [full,expand]=useState(false)
  const step=Math.floor(time/duration), live=step===last, progress=time/duration-step
  const [chapter,title,method,a,b,c,detail]=scenes[step]
  const beat=Math.min(2,Math.floor(progress*3))
  function go(n:number){seek(Math.max(0,Math.min(n,last))*duration)}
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
      seek(t=>Math.min(last*duration,t+dt*speed/1000))
      id=requestAnimationFrame(tick)
    }
    id=requestAnimationFrame(tick)
    return ()=>cancelAnimationFrame(id)
  },[playing,speed,live])
  async function fullscreen(){
    if(document.fullscreenElement){await document.exitFullscreen();return}
    if(full){expand(false);return}
    try{await frame.current!.requestFullscreen()}catch{expand(true)}
  }
  function toggle(){if(live)go(0);play(!playing)}
  return (<dialog className="tour-shell" ref={dialog} aria-label="How it works" onCancel={e=>{e.preventDefault();if(full)void fullscreen();else close()}}
    onKeyDown={e=>{
      if((e.target as HTMLElement).matches('input, select')||e.altKey||e.ctrlKey)return
      if(e.key==='ArrowRight')go(step+1)
      if(e.key==='ArrowLeft')go(step-1)
      if(e.key===' '&&!(e.target as HTMLElement).closest('button')){e.preventDefault();toggle()}
    }}>
    <div className={'tour-frame'+(full?' tour-wide':'')} ref={frame} tabIndex={-1}>
      <header><strong>How it works</strong>
        <button aria-pressed={advanced} onClick={()=>change(!advanced)}>Advanced</button>
        <button onClick={fullscreen} aria-label={full?'Exit full screen':'Full screen'}>{full?<Minimize/>:<Maximize/>}</button>
        <button aria-label="Close walkthrough" onClick={close}><X/></button>
      </header>
      <div className="tour-main" ref={main}>
        <div className="tour-stage" key={step}>
          <small>{live?'Interactive circuit':'Illustrated example'} &nbsp; / &nbsp; {chapters[chapter]}</small>
          {live?<LiveDiode/>:<div className="tour-camera" style={{animationDelay:-progress*duration+'s'}}>
            <TourArt step={step} progress={progress}/>
          </div>}
        </div>
        <div className="tour-copy">
          <small>Scene {step+1} of {scenes.length}</small>
          <h2 aria-live="polite">{title}</h2>
          <strong>{method}</strong>
          {[a,b,c].map((phrase,i)=>live?<p key={i}>{phrase}</p>:<button key={i} aria-current={beat===i?'step':undefined}
            onClick={()=>{play(false);seek((step+(i+.7)/3)*duration)}}>{phrase}</button>)}
          {step===8&&<button className="tour-compare" onClick={()=>{play(false);seek(step*duration+(beat===2?8:16))}}>{beat===2?'Compare unjoined wires':'Join at the dot'}</button>}
          {(step===2||step===6)&&<button className="tour-compare" onClick={()=>{play(false);seek(step*duration+(beat===2?0:16))}}>{beat===2?'Show original':'Show processed result'}</button>}
          {advanced&&<div className="tour-details"><small>Inside the pipeline</small><p>{detail}</p></div>}
        </div>
      </div>
      <footer>
        <div className="tour-player">
          <button aria-label="Previous scene" disabled={!step} onClick={()=>go(step-1)}><SkipBack/></button>
          <button className="tour-play" aria-label={live?'Replay tour':playing?'Pause':'Play'} onClick={toggle}>{playing?<Pause/>:<Play/>}</button>
          <button aria-label="Next scene" disabled={live} onClick={()=>go(step+1)}><SkipForward/></button>
          <button aria-label="Replay scene" disabled={live} onClick={()=>{go(step);play(true)}}><RotateCcw/></button>
          <input type="range" aria-label="Scene timeline" min="0" max={last*duration} value={time} step=".1" aria-valuetext={title} onChange={e=>seek(+e.target.value)}/>
          <select aria-label="Playback speed" value={speed} onChange={e=>rate(+e.target.value)}>{[.5,.75,1,1.5,2].map(n=><option key={n} value={n}>{n}×</option>)}</select>
        </div>
        <nav aria-label="Tour chapters">{chapters.map((name,i)=><button key={name} aria-current={chapter===i?'step':undefined} onClick={()=>go(scenes.findIndex(s=>s[0]===i))}>{name}</button>)}
        <button onClick={()=>go(last)}>Try circuit ↗</button></nav>
      </footer>
    </div>
  </dialog>)
}
