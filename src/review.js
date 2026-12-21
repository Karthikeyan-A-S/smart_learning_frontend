import {planBranches} from '../.generated/simulator/src/netBranches';
import {defaults,kinds,names,pins,prefix,validate} from '../.generated/simulator/src/circuit';

const aliases={voltage:'V',dc_source_round:'V',battery_plates:'V',rps_adjustable:'V',ac_source_round:'V',function_generator:'V',resistor:'R',variable_resistor:'Rheostat',jfet:'JFET',ujt:'UJT',amplifier:'OpAmp',switch:'Switch',current:'I',inductor:'L',source_round_plain:'V',capacitor:'C',diode:'Silicon',zener_diode:'Zener',npn:'NPN',pnp:'PNP',nmos:'NMOS',pmos:'PMOS',scr:'SCR',ammeter:'AM',voltmeter:'VM',cro_round:'VM',gnd:'G',vdd:'V',port:'J'};
export const options=[...kinds,'J'];
export const name=k=>k==='V'?'Voltage source':k==='J'?'Junction':names[k] || 'Choose type';
export const roles=k=>k==='J'?['node']:k?pins({k}):[];
export function newId(k,items){
  const letter=k==='J'?'J':prefix(k);
  let n=1;
  while(items.some(c=>c.id===letter+n)) n++;
  return letter+n;
}
export function part(k,id,x,y){
  return {id,k,x,y,value:k==='V'?0:defaults[k]??0,rotation:0,...(k==='V'?{bias:0}:{})};
}
export function loadItems(review,draft){
  const all=[...(draft?.parts||[]),...(draft?.junctions||[]).map(j=>({...j,k:'J'}))];
  const items=[];
  const [w,h]=review.size;
  for(const c of review.components){
    if(c.class==='cross-line-curved')continue;
    const ref=review.mapping[c.id],existing=all.find(p=>p.id===ref?.id);
    const k=existing?.k || aliases[c.class] || '';
    const id=existing?.id || (k?newId(k,[...items,...all]):c.id);
    const [x,y]=c.polygon[0], [u,v]=c.polygon[2];
    const symbol=existing || part(k,id,Math.round(80+230*(x+u)/w),Math.round(35+135*(y+v)/h));
    const valueLabel=c.value_label||ref?.value_label;
    if(!existing && valueLabel && ['R','Rheostat','C','L'].includes(k))symbol.value=valueLabel.value;
    const contacts=review.pins.filter(p=>p.component===c.id).map((p,i)=>({
      uid:p.id,point:p.point,group:p.group,role:k==='J'?'node':ref?.pins[p.id]?.split('.')[1] || roles(k)[i] || ''
    }));
    if(existing?.k==='V' && contacts.length===1 && ['port','vdd'].includes(c.class)){
      const wire=draft.wires.find(w=>w.slice(0,2).includes(id+'.b'));
      const other=wire?.slice(0,2).find(t=>t!==id+'.b');
      const target=Object.values(review.mapping).flatMap(m=>Object.entries(m.pins)).find(([,t])=>t===other);
      const ground=review.pins.find(p=>p.id===target?.[0]);
      if(ground)contacts.push({uid:'return-'+id,role:'b',point:[u,v],group:ground.group});
    }
    const pose=c.contact_pose?{...c.raw_orientation,direction:{label:c.contact_pose.direction},mirror:{label:c.contact_pose.mirror}}:c.raw_orientation;
    const item={id,symbol,valueLabel,contacts,polygon:c.polygon,label:c.model_label||c.class,score:c.score,
      direction:c.positive_direction||pose?.direction.label||pose?.axis.label,
      mirror:pose?.mirror.label,warning:c.review_reason || (c.confidence_check?.unresolved?'Low detection confidence':'')};
    // A failed export has no terminal mapping. Recover it from the measured
    // pin locations and V3 pose instead of assigning by border traversal.
    let suggested=!existing && pose && orientationAssignment(item,pose);
    if(!existing && pose && ['NPN','PNP'].includes(k) && contacts.length>3){
      const [dx,dy]=vectors[pose.direction.label]||[0,0];
      const used=new Set();
      for(const [a,b] of [[dx,dy],[dy,-dx],[-dy,dx]]){
        const ranked=contacts.filter(p=>!used.has(p)).map(p=>{
          const px=p.point[0]-(x+u)/2,py=p.point[1]-(y+v)/2;
          return {p,score:a*px+b*py-.4*Math.abs(b*px-a*py)};
        }).sort((a,b)=>b.score-a.score);
        if(ranked[0]?.score>0)used.add(ranked[0].p);
      }
      const mapped=orientationAssignment({...item,contacts:[...used]},pose);
      if(mapped)suggested={...mapped,contacts:contacts.map(p=>mapped.contacts.find(q=>q.uid===p.uid)||{...p,role:''})};
    }
    items.push(suggested?{...item,...suggested}:item);
  }
  return items;
}

