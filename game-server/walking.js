import {route,distance,stops} from '../public/assets/caleb-life/routes.js'
import {facing,inside} from '../public/assets/caleb-life/world.js'

export function setupWalking(c,room,send){
  const p=c.p
  function cancel(){
    c.seated=null
    c.path=null
    c.seat=null
    c.input=null
    c.until=0
    p.emote=''
  }
  c.cancelWalk=cancel
  c.walkTo=(index)=>{
    if(!Number.isInteger(index)||!stops[index])return false
    const path=route({x:p.x,z:p.z},index)
    if(!path.length)return false
    cancel()
    c.path=path.slice(1)
    c.destination=index
    if(index>=11)c.seat=index
    return true
  }
  c.atTable=()=>[11,12].includes(c.seat)&&!c.path
  c.seatFree=index=>![...room.clients].some(other=>other!==c&&other.seat===index)
  c.walkCommand=(walk,now)=>{
    if(c.match)return send(c,{walkNotice:'Leave the match before moving.'})
    if(walk==='stop'){cancel();return}
    if(now-(c.lastWalk??-Infinity)<350)return
    c.lastWalk=now
    if(walk==='table'||walk==='bed'){
      const table=walk==='table'
      const roomId=table?3:2
      if(!table&&inside(p.x,p.z)!==roomId)return
      const options=table?[11,12]:c.bunk===undefined?[13,14]:[13+c.bunk%4]
      walk=!table&&c.bunk!==undefined?options[0]:options.find(c.seatFree)
      if(!walk)return send(c,{walkNotice:'Both places are taken.'})
    }else if(!Number.isInteger(walk)||walk<0||walk>10)return
    if(!c.walkTo(walk))send(c,{walkNotice:'Move clear of the wall and try again.'})
    else send(c,{walking:walk})
  }
}
export function walkTick(c){
  const {p,path,destination}=c
  const next=path[0],d=distance(p,next),ratio=d?Math.min(1,.22/d):1
  if(d>.001)p.a=Math.atan2(p.x-next.x,p.z-next.z)
  p.x+=(next.x-p.x)*ratio
  p.z+=(next.z-p.z)*ratio
  p.move=true
  if(ratio===1)path.shift()
  if(path.length)return
  c.path=null
  p.move=false
  const i=destination>5?destination-5:destination
  p.a=facing(i)+(destination>=1&&destination<=5?Math.PI:0)
  if(c.seat){
    p.a=c.seat===11?0:c.seat===12?Math.PI:c.seat%2?Math.PI:0
    p.emote='Sit'
    c.until=Infinity
  }
  c.arrive?.(destination)
  if(c.seated){const done=c.seated;c.seated=null;done()}
}
