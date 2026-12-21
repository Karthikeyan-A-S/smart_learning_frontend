import {useCircuit,SavedActions} from './SavedCircuits';
import VisualReview from './VisualReview';
import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, CircleAlert } from 'lucide-react';
import { validate, prepare, fmt, units, names } from '../.generated/simulator/src/circuit';
import Schematic from '../.generated/simulator/src/Schematic';
import { fitView,displayCircuit } from '../.generated/simulator/src/layout';
import SimulationWorker from '../.generated/simulator/src/simulation.worker.ts?worker';

const noop=()=>{};
export function inspect(net) {
  if (!net) return { reason:'No circuit was recovered.' };
  if (net.status==='needs_review') return {reason:net.reason || 'Check the connections.',candidate:net.candidate};
  try { return {ready:validate(net)}; } catch(e) { return {reason:e.message,candidate:net}; }
}
export function Values({net}) {
  if(!net?.parts?.length) return null;
  function componentName(p) {
    if (p.k === 'V' && !p.drive && p.value === 0) {
      if (!p.bias && net.currents?.includes(p.id)) return 'Ammeter (current sensor)';
      if (p.bias !== undefined) return 'DC supply';
    }
    return names[p.k] || p.k;
  }
  return <div className="tablewrap"><table><thead><tr><th>ID</th><th>Component</th><th>Starting value</th></tr></thead>
    <tbody>{net.parts.map(p=><tr key={p.id}><td>{p.id}</td><td>{componentName(p)}</td><td>{p.k==='Switch'?(p.value?'Closed':'Open'):p.k==='G' || p.k==='VM' || p.k==='AM'?'—':p.k==='V' && p.bias!==undefined ? fmt(p.bias,'V')+' DC'+(p.value?' + '+fmt(p.value,'V')+' drive':''):fmt(p.value,units[p.k] || '')}</td></tr>)}</tbody></table></div>;
}
export function Notice({children}) {return <p className="notice"><CircleAlert size={17}/>{children}</p>}
export function Launch({net,onLaunch}) {return <button className="primary" onClick={()=>onLaunch(net)}>Interact <ArrowUpRight size={16}/></button>}
export function Diagram({net:input}) {
  const net=useMemo(()=>displayCircuit(input),[input]);
  const view=fitView(net);
  return <div className="diagram" inert={true} role="img" aria-label="Circuit schematic at the extracted starting values"><Schematic c={net} sel="" tool="preview" zoom={view.zoom} pan={view.pan} onViewChange={noop} choose={noop} edit={noop} add={noop} setTool={noop} message={noop}/></div>;
}
export function Plot({net}) {
  const [series,setSeries]=useState(null),[error,setError]=useState('');
  useEffect(()=>{
    let worker;setSeries(null);setError('');
    try {
      const {deck}=prepare(net);
      worker=new SimulationWorker();
      worker.onmessage=({data})=>data.error?setError(data.error):setSeries(data.rows);
      worker.onerror=()=>setError('The simulation worker could not run.');
      worker.postMessage({deck});
    } catch(e){setError(e.message)}
    return ()=>worker?.terminate();
  },[net]);
  if(error) return <Notice>{error}</Notice>;
  if(!series) return <p role="status">Calculating waveform…</p>;
  const samples=series.map(row=>[row[0],row[2]]),values=samples.map(row=>row[1]);
  let lo=Math.min(...values),hi=Math.max(...values);
  if(hi-lo<1e-10){lo-=0.01;hi+=0.01;}
  const end=samples.at(-1)[0] || 1;
  const x=t=>62+t/end*310, y=v=>145-(v-lo)/(hi-lo)*115;
  return <svg className="plot" viewBox="0 0 400 190" role="img" aria-label={'Simulated voltage at '+net.probe+' versus time'}>
    {[0,.5,1].map(n=><g key={n}><path d={'M62 '+y(lo+n*(hi-lo))+'h310'} stroke="#dbe5e2"/><text x="53" y={y(lo+n*(hi-lo))+4} textAnchor="end">{fmt(lo+n*(hi-lo),'V')}</text><text x={x(end*n)} y="165" textAnchor="middle">{fmt(end*n,'s')}</text></g>)}
    <text x="62" y="16">Voltage · {net.probe}</text><text x="216" y="185" textAnchor="middle">Time</text>
    <polyline points={samples.map(([t,v])=>x(t)+','+y(v)).join(' ')} fill="none" stroke="#087c73" strokeWidth="2.5"/></svg>
}

