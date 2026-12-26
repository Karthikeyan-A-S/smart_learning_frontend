import React from 'react'
import {UploadCloud,FileText} from 'lucide-react'
import TourArt from './TourArt'
import {scenes} from './tourScenes'

const lines = [
  ['Open the manual to page one.','What happens when we increase the voltage?','Follow Figure 1 into the lab.'],
  ['Keep the aim and instructions.', 'Nice grid. Still a table.', 'Take Figure 1 and its caption.'],
  ['A tilted scan with a dust problem.', 'Straighten it. Boost faint lines.', 'Lose the specks. Keep the wires.'],
  ['One look. Three components.', 'YOLO finds all three at once.', 'We know where. What about values?'],
  ['Meanwhile, CRAFT spots text.', 'PARSeq reads it. RapidOCR checks units.', 'That tiny k means multiply by 1,000.'],
  ['Diodes care which way they face.', 'The bar marks the cathode.', 'Anode toward R1. We’re good.'],
  [],
  ['Follow the wire to R1.', 'Across the resistor? New node.', 'The return sets our zero volts.'],
  ['Plot twist. Do these wires meet?', 'A missing dot changes everything.', 'Match the original. Join them.'],
  ['Give each part an ID and value.', 'Link the pins in pairs.', 'Tell the probe where to measure.'],
  [],
  ['Now give the circuit to ngspice.', 'Solve for the voltage across D1.', 'What happens if we double R1?']
]
const clamp=(x:number)=>Math.min(1,Math.max(0,x))
export default function Story({step,progress,advanced,compare,start}:{start:()=>void,step:number,progress:number,advanced:boolean,compare:()=>void}){
  const [,title,method,a,b,c,detail]=scenes[step]
  const beat=Math.min(2,Math.floor(progress*3))
  const accent=['#ffda83','#77f5d3','#c7b5ff','#82deff'][step%4]
  const intro=step===0&&progress<.25
  const upload=clamp(progress*5)
  const local=step===0?clamp((progress-.25)/.75):progress
  const entry=clamp(local*14), exit=clamp((local-.94)/.06)
  const caption=step===0?lines[0][Math.floor(local*3)]
    :step===6?['Start with the labeled drawing.','Mask text so letters can’t become wires.','Remove component symbols. Keep their pin positions.','Thin the remaining ink to one pixel.','Trace the paths between the pins.'][Math.floor(progress*5)]
    :step===10?['Give the model the manual and circuit evidence.','Set the teaching goal and allowed controls.','A large language model predicts text one token at a time.','The app checks the structured draft.','The teacher reviews it before publishing.'][Math.floor(progress*5)]
    :lines[step][beat]
  return <div className="story" style={{'--accent':accent} as React.CSSProperties}>
    <div className="story-grid"/>
    {intro&&!advanced?<div className="story-upload">
      <div className="sample-page"><FileText size={54}/><b>PDF</b></div>
      <small>Interactive walkthrough</small>
      <h2>From paper to a live circuit</h2>
      <p>Diode characteristics.pdf</p>
      {progress===0?<button onClick={start}><UploadCloud/> Upload sample PDF</button>:
        <div className="file-progress"><progress max={1} value={upload}/>{upload===1?'Opening page 1…':'Uploading… '+Math.floor(upload*100)+'%'}</div>}
      <span>Demo only · No file leaves your device</span>
    </div>:<>
    <div className="story-heading">
      <small>Scene {step+1} of 13</small>
      <h2>{title}</h2>
      <span>{method}</span>
    </div>
    <div className="story-picture" style={{transform:local?`translateY(${(1-entry)**3*14-exit**3*12}%) scale(${1-.08*(1-entry)**2+.05*exit})`:'none',opacity:local?1-.6*exit:1}}>
      <TourArt step={step} progress={local}/>
    </div>
    <div className="story-caption">
      <strong key={caption}>{caption}</strong>
    </div>
    {[2,6,8].includes(step)&&<button className="story-check" onClick={compare}>{step===8?(beat===2?'Compare unjoined wires':'Join at the dot'):(beat===2?'Show original':'Show processed result')}</button>}
    </>}
    {advanced&&<div className="story-notes" tabIndex={0}>
      <small>Inside the pipeline · {method}</small>
      <h2>{title}</h2>
      <p>{a} {b} {c}</p><p>{detail}</p>
      <small>Press Advanced again to return</small>
    </div>}
  </div>
}
