import {places,inside,furnished} from './world.js'
import {edges,junctions,blocks,trees,sitesBySlot as sites} from './tour-map.js'
import {route,stops,distance,destination} from './routes.js'

const $=id=>document.getElementById(id)
const colors={Banking:'#207650',Residence:'#af572d',Academic:'#4e55a9',Recreation:'#218160',Sport:'#218160',Health:'#ce465d',Dining:'#c95618',Events:'#8538a7'}
const ink='#182939'
const color=p=>colors[p.category]||'#245574'
const glyph={Banking:'₦',Residence:'⌂',Academic:'▤',Health:'✚',Dining:'♨',Events:'♪',Recreation:'◎',Sport:'◎',Chapel:'✝',Entrance:'➜',Junction:'↻'}
const pins=sites.map((p,i)=>{
 const [x,z]=(i&&blocks.find(b=>b.room===i)?.front)||p.front
 return {x,z,name:places[i][0],i,site:p}
})
const T=THREE
export function campus({camera,scene,players,self,menu,button,panel,dialog,toast,day,travel}){
 const mini=$('mini'),guide=$('guide')
 let target=null,path=[],last=-Infinity,plan,selected=0,heading,show=true,scale=5,cx=0,cz=30,lastPin=-Infinity
 const dots=new T.InstancedMesh(new T.CircleGeometry(.19,10),new T.MeshBasicMaterial({color:0xffd260}),350)
 dots.frustumCulled=false;dots.count=0;scene.add(dots)
 const matrix=new T.Matrix4().makeRotationX(-Math.PI/2)
 const cancel=()=>{target=null;path=[];guide.hidden=true;dots.count=0}
 guide.onclick=cancel
 function trail(){
  dots.count=0
  let length=0
  for(let i=1;i<path.length;i++){
   const a=path[i-1],b=path[i],d=distance(a,b)
   length+=d
   for(let j=.5;j<d&&dots.count<350;j+=.94)
    dots.setMatrixAt(dots.count++,matrix.setPosition(a.x+(b.x-a.x)*j/d,.11,a.z+(b.z-a.z)*j/d))
  }
  dots.instanceMatrix.needsUpdate=true
  guide.textContent=places[target][0]+' · '+Math.ceil(length)+' m  ×'
 }
 const live=document.createElement('div')
 live.id='landmarks';document.body.append(live)
 const point=new T.Vector3()
 const tags=Array.from({length:4},()=>{const b=button('',()=>open(+b.dataset.slot),live);b.hidden=true;return b})
 function labels(ms,room){
  live.hidden=!!room||!show
  if(live.hidden||dialog.open||ms-lastPin<65)return
  lastPin=ms
  const me=self().body.position,used=[]
  for(const p of pins.filter(p=>distance(p,me)<35&&(p.i!==0||distance(p,me)>14)).sort((a,b)=>distance(a,me)-distance(b,me))){
   point.set(p.x,p.site.asset==='sport'?2:6.4,p.z).project(camera)
   if(point.z>1||point.z<0)continue
   const x=(1+point.x)*innerWidth/2,y=(1-point.y)*innerHeight/2
   const width=12+p.name.length*3.5
   if((x>innerWidth-150&&y<205)||x<width||x>innerWidth-width||y<(innerHeight<540?68:153)||y>innerHeight*.6)continue
   if(used.some(a=>Math.abs(a.y-y)<43&&Math.abs(a.x-x)<a.width+width))continue
   const b=tags[used.length]
   if(b.dataset.slot!==String(p.i)){
    b.dataset.slot=p.i;b.textContent=p.name;b.style.setProperty('--pin',color(p.site))
   }
   b.hidden=false;b.style.transform='translate('+Math.round(x)+'px,'+Math.round(y)+'px) translate(-50%,-100%)'
   used.push({x,y,width})
   if(used.length===tags.length)break
  }
  for(let i=used.length;i<tags.length;i++)tags[i].hidden=true
 }
 let hits=[]
 function draw(canvas,points){
  const full=canvas===plan,ctx=canvas.getContext('2d')
  const w=full?canvas.clientWidth:150,h=full?canvas.clientHeight:125
  if(!w||!h)return
  const me=self().body.position
  const zoom=full?scale:2.65
  const X=x=>w/2+(x-(full?cx:me.x))*zoom,Z=z=>h/2+(z-(full?cz:me.z))*zoom
  if(full&&(canvas.width!==w*2||canvas.height!==h*2)){canvas.width=w*2;canvas.height=h*2}
  ctx.setTransform(2,0,0,2,0,0)
  const rect=(x,z,width,depth,c)=>{ctx.fillStyle=c;ctx.fillRect(X(x-width/2),Z(z-depth/2),width*zoom,depth*zoom)}
  const dot=(x,y,r,c)=>{ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()}
  ctx.fillStyle='#d4e4c8';ctx.fillRect(0,0,w,h)
  rect(37,-47,23,28,'#cf9071');rect(37,-47,19,25,'#80ba87')
  rect(55,-40,10,12,'#f8b777');rect(55,-54,10,12,'#73b5c2')
  for(const [x,z] of trees)dot(X(x),Z(z),zoom*1.7,'#85b584')
  for(const {front:[x,z,q],width} of blocks){
   const a=x-3*Math.sin(q*Math.PI/2),b=z-3*Math.cos(q*Math.PI/2)
   const dx=q%2?6:width,dz=q%2?width:6
   rect(a+.45,b+.8,dx+1,dz+1,'#98b495');rect(a,b,dx+1,dz+1,'#fff8e9')
   rect(a,b,dx,dz,'#d29876');rect(a,b,dx*.88,dz*.65,'#ecb48c')
  }
  ctx.lineCap='round';ctx.lineJoin='round'
  ctx.beginPath()
  for(const [a,b] of edges){
   ctx.moveTo(X(junctions[a][0]),Z(junctions[a][1]));ctx.lineTo(X(junctions[b][0]),Z(junctions[b][1]))
  }
  for(const [c,k] of [['#f4ecdc',7.6],['#a9b5b5',5.2]]){
   ctx.strokeStyle=c;ctx.lineWidth=k*zoom;ctx.stroke()
  }
  ctx.beginPath()
  for(const p of points)ctx.lineTo(X(p.x),Z(p.z))
  ctx.strokeStyle='#326cf3';ctx.lineWidth=4;ctx.stroke()
  if(full){
   hits=[]
   const taken=[]
   const ordered=[pins[selected],...pins.filter(p=>p.i!==selected)]
   for(const p of ordered){
    const x=X(p.x),y=Z(p.z)-12
    if(x<0||y<0||x>w||y>h||hits.some(a=>Math.hypot(x-a.x,y-a.y)<30))continue
    hits.push({x,y,i:p.i})
    const c=p.i===selected?'#1556e5':color(p.site)
    ctx.fillStyle='white';ctx.beginPath();ctx.moveTo(x-7,y+9);ctx.lineTo(x+7,y+9);ctx.lineTo(x,y+19);ctx.fill()
    dot(x,y,15,'white');dot(x,y,13,c)
    ctx.fillStyle='white';ctx.textAlign='center';ctx.font='bold 15px system-ui'
    ctx.fillText(glyph[p.site.category]||'◆',x,y+5)
   }
   for(const {x,y,i} of hits){
    if(!show&&i!==selected)continue
    ctx.font='650 12px system-ui'
    const name=places[i][0],half=ctx.measureText(name).width/2+8
    if(i!==selected&&(taken.some(a=>Math.abs(a.y-y)<25&&Math.abs(a.x-x)<a.half+half)||hits.some(a=>Math.abs(a.y-y+29)<24&&Math.abs(a.x-x)<half+13)))continue
    ctx.beginPath();ctx.roundRect(x-half,y-41,half*2,23,9)
    ctx.fillStyle=i===selected?ink:'#ffffffef';ctx.fill()
    ctx.fillStyle=i===selected?'white':ink;ctx.fillText(name,x,y-25)
    taken.push({x,y,half})
   }
  }else for(const pin of pins)dot(X(pin.x),Z(pin.z),4,color(pin.site))
  for(const {p} of players.values())if(p.id!==self().p.id)dot(X(p.x),Z(p.z),5,'#00a982')
  ctx.save();ctx.translate(X(me.x),Z(me.z));ctx.rotate(-heading)
  dot(0,0,18,'#3973ef36');ctx.beginPath();ctx.moveTo(0,-12);ctx.lineTo(9,10);ctx.lineTo(0,6);ctx.lineTo(-9,10);ctx.closePath()
  ctx.fillStyle='#235bee';ctx.strokeStyle='white';ctx.lineWidth=4;ctx.stroke();ctx.fill();ctx.restore()
 }
 function focus(x,z){
  cx=x;cz=z
  // Keep the chosen pin in the uncovered area above the destination card.
  if(innerHeight>540)cz+=44/scale
  draw(plan,path)
 }
 function choose(i){
  selected=i
  $('pick').value=i
  const stop=destination(i),p=pins[i]
  path=route(self().p,stop)
  const length=path.slice(1).reduce((n,a,k)=>n+distance(a,path[k]),0)
  $('mapName').textContent=p.name
  $('details').textContent=p.site.category+' · '+(length<2?'Here':Math.ceil(length)+' m away')
  $('walk').textContent=furnished(i)?(inside(self().p.x,self().p.z)===i?'My day':'Walk inside'):'Walk here'
  $('jump').hidden=!furnished(i)
  focus(p.x,p.z)
 }
 function open(index){
  if(!self())return
  menu('Campus map')
  panel.className='atlas'
  panel.innerHTML=`<canvas id="plan" aria-label="Campus map with selectable landmarks"></canvas>
   <div class="mapTop"><select id="pick" aria-label="Find a place"></select><button id="names">Names</button></div>
   <div class="zoom"><button aria-label="Zoom in">+</button><button aria-label="Zoom out">−</button><button aria-label="My location">◎</button><button aria-label="Overview">⤢</button></div>
   <div class="mapSheet"><div id="details"></div><div id="mapName"></div><div id="choices"></div></div>`
  plan=$('plan')
  for(const p of [...pins].sort((a,b)=>a.name.localeCompare(b.name)))$('pick').add(new Option(p.name,p.i))
  $('pick').add(new Option('Praise Hall · location pending',''))
  $('pick').lastChild.disabled=true
  $('pick').onchange=e=>choose(+e.target.value)
  const names=$('names')
  names.setAttribute('aria-pressed',show)
  names.onclick=()=>{show=!show;names.setAttribute('aria-pressed',show);draw(plan,path)}
  const [plus,minus,locate,all]=panel.querySelectorAll('.zoom button')
  const zoom=f=>{scale=Math.max(1,Math.min(18,scale*f));draw(plan,path)}
  plus.onclick=()=>zoom(1.4);minus.onclick=()=>zoom(1/1.4)
  locate.onclick=()=>{scale=6;focus(self().p.x,self().p.z)}
  all.onclick=()=>{scale=Math.min((plan.clientWidth-50)/210,(plan.clientHeight-200)/155);focus(51,-24)}
  let drag
  plan.onwheel=e=>{e.preventDefault();zoom(e.deltaY<0?1.2:1/1.2)}
  plan.onpointerdown=e=>{plan.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,cx,cz]}
  plan.onpointermove=e=>{
   if(!plan.hasPointerCapture(e.pointerId))return
   cx=Math.max(-55,Math.min(158,drag[2]-(e.clientX-drag[0])/scale))
   cz=Math.max(-105,Math.min(75,drag[3]-(e.clientY-drag[1])/scale))
   draw(plan,path)
  }
  plan.onpointerup=e=>{
   if(!drag||Math.hypot(e.clientX-drag[0],e.clientY-drag[1])>8)return
   const hit=hits.find(p=>Math.hypot(e.offsetX-p.x,e.offsetY-p.y)<20)
   if(hit)choose(hit.i)
  }
  button('',()=>{
   if(furnished(selected)&&inside(self().p.x,self().p.z)===selected)return day()
   travel(furnished(selected)?selected+5:destination(selected))
  },$('choices')).id='walk'
  button('Entrance',()=>travel(selected),$('choices')).id='jump'
  button('Directions',()=>{target=selected;guide.hidden=false;dialog.close();last=-Infinity},$('choices')).id='guideRoute'
  scale=innerWidth<580?4.6:6
  choose(index??target??0)
 }
 $('radar').onclick=()=>open()
 function update(ms,yaw){
  if(ms-last<200)return
  last=ms;heading=yaw
  if(dialog.open&&plan?.isConnected){draw(plan,path);return}
  if(target!==null){
   const p=self().p,index=destination(target)
   if(distance(p,stops[index])<2){toast('Arrived · '+places[target][0]);cancel()}
   else{path=route(p,index);trail()}
  }
  draw(mini,target===null?[]:path)
 }
 return {open,update,cancel,labels}
}
