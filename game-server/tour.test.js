import test from 'node:test'
import assert from 'node:assert/strict'
import {locations,junctions,edges,directions} from '../public/assets/caleb-life/tour-map.js'

const place=n=>locations.find(p=>p.id==='CL'+String(n).padStart(3,'0'))
test('all 32 campus references retain stable IDs and uncertain places stay provisional',()=>{
 assert.equal(locations.length,32)
 for(let n=1;n<=32;n++){
  const p=place(n)
  assert.ok(p.name&&p.category&&p.note&&p.asset)
  if(n===30){assert.equal(p.stop,null);assert.equal(p.front,null);continue}
  assert.ok(junctions[p.stop]&&p.front)
 }
 assert.equal(place(4).stop,place(3).stop)
 for(let n=14;n<=17;n++)assert.equal(place(n).stop,place(13).stop)
 assert.deepEqual(directions('start',null),[])
})
test('every guided path uses only connected roads',()=>{
 for(const a of Object.keys(junctions))for(const b of Object.keys(junctions)){
  const path=directions(a,b)
  assert.equal(path[0],a);assert.equal(path.at(-1),b)
  for(let i=1;i<path.length;i++)assert.ok(edges.some(pair=>pair.includes(path[i-1])&&pair.includes(path[i])))
 }
})
test('gate, main road, turn and return preserve the student walkthrough',()=>{
 const path=directions('start','turn')
 const outward=[1,2,5,32,6,7,21,23,24,25,26,27].map(n=>place(n).stop)
 assert.deepEqual(path.filter(n=>outward.includes(n)),outward)
 assert.ok(path.includes('se'))
 assert.ok(place(3).front[0]<0&&place(2).front[0]>0)
 assert.ok(place(21).front[1]<0)
 for(const n of [7,23,24,25,26,27])assert.ok(place(n).front[1]>0)
 assert.deepEqual(directions('levi','david'),['levi','integrity','elisha','david'])
 assert.equal(place(29).front[1]*place(31).front[1]<0,true)
})
test('the two hostel groups and JUPEB have independent branches',()=>{
 assert.deepEqual(directions('fork','third'),['fork','mascom','auditorium','rebecca','mary','third'])
 assert.deepEqual(directions('fork','other'),['fork','mascom','field','library','copas','rear','esme','other'])
 assert.deepEqual(directions('admin','jupeb'),['admin','foundation','jupeb'])
 assert.ok(place(8).front[1]>place(12).front[1])
 assert.ok(place(18).front[0]>junctions.copas[0])
})
