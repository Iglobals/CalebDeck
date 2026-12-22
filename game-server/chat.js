import {zone,inside} from '../public/assets/caleb-life/world.js'

export function relay(sender, clients, message, send, now) {
  const {chat,scope='area'}=message
  if(typeof chat!=='string' || !chat.trim() || chat.length>120) return
  if(scope!=='area' && scope!=='nearby') return
  if(now-(sender.lastChat??-Infinity)<1200) {
    send(sender,{chatError:'Wait a moment before sending again.'})
    return
  }
  sender.lastChat=now
  const {x,z,id}=sender.p
  const area=zone(x,z)
  const packet={from:id,chat:chat.trim(),area,scope}
  for(const peer of clients) {
    if(sender.links?.get(peer)==='blocked'||peer.links?.get(sender)==='blocked') continue
    const p=peer.p
    if(inside(x,z)===2&&sender.flat!==peer.flat)continue
    if(inside(x,z)!==inside(p.x,p.z))continue
    const audible=scope==='nearby' ? Math.hypot(x-p.x,z-p.z)<=8 : zone(p.x,p.z)===area
    if(audible) send(peer,packet)
  }
}
