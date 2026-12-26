import ImageQueue from './ImageQueue';
import {SavedCircuits} from './SavedCircuits';
import React,{useState,useEffect,useRef} from 'react';
import {createRoot} from 'react-dom/client';
import {Activity,ChevronDown,Cpu,FileText,FolderOpen,Upload,ArrowLeft,Menu,X,ArrowUpRight,Layers,LoaderCircle} from 'lucide-react';
import Lesson,{Figures} from './Lesson';
import {Notice} from './Simulation';
import {Sparkles,Pencil,Trash2,ChevronLeft,ChevronRight} from 'lucide-react';
import './style.css';
import Portal from './Portal';
import './image-lab.css';

function entryTitle(exp,i,entries){
  const circuit=exp.figures.find(f=>f.kind==='circuit');
  const number=entries?entries.slice(0,i+1).filter(e=>e.figures.some(f=>f.kind==='circuit')).length:i+1;
  return exp.display_name || (circuit?'Diagram '+number+' · ':'')+(exp.lesson?.title||exp.diagram_caption||exp.title||'Experiment');
}
function librarySections(data){
  return {titles:data.experiments.map(entryTitle),sourceSections:data.experiments.map(e=>!!e.source_section)};
}

function ManualPages({job,exp}){
  const [page,setPage]=useState(exp.pages[0]);
  const [failed,setFailed]=useState(false);
  const src='/api/jobs/'+encodeURIComponent(job)+'/pages/'+page;
  return <section className="card manual-pages">
    <div className="cardhead"><h2>Original manual</h2>
      <label>Page <select value={page} onChange={e=>{setFailed(false);setPage(+e.target.value)}}>
        {exp.pages.map(n=><option key={n}>{n}</option>)}
      </select></label>
    </div>
    {failed?<div className="written-content">{exp.text}</div>:<img key={page} src={src} alt={'Manual page '+page} onError={()=>setFailed(true)}/>}
  </section>
}