// Export a spanning tree for each edited net. Prefer explicitly selected pin pairs.
export function wirePairs(items){
  const pins=items.flatMap(item=>item.contacts.map(p=>({...p,
    terminal:item.symbol.k==='J'?item.id:item.id+'.'+p.role})));
  const byId=new Map(pins.map(p=>[p.uid,p]));
  const parent=new Map(),first=new Map(),pairs=[];
  function root(id){
    while(parent.has(id))id=parent.get(id);
    return id;
  }
  function join(a,b){
    if(!b || a.group!==b.group)return;
    const x=root(a.uid),y=root(b.uid);
    if(x===y)return;
    parent.set(y,x);
    pairs.push([a,b]);
  }
  for(const pin of pins)for(const link of pin.links||[])join(pin,byId.get(link));
  for(const pin of pins){
    if(!first.has(pin.group))first.set(pin.group,pin);
    else join(first.get(pin.group),pin);
  }
  return pairs;
}

export function connectPins(items,start,end){
  // Retain each net's existing branches when the two nets become one.
  const links=new Map();
  function link(a,b){
    if(!links.has(a.uid))links.set(a.uid,[]);
    links.get(a.uid).push(b.uid);
  }
  link(start,end);
  for(const [a,b] of wirePairs(items))link(a,b);
  return items.map(item=>({...item,contacts:item.contacts.map(pin=>({...pin,
    group:pin.group===end.group?start.group:pin.group,links:links.get(pin.uid)}))}));
}

export function assemble(items,draft,review){
  const original=new Set(Object.values(review.mapping).map(m=>m.id));
  const extra=(draft?.parts||[]).filter(p=>!original.has(p.id));
  const parts=[...extra],junctions=[],wires=[];
  const valid=new Set();
  for(const {symbol:s,contacts,id} of items){
    if(!s.k)throw Error('Select a simulator type for '+id);
    const required=roles(s.k);
    if(!required.every(r=>contacts.some(p=>p.role===r)) || contacts.some(p=>!required.includes(p.role)) ||
       (s.k!=='J' && contacts.length!==required.length))throw Error('Check the terminal assignments on '+id);
    if(s.k==='J')junctions.push({id,x:s.x,y:s.y});else parts.push(s);
    for(const p of contacts){
      const terminal=s.k==='J'?id:id+'.'+p.role;
      valid.add(terminal);

    }
  }
  for(const [a,b] of wirePairs(items)){
    if(a.terminal!==b.terminal)wires.push([a.terminal,b.terminal]);
  }
  // Retain inferred rail returns without restoring user-disconnected signal pins.
  for(const p of extra)for(const r of roles(p.k))valid.add(p.id+'.'+r);
  const inferred=new Set(extra.map(p=>p.id));
  for(const [a,b] of draft?.wires||[]){
    if(valid.has(a)&&valid.has(b)&&(inferred.has(a.split('.')[0])||inferred.has(b.split('.')[0])))wires.push([a,b]);
  }
  if(!parts.length||!wires.length)throw Error('Connect at least two terminals.');
  const out={version:1,name:draft?.name||'Reviewed circuit',duration:draft?.duration||.005,parts,wires,junctions,
    probe:valid.has(draft?.probe)?draft.probe:wires[0][0]};
  for(const key of ['acSource','dcSource'])if(parts.some(p=>p.id===draft?.[key]&&p.k==='V'))out[key]=draft[key];
  return validate(out);
}

