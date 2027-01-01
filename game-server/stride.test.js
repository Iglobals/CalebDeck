import test from 'node:test'
import assert from 'node:assert/strict'
import '../public/assets/caleb-life/three.js'
const {model,pose,stride,release}=await import('../public/assets/caleb-life/student.js')

test('walking cadence follows distance, is stable across frame rates and ignores teleports',()=>{
 for(const run of [true,false]){
  const phases=[]
  for(const fps of [30,60,90]){
   const rig={phase:0,pace:0}
   for(let i=0;i<fps;i++)stride(rig,1/fps,(run?4.6:2.15)/fps,run)
   phases.push(rig.phase)
   stride(rig,.016,100,run)
   assert.equal(rig.phase,phases.at(-1))
  }
  for(const phase of phases)assert.ok(Math.abs(phase-phases[0])<1e-8)
 }
})

test('stance ankle stays planted, opposite shoe clears ground and swing settles',()=>{
 const rig=model(new THREE.Scene(),[0,1,2,0,1,2,3,2,0,3,1])
 const position=new THREE.Vector3()
 const z=[],y=[],lift=[]
 rig.pace=.68
 for(let n=0;n<50;n++){
  const dt=.01,travel=2.02/100
  rig.body.position.z-=travel
  pose(rig,n*dt,stride(rig,dt,travel))
  rig.feet[1].getWorldPosition(position)
  z.push(position.z);y.push(position.y)
  rig.feet[0].getWorldPosition(position)
  lift.push(position.y)
 }
 assert.ok(Math.max(...z)-Math.min(...z)<.055)
 assert.ok(Math.max(...y)-Math.min(...y)<.055)
 assert.ok(Math.max(...lift)>.21)
 for(let n=0;n<60;n++)pose(rig,1,stride(rig,1/60,0))
 assert.ok(rig.pace<.001)
 release(rig.body)
})
