import {locations,junctions,edges,directions} from './tour-map.js'
import {tourScene} from './tour-scene.js'
import {model,pose,stride,release} from './student.js'

// A local guided walk. The room stays connected, and receives no tour positions.
export function createTour(renderer){
 const T=THREE,scene=tourScene(T),camera=new T.PerspectiveCamera(53,1,.1,450)
 const root=document.createElement('dialog')
 root.id='tour'
 root.setAttribute('aria-label','Campus tour')
 root.innerHTML=`
  <div class="sweep"></div>
  <div class="tourTop"><button class="return" aria-label="Back to game">‹ Back to game</button>
    <button class="view">Aerial view</button></div>
  <canvas width="376" height="268" aria-label="Schematic campus route"></canvas>
  <div class="tourCard">
   <div class="eyebrow"></div><h3></h3><p></p>
   <div class="tourActions"><button class="choose">All stops</button><button class="go"></button></div>
  </div>
  <div class="tourIndex" hidden>
   <div class="tourTop"><strong>Campus guide</strong><button class="dismiss">Close</button></div>
   <p>Drag to look around. Routes and buildings are approximate. Your multiplayer position stays in the game.</p>
   <div class="list"></div>
  </div>`
 document.body.append(root)
 const get=s=>root.querySelector(s),index=get('.tourIndex'),go=get('.go'),sweep=get('.sweep')
 const map=get('canvas').getContext('2d')
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
 let actor,spot,at,steps=[],paused=false,aerial=false,angle=0,heading=0,offset=0,prev=0,lastMap=0
 const stops=locations.filter(p=>p.stop)
 const next=()=>stops[(stops.indexOf(spot)+1)%stops.length]
 function update(){
  const moving=steps.length>0
  get('.eyebrow').textContent=(moving?(paused?'Paused':'Walking to'):'Solo tour')+'   /   '+spot.id+'   /   '+spot.category
  get('h3').textContent=spot.name
  get('.tourCard p').textContent=spot.note
  go.textContent=moving?(paused?'Resume walk':'Pause walk'):next()===stops[0]?'Return to gate':next().stop===spot.stop?'Next stop →':'Walk next  →'
  get('.view').textContent=aerial?'Street view':'Aerial view'
  lastMap=-Infinity
 }
 function face(){
  const [x,z]=junctions[at]
  heading=Math.atan2(x-spot.front[0],z-spot.front[1])
 }
 function visit(p,jump){
  if(!p.stop)return
  index.hidden=true
  offset=0;paused=false;spot=p
  // If rerouted mid-edge, finish that edge before taking the new branch.
  const via=steps[0]||at
  steps=jump?[]:directions(via,p.stop).slice(via===at?1:0)
  if(!steps.length){
   at=p.stop
   const [x,z]=junctions[at]
   actor.body.position.set(x,.038,z)
   face()
   if(jump)angle=actor.body.rotation.y=heading
  }
  update()
 }
 for(const p of locations){
  const row=document.createElement('div'),title=document.createElement('div')
  title.textContent=p.name
  const info=document.createElement('small')
  info.textContent=p.stop?p.id+' · '+p.category:p.note
  title.append(info);row.append(title)
  if(p.stop)for(const jump of [false,true]){
   const b=document.createElement('button')
   b.textContent=jump?'View':'Walk'
   b.ariaLabel=b.textContent+' · '+p.name
   b.onclick=()=>visit(p,jump)
   row.append(b)
  }
  get('.list').append(row)
 }
 go.onclick=()=>{
  if(steps.length){paused=!paused;update();return}
  visit(next(),false)
 }
 get('.choose').onclick=()=>{index.hidden=false;get('.dismiss').focus()}
 get('.dismiss').onclick=()=>{index.hidden=true;get('.choose').focus()}
 get('.view').onclick=()=>{aerial=!aerial;offset=0;update()}
 get('.return').onclick=()=>root.close()
 root.oncancel=e=>{if(!index.hidden){e.preventDefault();index.hidden=true}}
 root.onclose=()=>{if(actor){release(actor.body);actor=null}}
 let drag
 sweep.onpointerdown=e=>{sweep.setPointerCapture(e.pointerId);drag=e.clientX}
 sweep.onpointermove=e=>{
  if(!sweep.hasPointerCapture(e.pointerId))return
  offset-=(e.clientX-drag)*.008;drag=e.clientX
 }
 function paint(x,z){
  const m=map
  m.setTransform(1,0,0,1,0,0);m.clearRect(0,0,376,268)
  m.setTransform(1.7,0,0,1.7,90,166)
  m.lineCap='round';m.lineJoin='round'
  for(const p of locations)if(p.front){
   m.fillStyle=p===spot?'#ffd58a':'#aec8b7'
   m.fillRect(p.front[0]-3,p.front[1]-3,6,6)
  }
  m.strokeStyle='#70878d';m.lineWidth=4;m.beginPath()
  for(const [a,b] of edges){m.moveTo(...junctions[a]);m.lineTo(...junctions[b])}
  m.stroke()
  m.beginPath();m.moveTo(x,z)
  for(const n of steps)m.lineTo(...junctions[n])
  m.strokeStyle='#ffca6d';m.stroke()
  m.beginPath();m.arc(x,z,6,0,Math.PI*2);m.fillStyle='#69f7c3';m.fill()
 }
 return {
  open(look){
   actor=model(scene,look)
   at='start';steps=[];aerial=false;index.hidden=true;prev=0
   visit(locations[0],true)
   root.showModal()
  },
  get active(){return root.open},
  close(){root.close()},
  draw(ms){
   const dt=prev?Math.min(.1,(ms-prev)/1000):0
   prev=ms
   const pos=actor.body.position
   let amount=0
   if(steps.length&&!paused&&index.hidden){
    const [x,z]=junctions[steps[0]],dx=x-pos.x,dz=z-pos.z,len=Math.hypot(dx,dz)
    heading=Math.atan2(-dx,-dz)
    amount=Math.min(len,dt*6)
    if(len){pos.x+=dx*amount/len;pos.z+=dz*amount/len}
    if(amount===len){
     at=steps.shift()
     if(!steps.length){offset=0;face();update()}
    }
   }
   const ease=(current,target,k)=>current+Math.atan2(Math.sin(target-current),Math.cos(target-current))*(reduce?1:1-Math.exp(-k*dt))
   actor.body.rotation.y=ease(actor.body.rotation.y,heading,12)
   pose(actor,ms/1000,stride(actor,dt,amount,true))
   angle=ease(angle,heading,5)
   const a=angle+offset,s=Math.sin(a),c=Math.cos(a),aspect=innerWidth/innerHeight
   if(camera.aspect!==aspect||!camera.userData.ready){
    camera.aspect=aspect;camera.fov=aspect<1?74:54;camera.updateProjectionMatrix()
    camera.userData.ready=true
   }
   const d=aerial?19:aspect<1?5.95:5.15
   camera.position.set(pos.x+s*d,aerial?28:3.4,pos.z+c*d)
   camera.lookAt(pos.x-s*(aerial?4:2),aerial?0:1.95,pos.z-c*(aerial?4:2))
   if(aerial&&!steps.length&&spot.asset==='sport'){
    const [x,z]=spot.front
    camera.position.set(x+s*10,18,z+c*10)
    camera.lookAt(x,0,z)
   }
   renderer.render(scene,camera)
   if(ms-lastMap>100){paint(pos.x,pos.z);lastMap=ms}
  }
 }
}
