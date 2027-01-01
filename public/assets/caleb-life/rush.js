import {model,pose,release} from './student.js'
const T=THREE, $=id=>document.getElementById(id)
const laneX=2.65
export const rushState=()=>({lap:1,distance:0,lane:0,x:0,jump:0,score:0,combo:0,stars:0,hearts:3,time:0,wait:1.8,hit:0})
const markers=[
 ['.*.','*.^','*^.','.*.','===','^*.','.^*','..*'],
 ['.*.','^.*','===','.^*','.*^','*^^','===','*..'],
 ['^*.','*^^','===','*.^','^*.','^^*','===','..*']
]
function objects(){
 const group=new T.Group(),items=[],geos=new Set(),mats=new Map()
 const add=(g,shape,color,x,y,z)=>{
  geos.add(shape)
  if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color,roughness:.55}))
  const o=new T.Mesh(shape,mats.get(color));g.add(o);o.position.set(x,y,z);return o
 }
 const white=0xfff7dd,orange=0xff5019,navy=0x13274d
 const path=new T.Shape()
 for(let i=0;i<10;i++){
  const a=i*Math.PI/5,r=i%2?.264:.54
  path[i?'lineTo':'moveTo'](Math.sin(a)*r,Math.cos(a)*r)
 }
 path.closePath()
 const star=new T.ExtrudeGeometry(path,{depth:.09,bevelSize:.035,bevelThickness:.04,bevelSegments:1})
 const box=new T.BoxGeometry()
 function block(g,c,x,y,z,w,h,d){add(g,box,c,x,y,z).scale.set(w,h,d)}
 for(let k=0;k<20;k++)for(const s of [-1,1])block(group,white,s*laneX/2,.012,19-k*2,.062,.02,.94)
 for(let k=0;k<10;k++)block(group,k%2?white:navy,(k-4.5),.015,-21,1,.03,.62)
 const cone=new T.CylinderGeometry(.073,.41,1.18,12),band=new T.CylinderGeometry(.205,.267,.19,12)
 const hoop=new T.TorusGeometry(.64,.033,6,32)
 function lap(n){
  for(const item of items)group.remove(item.g)
  items.length=0
  markers[n-1].forEach((line,i)=>[...line].forEach((kind,l)=>{
   if(kind==='.'||kind==='='&&l!==1)return
   const g=new T.Group(),x=(l-1)*laneX,distance=5+i*4.6
   group.add(g);g.position.set(x,0,20-distance)
   if(kind==='*'){
    add(g,star,0xffb509,0,0,0);add(g,hoop,0xffe380,0,0,0)
    mats.get(0xffb509).emissive.setHex(0x9e4e00)
   }else if(kind==='^'){
    block(g,navy,0,.07,0,.98,.14,.98)
    add(g,cone,orange,0,.71,0);add(g,band,white,0,.735,0)
   }else{
    block(g,white,0,.51,0,8.5,.44,.23)
    for(let j=-4;j<=4;j++)block(g,orange,j,.51,.13,.47,.435,.03)
    for(let j of [-4,0,4])block(g,navy,j,.25,0,.15,.5,.17)
   }
   items.push({kind,x,distance,g})
  }))
 }
 return {group,items,lap,dispose(){group.removeFromParent();geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose())}}
}
let sound
function note(freq,length=.1){
 if(!sound)return
 const wave=sound.createOscillator(),gain=sound.createGain()
 wave.frequency.value=freq
 wave.connect(gain);gain.connect(sound.destination)
 gain.gain.setValueAtTime(.065,sound.currentTime)
 gain.gain.exponentialRampToValueAtTime(.0001,sound.currentTime+length)
 wave.start();wave.stop(sound.currentTime+length)
}
export function challenge({scene,menu,button,dialog,look,players,send,hideExtras,reset}){
 let track,runner,state,previous=0
 const camera=new T.PerspectiveCamera(61,1,.1,160)
 const best=()=>Number(localStorage.rushBest)||0
 const prompt=$('callout')
 function show(){
  menu('8 AM Rush')
  dialog.querySelector('section').innerHTML='<b>3 sprints &nbsp; · &nbsp; 3 lives &nbsp; · &nbsp; Best '+best()+'</b><span>First lecture is about to start! Grab the gold stars. Change lanes to dodge cones and jump the striped barriers.</span><span>Use the on-screen controls or ← → and Space. Each star in a streak scores more. Finish all three sprints to unlock gold headphones on this device.</span>'
  button('Start running',start)
 }
 function start(){
  dialog.close()
  try{sound??=new AudioContext();sound.resume()}catch{}
  note(440)
  send({x:0,z:0});state=rushState()
  track=objects();scene.add(track.group);track.group.position.set(89,.06,0);track.group.rotation.y=-Math.PI/2;track.lap(1)
  hideExtras(true);runner=model(scene,look(),true)
  document.body.classList.add('racing')
  previous=0;update()
 }
 function action(cmd){
  if(!state)return
  if(cmd==='end'){end(true);return}
  if(cmd==='jump'){
   if(!state.jump&&state.wait<=0){state.jump=.66;note(392)}
  }else state.lane=Math.max(-1,Math.min(1,state.lane+(cmd==='left'?-1:1)))
 }
 function update(){
  $('tally').textContent='★ '+state.score+'   ·   ×'+Math.min(5,state.combo+1)
  $('lives').textContent='♥'.repeat(state.hearts)
  $('lap').textContent='Sprint '+state.lap+' / 3'
 }
 function end(quit=false){
  const {score,hearts,stars}=state
  release(runner.body);track.dispose()
  state=null;runner=null;track=null
  players.forEach(o=>o.body.visible=true)
  document.body.classList.remove('racing')
  hideExtras(false)
  if(!quit&&hearts&&!localStorage.rushWinner){
   localStorage.rushWinner='1';localStorage.rushHeadset='on'
  }
  reset()
  if(quit)return
  const record=score>best()
  if(record)localStorage.rushBest=score
  menu(hearts?'Made it to class!':'Missed the bell!')
  dialog.querySelector('section').innerHTML='<b>'+score+' points · '+stars+' stars</b><span>'+(record?'New personal best!':'Personal best · '+best())+'</span>'
  if(hearts){
   const reward=document.createElement('b')
   reward.textContent='★ Gold headphones available in Avatar'
   dialog.querySelector('section').append(reward)
  }
  button('Run again',start);button('Back to campus',()=>dialog.close())
 }
 function draw(renderer,ms){
  if(!state)return false
  const s=state,dt=previous?Math.min(.085,(ms-previous)/1000):0
  previous=ms
  players.forEach(o=>o.body.visible=false)
  s.time+=dt;s.wait-=dt;s.hit-=dt
  s.x+=(s.lane*laneX-s.x)*(1-Math.exp(-dt*16))
  if(s.wait<=0)s.distance+=dt*(4.2+s.lap*.9)
  s.jump=Math.max(0,s.jump-dt)
  const height=13*s.jump*(.66-s.jump)
  const z=20-s.distance
  runner.body.position.set(89-z,height+.06,s.x)
  runner.body.rotation.y=-Math.PI/2
  runner.body.rotation.z=(s.x-s.lane*laneX)*.085
  runner.body.visible=s.hit<0||Math.sin(s.time*39)>0
  runner.phase=s.time*14
  runner.pace=s.wait>0?0:1
  pose(runner,s.time,s.jump?.67:s.wait>0?0:.75*Math.sin(s.time*14))
  prompt.textContent=s.wait>0?'Sprint '+s.lap+'   •   '+Math.ceil(s.wait):s.hit>0?'Ouch!':s.combo>=3?'🔥 '+s.combo+' in a row':''
  for(const item of track.items){
   if(item.done)continue
   if(item.kind==='*'){
    item.g.rotation.y=Math.sin(s.time*3+item.distance)*.69
    item.g.position.y=1.06+Math.sin(s.time*5+item.distance)*.13
   }
   if(s.distance<item.distance)continue
   item.done=true
   if(item.kind==='*'){
    if(Math.abs(s.x-item.x)<1.14){
     item.g.visible=false
     s.combo++;s.score+=10*Math.min(5,s.combo);s.stars++
     note(520+Math.min(8,s.combo)*65,.19)
    }else s.combo=0
   }else if(item.kind==='='?height<.7:Math.abs(s.x-item.x)<.87&&height<1.2){
    s.hearts--;s.hit=.55;s.combo=0;note(115,.28)
   }
   update()
   if(!s.hearts){end();return true}
  }
  if(s.distance>41){
   s.score+=100;note(988,.38)
   if(s.lap===3){end();return true}
   s.lap++;s.distance=0;s.wait=1.55;s.lane=0;s.x=0;s.jump=0
   track.lap(s.lap);update();return true
  }
  camera.aspect=innerWidth/innerHeight
  camera.fov=camera.aspect<.8?81:60
  camera.updateProjectionMatrix()
  camera.position.set(89-z-6.1,3.55,s.x*.35)
  camera.lookAt(89-z+3,.68,s.x*.35)
  renderer.render(scene,camera)
  return true
 }
 $('rush').onclick=show
 document.querySelectorAll('[data-move]').forEach(b=>b.onpointerdown=e=>{e.preventDefault();action(b.dataset.move)})
 return {draw,key(e){
  if(!state)return false
  const cmd={ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right',' ':'jump',ArrowUp:'jump',w:'jump',Escape:'end'}[e.key]
  if(cmd&&!e.repeat)action(cmd)
  return true
 }}
}
