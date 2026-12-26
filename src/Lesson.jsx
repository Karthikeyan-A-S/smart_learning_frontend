import {LessonReview} from './VisualReview';
import {useCircuit} from './SavedCircuits';
import {useState,useMemo} from 'react';
import {BookOpen, Activity} from 'lucide-react';
import {ManualReview,Diagram,Plot,Values,Launch,Notice,inspect} from './Simulation';
import {pdfValues} from './pdfValues';
export function SourceImage({fig}){
  return <figure><img className="source-img" src={'/api'+fig.image_url} alt={fig.caption}/><figcaption>{fig.caption}{fig.page?' - PDF page '+fig.page:''}</figcaption></figure>
}
export function Figures({experiment,onLaunch,readOnly=false,display="all",onCircuitChange=null,lessonReview=null}){
  const circuits=experiment.figures.filter(f=>f.kind==='circuit'),graphs=experiment.figures.filter(f=>f.kind==='graph');
  const [cid,setCid]=useState(circuits.find(f=>f.id===experiment.figure_ref)?.id || circuits[0]?.id);
  const [gid,setGid]=useState(graphs.find(f=>f.id===experiment.figure_ref)?.id || graphs[0]?.id);
  const [choice,choose]=useState(null);
  const c=circuits.find(f=>f.id===cid), g=graphs.find(f=>f.id===gid);
  const circuitId=c?.image_url?.split('/').filter(Boolean).join('-');
  const {saved:record}=useCircuit(circuitId);
  const saved=readOnly?null:record;
  const {ready,reason}=useMemo(()=>inspect(saved?.netlist || (circuits.length===1
    ? pdfValues(c?.netlist,experiment.text,c?.component_labels) : c?.netlist)),[saved,c,circuits.length,experiment.text]);
  // Generic captions do not establish that the PDF axes match the transient probe.
  const match=circuits.length===1 && /voltage|vout/i.test(g?.caption || '') && /\btime\b|\btransient\b/i.test(g?.caption || '');
  const tab=choice || (ready && (!g || match)?'simulation':'pdf');
  if(display==="graph" && !g && !ready)return null;
  return <div className="figuregrid">{display!=="graph" && c && <section className="card"><div className="cardhead"><h3>Circuit diagram</h3>{ready && <Launch net={ready} onLaunch={net=>onLaunch(net,saved||{id:circuitId})}/>}</div>
    {circuits.length>1 && <select aria-label="Circuit figure" value={cid} onChange={e=>{setCid(e.target.value);onCircuitChange?.(e.target.value);choose(null)}}>{circuits.map(f=><option key={f.id} value={f.id}>{f.caption} · p. {f.page}</option>)}</select>}
    {ready?<Diagram net={ready}/>:<SourceImage fig={c}/>}
    {!ready && <Notice>{reason}</Notice>}
    {ready && <details><summary>Original {c.attached?'uploaded image':'PDF figure'}</summary><SourceImage fig={c}/></details>}
    {lessonReview && <LessonReview key={c.id} figure={c} {...lessonReview}/>}
    {!readOnly && <ManualReview circuitId={circuitId} title={(experiment.title||"Experiment")+" · "+c.id} review={c.review} key={c.id} source={'/api'+c.image_url} net={ready || c.netlist} onLaunch={onLaunch}/>}
    <details><summary>Component values</summary><Values net={ready || c.netlist?.candidate}/>{!saved && c.assumptions?.map(a=><p key={a}>{a}</p>)}</details>
  </section>}
  {display!=="circuit" && (g || ready) && <section className="card"><div className="cardhead"><h3>Graph</h3><Activity size={18}/></div>
    <div className="tabs">{ready && <button aria-pressed={tab==='simulation'} onClick={()=>choose('simulation')}>Simulation</button>}{g && <button aria-pressed={tab==='pdf'} onClick={()=>choose('pdf')}>PDF graph</button>}</div>
    <div className="tabpanel" key={tab}>{tab==='simulation' && ready ? <Plot net={ready}/> : g && <>{graphs.length>1 && <select aria-label="PDF graph" value={gid} onChange={e=>{setGid(e.target.value);choose(null)}}>{graphs.map(f=><option key={f.id} value={f.id}>{f.caption} · p. {f.page}</option>)}</select>}<SourceImage fig={g}/></>}</div>
  </section>}</div>
}
export default function Lesson({exp,onLaunch}){
  const l=exp.lesson;
  if(l && exp.lesson_provider==='manual')return <div className="lessonview">
    <div className="breadcrumb"><BookOpen size={15}/> Written lesson</div><h1>{l.title}</h1>
    <div className="lessontext written-content">{l.content}</div><Figures experiment={exp} onLaunch={onLaunch}/>
  </div>;
  if(!l)return <div className="lessonview">{exp.lesson_error && <Notice>{exp.lesson_error}</Notice>}<p className="muted">Write or generate a lesson for this section whenever you’re ready.</p><Figures experiment={exp} onLaunch={onLaunch}/></div>;
  return <div className="lessonview"><div className="breadcrumb"><BookOpen size={15}/> Experiment lesson {exp.lesson_provider && " · "+(exp.lesson_provider==="gemini"?"Gemini":"Groq")}</div><h1>{exp.display_name||l.title}</h1><div className="lessontext"><h2>{l.opening_question}</h2><p>{l.big_idea.join(' ')}</p><div className="try"><b>Try this</b><p>{l.action}</p><b>Watch for</b><p>{l.watch_for}</p></div></div>
    <Figures experiment={exp} onLaunch={onLaunch}/><div className="lessontext"><p>{l.why_it_happens}</p><h3>Predict</h3><p>{l.prediction_question}</p><h3>Where it’s used</h3><p>{l.where_its_used}</p></div></div>
}