const vectors={left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]};
export function poseOnly(item,heads){
  const k=item.symbol.k,dir=heads.direction.label,axis=heads.axis.label,mirror=heads.mirror.label;
  if(!k||k==='J'||(!dir&&!axis))return null;
  let rotation;
  if(roles(k).length===3){
    rotation=(['SCR','SensitiveSCR'].includes(k)?{down:0,left:90,up:180,right:270}:{left:0,up:90,right:180,down:270})[dir];
  }else if(dir){
    rotation={up:0,right:90,down:180,left:270}[dir];
    if(['I','Silicon','Zener','Schottky','LED'].includes(k))rotation=(rotation+180)%360;
  }else{
    rotation=item.symbol.rotation;
    if((rotation%180===0)!==((axis==='horizontal')===(k==='R')))rotation=(rotation+90)%360;
  }
  if(rotation==null)return null;
  const symbol={...item.symbol,rotation};
  if(mirror && roles(k).length===3)symbol.mirrored=['NPN','PNP','OpAmp','SCR','SensitiveSCR'].includes(k)?mirror==='normal':mirror==='mirrored';
  return {direction:dir||axis,mirror,symbol};
}

export function orientationAssignment(item,heads){
  const dir=heads.direction.label,axis=heads.axis.label,mirror=heads.mirror.label;
  const k=item.symbol.k, pts=item.contacts;
  if((!dir&&!axis)||pts.length!==roles(k).length || k==='J')return null;
  const vec=vectors[dir] || (axis==='horizontal'?[1,0]:[0,1]);
  const project=(p,[a,b])=>p.point[0]*a+p.point[1]*b;
  const order=v=>[...pts].sort((a,b)=>project(b,v)-project(a,v));
  let rotation=item.symbol.rotation,byRole={};
  if(pts.length===3 && dir && mirror){
    const [x,y]=vec,across=[y,-x];
    const mirrored=mirror==='mirrored';
    if(k==='SCR'||k==='SensitiveSCR'){
      const g=order(across)[mirrored?2:0];
      const [cathode,a]=order(vec).filter(p=>p!==g);
      byRole={g,k:cathode,a};
      rotation={down:0,left:90,up:180,right:270}[dir];
    }else{
      const side=order(vec)[0];
      let [upper,lower]=order(across).filter(p=>p!==side).reverse();
      if(mirrored)[upper,lower]=[lower,upper];
      byRole=k==='NPN'||k==='PNP'?{b:side,e:upper,c:lower}:k==='OpAmp'?{out:side,plus:upper,minus:lower}:
        k==='UJT'?{e:side,b2:upper,b1:lower}:{g:side,d:upper,s:lower};
      rotation={left:0,up:90,right:180,down:270}[dir];
    }
  }else if(pts.length===2){
    const [front,back]=order(vec);
    // An axis alone cannot determine polarity. Preserve the marked positive contact.
    const first=!dir ? pts.find(p=>p.role===roles(k)[0])||back :
      !['I','Silicon','Zener','Schottky','LED'].includes(k)?front:back;
    const second=first===front?back:front;
    const [a,b]=roles(k);
    byRole={[a]:first,[b]:second};
    const angle=Math.atan2(second.point[1]-first.point[1],second.point[0]-first.point[0])*180/Math.PI;
    rotation=(Math.round(angle/90)*90+(k==='R'?360:270))%360;
    if(!dir)rotation=(axis==='horizontal'?(k==='R'?0:270):(k==='R'?90:0))+
      (project(first,vec)>project(second,vec)?180:0);
    rotation%=360;
  }else if(k==='G'&&dir){
    byRole={a:pts[0]};
    rotation={up:0,right:90,down:180,left:270}[dir];
  }else return null;
  return {direction:dir||axis,mirror, symbol:{...item.symbol,rotation,
    ...(pts.length===3?{mirrored:['NPN','PNP','OpAmp','SCR','SensitiveSCR'].includes(k)?mirror==='normal':mirror==='mirrored'}:{})},contacts:pts.map(p=>({
    ...p,role:Object.keys(byRole).find(key=>byRole[key]===p)
  }))};
}

