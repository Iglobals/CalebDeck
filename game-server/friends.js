import {zone} from '../public/assets/caleb-life/world.js'

// Pair state belongs to these two connections, never to a reusable guest number.
export function attachFriends(client,room,send) {
  client.links=new Map()
  client.once('close',()=>{
    for(const peer of client.links.keys()) {
      peer.links.delete(client)
      send(peer,{contact:client.p.id,state:'left'})
    }
    client.links.clear()
  })
  return (msg,now)=>{
    const peer=Array.from(room.clients).find(other=>other.p.id===msg.to)
    const fail=error=>send(client,{socialError:error})
    if(!peer || peer===client || peer.readyState!==1) return fail('Guest unavailable.')
    const previous=client.links.get(peer)
    const other=peer.links.get(client)
    function change(a,b) {
      if(a!=='friends' && client.match?.seats.includes(peer)) client.leaveAyo()
      client.links.set(peer,a)
      peer.links.set(client,b)
      send(client,{contact:peer.p.id,state:a})
      send(peer,{contact:client.p.id,state:b})
    }
    if(msg.action==='block') {
      if(previous!=='blocked') change('blocked',other==='blocked'?'blocked':'closed')
      return
    }
    if(previous==='blocked'||other==='blocked') return fail('Contact unavailable.')
    switch(msg.action) {
      case 'request':
        if(previous) return
        if(now-(client.lastRequest??-Infinity)<1500) return fail('Wait before sending another request.')
        client.lastRequest=now
        return change('sent','incoming')
      case 'accept':
        if(previous==='incoming' && other==='sent') change('friends','friends')
        return
      case 'remove':
        if(['incoming','sent','friends'].includes(previous)) change('closed','closed')
        return
      case 'message':
      case 'invite': {
        if(previous!=='friends'||other!=='friends') return fail('Only current friends can message.')
        const invite=msg.action==='invite'
        if(!invite && (typeof msg.text!=='string'||!msg.text.trim()||msg.text.length>120)) return
        if(now-(client.lastChat??-Infinity)<1200) return fail('Wait a moment before sending again.')
        client.lastChat=now
        const {x,z,id}=client.p
        const packet={direct:true,from:id,to:peer.p.id,...(invite?{place:zone(x,z)}:{text:msg.text.trim()})}
        send(client,packet)
        send(peer,packet)
      }
    }
  }
}
