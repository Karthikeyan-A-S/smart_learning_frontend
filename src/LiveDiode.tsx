import React, {useState, useEffect} from 'react'
import {sweep} from './diode'
import TourArt from './TourArt'

export default function LiveDiode(){
  const [r,setR]=useState(1000), [index,setIndex]=useState(100), [attempt,retry]=useState(0)
  const [result,setResult]=useState<{r:number,rows?:number[][],error?:boolean}>()
  useEffect(()=>{
    let worker: Worker | undefined
    const fail=()=>{worker?.terminate();setResult({r,error:true})}
    const timer=setTimeout(()=>{
      try {
        worker=new Worker(new URL('../circuit-simulator/src/simulation.worker.ts',import.meta.url),{type:'module'})
        worker.onerror=fail
        worker.onmessage=({data})=>{
          clearTimeout(timeout)
          worker?.terminate()
          if(data.rows?.length!==101 || !data.rows.every((row:number[],i:number)=>Number.isFinite(row[2])&&Math.abs(row[1]-i/20)<.00001)) return fail()
          setResult({r,rows:data.rows})
        }
        worker.postMessage({deck:sweep(r)})
      }catch{fail()}
    },120)
    const timeout=setTimeout(fail,25000)
    return ()=>{clearTimeout(timer);clearTimeout(timeout);worker?.terminate()}
  },[r,attempt])
  const rows=result?.r===r?result.rows:undefined
  const v=index/20
  const current=(row:number[])=>Math.max(0,(row[1]-row[2])*1000/r)
  const max=rows?Math.ceil(current(rows[100])):1
  const x=(row:number[])=>66+row[2]*660, y=(row:number[])=>172-current(row)*140/max
  const point=rows?.[index]
  return <div className="tour-demo">
    <TourArt step={12} progress={1} v={v} r={r}/>
    <div className="tour-readout" role="status">
      {point?<><span>D1 &nbsp; {Math.abs(point[2]).toFixed(3)} V</span><strong>{current(point).toFixed(3)} mA</strong></>:
        result?.r===r&&result.error?<button onClick={()=>{setResult(undefined);retry(attempt+1)}}>Solver unavailable · Retry</button>:'Solving with ngspice…'}
    </div>
    {rows&&point&&<svg viewBox="0 0 620 225" role="img" aria-label="Simulated current in milliamps versus diode voltage">
      <path d="M66 32H594M66 102H594" stroke="#344859" strokeDasharray="4 6"/>
      <path d="M66 22V172H594" stroke="#8ca1b3" fill="none"/>
      <g fill="#cfdae8" fontSize="19"><text x="2" y="37">{max} mA</text><text x="45" y="182">0</text>
      <text x="232" y="210">Diode voltage</text><text x="550" y="206">0.8 V</text></g>
      <polyline points={rows.map(row=>x(row)+','+y(row)).join(' ')} stroke="#74ebca" strokeWidth="4" fill="none"/>
      <circle cx={x(point)} cy={y(point)} r="8" fill="#ffca75" stroke="white" strokeWidth="2"/>
    </svg>}
    <label>Supply V1 <b>{v.toFixed(2)} V</b><input aria-label="Supply voltage" type="range" min="0" max="100" value={index} aria-valuetext={v+' volts'} onChange={e=>setIndex(+e.target.value)}/></label>
    <label>Resistance R1 <b>{r} Ω</b><input aria-label="Resistance" type="range" min="500" max="3000" step="100" value={r} onChange={e=>{setResult(undefined);setR(+e.target.value)}}/></label>
    <button onClick={()=>{setR(1000);setIndex(100)}}>Reset values</button>
  </div>
}