export function reviewIssues(items,review,draft){
  const problems=[];
  const counts=new Map();
  for(const c of items)for(const p of c.contacts)counts.set(p.group,(counts.get(p.group)||0)+1);
  items.forEach((c,index)=>{
    const required=roles(c.symbol.k),actual=c.contacts.map(p=>p.role);
    const add=(priority,message,point)=>problems.push({priority,index,message:c.id+' · '+message,point});
    if(!c.symbol.k)add(0,'Choose a component type.');
    else if(c.symbol.k!=='J'&&required.length!==actual.length)
      add(0,'Expected '+required.length+' pins, found '+actual.length+'. '+(actual.length>required.length?'Remove extra pins.':'Add the missing pins.'));
    else if(required.some(r=>!actual.includes(r)))add(0,'Check terminal labels. Expected '+required.join(', ')+'.');
    else if(actual.length===2&&c.contacts[0].group===c.contacts[1].group)add(0,'Both pins share one net. Check for a short.');
    else for(const p of c.contacts){
      const terminal=c.id+'.'+p.role;
      const inferred=draft?.wires?.some(w=>w.slice(0,2).includes(terminal)&&w.slice(0,2).some(t=>!items.some(i=>i.id===t.split('.')[0])));
      if(counts.get(p.group)===1&&!inferred)add(1,'Pin '+p.role+' is open. Connect it to another pin.',p.point);
    }
    if(c.warning&&!/needs (two|three|one)|unattached contact/i.test(c.warning))
      add(2,c.warning.replace(/^c\d+ /,''));
  });
  review.crossings.forEach((x,i)=>{
    const gap=x.inferred_gap;
    const message=gap?'Wire gap · Check this inferred connection.':
      'Crossing · '+(x.decision==='join'?'The wires are joined.':'The wires pass through separately.')+' Verify the junction.';
    if(!x.resolved && x.uncertain!==false)problems.push({priority:3,message,point:x.point,crossing:i});
  });
  return problems.sort((a,b)=>a.priority-b.priority);
}


