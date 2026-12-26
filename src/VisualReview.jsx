import OrientationCheck from './OrientationCheck';
import {useRef,useState,useEffect} from 'react';
import {Cable,ScanLine,Undo2,Plus,X,Trash2,Check,SlidersHorizontal,ZoomIn} from 'lucide-react';
import {units} from '../.generated/simulator/src/circuit';
import {decideCrossing,reviewIssues,reviewBranches,connectPins,loadItems,assemble,options,name,roles,newId,part} from './review';
import './review.css';

const colors=['#087968','#4359bc','#a54185','#b95018','#2c789f','#6d47af'];

function WireBridge({crossing,paths,radius,color}){
  const [x,y]=crossing.point;
  const distance=([u,v])=>Math.hypot(u-x,v-y);
  function endpoint(id){
    const points=paths.find(p=>p.id===id)?.points;
    if(!points?.length)return null;
    const forward=distance(points[0])<=distance(points.at(-1));
    let point;
    for(let i=0;i<points.length;i++){
      point=forward?points[i]:points.at(-1-i);
      if(distance(point)>=radius*1.9)break;
    }
    return [point[0]-x,point[1]-y];
  }
  const pairs=crossing.separate.map(pair=>({
    ends:pair.map(endpoint),group:paths.find(p=>p.id===pair[0])?.group
  }));
  if(pairs.length!==2||pairs.some(p=>p.ends.some(e=>!e)))return <circle r={radius} fill="white" stroke="#087968"/>;
  // Draw the more horizontal wire over the continuous wire beneath it.
  const span=p=>Math.abs(p.ends[0][0]-p.ends[1][0]);
  const [under,over]=pairs.sort((a,b)=>span(a)-span(b));
  const [a,b]=over.ends.sort((u,v)=>u[0]-v[0]);
  const arc='M'+a+' Q0 '+(-radius*2.3)+' '+b;
  return <g fill="none" strokeLinecap="round">
    <circle r={radius*1.65} fill="white"/>
    <polyline points={under.ends.join(' ')} stroke={color(under.group)} strokeWidth={radius*.52}/>
    <path d={arc} stroke="white" strokeWidth={radius*1.15}/>
    <path d={arc} stroke={color(over.group)} strokeWidth={radius*.52}/>
    <circle r={radius*2} fill="transparent"/>
  </g>;
}

function InitialValue({symbol:s,change}){
  if(s.k==='Switch')return <label>Switch position<select value={s.value} onChange={e=>change({value:+e.target.value})}><option value={0}>Open</option><option value={1}>Closed</option></select></label>;
  const choices=s.k==='I'?[['µA',1e-6],['mA',1e-3],['A',1]]:s.k==='L'?[['nH',1e-9],['µH',1e-6],['mH',1e-3],['H',1]]:['R','Rheostat'].includes(s.k)?[['Ω',1],['kΩ',1e3],['MΩ',1e6]]:
    s.k==='C'?[['pF',1e-12],['nF',1e-9],['µF',1e-6],['mF',1e-3],['F',1]]:[];
  const [scale,setScale]=useState(()=>choices.filter(([,n])=>s.value>=n).at(-1)?.[1]||choices[0]?.[1]||1);
  const field=s.k==='V'?'bias':'value';
  const value=s[field]??0;
  return <div className="initial-value">
    <label>{s.k==='V'?'DC bias (V)':choices.length?'Initial value':'Initial value '+(units[s.k]||'')}
      <input type="number" step="any" value={value===''?'':Number((value/scale).toPrecision(12))}
        onChange={e=>change({[field]:e.target.value===''?'':Number((e.target.valueAsNumber*scale).toPrecision(12))})}/>
    </label>
    {!!choices.length && <label>Unit<select value={scale} onChange={e=>setScale(+e.target.value)}>
      {choices.map(([label,n])=><option value={n} key={label}>{label}</option>)}
    </select></label>}
  </div>
}

