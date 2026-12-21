import React,{useState,useEffect,useMemo} from 'react';
import {Trash2,LoaderCircle,RefreshCw} from 'lucide-react';
import {ManualReview,inspect,Launch,Notice,Values} from './Simulation';
import {useCircuit} from './SavedCircuits';

const labels={queued:'Queued',running:'Tracing',failed:'Failed',succeeded:'Inspect'};
export default function ImageQueue({UploadBox,request,interact}){
  const [rows,setRows]=useState([]),[selected,select]=useState(()=>sessionStorage.getItem('lab.imageJob'));
  const [version,refresh]=useState(0),[loading,setLoading]=useState(false);
  const [error,setError]=useState(''),[offline,setOffline]=useState('');
  const [result,setResult]=useState(null);
  const current=rows.find(r=>r.job_id===selected)||rows[0];
  const id=current?.job_id,status=current?.status;
  const source='/api/image-jobs/'+id+'/source';
  useEffect(()=>{
    if(id)sessionStorage.setItem('lab.imageJob',id);
  },[id]);
  useEffect(()=>{
    const controller=new AbortController();
    let timer;
    async function poll(){
      try{
        const data=await request('/image-jobs',{signal:controller.signal});
        if(controller.signal.aborted)return;
        setRows(data);setOffline('');
        if(!data.some(r=>['queued','running'].includes(r.status))){
          timer=setTimeout(poll,15000);
          return;
        }
      }catch(e){if(controller.signal.aborted)return;setOffline(e.message)}
      timer=setTimeout(poll,1500);
    }
    poll();
    return ()=>{controller.abort();clearTimeout(timer)};
  },[version]);
  useEffect(()=>{
    setResult(null);
    if(status!=='succeeded')return;
    const controller=new AbortController();
    request('/jobs/'+id+'/result',{signal:controller.signal}).then(({review,circuit_id,...net})=>{
      if(!controller.signal.aborted)setResult({id,review,circuit_id,net});
    }).catch(e=>{if(!controller.signal.aborted)setResult({id,error:e.message})});
    return ()=>controller.abort();
  },[id,status]);
  async function upload(files){
    setLoading(true);setError('');
    const failures=[];
    let first=true;
    for(const file of files){
      const body=new FormData();body.append('file',file);
      try{
        const job=await request('/image-jobs',{method:'POST',body});
        if(first){select(job.job_id);first=false}
        refresh(n=>n+1);
      }catch(e){failures.push(file.name+' — '+e.message)}
    }
    setError(failures.join(' · '));setLoading(false);
  }
  async function action(row,remove){
    if(remove&&!confirm('Remove “'+row.name+'” and its extraction from the queue? Saved circuits will stay.'))return;
    setError('');
    try{
      await request('/jobs/'+row.job_id+(remove?'':'/retry'),{method:remove?'DELETE':'POST'});
      refresh(n=>n+1);
    }catch(e){setError(e.message)}
  }
  const picture=result?.id===id?result:null;
  const {saved}=useCircuit(picture?.circuit_id);
  const net=useMemo(()=>inspect(saved?.netlist||picture?.net),[saved,picture]);
  return <>
    <UploadBox mode="image" onFile={upload} busy={loading}/>
    {error&&<Notice>{error}</Notice>}{offline&&<Notice>{offline}</Notice>}
    {!!rows.length&&<section className="card image-queue">
      <div className="cardhead"><h2>Image queue</h2><small role="status">{rows.filter(r=>r.status==='succeeded').length} of {rows.length} ready</small></div>
      <div className="queue-list">{rows.map(r=><div key={r.job_id} className="queue-row" data-selected={id===r.job_id}>
        <button aria-pressed={id===r.job_id} onClick={()=>select(r.job_id)}>
          <img loading="lazy" src={'/api/image-jobs/'+r.job_id+'/source'} alt=""/>
          <span>{r.name}</span><small className={r.status}>{r.status==='running'&&<LoaderCircle className="spin" size={14}/>}{labels[r.status]}</small>
        </button>
        {r.status==='failed'&&<button title="Retry" aria-label={'Retry '+r.name} onClick={()=>action(r,false)}><RefreshCw size={16}/></button>}
        {r.status!=='running'&&<button title="Remove image" aria-label={'Remove '+r.name} onClick={()=>action(r,true)}><Trash2 size={16}/></button>}
      </div>)}</div>
    </section>}
    {current&&<section className="card preview-card" key={id}><div className="cardhead"><h2>Circuit preview</h2>
      {net.ready&&<Launch net={net.ready} onLaunch={n=>interact(saved?n:{...n,name:current.name.slice(0,100)},saved||{id:picture.circuit_id})}/>}
    </div><p className="muted">{current.name}</p><div className="figuregrid"><img className="source-img" src={source} alt="Uploaded circuit"/>
      <div>{current.error?<Notice>{current.error}</Notice>:picture?.error?<Notice>{picture.error}</Notice>:picture?<>{net.reason&&<Notice>{net.reason}</Notice>}
        <Values net={net.ready||net.candidate}/><ManualReview circuitId={picture.circuit_id} title={current.name} review={picture.review} source={source} net={picture.net} onLaunch={interact}/>
      </>:<p role="status">{status==='queued'?'Waiting in queue…':status==='running'?'Tracing connections…':'Opening extraction…'}</p>}</div>
    </div></section>}
  </>
}
