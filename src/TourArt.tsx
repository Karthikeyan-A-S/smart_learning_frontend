import React from 'react'
import { example } from './diode'

const mint='#74ebca', gold='#ffd085', lilac='#c3acff', paper='#f5f2e9', ink='#1b3345'
const paths=['M110 172V85H250','M390 85H520V158','M520 212V295H110V198']
const colors=[gold,lilac,mint]
function Circuit({step,beat,progress,v=5,r=1000}:{step:number,beat:number,progress:number,v?:number,r?:number}) {
  const print=step<3, line=print?ink:mint, nodes=step===7||step===9
  return <g stroke={line} strokeWidth="4" fill="none" strokeLinejoin="round">
    {paths.map((d,i)=><g key={d}>
      <path d={d} stroke={nodes?'#47586b':line}/>
      {nodes&&beat>=i&&<path d={d} stroke={colors[i]} pathLength="1" strokeDasharray="1" strokeDashoffset={Math.max(0,1-(progress*3-i)*2)}/>}
    </g>)}
    <path d="M75 172h70 M90 198h40 M250 85h15l10 -15 20 30 20 -30 20 30 20 -30 10 15H390 M490 158h60l-30 54z M488 212h64"/>
    {step>=7&&<path d="M315 295v20m-23 0h46m-38 9h30m-22 9h14"/>}
    {step===11&&<path d="M110 172V85H520V295H110V198" stroke={gold} strokeWidth="5" strokeDasharray="6 28" strokeDashoffset={-progress*612}/>}
    <g fill={print?ink:'#f5fbff'} stroke="none" textAnchor="middle">
      <text x="69" y="142">V1</text><text x="69" y="235">{v} V</text>
      <text x="320" y="45">R1 · {r/1000} kΩ</text><text x="581" y="192">D1</text>
      {nodes&&colors.map((c,i)=>beat>=i&&<g key={i} fill={c} transform={['translate(110 85)','translate(520 85)','translate(315 295)'][i]}>
        <circle r="7"/><text y="-18">{['N1','N2','GND'][i]}</text></g>)}
      {step===5&&<g fill={gold}>{beat>=1&&<text x="412" y="220">Cathode · k</text>}{beat===2&&<text x="412" y="150">Anode · a</text>}</g>}
    </g>
    {(step===3||step===4)&& (step===3?[[60,158,100,54],[242,56,156,58],[478,146,84,78]]:[[41,116,56,36],[40,207,58,38],[234,16,172,40]]).map(([x,y,w,h],i)=>beat>=i&&<g key={i}>
      <rect x={x} y={y} width={w} height={h} stroke={gold} strokeWidth="2" fill={gold} fillOpacity=".09" rx="7"/>
      {beat===i&&<path d={`M${x} ${y+h*(progress*3-i)}h${w}`} stroke={gold} strokeWidth="2" opacity=".8"/>}
    </g>)}
  </g>
}
function Sheet({split}:{split:number}){
  return <g fill={ink}>
    <rect x="159" y="14" width="322" height="350" rx="9" fill={paper}/>
      <text x="185" y="55">Diode characteristics</text>
      <text x="402" y="252" style={{fontSize:13}}>p. 1</text>
    <path stroke="#acb7bd" strokeWidth="7" d="M185 78h255M185 93h190"/>
    <rect x="182" y="112" width="272" height="152" fill="none" stroke="#b4c5ce"/>
    <g transform="translate(198 116) scale(.38)"><Circuit step={0} beat={0} progress={0}/></g>
    <text x="194" y="253" style={{fontSize:15}}>Fig. 1   Forward bias</text>
    <path fill="none" stroke={ink} d="M188 282h122v57H188z M188 301h122m-122 19h122m-61 -38v57 M344 282v57h98 M350 333q65 0 75 -53"/>
    <rect x="178" y={[64,274,108][split]} width="280" height={[40,71,161][split]} rx="6" fill="#00ba92" fillOpacity=".09" stroke="#058769" strokeWidth="3"/>
  </g>
}
export default function TourArt({step,progress,v,r}:{step:number,progress:number,v?:number,r?:number}){
  const beat=Math.min(2,Math.floor(progress*3)), t=Math.min(1,progress*1.9), ease=t*t*(3-2*t)
  const side=step===9||step===10
  const zoom=step===5?1+ease*.55:1
  const enter=Math.min(1,progress*15)
  return <svg className="tour-art" viewBox={step===12?'0 0 640 345':'0 0 640 380'} aria-hidden="true">
    {step<2?<g>
      <g transform={step===1?'translate(-120 18) scale(.9)':`translate(${(1-ease)*32} ${(1-ease)*19}) scale(${.9+ease*.1})`}><Sheet split={step===0?[2,0,2][beat]:beat}/></g>
      {step===1&&['Aim & procedure','Table · Graph','Fig. 1 · Circuit'].map((label,i)=><g key={label} opacity={i<=beat?1:.24} transform={`translate(${346-40*(1-enter)} ${54+i*105})`}>
        <path d="M-54 32h50" stroke={mint} strokeDasharray="5 4"/><rect width="259" height="68" rx="12" stroke={i===beat?mint:'#536576'} fill="#132735"/><text x="22" y="42" fill={paper}>{label}</text></g>)}
    </g>:step===6?<g>
      <g transform="translate(45 38)"><path d="M70 240V57H475" stroke="#536c7a" strokeWidth="64" fill="none"/>
      <path d="M70 240V57H475" stroke={mint} strokeWidth={Math.max(3,62-90*progress)} fill="none"/>
      <path d="M70 240V57H475" stroke={paper} strokeWidth="2" strokeDasharray="4 7" fill="none"/>
      <text x="151" y="177" fill={mint}>{['Wire mask','Thinning the stroke','1 px centerline'][beat]}</text>
      <text x="151" y="216" fill="#bbcad9">Same two endpoints</text></g>
    </g>:step===8?<g>
      {['Original','Review'].map((label,i)=><g key={label} transform={`translate(${165+i*310} 180)`}>
        <rect x="-128" y="-130" width="256" height="259" rx="12" fill={i?'#15293a':paper}/>
        <path d="M0 -90V90" stroke={i?mint:ink} strokeWidth="6"/><path d="M-90 0H90" stroke={i?(beat===2?mint:gold):ink} strokeWidth="6"/>
        {(!i||beat===2)&&<circle r="13" fill={i?mint:ink}/>}
        {!!i&&beat<2&&<circle r="31" fill="none" stroke={gold} strokeDasharray="6 4" strokeWidth="3"/>}
        <text y="169" textAnchor="middle" fill={paper}>{i?['Check crossing','Two nodes?','Joined · one node'][beat]:label}</text></g>)}
    </g>:<>
      <g transform={side?`translate(-18 ${4+16*(1-enter)}) scale(.68)`:step===12?'':`translate(${(1-zoom)*520} ${(1-zoom)*185}) scale(${zoom})`}>
        {step===2&&<g transform={`rotate(${-4*(1-ease)} 320 175)`}>
          <rect x="34" y="14" width="572" height="308" rx="10" fill={paper}/>
          {Array.from({length:65},(_,i)=><circle key={i} cx={50+i*127%540} cy={26+i*73%280} r="1.6" fill={ink} opacity={1-ease}/>)}
          <g opacity={.38+.62*ease}><Circuit step={step} progress={progress} beat={beat}/></g></g>}
        {step!==2&&<Circuit {...{step,beat,progress,v,r}}/>}
      </g>
      {side&&<g fill={paper}>
        { (step===9?['R1 · 1000 Ω','N2 · R1.b → D1.a','Probe · D1.a']:['Aim · Diode current','Try · Adjust V1','Review & publish']).map((s,i)=><text x="400" key={s} y={66+i*64} opacity={beat>=i?1:.3} style={{fontSize:19}}>{s}</text>)}
        <rect x="24" y="257" width="592" height="88" rx="12" fill="#07111e"/>
        <text x="48" y="309" style={{fontSize:18,fontFamily:step===9?'monospace':'inherit'}} fill={mint}>{step===9?['"id": "R1", "k": "R", "value": 1000', '"wires": '+JSON.stringify(example.wires.slice(0,2)), '"probe": "D1.a"'][beat]:['How does forward current change?','Increase V1 in small steps.','Observe the bend in the current curve.'][beat]}</text></g>}
      {step>=2&&step<=5&&<text x="320" y="365" textAnchor="middle" fill={gold}>{[['Raw scan','Contrast correction','Clean crop'],['Battery','Resistor','Silicon diode'],['Source ID','Supply voltage','1 kΩ = 1000 Ω'],['Diode detail','Bar = cathode','Forward bias']][step-2][beat]}</text>}
    </>}
  </svg>
}