export function LessonReview({figure,load,save}){
  const ref=useRef();
  const [data,setData]=useState(null),[error,fail]=useState(''),[saved,done]=useState(false);
  async function open(){
    fail('');done(false);setData(null);ref.current.showModal();
    try{setData(await load(figure.id))}catch(e){fail(e.message)}
  }
  return <><button className="primary" onClick={open}><ScanLine size={18}/> Review circuit</button>
    {saved&&<span role="status"> Simulation passed. Draft saved.</span>}
    <dialog ref={ref} className="review-dialog" aria-label="Review circuit">
    {data?<Editor {...data} opened={1} source={'/api'+figure.image_url} title={data.draft?.name||figure.caption}
      close={()=>ref.current.close()} lesson submit={async(net,review,items)=>{
        await save({figure:figure.id,netlist:net,review,items});
        done(true);ref.current.close();
      }}/> : <div className="review-body"><header><div>{error||'Preparing circuit review...'}</div><button aria-label="Close review" onClick={()=>ref.current.close()}><X size={18}/></button></header></div>}
    </dialog></>
}
export default function VisualReview({review,source,draft,title,submit}){
  const ref=useRef();
  const [opened,open]=useState(0);
  if(!review)return null;
  return <><button className="primary" onClick={()=>{ref.current.showModal();open(n=>n+1)}}><ScanLine size={18}/> Review circuit</button>
    <dialog ref={ref} className="review-dialog" aria-label="Review circuit"><Editor opened={opened} {...{review,source,draft,title,submit}} close={()=>ref.current.close()}/></dialog></>
}
// Reserve the markers and component IDs before placing terminal labels.
function pinLabels(items, index, layer, w, h, r) {
  const labels=new Map();
  if(layer==='source') return labels;
  const occupied=[];
  for(const item of items){
    const [x,y]=item.polygon[0];
    occupied.push([x+r*item.id.length*.7,Math.max(2*r,y-r)-r,r*item.id.length*.8,1.2*r]);
    for(const {point} of item.contacts) occupied.push([...point,1.15*r,1.15*r]);
  }
  for(const [i,item] of items.entries()){
    if(i!==index && layer!=='nets') continue;
    for(const pin of item.contacts){
      const [px,py]=pin.point;
      const width=(pin.role||'?').length+String(pin.group+1).length+2;
      const half=Math.max(3,width*.64)*r;
      let best, score=Infinity;
      for(const [dx,dy] of [[0,-3],[0,3],[-5,0],[5,0],[-5,-3],[5,-3],[-5,3],[5,3],[0,-6],[0,6]]){
        const x=Math.max(half,Math.min(w-half,px+dx*r));
        const y=Math.max(1.4*r,Math.min(h-1.4*r,py+dy*r));
        const hits=occupied.filter(([cx,cy,a,b])=>Math.abs(cx-x)<half+a && Math.abs(cy-y)<1.3*r+b).length;
        if(hits<score){best=[x,y];score=hits}
        if(!hits) break;
      }
      occupied.push([...best,half,1.3*r]);
      labels.set(pin,{x:best[0],y:best[1]+.63*r});
    }
  }
  return labels;
}
function Editor({opened,review:original,source,draft,close,submit,title,items:previous,lesson=false}){
  const [busy,setBusy]=useState(false);
  const [circuitName,rename]=useState((title||draft?.name||'Reviewed circuit').slice(0,100));
  const [history,setHistory]=useState(()=>[{items:previous||loadItems(original,draft),review:original}]);
  const {items,review}=history.at(-1);
  const [selected,select]=useState(0),[mode,setMode]=useState(''),[error,setError]=useState('');
  const [zoom,setZoom]=useState(1),[layer,setLayer]=useState('trace');
  const index=Math.min(selected,items.length-1), c=items[index], s=c?.symbol;
  const [w,h]=review.size, radius=Math.max(w,h)/116;
  const issues=reviewIssues(items,review,draft);
  const branches=layer==='nets'?reviewBranches(items,radius*.7,review):null;
  const [issueIndex,setIssueIndex]=useState(0);
  const activeIssue=issues[issueIndex]||issues[0];
  const canvas=useRef(),inspector=useRef();
  const [focus,setFocus]=useState(null);
  const [crossingInfo,setCrossingInfo]=useState('');
  const [selectedCrossing,selectCrossing]=useState(null);
  const crossing=review.crossings[selectedCrossing];
  function resolve(decision){
    const updated=decideCrossing(review,items,selectedCrossing,decision);
    commit(updated.items,updated.review);
    setLayer('trace');
    const nets=crossing.separate.map(([id])=>updated.review.paths.find(p=>p.id===id)?.group);
    setCrossingInfo(decision==='join'?'All four arms joined. Click the dot to change it.':
      nets[0]===nets[1]?'No junction here. These wires still connect elsewhere.':
      'No junction. N'+(nets[0]+1)+' and N'+(nets[1]+1)+' pass separately. Click the bridge to change it.');
  }
  function highlight(issue){
    setCrossingInfo('');
    selectCrossing(issue?.crossing??null);
    if(!issue)return;
    setLayer(history.length===1||issue.crossing!=null?'trace':'nets');setMode('');
    if(issue.index!=null)select(issue.index);
    const polygon=items[issue.index]?.polygon;
    const target=issue.point||[(polygon[0][0]+polygon[2][0])/2,(polygon[0][1]+polygon[2][1])/2];
    setFocus(target);
    setZoom(1.5);
    requestAnimationFrame(()=>{
      if(!canvas.current)return;
      const box=canvas.current,svg=box.querySelector('svg');
      const matrix=svg.getScreenCTM();
      if(!matrix)return;
      const pt=new DOMPoint(...target).matrixTransform(matrix);
      const bounds=box.getBoundingClientRect();
      box.scrollBy(pt.x-bounds.left-box.clientWidth/2,pt.y-bounds.top-box.clientHeight/2);
      inspector.current.scrollTop=0;
    });
  }
  useEffect(()=>{if(opened){setIssueIndex(0);highlight(issues[0])}},[opened]);
  function jump(n){
    const pos=(n+issues.length)%issues.length;
    setIssueIndex(pos);setError('');highlight(issues[pos]);
  }
  const groups=[...new Set(items.flatMap(i=>i.contacts.map(p=>p.group)))].sort((a,b)=>a-b);
  const color=n=>colors[groups.indexOf(n)] || `hsl(${(n*137.5)%360} 60% 38%)`;
  const fresh=Math.max(-1,...groups,...review.pins.map(p=>p.group))+1;
  function commit(next,updated=review){selectCrossing(null);setFocus(null);setCrossingInfo('');setIssueIndex(0);if(next.length<items.length)select(Math.max(0,Math.min(selected,next.length-1)));setHistory([...history.slice(-39),{items:next,review:updated}]);setError('');setMode('')}
  function change(fields){commit(items.map((v,i)=>i===index?{...v,...fields}:v))}
  function symbol(fields){change({symbol:{...s,...fields}})}
  function contact(i,fields){change({contacts:c.contacts.map((p,j)=>i===j?{...p,...fields}:p)})}
  function choose(i){selectCrossing(null);setFocus(null);setCrossingInfo('');select(i);if(inspector.current)inspector.current.scrollTop=0;setMode('');setError('')}
  function replace(k){
    const id=newId(k,[...items,...(draft?.parts||[])]);
    change({id,valueLabel:null,symbol:part(k,id,s.x,s.y),contacts:c.contacts.map((p,i)=>({...p,role:roles(k)[i]||''}))});
  }
  function flip(){
    const rs=roles(s.k);
    const gateMirror=["SCR","SensitiveSCR"].includes(s.k);
    const swap=r=>gateMirror?r:r===rs[0]?rs.at(-1):r===rs.at(-1)?rs[0]:r;
    change({contacts:c.contacts.map(p=>({...p,role:swap(p.role)})),symbol:{...s,...(rs.length===3?{mirrored:!s.mirrored}:{}),rotation:rs.length===2?(s.rotation+180)%360:s.rotation},
      mirror:rs.length===3?(c.mirror==='normal'?'mirrored':'normal'):c.mirror});
  }
  const connecting=mode?.tool==='connect';
  const [hover,setHover]=useState(null);
  const terminal=(item,p)=>item.id+'.'+(p.role||'#'+(item.contacts.indexOf(p)+1));
  const endpoint=(item,p)=>terminal(item,p)+' (N'+(p.group+1)+')';
  const members=(group,except)=>items.flatMap(item=>item.contacts
    .filter(p=>p.group===group && p!==except).map(p=>terminal(item,p))).join(', ');
  const preview=connecting && mode.first && hover && mode.first.uid!==hover.pin.uid && hover;
  function pickPin(item,pin,i){
    setHover(null);
    setLayer('nets');
    setError('');
    const label=endpoint(item,pin);
    if(!mode.first){
      select(i);
      setMode({tool:'connect',first:pin,label});
    }else if(mode.first.uid===pin.uid){
      setMode({tool:'connect'});
    }else if(mode.first.group===pin.group){
      setError(mode.label+' and '+label+' are already connected. Choose another pin.');
    }else{
      commit(connectPins(items,mode.first,pin));
      setCrossingInfo(mode.label+' joined to '+label+'. Both nodes now use N'+(mode.first.group+1)+'.');
      select(i);
    }
  }
  function place(e){
    if(!mode||connecting)return;
    const point=new DOMPoint(e.clientX,e.clientY).matrixTransform(e.currentTarget.getScreenCTM().inverse());
    const x=Math.round(point.x),y=Math.round(point.y);
    if(mode==='add'){
      const id=newId('R',[...items,...(draft?.parts||[])]),r=radius*3;
      commit([...items,{id,label:'Manual',symbol:part('R',id,Math.round(x*460/w+80),Math.round(y*270/h+35)),
        polygon:[[x-r,y-r],[x+r,y-r],[x+r,y+r],[x-r,y+r]],contacts:[]}]);select(items.length)
    }else if(mode==='pin'){
      change({contacts:[...c.contacts,{uid:crypto.randomUUID(),point:[x,y],group:fresh,role:roles(s.k).find(r=>!c.contacts.some(p=>p.role===r))||''}]})
    }else contact(Number(mode),{point:[x,y]})
  }
  async function finish(){
    setBusy(true);setError('');
    try{
      const incomplete=items.find(i=>i.symbol.value===''||i.symbol.bias==='');
      if(incomplete)throw Error('Enter an initial value for '+incomplete.id+'.');
      const net=assemble(items,draft,review);
      await submit({...net,name:circuitName.trim()||net.name},review,items);
    }catch(e){
      const bad=items.findIndex(v=>e.message.split(/[^a-zA-Z0-9]+/).includes(v.id));
      const pos=issues.findIndex(issue=>issue.index===bad);
      if(pos>=0)jump(pos);
      else if(bad>=0)highlight({index:bad});
      setError(e.message);
    }finally{setBusy(false)}
  }
  const labels=pinLabels(items,index,layer,w,h,radius);
  return <div className="review-body" onKeyDown={e=>{
    if(e.key==='Escape' && connecting){e.preventDefault();choose(index)}
  }}>
    <header><ScanLine className="review-mark" size={22}/><div><h2>Review circuit</h2><small>{items.length} components · {groups.length} electrical nets</small></div>
      <button disabled={busy||history.length<2} onClick={()=>{setHistory(history.slice(0,-1));choose(Math.max(0,index))}}><Undo2 size={15}/> Undo</button>
      <button onClick={()=>{choose(index);close()}} aria-label="Close review"><X size={18}/></button></header>
    {(error||activeIssue) && <div className={'issue-bar '+(error||activeIssue?.priority<2?'blocking':'')} role={error?'alert':'status'}>
      <strong>{error?'Cannot save':activeIssue.priority<2?'Fix first':'Check'}</strong>
      <span>{error||activeIssue.message}</span>
      {activeIssue && <div className="issue-actions"><button onClick={()=>jump(issueIndex-1)} aria-label="Previous issue">‹</button>
        <button onClick={()=>jump(issueIndex)}>{Math.min(issueIndex+1,issues.length)} / {issues.length} · Locate</button>
        <button onClick={()=>jump(issueIndex+1)} aria-label="Next issue">›</button></div>}
    </div>}
    {crossing?.separate && !mode && <div className="issue-bar junction-choice">
      <strong>Wire crossing</strong><span>{crossing.decision==='join'?'Joined at this point':'Passing through separately'}</span>
      <button disabled={busy} onClick={()=>resolve('join')}>Connected</button>
      <button disabled={busy} onClick={()=>resolve('pass_through')}>Not connected</button>
      <button aria-label="Close crossing options" onClick={()=>selectCrossing(null)}>×</button>
    </div>}
    <div className="review-grid" inert={busy}><section>
      <div className="review-tools">
        <select aria-label="Diagram layer" value={layer} onChange={e=>{choose(index);setLayer(e.target.value)}}><option value="trace">Detected wires</option><option value="nets">Edited connections</option><option value="source">Original image</option></select>
        <div className="review-zoom"><ZoomIn size={15}/><input aria-label="Zoom" type="range" min="1" max="3" step=".25" value={zoom} onChange={e=>setZoom(+e.target.value)}/><output>{Math.round(zoom*100)}%</output></div>
        <button aria-pressed={connecting} onClick={()=>{
          setError('');setLayer('nets');setMode(connecting?'':{tool:'connect'});
        }}><Cable size={16}/> Connect pins</button>
        <button aria-pressed={mode==='add'} onClick={()=>setMode(mode==='add'?'':'add')}><Plus size={15}/> Component</button>
      </div>
      <div className="review-canvas" ref={canvas}><svg style={{width:zoom*100+'%',cursor:mode?'crosshair':'default'}} viewBox={'0 0 '+w+' '+h} onClick={place}>
        <image href={source} width={w} height={h}/>
        {layer==='trace' && review.paths.map((p,i)=><polyline key={i} points={p.points.join(' ')} stroke={color(p.group)} strokeWidth={radius*.6} opacity=".76" fill="none"/>)}
        {branches?.lines.map((line,i)=>
          <polyline key={i} data-wire={line.terminals} points={line.points.join(' ')}
            stroke={color(line.group)} strokeWidth={radius*.48} strokeLinejoin="round"
            strokeDasharray={radius} fill="none" pointerEvents="none"/>)}
        {branches?.dots.map((dot,i)=>
          <circle key={i} cx={dot.x} cy={dot.y} r={radius*.62} fill={color(dot.group)}
            stroke="white" strokeWidth={radius*.14} pointerEvents="none"/>)}
        {layer!=='source' && review.crossings.map((a,i)=>
          <g key={i} transform={'translate('+a.point.join(' ')+')'} className="junction-marker"
             onClick={e=>{if(!mode){e.stopPropagation();const pos=issues.findIndex(q=>q.crossing===i);
               if(pos>=0)jump(pos);
               else{
                 highlight({point:a.point,crossing:i});
                 setCrossingInfo(a.decision==='join'?'Detected junction. Wires join here.':'Detected crossing. Wires pass through separately.');
               }}}}>
            <title>{a.inferred_gap?'Inferred wire gap':a.decision==='join'?'Joined crossing':'Separate crossing'}</title>
            {a.resolved && a.decision==='pass_through'?<WireBridge crossing={a} paths={review.paths} radius={radius} color={color}/>:
            a.resolved?<circle r={radius} fill="#087968" stroke="#087968" strokeWidth={radius*.36}/>:a.inferred_gap?<rect x={-radius*1.35} y={-radius*1.35} width={radius*2.7} height={radius*2.7} transform="rotate(45)" stroke="#663ab4" strokeWidth={radius*.4} fill="#c8b2ff55"/>:
            <circle r={2*radius} fill="#fbbf2444" stroke={a.uncertain===false?'#bf761d':'#c35d00'} strokeWidth={radius*.35}/>}
          </g>)}
        {focus && layer!=='source' && <circle cx={focus[0]} cy={focus[1]} r={radius*3.4} stroke="#c43124" strokeWidth={radius*.35} strokeDasharray={radius} fill="none" pointerEvents="none"/>}
        {layer!=='source' && items.map((v,i)=>{
          const [x,y]=v.polygon[0],active=i===index;
          return <g key={v.id} style={{cursor:mode?'crosshair':'pointer'}} onClick={()=>{if(!mode)choose(i)}}>
            <polygon points={v.polygon.join(' ')} fill={active?'#13ac8550':'#ffffff08'} stroke={active?'#005941':v.warning?'#c45c10':'#52887e'} strokeWidth={radius*(active?.55:.22)}/>
            <text x={x} y={Math.max(radius*2,y-radius)} fontSize={2.1*radius} fontWeight="700" stroke="white" strokeWidth={radius*.55} paintOrder="stroke" fill="#123c37">{v.id}</text>
            {v.contacts.map((p,j)=><g key={j}><circle cx={p.point[0]} cy={p.point[1]} r={radius} fill={color(p.group)} stroke="white" strokeWidth={radius*.22}/>
              <title>{endpoint(v,p)}</title>
              {(active || layer==='nets') && <text pointerEvents="none" textAnchor="middle"
                {...labels.get(p)}
                fontSize={1.85*radius} fontWeight="700" stroke="white" strokeWidth={radius*.65} paintOrder="stroke" fill={color(p.group)}>
                {p.role||'?'} N{p.group+1}</text>}</g>)}
          </g>
        })}
        {preview && <line pointerEvents="none" x1={mode.first.point[0]} y1={mode.first.point[1]}
          x2={hover.pin.point[0]} y2={hover.pin.point[1]} stroke="#dc6410" strokeWidth={radius*.55} strokeDasharray={radius}/>}
        {connecting && items.map((v,i)=>v.contacts.map((p,j)=>{
          const picked=p.uid===mode.first?.uid;
          return <g key={p.uid} className="pin-target" role="button" tabIndex={0}
            aria-label={'Connect '+v.id+'.'+(p.role||j+1)} aria-pressed={picked}
            transform={'translate('+p.point.join(' ')+')'}
            onMouseEnter={()=>setHover({pin:p,label:endpoint(v,p)})} onMouseLeave={()=>setHover(null)}
            onFocus={()=>setHover({pin:p,label:endpoint(v,p)})} onBlur={()=>setHover(null)}
            onClick={()=>pickPin(v,p,i)} onKeyDown={e=>{
              if(e.key==='Enter'||e.key===' '){e.preventDefault();pickPin(v,p,i)}
            }}>
            <circle r={radius*1.8} fill="transparent"/>
            <circle className="pin-ring" r={radius*1.3} strokeWidth={radius*.32} fill="none"/>
          </g>
        }))}
      </svg></div>
      <p aria-live="polite">{connecting?<span className="wire-hint">
        {preview?mode.label+' to '+hover.label+(hover.pin.group===mode.first.group?' (already connected)':' - click to join both nodes'):mode.first?mode.label+' selected. Choose a second pin to join both nodes.':'Select the first pin on the diagram.'}
        <button onClick={()=>choose(index)}>Cancel</button>
      </span>:mode?<button onClick={()=>setMode('')}>Click the image to place {mode==='add'?'a component':'the pin'} · Cancel</button>:crossingInfo||<span className="review-key">
        <span>Crossing</span><span>Inferred gap</span><span>Joined branch</span><span>Edited connection</span>
      </span>}</p>
    </section>
    <div className="review-inspector" ref={inspector}>{c?<><label className="review-selection"><span><SlidersHorizontal size={15}/> Selected component</span><select aria-label="Selected component" value={index} onChange={e=>choose(+e.target.value)}>{items.map((v,i)=><option key={v.id} value={i}>{v.warning?'⚠ ':''}{v.id} · {v.label}</option>)}</select></label>
      <small>{c.score!=null?Math.round(c.score*100)+'% confidence · ':''}{c.direction && (c.poseChecked?'Applied ':'Detected ')+c.direction} {c.mirror}</small>
      <OrientationCheck key={c.id+s.k} item={c} source={source} change={change}/>
      <label>Simulator component<select value={s.k} onChange={e=>replace(e.target.value)}><option disabled value="">Choose type</option>{options.map(k=><option key={k} value={k}>{name(k)}</option>)}</select></label>
      {s.k && s.k!=='J' && <>
      {!['G','AM','VM'].includes(s.k) && <InitialValue key={c.id+s.k} symbol={s} change={symbol}/>}
      {s.k==='V' && <><label>Drive<select value={s.drive||'step'} onChange={e=>symbol({drive:e.target.value})}>{['step','sine','square','trigger'].map(d=><option key={d}>{d}</option>)}</select></label>
        <label>Amplitude (V)<input type="number" step="any" value={s.value} onChange={e=>symbol({value:+e.target.value})}/></label>
        {s.drive && s.drive!=='step' && <label>Frequency (Hz)<input type="number" value={s.frequency??100} onChange={e=>symbol({frequency:+e.target.value})}/></label>}</>}
      {c.valueLabel && <small>Nearby value · {c.valueLabel.text}</small>}
      <label>Simulator orientation<select value={s.rotation} onChange={e=>symbol({rotation:+e.target.value})}>{[0,90,180,270].map(a=><option key={a} value={a}>{a}°</option>)}</select></label>
      {roles(s.k).length>1 && <button onClick={flip}>{roles(s.k).length===3?(s.mirrored?'Unmirror symbol':'Mirror symbol'):'Reverse terminals'}</button>}</>}
      <h3><Cable size={17}/> Pins & wiring</h3>
      <small>Each N number marks a node. Change the node to move one pin, or connect two pins to join their nodes.</small>
      <button onClick={()=>{choose(index);setLayer('nets')}}>Show all node labels</button>
      {c.contacts.map((p,i)=><div className="pin-card" key={i} style={{'--node-color':color(p.group)}}>
        <strong><i aria-hidden="true"/>{endpoint(c,p)}</strong>
        <small>{members(p.group,p)?'Connected to '+members(p.group,p):'No other pins'}</small>
        <div className="pin-row">
          <label>Terminal<select aria-label={'Pin '+(i+1)+' terminal'} value={p.role} onChange={e=>contact(i,{role:e.target.value})}><option value="">?</option>{roles(s.k).map(r=><option key={r}>{r}</option>)}</select></label>
          <label>Node<select aria-label={'Pin '+(i+1)+' net'} value={p.group} onChange={e=>{
            const group=Number(e.target.value);
            contact(i,{group});setLayer('nets');
            setCrossingInfo(endpoint(c,p)+' moved to N'+(group+1)+' - '+(members(group)||'disconnected'));
          }}>{groups.map(g=><option key={g} value={g}>N{g+1}</option>)}<option value={fresh}>New</option></select></label>
          <button onClick={()=>{setLayer('nets');setMode(String(i))}}>Move</button>
          <button aria-label={'Remove pin '+(i+1)} onClick={()=>change({contacts:c.contacts.filter((_,j)=>i!==j)})}><X size={14}/></button>
        </div>
        <button className="pin-connect" onClick={()=>pickPin(c,p,index)}><Cable size={15}/>{connecting && mode.first?.uid===p.uid?'Deselect':connecting && mode.first?'Join to '+mode.label:'Connect from '+terminal(c,p)}</button>
      </div>)}
      <button onClick={()=>setMode('pin')}><Plus size={14}/> Add pin</button>
      <button className="remove-symbol" onClick={()=>commit(items.filter((_,i)=>i!==index))}><Trash2 size={14}/> Remove {c.id}</button>
    </>:<p>Use + Component to add a missing symbol.</p>}
    <label>Circuit name<input maxLength={100} value={circuitName} onChange={e=>rename(e.target.value)}/></label></div></div>
    <footer><span>{lesson?'A successful simulation saves the whole experiment draft. Publish to share changes.':'Only a successful simulation is saved.'}</span><button className="primary" disabled={busy||connecting} onClick={finish}><Check size={16}/>{busy?'Simulating…':'Submit and save'}</button></footer>
  </div>
}
