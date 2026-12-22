import {places,obstacles,zone} from './world.js'
import {route,stops,distance} from './routes.js'

const $=id=>document.getElementById(id)
// Place number badges beside entrances so players standing there stay visible.
const badge=({x,z})=>({x:x?x+Math.sign(x)*6:6,z})
const project=({x,z})=>[300+x*10,265+z*10]
const navy='#112444', gold='#ffd051'

function landscape() {
  const base=document.createElement('canvas')
  base.width=600
  base.height=500
  const ctx=base.getContext('2d')
  ctx.fillStyle='#93d69d'
  ctx.fillRect(0,0,600,500)
  function rect(x,z,w,h,color,radius=0) {
    const [a,b]=project({x,z})
    ctx.fillStyle=color
    ctx.beginPath()
    ctx.roundRect(a-w*5,b-h*5,w*10,h*10,radius)
    ctx.fill()
  }
  rect(0,-1,10,50,'#fff2d5')
  for(const z of [-11,5,-22]) rect(0,z,30,4,'#fff2d5',5)
  for(const [x,z,w,h] of obstacles) {
    if(w===1) {
      rect(x,z+.3,2.6,2.6,'#318867',14)
      rect(x,z-.3,2.3,2.3,'#51b776',14)
    } else {
      rect(x,z+.5,w,h,'#427b74',8)
      rect(x,z,w,h,'#fff6db',8)
      rect(x,z,w-.6,h-.6,'#de755b',6)
      if(h>10) rect(x,z,w-3,h-3,'#f39370',4)
    }
  }
  return base
}

export function campus({scene,players,self,menu,button,panel,dialog,visited,actions,travel,toast,day}) {
  const base=landscape(), mini=$('mini'), guide=$('guide')
  const dots=new THREE.InstancedMesh(new THREE.CircleGeometry(.19,10),
    new THREE.MeshBasicMaterial({color:0xffcf24}),80)
  dots.frustumCulled=false
  dots.count=0
  scene.add(dots)
  let target=null,selected=1,last=0,path=[],plan,tiles=[],heading=0
  const matrix=new THREE.Matrix4().makeRotationX(-Math.PI/2)
  function trail() {
    dots.count=0
    let length=0
    for(let i=1;i<path.length;i++) {
      const a=path[i-1],b=path[i],d=distance(a,b)
      length+=d
      for(let j=.7;j<d && dots.count<80;j+=.9)
        dots.setMatrixAt(dots.count++,matrix.setPosition(a.x+(b.x-a.x)*j/d,.05,a.z+(b.z-a.z)*j/d))
    }
    dots.instanceMatrix.needsUpdate=true
    const label=places[target][0]+' · '+(length?Math.ceil(length)+' m':'Recalculating')+'  ×'
    if(guide.textContent!==label) guide.textContent=label
  }
  function cancel() {
    target=null
    path=[]
    guide.hidden=true
    dots.count=0
  }
  guide.onclick=cancel

  function paint(canvas,focus,points) {
    const ctx=canvas.getContext('2d'), full=canvas===plan
    ctx.setTransform(canvas.width/600,0,0,canvas.height/500,0,0)
    ctx.drawImage(base,0,0)
    ctx.beginPath()
    for(const p of points) ctx.lineTo(...project(p))
    ctx.strokeStyle='#4b4ce2'
    ctx.lineWidth=full?8:14
    ctx.lineJoin='round'
    ctx.stroke()
    function pin(p,r,color,edge='white') {
      ctx.beginPath()
      ctx.arc(...project(p),r,0,2*Math.PI)
      ctx.fillStyle=color
      ctx.fill()
      ctx.strokeStyle=edge
      ctx.lineWidth=full?4:6
      ctx.stroke()
    }
    for(const [i,stop] of stops.entries()) {
      pin(stop,full?10:16,i===focus?gold:navy)
      if(full) {
        pin(badge(stop),22,i===focus?gold:navy)
        ctx.font='bold 25px system-ui'
        ctx.textAlign='center'
        ctx.fillStyle=i===focus?navy:'white'
        const [x,y]=project(badge(stop))
        ctx.fillText(i+1,x,y+9)
      }
    }
    for(const player of players.values())
      if(player!==self()) pin(player.p,full?8:13,'#36f1cb',navy)
    const me=self()
    if(!me) return
    ctx.save()
    ctx.translate(...project(me.body.position))
    ctx.rotate(-heading)
    if(!full) ctx.scale(1.6,1.6)
    ctx.beginPath()
    ctx.moveTo(0,-21)
    ctx.lineTo(14,14)
    ctx.lineTo(0,9)
    ctx.lineTo(-14,14)
    ctx.closePath()
    ctx.fillStyle='#2258fa'
    ctx.fill()
    ctx.strokeStyle='white'
    ctx.lineWidth=4
    ctx.stroke()
    ctx.restore()
  }

  function refresh() {
    const p=self()?.p
    const counts=places.map(()=>0)
    for(const player of players.values()) if(player!==self()) counts[zone(player.p.x,player.p.z)]++
    tiles.forEach((tile,i)=>{
      tile.setAttribute('aria-pressed',i===selected)
      const label=(i+1)+'  '+places[i][0]+(visited.has(i)?' ✓':'')
      if(tile.textContent!==label) tile.textContent=label
    })
    const preview=p?route(p,selected):[]
    paint(plan,selected,preview)
    const here=p && distance(p,stops[selected])<3.8
    const n=counts[selected]
    $('details').textContent=actions[selected]+' · '+(n?n+' other'+(n===1?'':'s')+' here':'Quiet')
    $('walk').textContent=here?'My day':'Walk here'
    $('walk').disabled=!p
    $('jump').disabled=!p||here
  }

  function open(index) {
    selected=index??target??places.findIndex((_,i)=>i&&!visited.has(i))
    if(selected<0) selected=0
    menu('Campus map')
    panel.className='directory'
    panel.innerHTML='<canvas id="plan" width="600" height="500" aria-label="Campus landmarks and walking route"></canvas><div class="legend"><span>▲ You</span>　 ● Others　 <b>● Selected</b></div><div id="tiles"></div><div id="details"></div><div id="choices"></div>'
    plan=$('plan')
    plan.onclick=e=>{
      const x=e.offsetX*600/plan.clientWidth,y=e.offsetY*500/plan.clientHeight
      const hit=stops.findIndex(p=>{
        const [a,b]=project(p)
        const [c,d]=project(badge(p))
        return Math.min(Math.hypot(x-a,y-b),Math.hypot(x-c,y-d))<45
      })
      if(hit>=0){selected=hit;refresh()}
    }
    tiles=places.map((_,i)=>button('',()=>{selected=i;refresh()},$('tiles')))
    button('',()=>{
      if(distance(self().p,stops[selected])<3.8) return day()
      target=selected
      guide.hidden=false
      dialog.close()
      last=0
    },$('choices')).id='walk'
    button('Fast travel',()=>{cancel();travel(selected)},$('choices')).id='jump'
    refresh()
  }
  $('radar').onclick=()=>open()
  function update(ms,yaw) {
    if(ms-last<150) return
    last=ms
    heading=yaw
    if(target!==null) {
      const p=self().p
      if(distance(p,stops[target])<3.8) {
        toast('Arrived · '+actions[target])
        cancel()
      } else {
        path=route(p,target)
        trail()
      }
    }
    paint(mini,target,path)
    if(dialog.open && plan?.isConnected) refresh()
  }
  return {open,update}
}