function LessonControls({job,index,current,picker,provider,apply}){
  const [busy,setBusy]=useState(''),[error,setError]=useState('');
  const [draft,setDraft]=useState(null);
  const entries=current.experiments,exp=entries[index];
  const circuit=exp.figures.find(f=>f.kind==='circuit');
  useEffect(()=>{document.querySelector('.diagram-strip [aria-current]')?.scrollIntoView({block:'nearest',inline:'nearest'})},[index]);
  async function run(action){
    if(action==='generate' && exp.lesson_provider==='manual' && !confirm('Replace your written lesson with a generated lesson?'))return;
    if(action!=='generate' && !confirm(action==='all'?'Delete all lessons, including written lessons, under this PDF? The PDF, diagrams and saved circuits will stay.':'Delete this lesson? The diagram and saved circuit will stay.'))return;
    setBusy(action);setError('');
    try{
      const path='/jobs/'+encodeURIComponent(job)+'/lessons'+(action==='all'?'':'/'+index);
      const generate=action==='generate';
      const data=await request(path+'?revision='+(current.lesson_revision||0)+(generate?'&provider='+provider:''),{method:generate?'POST':'DELETE'});
      apply(data);
    }catch(e){setError(e.message)}finally{setBusy('')}
  }
  async function attach(e){
    const file=e.target.files[0];
    if(!file)return;
    e.target.value='';
    const body=new FormData();
    body.append('file',file);
    const route=getHash();
    setBusy('attach');setError('');
    try{
      const path='/jobs/'+encodeURIComponent(job)+'/experiments/'+index+'/diagrams?revision='+(current.lesson_revision||0);
      const data=await request(path,{method:'POST',body});
      apply(data);
      if(getHash()===route)location.hash='pdf/'+job+'/'+(data.experiments.length-1);
    }catch(e){setError(e.message)}finally{setBusy('')}
  }
  async function saveWritten(e){
    e.preventDefault();
    setBusy('save');setError('');
    try{
      const path='/jobs/'+encodeURIComponent(job)+'/lessons/'+index+'?revision='+(current.lesson_revision||0);
      apply(await request(path,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(draft)}));
      setDraft(null);
    }catch(e){setError(e.message)}finally{setBusy('')}
  }
  return <section className="lesson-controls">
    <div className="diagram-nav"><div><small>{circuit?'CIRCUIT DIAGRAM':'PDF SECTION'} {index+1} OF {entries.length}{circuit?'  ·  PAGE '+circuit.page:''}</small>
      <h3>{exp.display_name || circuit?.caption || exp.title}</h3></div>
      {entries.length>1 && <div className="diagram-steps">{index>0 && <a aria-label="Previous diagram" href={'#pdf/'+job+'/'+(index-1)}><ChevronLeft/></a>}{index+1<entries.length && <a aria-label="Next diagram" href={'#pdf/'+job+'/'+(index+1)}><ChevronRight/></a>}</div>}
    </div>
    {entries.length>1 && <div className="diagram-strip">{entries.map((item,i)=>{
      const f=item.figures.find(x=>x.kind==='circuit')||item.figures[0];
      return <a key={i} aria-current={i===index?'page':undefined} href={'#pdf/'+job+'/'+i}>
        {f && <img src={'/api'+f.image_url} alt="" loading="lazy"/>}
        <span>{i+1} · {item.lesson?'Lesson ready':'No lesson'}</span></a>
    })}</div>}
    {exp.source_section && !draft && <div className="source-help">
      <p>No circuit was detected in the PDF. Read the original pages below, write a lesson, or add a drawing to trace as a separate diagram.</p>
      <label className="secondary">{busy==='attach'?'Tracing image...':'Add circuit image'}
        <input aria-label="Add circuit image" type="file" disabled={!!busy} accept="image/png,image/jpeg" onChange={attach}/>
      </label>
    </div>}
    {draft?<form className="written-editor" onSubmit={saveWritten}>
      <label>Lesson title<input required maxLength={160} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
      <label>Lesson content<textarea required maxLength={100000} rows={12} placeholder="Describe the aim, theory, procedure, observations and conclusion." value={draft.content} onChange={e=>setDraft({...draft,content:e.target.value})}/></label>
      <div className="lesson-tools"><button disabled={!!busy || !draft.title.trim() || !draft.content.trim()} className="primary">Save lesson</button>
      <button type="button" disabled={!!busy} className="secondary" onClick={()=>setDraft(null)}>Cancel</button></div>
    </form>:<div className="lesson-tools">
      {(!exp.lesson || exp.lesson_provider==='manual') && <button disabled={!!busy} className="secondary" onClick={()=>setDraft({title:exp.lesson?.title||exp.display_name||circuit?.caption||exp.title,content:exp.lesson?.content||''})}><Pencil size={15}/>{exp.lesson?'Edit lesson':'Write lesson'}</button>}
      {picker}
      <button disabled={!!busy} className="primary" onClick={()=>run('generate')}><Sparkles size={16}/>{busy==='generate'?'Generating…':exp.lesson?'Regenerate lesson':'Generate lesson'}</button>
      {exp.lesson && <button disabled={!!busy} className="danger-link" onClick={()=>run('one')}><Trash2 size={15}/> Delete lesson</button>}
      {entries.length>1 && entries.some(e=>e.lesson) && <button disabled={!!busy} className="danger-link" onClick={()=>run('all')}>Delete all PDF lessons</button>}
    </div>}
    {error && <Notice>{error}</Notice>}
  </section>
}


const getHash=()=>location.hash.slice(1) || 'pdf';
const cleanName=name=>name.trim().replace(/\.pdf$/i,'').trim() || 'Untitled experiment';

