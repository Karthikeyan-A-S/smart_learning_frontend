import React,{useState,useEffect,useRef,useMemo} from 'react';
import {createRoot} from 'react-dom/client';
import {Activity,BookOpen,ChevronDown,CircuitBoard,Cpu,FileText,FolderOpen,Upload,ArrowLeft,Menu,X,ArrowUpRight,Layers,LoaderCircle} from 'lucide-react';
import Lesson from './Lesson';
import {inspect,Launch,Notice,Values} from './Simulation';
import './style.css';

const KEY='circuit-lab.library.v1';
const getHash=()=>location.hash.slice(1) || 'pdf';
function historyItems(){try{const v=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(v)?v.filter(x=>x.id && x.name):[]}catch{return []}}
async function request(path,options){
  const response=await fetch('/api'+path,options);
  let data;try{data=await response.json()}catch{throw Error('The lab backend is unavailable. Check the connection and try again.')}
  if(!response.ok)throw Error(typeof data.detail==='string'?data.detail:data.error || 'The request failed. Please try again.');
  return data;
}
function Blueprint(){
  return <svg className="blueprint" viewBox="0 0 350 150" aria-hidden="true"><defs><pattern id="dots" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".8" fill="#a4cfb9" opacity=".45"/></pattern></defs><rect width="350" height="150" fill="url(#dots)"/>
    <g fill="none" stroke="#9ee9be" strokeWidth="2.1" strokeLinejoin="round"><path d="M32 76V39H72l4 -8 7 16 7 -16 7 16 7 -16 7 16 4 -8h52v31m0 8v34H32V91"/><path d="M20 76h24m-19 8h14m-7 0v8m120 -22h30m-30 8h30M166 39h36"/><circle cx="166" cy="39" r="3" fill="#a5efbb"/><path opacity=".7" d="M216 99h108M222 105V38"/><path d="M222 93c11 0 11 -40 25 -40s15 40 28 40 16 -40 29 -40 13 19 19 24"/></g></svg>
}
function UploadBox({mode,onFile,busy}){
  const input=useRef(null),[drag,setDrag]=useState(false);
  const pdf=mode==='pdf', accept=pdf?'.pdf':'image/png,image/jpeg';
  return <section className="uploadcard"><div className="cardhead"><h2>{pdf?'Upload a lab manual':'Upload a circuit image'}</h2><span className="filetype">{pdf?'PDF':'PNG / JPEG'}</span></div>
    <div className={'drop '+(drag?'drag':'')} onDragOver={e=>{e.preventDefault();setDrag(true)}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);if(!busy && e.dataTransfer.files[0])onFile(e.dataTransfer.files[0])}}>
    <div className="uploadicon"><Upload size={24}/></div><h3>{pdf?'Drop your PDF here':'Drop your circuit image here'}</h3><p>{pdf?'Use a lab manual with selectable text and circuit diagrams.':'Choose a clear image with visible wires and component labels.'}</p>
    <button className="primary" disabled={busy} onClick={()=>input.current.click()}>{busy?<LoaderCircle className="spin" size={16}/>:<FolderOpen size={16}/>} {busy?'Processing…':pdf?'Choose PDF':'Choose image'}</button>
    <input ref={input} type="file" hidden accept={accept} aria-label={pdf?'Upload PDF':'Upload circuit image'} onChange={e=>{if(e.target.files[0])onFile(e.target.files[0]);e.target.value=''}}/></div></section>
}
function Hero({image}){
  return <section className="hero"><div><div className="heroicon">{image?<CircuitBoard/>:<BookOpen/>}</div><h1>{image?'Circuit image lab':'Experiment workspace'}</h1><p>{image?'Trace a schematic and explore its component values.':'Turn your lab manual into lessons and interactive circuits.'}</p></div><Blueprint/></section>
}
const STAGES={upload:'Preparing upload',extracting:'Reading the lab manual',tracing:'Tracing circuit diagrams',generating_lessons:'Writing experiment lessons',complete:'Complete'};
function App(){
  const [route,setRoute]=useState(getHash),[library,setLibrary]=useState(historyItems),[menu,setMenu]=useState(false),[collapsed,setCollapsed]=useState({});
  const [result,setResult]=useState(null),[status,setStatus]=useState(null),[failure,setFailure]=useState(''),[retry,setRetry]=useState(0);
  const [pdfBusy,setPdfBusy]=useState(false),[imgBusy,setImgBusy]=useState(false),[pdfError,setPdfError]=useState(''),[imgError,setImgError]=useState('');
  const [picture,setPicture]=useState(null),[traced,setTraced]=useState(null),[launch,setLaunch]=useState(()=>{try{return JSON.parse(sessionStorage.getItem('lab.launch'))}catch{return null}});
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
  useEffect(()=>{try{localStorage.setItem(KEY,JSON.stringify(library))}catch{}},[library]);
  useEffect(()=>()=>{if(picture)URL.revokeObjectURL(picture.url)},[picture]);
  useEffect(()=>{
    setFailure('');setStatus(null);setResult(null);if(!job)return;
    const controller=new AbortController();let timer;
    async function poll(){
      try{
        const options={signal:controller.signal};
        const state=await request('/jobs/'+encodeURIComponent(job),options);if(controller.signal.aborted)return;
        setStatus(state);
        if(state.status==='failed')throw Error(state.error || 'Processing failed.');
        if(state.status!=='succeeded'){timer=setTimeout(poll,1500);return}
        const data=await request('/jobs/'+encodeURIComponent(job)+'/result',options);if(controller.signal.aborted)return;
        setResult(data);setLibrary(prev=>prev.map(x=>x.id===job?{...x,titles:data.experiments.map(e=>e.lesson.title)}:x));
      }catch(e){if(!controller.signal.aborted)setFailure(e.message)}
    }
    poll();return()=>{controller.abort();clearTimeout(timer)};
  },[job,retry]);
  async function upload(file){
    const pdf=!image,err=pdf?setPdfError:setImgError,busy=pdf?setPdfBusy:setImgBusy;
    err('');if(!(pdf?/\.pdf$/i:/\.(png|jpe?g)$/i).test(file.name)){err(pdf?'Choose a PDF file.':'Choose a PNG or JPEG file.');return}
    busy(true);const form=new FormData();form.append('file',file);
    if(!pdf){setPicture({name:file.name,url:URL.createObjectURL(file)});setTraced(null)}
    try{
      const data=await request(pdf?'/jobs':'/circuits/netlist',{method:'POST',body:form});
      if(pdf){setLibrary(prev=>[{id:data.job_id,name:file.name,titles:[]},...prev]);navigate('pdf/'+data.job_id+'/0')}
      else setTraced(data);
    }catch(e){err(e.message)}finally{busy(false)}
  }
  function interact(net){
    setLaunch(net);try{sessionStorage.setItem('lab.launch',JSON.stringify(net))}catch{}
    navigate(route.replace(/\/interact$/,'')+'/interact');
  }
  const imgNet=useMemo(()=>inspect(traced),[traced]);
  const returnTo=route.replace(/\/interact$/,'');
  return <><header className="top"><a className="brand" href="#pdf"><span className="brandicon"><Activity size={25}/></span>Circuit<span>Lab</span></a>
    <nav aria-label="Main navigation"><a className={mode==='pdf'?'active':''} href="#pdf"><BookOpen size={17}/>Lab PDF</a><a className={mode==='image'?'active':''} href="#image"><CircuitBoard size={17}/>Circuit Image</a><a className={mode==='simulator'?'active':''} href="#simulator"><Cpu size={17}/>Simulator</a></nav><button className="mobilemenu" hidden={showSim} onClick={()=>setMenu(!menu)} aria-expanded={menu} aria-label="Toggle experiment sidebar">{menu?<X/>:<Menu/>}</button></header>
    <div className="shell" hidden={showSim}><aside className={menu?'open':''}><h2><Layers size={17}/>Experiments</h2>
    {library.length===0?<p className="muted sideempty">Your uploaded manuals will appear here.</p>:library.map(entry=><div className="group" key={entry.id}><button className="pdfgroup" aria-expanded={!collapsed[entry.id]} onClick={()=>{if(!entry.titles.length){navigate('pdf/'+entry.id+'/0');return}setCollapsed(prev=>({...prev,[entry.id]:!prev[entry.id]}))}}><FileText size={16}/><span>{entry.name}</span><ChevronDown size={14} className={'chev'+(collapsed[entry.id]?' collapsed':'')}/></button>
    {!collapsed[entry.id] && entry.titles.map((t,i)=><a key={i} className={'child '+(entry.id===job && i===index?'selected':'')} href={'#pdf/'+entry.id+'/'+i}>{t}</a>)}</div>)}</aside>
    <main>{!image && job?<div className="view-enter" key={'lesson-shell:'+job}><a className="back" href="#pdf"><ArrowLeft size={15}/> Lab workspace</a>
    {failure?<section className="card"><h2>Couldn’t open this experiment</h2><Notice>{failure}</Notice><button className="secondary" onClick={()=>setRetry(n=>n+1)}>Check again</button></section>:current?.experiments[index]?<Lesson key={job+':'+index} exp={current.experiments[index]} onLaunch={interact}/>:current?<p>No experiment is available at this position.</p>:<section className="card pending" role="status"><LoaderCircle className="spin"/><h2>{STAGES[status?.stage] || 'Opening your manual'}</h2><p>{doc?.name}{status?.total!=null?' · '+status.completed+' of '+status.total:''}</p></section>}</div>:
    <div className="view-enter" key={'workspace:'+mode}><Hero image={image}/><UploadBox key={mode} mode={mode} onFile={upload} busy={image?imgBusy:pdfBusy}/>{(image?imgError:pdfError) && <Notice>{image?imgError:pdfError}</Notice>}
    {image && picture && <section className="card preview-card"><div className="cardhead"><h2>Circuit preview</h2>{imgNet.ready && <Launch net={imgNet.ready} onLaunch={interact}/>}</div><p className="muted">{picture.name}</p><div className="figuregrid"><img className="source-img" src={picture.url} alt="Uploaded circuit"/><div>{imgBusy?<p role="status">Tracing connections…</p>:traced && <>{imgNet.reason && <Notice>{imgNet.reason}</Notice>}<Values net={imgNet.ready || imgNet.candidate}/></>}</div></div></section>}
    {!image && <section className="recent"><div className="cardhead"><h2>Recent manuals</h2><span className="count">{library.length}</span></div>{!library.length?<div className="empty"><FileText size={21}/><div><b>No manuals yet</b><p>Your first upload will appear here.</p></div></div>:library.map(x=><a key={x.id} href={'#pdf/'+x.id+'/0'}><FileText size={19}/><div><b>{x.name}</b><small>{x.titles.length?x.titles.length+' experiment'+(x.titles.length===1?'':'s'):'Open processing status'}</small></div><ArrowUpRight size={16}/></a>)}</section>}</div>}</main></div>
    {showSim && <section className="simpage view-enter" key={mode==='simulator'?'standalone':'interact:'+returnTo}><button className="back" onClick={()=>navigate(mode==='simulator'?'pdf':returnTo)}><ArrowLeft size={16}/>{mode==='simulator'?'Back to lab workspace':'Return to '+(image?'circuit preview':'experiment')}</button><iframe title="Interactive circuit simulator" src={mode==='simulator'?'/simulator/index.html':'/simulator/index.html#'+new URLSearchParams({lesson:JSON.stringify(launch)})}/></section>}</>
}
createRoot(document.getElementById('root')).render(<App/>);
