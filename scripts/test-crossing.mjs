import assert from 'node:assert/strict';
import {createServer} from 'vite';

const vite=await createServer({server:{middlewareMode:true,hmr:false},optimizeDeps:{noDiscovery:true}});
try {
  const {decideCrossing,wirePairs}=await vite.ssrLoadModule('/src/review.js');
  const arms=[0,1,2,3];
  const links=arms.map(i=>[i,4]); // legacy dot spur touching every arm
  const crossing={arm_paths:arms,decision:'join',separate:[[0,1],[2,3]],joined_path_pairs:links};
  const review={crossings:[crossing],graph:{links,pins:Object.fromEntries(arms.map(i=>[i,i]))},
    paths:[...arms,4].map(id=>({id,group:0})),pins:arms.map(id=>({id,group:0}))};
  const items=arms.map(uid=>({id:'R'+uid,symbol:{k:'R'},contacts:[{uid,group:0,role:'a'}]}));
  const split=decideCrossing(review,items,0,'pass_through');
  assert.deepEqual(wirePairs(split.items).map(pair=>pair.map(pin=>pin.terminal)),
    [['R0.a','R1.a'],['R2.a','R3.a']]);
  const joined=decideCrossing(split.review,split.items,0,'join');
  assert.equal(wirePairs(joined.items).length,3);
  assert.equal(wirePairs(items).length,3);
  const bypass={...review,graph:{...review.graph,links:[...links,[0,2]]}};
  assert.equal(wirePairs(decideCrossing(bypass,items,0,'pass_through').items).length,3);
} finally {
  await vite.close();
}
