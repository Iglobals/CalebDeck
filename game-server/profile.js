// Never copy the CalebDeck user document, Firebase identity or tokens to the room.
export function preferences(data) {
  const nickname=typeof data?.nickname==='string'?data.nickname.trim():''
  if(!/^[A-Za-z][A-Za-z0-9_]{2,15}$/.test(nickname))return null
  if(/^(admin|moderator|calebdeck|support|staff)$/i.test(nickname))return null
  const {bed}=data
  if(!Number.isInteger(bed)||bed<0||bed>=28)return null
  return {nickname,bed}
}

export async function loadProfile(c,ref,send,enter) {
  const saved=(await ref.get()).data()
  if(c.readyState!==1)return
  const profile=preferences(saved)
  if(profile){
    enter(profile)
    return
  }
  const timeout=setTimeout(()=>c.close(4005),300000)
  c.once('close',()=>clearTimeout(timeout))
  function setup(raw,binary){
    if(binary||raw.length>512)return c.close(1009)
    let input
    try{input=JSON.parse(raw.toString())}catch{return c.close(4003)}
    const next=preferences(input?.profile)
    if(!next)return send(c,{profileError:'Choose another nickname and a valid bunk.'})
    c.off('message',setup)
    ref.set(next).then(()=>{
      clearTimeout(timeout)
      if(c.readyState===1)enter(next)
    }).catch(()=>c.close(4010))
  }
  c.on('message',setup)
  send(c,{onboarding:true})
}

export function attachProfile(c,room,ref,send){
  function announce(){
    const names=Object.fromEntries([...room.clients].map(peer=>[peer.p.id,peer.profile.nickname]))
    for(const peer of room.clients)send(peer,{names})
  }
  announce()
  c.once('close',announce)
  let pending=false,last=-Infinity
  return async (data,now)=>{
    const next=preferences(data)
    if(!next)return send(c,{profileError:'Choose another nickname and a valid bunk.'})
    if(pending||now-last<3000)return send(c,{profileError:'Wait a few seconds before saving again.'})
    last=now
    pending=true
    try{
      await ref.set(next)
      if(c.readyState!==1)return
      c.profile=next
      announce()
      send(c,{profileSaved:next})
    }catch{
      send(c,{profileError:'Could not save. Try again.'})
    }finally{pending=false}
  }
}