async function request(path,options){
  const response=await fetch('/api'+path,options);
  let data;try{data=await response.json()}catch{throw Error('The lab backend is unavailable. Check the connection and try again.')}
  if(!response.ok)throw Object.assign(Error(typeof data.detail==='string'?data.detail:data.error || 'The request failed. Please try again.'),{status:response.status});
  return data;
}
function Blueprint(){
  const wire='M30 76V36H68l5 -10 10 20 10 -20 10 20 10 -20 10 20 5 -10H178V75M178 85V124H30V90';
  const wave='M258 80c13 0 13 -34 26 -34s13 68 26 68 13 -68 26 -68 13 68 26 68 13 -34 26 -34';
  return <svg className="blueprint" viewBox="0 0 416 160" aria-hidden="true">
    <defs>
      <pattern id="lab-dots" width="12" height="12" patternUnits="userSpaceOnUse">
        <circle cx="3" cy="3" r="1" fill="#ded6ff" opacity=".25"/>
      </pattern>
      <pattern id="lab-grid" width="18" height="18" patternUnits="userSpaceOnUse">
        <path d="M18 0H0V18" fill="none" stroke="#bda5ff" opacity=".24"/>
      </pattern>
    </defs>
    <rect width="416" height="160" fill="url(#lab-dots)"/>
    <g fill="none" stroke="#c7b7ff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d={wire}/>
      <path d="M14 76H46M22 90H38M161 75H195M161 85H195"/>
      <path d="M178 36H202Q210 36 210 44V72Q210 80 218 80H238" strokeDasharray="3 6"/>
      <path d={wire} pathLength="100" className="wire-light"/>
      <circle cx="178" cy="36" r="4" fill="#ffd68d" stroke="none"/>
      <circle cx="178" cy="36" r="8" stroke="#ffd68d" className="node-light"/>
      <rect x="238" y="18" width="168" height="124" rx="14" fill="#120f29" stroke="#baa1ff" strokeWidth="1.5"/>
      <rect x="248" y="28" width="148" height="104" rx="7" fill="url(#lab-grid)"/>
      <path d="M248 80H396" strokeWidth="1" opacity=".4"/>
      <path d={wave} stroke="#ffc977"/>
      <path d={wave} pathLength="100" className="wave-light"/>
    </g>
  </svg>
}
function UploadBox({mode,onFile,busy,children}){
  const input=useRef(null),[drag,setDrag]=useState(false);
  const pdf=mode==='pdf', accept=pdf?'.pdf':'image/png,image/jpeg';
  return <section className="uploadcard"><div className="cardhead"><h2>{pdf?'Upload a lab manual':'Upload circuit images'}</h2><span className="filetype">{pdf?'PDF':'PNG / JPEG'}</span></div>
    {children}<div className={'drop '+(drag?'drag':'')} onDragOver={e=>{e.preventDefault();setDrag(true)}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);if(!busy && e.dataTransfer.files[0])onFile(pdf?e.dataTransfer.files[0]:Array.from(e.dataTransfer.files))}}>
    <div className="uploadicon"><Upload size={24}/></div><h3>{pdf?'Drop your PDF here':'Drop your circuit images here'}</h3><p>{pdf?'Use a lab manual with selectable text and circuit diagrams.':'Select one or more images. Each circuit is traced in order.'}</p>
    <button className="primary" disabled={busy} onClick={()=>input.current.click()}>{busy?<LoaderCircle className="spin" size={16}/>:<FolderOpen size={16}/>} {busy?'Processing…':pdf?'Choose PDF':'Choose images'}</button>
    <input ref={input} type="file" hidden multiple={!pdf} accept={accept} aria-label={pdf?'Upload PDF':'Upload circuit image'} onChange={e=>{if(e.target.files[0])onFile(pdf?e.target.files[0]:Array.from(e.target.files));e.target.value=''}}/></div></section>
}
function Hero(){
  return <section className="hero">
    <div>
      <div className="lab-signature"><i className="brand-mark"><img src="/smart-learning.png" alt=""/></i>Smart Learning</div>
      <h1>Circuit image lab</h1>
      <p>Trace a schematic and explore its component values.</p>
    </div>
    <Blueprint/>
  </section>
}
const STAGES={upload:'Preparing upload',extracting:'Reading the lab manual',tracing:'Tracing circuit diagrams',generating_lessons:'Writing experiment lessons',complete:'Complete'};
function App({manuals,refresh,role}){
  const [provider,setProvider]=useState(()=>localStorage.getItem('lab.provider')==='groq'?'groq':'gemini');
  const [needle,filterManuals]=useState("");
  const [hideList,setHideList]=useState(false);
  const [manual,setManual]=useState(false);
  const picker=<label className="provider">Lesson model <select value={provider} onChange={e=>{setProvider(e.target.value);localStorage.setItem('lab.provider',e.target.value)}}><option value="gemini">Gemini</option><option value="groq">Groq</option></select></label>;
  const [route,setRoute]=useState(getHash),[library,setLibrary]=useState(()=>manuals.map(m=>({...m,titles:[]}))),[menu,setMenu]=useState(false),[collapsed,setCollapsed]=useState({});
  const [result,setResult]=useState(null),[status,setStatus]=useState(null),[failure,setFailure]=useState(''),[retry,setRetry]=useState(0);
  const [pdfBusy,setPdfBusy]=useState(false),[pdfError,setPdfError]=useState('');
  const [launch,setLaunch]=useState(()=>{try{return JSON.parse(sessionStorage.getItem('lab.launch.v2'))}catch{return null}});
  const baseRoute=route.replace(/\/interact$/,'');
  const [rawMode,rawId,rawIndex]=baseRoute.split('/');
  const mode=rawMode==='simulator'?'simulator':rawMode==='image'?'image':'pdf';
  const index=mode==='pdf'?(Number(rawIndex)||0):0;
  const image=mode==='image';
  const sim=mode==='simulator' || route.endsWith('/interact');
  const job=mode==='pdf'?rawId:null,doc=library.find(x=>x.id===job), current=result?.job_id===job?result:null;
  const showSim=mode==='simulator' || (sim && !!launch);
  function navigate(to){location.hash=to;setMenu(false)}
  useEffect(()=>{const update=()=>{setRoute(getHash());setMenu(false)};window.addEventListener('hashchange',update);return()=>window.removeEventListener('hashchange',update)},[]);
  useEffect(()=>{if(!menu)return;const onKey=e=>{if(e.key==='Escape')setMenu(false)};window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey)},[menu]);
  useEffect(()=>{
    setFailure('');setStatus(null);setResult(null);if(!job)return;
    const controller=new AbortController();let timer;
    async function poll(){
      try{
        const options={signal:controller.signal};
        const state=await request('/jobs/'+encodeURIComponent(job),options);if(controller.signal.aborted)return;
        setStatus(state);
        if(state.status==='failed'){
          const partial=await request('/jobs/'+encodeURIComponent(job)+'/figures',options).catch(()=>null);
          if(controller.signal.aborted)return;
          if(partial){
            setResult(partial);
            setLibrary(prev=>prev.map(x=>x.id===job?{...x,...librarySections(partial)}:x));
          }
          throw Error(state.error?.includes('HTTP 429')?'Provider rate limit reached. '+(state.error.split('Retry in ')[1]?'Retry in '+state.error.split('Retry in ')[1]:'Wait for quota to reset, then retry.'):state.error || 'Processing failed.');
        }
        if(state.status!=='succeeded'){timer=setTimeout(poll,1500);return}
        const data=await request('/jobs/'+encodeURIComponent(job)+'/result',options);if(controller.signal.aborted)return;
        setResult(data);setLibrary(prev=>prev.map(x=>x.id===job?{...x,...librarySections(data)}:x));
      }catch(e){if(!controller.signal.aborted)setFailure(e.message)}
    }
    poll();return()=>{controller.abort();clearTimeout(timer)};
  },[job,retry]);
  function applyLessons(data){
    setResult(prev=>prev?.job_id===data.job_id?data:prev);
    setLibrary(prev=>prev.map(x=>x.id===data.job_id?{...x,...librarySections(data)}:x));
  }
  async function retryJob(){
    try{
      if(status?.status==='failed'){
        setResult(null);setFailure('');
        await request('/jobs/'+encodeURIComponent(job)+'/retry?provider='+(status.provider==='none'?'none':provider),{method:'POST'});
      }
      setRetry(n=>n+1);
    }catch(e){setFailure(e.message)}
  }
  async function upload(file){
    if(!/\.pdf$/i.test(file.name)){setPdfError('Choose a PDF file.');return}
    setPdfError('');setPdfBusy(true);
    const body=new FormData();body.append('file',file);
    try{
      const data=await request('/jobs?provider='+(manual?'none':provider),{method:'POST',body});
      refresh();setLibrary(prev=>[{id:data.job_id,name:cleanName(file.name),titles:[]},...prev]);
      navigate('pdf/'+data.job_id+'/0');
    }catch(e){setPdfError(e.message)}finally{setPdfBusy(false)}
  }
  function renameManual(entry){
    const name=prompt('Manual name',entry.name);
    if(name?.trim())request('/school/manuals/'+entry.id,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:cleanName(name)})}).then(refresh).catch(e=>alert(e.message));
    if(name?.trim())setLibrary(prev=>prev.map(x=>x.id===entry.id?{...x,name:cleanName(name)}:x));
  }
  async function removeManual(entry){
    if(!confirm('Delete "'+entry.name+'" with its PDF, all experiments and generated lessons? Saved circuits will stay.'))return;
    try{
      await request('/jobs/'+encodeURIComponent(entry.id),{method:'DELETE'});
    }catch(e){if(e.status!==404){alert(e.message);return}}
    refresh();setLibrary(prev=>prev.filter(x=>x.id!==entry.id));
    if(getHash().split('/')[1]===entry.id)navigate('pdf');
  }
  async function removeDiagram(entry,i){
    try{
      const path='/jobs/'+encodeURIComponent(entry.id);
      const source=entry.id===job && current?current:await request(path+'/result');
      const item=source.experiments?.[i];
      if(!item || entryTitle(item,i,source.experiments)!==entry.titles[i]){
        if(source.experiments)applyLessons(source);
        alert('The diagram list changed. Check the updated list and try again.');
        return;
      }
      if(item.source_section){alert('Keep the original manual section to read pages and add diagrams. Use Delete lesson to clear its lesson.');return}
      if(!confirm('Remove "'+entry.titles[i]+'" and its lesson from '+entry.name+'? The manual, other lessons and saved circuits will stay.'))return;
      const data=await request(path+'/experiments/'+i+'?revision='+(source.lesson_revision||0),{method:'DELETE'});
      applyLessons(data);
      const [,active,pos]=getHash().split('/');
      if(active===entry.id){
        const next=Number(pos)||0;
        navigate('pdf/'+active+'/'+Math.max(0,Math.min(next-(i<next?1:0),data.experiments.length-1)));
      }
    }catch(e){alert(e.message)}
  }
  async function editExperiment(remove){
    const exp=current.experiments[index];
    const title=exp.display_name||exp.lesson?.title||exp.diagram_caption||exp.title;
    if(remove && current.experiments.length===1 && !exp.figures.some(f=>f.kind==='circuit'))return removeManual(doc||{id:job,name:title});
    if(remove && exp.figures.some(f=>f.kind==="circuit"))return removeDiagram(doc||{id:job,name:title,...librarySections(current)},index);
    const params=new URLSearchParams({revision:current.lesson_revision||0});
    if(remove){
      if(!confirm('Delete "'+title+'" and its lesson from this manual? Other experiments and saved circuits will stay.'))return;
    }else{
      const name=prompt('Experiment name',title);
      if(!name?.trim())return;
      params.set('name',cleanName(name));
    }
    try{
      const data=await request('/jobs/'+job+'/experiments/'+index+'?'+params,{method:remove?'DELETE':'PATCH'});
      applyLessons(data);
      if(remove && getHash()===route)navigate('pdf/'+job+'/'+Math.min(index,data.experiments.length-1));
    }catch(e){alert(e.message)}
  }
  function interact(net,record){
    const entry={lesson:JSON.stringify(net),id:record?.id||crypto.randomUUID(),revision:String(record?.revision||0)};
    setLaunch(entry);try{sessionStorage.setItem('lab.launch.v2',JSON.stringify(entry))}catch{}
    navigate(route.replace(/\/interact$/,'')+'/interact');
  }
  const filtered=library.filter(m=>m.name.toLowerCase().includes(needle.trim().toLowerCase()));
  const returnTo=route.replace(/\/interact$/,'');
  return <div className={'tools-area '+(image?'only-image':job?'manual-detail'+(hideList?' list-hidden':''):'library-home')}>
    {!image && !!job && !showSim && <button className="secondary manual-toggle" onClick={()=>setMenu(!menu)}>Manuals</button>}
    {!image && !!job && !showSim && <button className="list-switch" aria-expanded={!hideList} onClick={()=>setHideList(!hideList)}><Layers size={16}/>{hideList?'Show experiments':'Hide experiments'}</button>}
    <div className="shell" hidden={showSim}>{!image&&!!job&&<aside hidden={image} className={menu?'open':''}><h2><Layers size={17}/>Experiments</h2>
    <input type="search" className="filter-field" placeholder="Search manuals" aria-label="Search manuals" value={needle} onChange={e=>filterManuals(e.target.value)}/>
    {library.length===0?<p className="muted sideempty">Your uploaded manuals will appear here.</p>:filtered.map(entry=><div className="group" key={entry.id}><div className="manual-row"><button className="pdfgroup" aria-expanded={!collapsed[entry.id]} onClick={()=>{if(!entry.titles.length){navigate('pdf/'+entry.id+'/0');return}setCollapsed(prev=>({...prev,[entry.id]:!prev[entry.id]}))}}><FileText size={16}/><span title={entry.name}>{entry.name}</span><ChevronDown size={14} className={'chev'+(collapsed[entry.id]?' collapsed':'')}/></button>
      <button title="Rename manual" aria-label={'Rename '+entry.name} onClick={()=>renameManual(entry)}><Pencil size={15}/></button>
      <button title="Delete manual" aria-label={'Delete '+entry.name} onClick={()=>removeManual(entry)}><Trash2 size={15}/></button></div>
    {!collapsed[entry.id] && entry.titles.map((t,i)=><div className="diagram-entry" key={i}><a className={'child '+(entry.id===job && i===index?'selected':'')} href={'#pdf/'+entry.id+'/'+i}>{t}</a>{!entry.sourceSections?.[i] && <button aria-label={'Delete '+t} title="Delete diagram and lesson" onClick={()=>removeDiagram(entry,i)}><Trash2 size={15}/></button>}</div>)}</div>)}</aside>}
    <main>{!image && job?<div className="view-enter" key={'lesson-shell:'+job+':'+(current?.experiments.length??0)}><a className="back" href="#pdf"><ArrowLeft size={15}/> Lab workspace</a>
    {current?.experiments[index] && !failure && <div className="experiment-actions"><a className="primary" href={"#import/"+job+"/"+index}>Add to course</a><strong>{doc?.name}</strong>
      <button className="secondary" onClick={()=>editExperiment(false)}><Pencil size={15}/>Rename experiment</button>
      {!current.experiments[index].source_section && <button className="danger-link" onClick={()=>editExperiment(true)}><Trash2 size={15}/>Delete experiment</button>}
    </div>}
    {current?.experiments[index] && !failure && <LessonControls key={'controls:'+job+':'+index} {...{job,index,current,picker,provider}} apply={applyLessons}/>}
    {failure?<><section className="card"><h2>{current?'Lesson unavailable · Review the source figures':'Couldn’t open this experiment'}</h2><Notice>{failure}</Notice>{status?.provider!=='none' && picker}<button className="secondary" onClick={retryJob}>{status?.status==='failed'?'Retry processing':'Check again'}</button></section>
    {current?.experiments[index] && <Figures key={job+':'+index} experiment={current.experiments[index]} onLaunch={interact}/>}</>:current?.experiments[index]?<Lesson key={job+':'+index} exp={current.experiments[index]} onLaunch={interact}/>:current?<p> {current.experiments.length?<a href={'#pdf/'+job+'/0'}>Open first diagram</a>:current.lesson_revision?'No diagrams remain in this manual.':'No circuit diagrams were detected in this PDF.'}</p>:<section className="card pending" role="status"><LoaderCircle className="spin"/><h2>{STAGES[status?.stage] || 'Opening your manual'}</h2><p>{doc?.name}{status?.total!=null?' · '+status.completed+' of '+status.total:''}</p></section>}
    {current?.experiments[index]?.source_section && !failure && <ManualPages key={job+':'+index} job={job} exp={current.experiments[index]}/>}
    </div>:
    <div className="view-enter" key={'workspace:'+mode}>{image?<><Hero/><ImageQueue {...{UploadBox,request,interact}}/></>:<>
    <div className="library-title"><h1>PDF library</h1><p>Upload a lab manual to create lessons and interactive circuits.</p></div>
    <UploadBox mode="pdf" onFile={upload} busy={pdfBusy}><div className="import-options"><label className="provider">Import lessons <select value={manual?'none':'generate'} onChange={e=>setManual(e.target.value==='none')}><option value="generate">Generate model lessons</option><option value="none">No model lesson</option></select></label>
    {manual?<p>Write lessons yourself after the circuits are extracted.</p>:picker}</div></UploadBox>{pdfError && <Notice>{pdfError}</Notice>}</>}
    {!image && <section className="manual-library">
    <div className="manual-heading"><h2>Lab manuals <span>{library.length}</span></h2>
    <input type="search" placeholder="Search manuals" aria-label="Search manuals" value={needle} onChange={e=>filterManuals(e.target.value)}/></div>
    {!filtered.length?<p>{library.length?'No matching manuals.':'Your uploaded manuals will appear here.'}</p>:filtered.map(x=><div className="manual-item" key={x.id}>
      <a href={'#pdf/'+x.id+'/0'}><FileText size={19}/><strong>{x.name}</strong>
      <small>{x.titles.length?x.titles.length+' experiment'+(x.titles.length===1?'':'s'):x.status==='succeeded'?'Ready':x.status||'Open manual'}</small></a>
      <button title="Rename manual" aria-label={'Rename '+x.name} onClick={()=>renameManual(x)}><Pencil size={16}/></button>
      <button title="Delete manual" aria-label={'Delete '+x.name} onClick={()=>removeManual(x)}><Trash2 size={16}/></button></div>)}</section>}
    <SavedCircuits onLaunch={interact}/></div>}</main></div>
    {showSim && <section className="simpage view-enter" key={mode==='simulator'?'standalone':'interact:'+returnTo}><button className="back" onClick={()=>navigate(mode==='simulator'?'home':returnTo)}><ArrowLeft size={16}/>{mode==='simulator'?'Back to lab workspace':'Return to '+(image?'circuit preview':'experiment')}</button><iframe allowFullScreen data-role={role} title="Interactive circuit simulator" src={mode==='simulator'?'/simulator/index.html':'/simulator/index.html#'+new URLSearchParams(launch)}/></section>}</div>
}
createRoot(document.getElementById('root')).render(<Portal Tools={App}/>);