const percent = n => (100*n).toFixed(1)+'%';
export function ManualReview({net,source,onLaunch,review,circuitId,title}) {
  const {saved,submit}=useCircuit(circuitId);
  const [busy,setBusy]=useState(false);
  const draft=net?.candidate ?? (net?.parts ? net : null);
  const [text,setText]=useState(()=>draft ? JSON.stringify(draft,null,2) : '');
  const [checked,setChecked]=useState(false);
  const [error,setError]=useState('');
  const [size,setSize]=useState(null);
  if(saved)return <SavedActions record={saved} onLaunch={onLaunch}/>;
  async function approve(){
    setBusy(true);setError('');
    try {
      const circuit=validate(JSON.parse(text));
      if(!circuit.parts.length || !circuit.wires.length) throw Error('Add the components and their connections first.');
      await submit(displayCircuit(circuit));
    } catch(e){setError(e.message)}finally{setBusy(false)}
  }
  return <><VisualReview review={review} source={source} draft={draft} title={title} submit={c=>submit(displayCircuit(c))}/>
  <details className="manual-review" open={!review && net?.status==='needs_review'}>
    <summary>Advanced JSON review</summary>
    <p>Compare the symbols and wiring with the original. Submitting runs a simulation before saving.</p>
    {!!net?.review_items?.length && <>
      <img hidden src={source} alt="" onLoad={e=>setSize([e.target.naturalWidth,e.target.naturalHeight])}/>
      {net.review_items.map(item=>{
        const xs=item.polygon.map(p=>p[0]),ys=item.polygon.map(p=>p[1]);
        const side=Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys))*1.6;
        const box=[(Math.min(...xs)+Math.max(...xs)-side)/2,(Math.min(...ys)+Math.max(...ys)-side)/2,side,side];
        return <div className="review-item" key={item.id}>
          {size && <svg viewBox={box.join(' ')} aria-label={item.label+' crop'}><image href={source} width={size[0]} height={size[1]}/><polygon points={item.polygon.map(p=>p.join(',')).join(' ')} fill="none" stroke="#bf6616" strokeWidth={side/55}/></svg>}
          <div><strong>{item.part || item.id} · {item.label.replaceAll('_',' ')}</strong>
          {item.minimum!=null && <div>960 px {percent(item.initial)} · 1280 px {item.retry==null?'no match':item.retry_label+' '+percent(item.retry)} · minimum {percent(item.minimum)}</div>}
          {item.reason && <div>{item.reason}</div>}</div>
        </div>
      })}
    </>}
    {!draft && <p>There is no complete draft. <a href="#simulator">Build the circuit manually</a> or paste a corrected simulator JSON document.</p>}
    <details open={!draft}><summary>Edit netlist JSON</summary>
      <textarea aria-label="Circuit netlist JSON" value={text} spellCheck={false} onChange={e=>{setText(e.target.value);setError('');setChecked(false)}}/>
    </details>
    <label><input type="checkbox" checked={checked} onChange={e=>setChecked(e.target.checked)}/> I checked the components, values and wiring.</label>
    {error && <Notice>{error}</Notice>}
    <button className="primary" disabled={busy || !checked || !text.trim()} onClick={approve}>{busy?"Simulating…":"Submit and save"}</button>
  </details></>
}
