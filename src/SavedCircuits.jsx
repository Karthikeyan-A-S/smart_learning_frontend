import {createContext,useContext,useEffect,useState} from 'react';
import {Pencil,Download,CheckCircle2,Trash2} from 'lucide-react';

const Library=createContext(null);
const url='/api/circuits/saved';
export function CircuitLibrary({children,enabled=true}){
  const [records,setRecords]=useState([]),[error,setError]=useState('');
  async function remove(record){
    if(!confirm('Delete “'+record.netlist.name+'” and all saved versions? This cannot be undone. The original PDF and lessons will stay.'))return;
    try{
      const res=await fetch(url+'/'+record.id+'?revision='+record.revision,{method:'DELETE'});
      if(!res.ok)throw Error((await res.json()).detail || 'Delete failed.');
      setRecords(prev=>prev.filter(c=>c.id!==record.id));
      if(localStorage.getItem('fluxbench.savedId')===record.id){
        localStorage.removeItem('fluxbench.circuit.v1');
        localStorage.removeItem('fluxbench.savedId');
      }
      const session=JSON.parse(sessionStorage.getItem('lab.launch.v2')||'null');
      if(session?.id===record.id)sessionStorage.removeItem('lab.launch.v2');
    }catch(e){alert(e.message)}
  }
  function update(record){
    setRecords(prev=>[record,...prev.filter(c=>c.id!==record.id)]);
    setError('');
  }
  useEffect(()=>{
    if(!enabled)return;
    const controller=new AbortController();
    async function refresh(){
      try{
        const res=await fetch(url,{signal:controller.signal});
        if(!res.ok)throw Error();
        const list=await res.json();
        setRecords(list);setError('');
      }catch{if(!controller.signal.aborted)setError('Saved circuits unavailable. Check the backend and reload.')}
    }
    function receive(event){
      if(event.origin===location.origin && event.source===document.querySelector('.simpage iframe')?.contentWindow && event.data?.type==='circuit-saved'){
        const {id,revision,netlist}=event.data;
        try{sessionStorage.setItem('lab.launch.v2',JSON.stringify({id,revision:String(revision),lesson:JSON.stringify(netlist)}))}catch{}
        update({id,revision,netlist});
      }
    }
    refresh();
    window.addEventListener('message',receive);
    return ()=>{controller.abort();window.removeEventListener('message',receive)};
  },[enabled]);
  return <Library.Provider value={{records,update,error,remove}}>{children}</Library.Provider>
}

export function useCircuit(id){
  const {records,update}=useContext(Library);
  const saved=records.find(r=>r.id===id);
  async function submit(netlist){
    const response=await fetch(url+'/'+id+'?revision='+(saved?.revision??0),{
      method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(netlist)
    });
    const data=await response.json();
    if(!response.ok)throw Error(typeof data.detail==='string'?data.detail:'Check the netlist and try again.');
    update(data);
  }
  return {saved,submit};
}

export function SavedActions({record,onLaunch}){
  const {remove}=useContext(Library);
  return <div className="saved-actions"><span><CheckCircle2 size={16}/> Simulation passed · Version {record.revision}</span>
    <button className="secondary" onClick={()=>onLaunch(record.netlist,record)}><Pencil size={15}/> Edit circuit</button>
    <a href={url+'/'+record.id+'/netlist?revision='+record.revision} download><Download size={15}/> Netlist</a><button className="danger-link" onClick={()=>remove(record)}><Trash2 size={15}/> Delete circuit</button></div>
}
export function SavedCircuits({onLaunch}){
  const {records,error}=useContext(Library);
  if(error)return <p role="alert">{error}</p>;
  if(!records.length)return null;
  return <section className="card saved-list"><h2>Saved circuits</h2>
    {records.map(r=><div key={r.id}><strong>{r.netlist.name || 'Untitled circuit'}</strong><SavedActions record={r} onLaunch={onLaunch}/></div>)}
  </section>
}
