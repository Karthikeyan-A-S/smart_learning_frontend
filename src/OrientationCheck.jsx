import {useState} from 'react';
import {orientationAssignment,poseOnly} from './review';

const classes={JFET:'jfet',PJFET:'jfet',R:'resistor',C:'capacitor',L:'inductor',I:'current',AM:'ammeter',VM:'voltmeter',G:'gnd',V:'dc_source_round',J:'port',Silicon:'diode',Schottky:'diode',LED:'diode',Zener:'zener_diode',SensitiveSCR:'scr',OpAmp:'amplifier',Rheostat:'variable_resistor',Switch:'switch'};
const pose=heads=>[heads.direction.label,heads.mirror.label,heads.axis.label].filter(Boolean).join(' · ');

async function cropBlob(source,polygon,margin){
  const img=new Image();
  img.src=source;
  await img.decode();
  const xs=polygon.map(p=>p[0]),ys=polygon.map(p=>p[1]);
  const [x,y,u,v]=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
  const side=Math.ceil(Math.max(u-x,v-y)*margin);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=Math.min(1536,side);
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(img,Math.round((x+u-side)/2),Math.round((y+v-side)/2),side,side,0,0,canvas.width,canvas.height);
  return new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
}

export default function OrientationCheck({item,source,change}){
  const [mode,setMode]=useState('gray'),[margin,setMargin]=useState(1.55);
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[result,setResult]=useState(null);
  const [size,setSize]=useState(224);
  const k=item.symbol.k;
  const label=k==='V' && ['vdd','port','battery_plates','rps_adjustable','source_round_plain','ac_source_round','function_generator'].includes(item.label)?item.label:
    k==='VM'&&item.label==='cro_round'?'cro_round':classes[k]||k.toLowerCase();
  async function check(){
    setError('');setBusy(true);setResult(null);
    try{
      const form=new FormData();
      form.append('file',await cropBlob(source,item.polygon,margin),'crop.png');
      const res=await fetch('/api/circuits/orientation?'+new URLSearchParams({mode,label}),{method:'POST',body:form});
      if(!res.ok)throw Error((await res.json()).detail||'Could not check orientation.');
      setResult(await res.json());
    }catch(e){setError(e.message)}finally{setBusy(false)}
  }
  const test=result?.results.find(r=>r.size===size);
  const poseUpdate=test && poseOnly(item,test.heads);
  const assignment=test && orientationAssignment(item,test.heads);
  const reference=test && result.references[test.state];
  const agrees=test && result.results.every(r=>r.state===test.state);
  const same=assignment && !!assignment.symbol.mirrored===!!item.symbol.mirrored && assignment.symbol.rotation===item.symbol.rotation &&
    assignment.contacts.every((p,i)=>p.role===item.contacts[i].role);
  return <details className="orientation-check">
    <summary>Recheck orientation</summary>
    <div className="crop-options">
      <label>Preprocessing<select disabled={busy} value={mode} onChange={e=>{setMode(e.target.value);setResult(null)}}>
        <option value="gray">Grayscale</option><option value="contrast">Auto contrast</option><option value="binary">Black & white</option>
      </select></label>
      <label>Crop size<select disabled={busy} value={margin} onChange={e=>{setMargin(+e.target.value);setResult(null)}}>
        {[1.1,1.3,1.55,1.8,2].map(m=><option key={m} value={m}>{m}×</option>)}
      </select></label>
    </div>
    <button className="primary" disabled={busy||!k} onClick={check}>{busy?'Checking three sizes…':'Run orientation model'}</button>
    {error && <p role="alert">{error}</p>}
    {test && <>
      <p>{agrees?'All sizes agree.':'Sizes disagree. Check the reference.'} {assignment && (same?'Matches current rotation and pins.':'Differs from current rotation or pins.')}</p>
      <div className="pose-options">{result.results.map(r=><button key={r.size} aria-pressed={size===r.size} onClick={()=>setSize(r.size)}>
        <strong>{r.size} px</strong>{(r.score*100).toFixed(1)}%<small>{pose(r.heads)}</small></button>)}</div>
      <div className="crop-options"><div><img alt="Processed model input" src={test.image}/><small>Input · {size} px</small></div>
        <div>{reference?<img alt="Labeled test example" src={reference}/>:<p>No matching test example.</p>}<small>V3 test reference</small></div></div>
      <small>224 px is the training size. Scores show confidence in the joint pose. The reference is a different symbol with the predicted pose.</small>
      {poseUpdate && <button onClick={()=>change({...poseUpdate,poseChecked:true})}>Apply orientation only</button>}
      {poseUpdate && <small>Keep all pin names, connections and values.</small>}
      {assignment?<><p>{assignment.contacts.map((p,i)=>'Pin '+(i+1)+' → '+p.role).join(' · ')}</p>
        <button onClick={()=>change({...assignment,poseChecked:true})}>Apply {size} px pose and pins</button></>:<p>No automatic pin assignment. Verify the terminals manually.</p>}
    </>}
  </details>
}