// Use source-image coordinates for the editable preview. Keep the pin pair
// list as the electrical input even if several edges share a drawn branch.
export function reviewBranches(items,gap,review){
  const groups=new Map();
  for(const item of items) for(const p of item.contacts){
    const [x,y]=p.point, [l,t]=item.polygon[0], [r,b]=item.polygon[2];
    const ground=item.symbol.k==='G';
    const directions=[[x-l,-1,0],[r-x,1,0],[y-t,0,-1],[b-y,0,1]];
    const [,dx,dy]=directions.sort((a,b)=>Math.abs(a[0])-Math.abs(b[0]))[0];
    if(!groups.has(p.group))groups.set(p.group,[]);
    groups.get(p.group).push({x,y,id:p.uid,ground,exit:ground?null:{x:dx,y:dy}});
  }
  const pairs=wirePairs(items);
  const lines=[],dots=[];
  for(const [group,pins] of groups){
    const edges=pairs.filter(([a])=>a.group===group);
    if(!edges.length)continue;
    // Retain the detected path for each unchanged net. Count shared path
    // endpoints within this group only, so a pass-through gets no dot.
    const original=review.pins.filter(p=>p.group===group);
    const pathsInGroup=review.paths.filter(path=>path.group===group);
    if(pathsInGroup.length && pins.length===original.length && pins.every(p=>
        original.some(o=>o.id===p.id && o.point[0]===p.x && o.point[1]===p.y))){
      const ends=new Map();
      for(const {points} of pathsInGroup){
        if(points.length<2)continue;
        lines.push({points,group});
        for(const pt of [points[0],points.at(-1)]){
          const key=pt.join(',');
          ends.set(key,(ends.get(key)||0)+1);
          if(ends.get(key)===3 && !pins.some(p=>Math.hypot(p.x-pt[0],p.y-pt[1])<gap))
            dots.push({x:pt[0],y:pt[1],group});
        }
      }
      continue;
    }
    const plan=planBranches(pins,gap);
    const paths=plan?.branches.map(e=>e.points.map(p=>[p.x,p.y])) ??
      edges.map(([a,b])=>[a.point,[a.point[0],b.point[1]],b.point]);
    paths.forEach((points,i)=>{
      const pair=edges[i];
      lines.push({points,group,terminals:pair && pair.map(p=>p.terminal).join(' ')});
    });
    for(const tap of plan?.taps||[])dots.push({...tap,group});
  }
  return {lines,dots};
}


// Rebuild connectivity from traced arms. An alternate path may still connect
// the same terminals after a crossing is separated.
export function decideCrossing(review,items,index,decision){
  const crossings=review.crossings.map((x,i)=>i===index?{...x,decision,resolved:true}:x);
  const parent=new Map();
  function root(a){
    while(parent.has(a))a=parent.get(a);
    return a;
  }
  function join([a,b]){
    a=root(a);b=root(b);
    if(a!==b)parent.set(a,b);
  }
  // Older extractions retained every edge to the short strokes inside a
  // printed dot. Anchor each such stroke to one arm, never to all four.
  const spurs=new Map();
  for(const x of crossings)if(x.separate){
    for(const pair of x.joined_path_pairs||[])for(const id of pair){
      if(!x.arm_paths.includes(id))spurs.set(id,x.arm_paths[0]);
    }
  }
  for(const [a,b] of review.graph.links){
    if(!spurs.has(a)&&!spurs.has(b))join([a,b]);
  }
  for(const pair of spurs)join(pair);
  for(const x of crossings)if(x.separate){
    if(x.decision==='join')x.arm_paths.slice(1).forEach(b=>join([x.arm_paths[0],b]));
    else x.separate.forEach(join);
  }
  const arms=new Set(crossings[index].arm_paths);
  const touched=new Set(review.paths.filter(p=>arms.has(p.id)).map(p=>p.group));
  const groups=new Map(),taken=new Set();
  let next=Math.max(-1,...review.paths.map(p=>p.group),...review.pins.map(p=>p.group),...items.flatMap(c=>c.contacts.map(p=>p.group)))+1;
  function groupFor(id,old){
    if(id==null || !touched.has(old))return old;
    const key=root(id);
    if(!groups.has(key)){
      const group=taken.has(old)?next++:old;
      groups.set(key,group);taken.add(group);
    }
    return groups.get(key);
  }
  const paths=review.paths.map(p=>({...p,group:groupFor(p.id,p.group)}));
  const pins=review.pins.map(p=>({...p,group:groupFor(review.graph.pins[p.id],p.group)}));
  const changes=new Map(pins.map((p,i)=>[p.id,[review.pins[i].group,p.group]]));
  const updated=items.map(c=>({...c,contacts:c.contacts.map(p=>{
    const pair=changes.get(p.uid);
    return pair && p.group===pair[0]?{...p,group:pair[1]}:p;
  })}));
  return {items:updated,review:{...review,crossings,paths,pins}};
}
