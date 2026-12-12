/** Apply unambiguous component assignments in the text of a single-circuit lab.
 * Equipment ratings and unlabeled numbers do not identify an individual part.
 */
export function pdfValues(net, text, labels = {}) {
  if (!net?.parts || !text) return net;
  const scale={p:1e-12,n:1e-9,u:1e-6,'µ':1e-6,'μ':1e-6,m:.001,k:1000,K:1000,M:1e6};
  const parts=net.parts.map(p=>{
    if(p.k!=='R' && p.k!=='C') return p;
    const id=labels[p.id] || p.id;
    if(!/^[RC]\d+$/i.test(id))return p;
    const unit=p.k==='R'?'(?:Ω|[Oo]hms?)':'(?:F|[Ff]arads?)';
    const re=new RegExp('\\b'+id+'[ \\t]*(?:=|:)[ \\t]*(\\d+(?:\\.\\d+)?)[ \\t]*([pnuµμmkKM]?)[ \\t]*'+unit+'(?![A-Za-z0-9])','g');
    const values=new Set(Array.from(text.matchAll(re), m=>Number(m[1])*(scale[m[2]] || 1)));
    if(values.size!==1)return p;
    const [value]=values;
    return value>0 && Number.isFinite(value)?{...p,value}:p;
  });
  return {...net,parts};
}
