// Never copy the CalebDeck user document, Firebase identity or tokens to the room.
export function preferences(data) {
  const nickname=typeof data?.nickname==='string'?data.nickname.trim():''
  if(!/^[A-Za-z][A-Za-z0-9_]{2,15}$/.test(nickname))return null
  if(/^(admin|moderator|calebdeck|support|staff)$/i.test(nickname))return null
  const {bed}=data
  if(!Number.isInteger(bed)||bed<0||bed>=28)return null
  return {nickname,bed}
}

export function validLook(value) {
  return Array.isArray(value)&&[4,11].includes(value.length)&&value.every(n=>Number.isInteger(n)&&n>=0&&n<4)
}

// Older documents contain just the onboarding preferences. Ignore malformed
// optional fields independently, without sending the player through setup again.
export function savedProfile(data) {
  const next=preferences(data)
  if(!next)return null
  if(validLook(data.look))next.look=[...data.look]
  if(Number.isInteger(data.decor)&&data.decor>=0&&data.decor<24)next.decor=data.decor
  return next
}

export async function loadProfile(c,ref,send,enter) {
  const saved=(await ref.get()).data()
  if(c.readyState!==1)return
  const profile=savedProfile(saved)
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
  let pending=false
  const last=new Map()
  // Serialize writes to this small game-only document. Movement, joining,
  // trying on clothing and previewing a duvet must never write to Firestore.
  async function save(patch,key,now){
    const fail=reason=>send(c,key==='profile'?{profileError:reason}:{appearanceError:reason})
    if(pending||now-(last.get(key)??-Infinity)<3000)return fail('Wait a few seconds and save again.')
    last.set(key,now)
    pending=true
    const next=savedProfile({...c.profile,...patch})
    try{
      await ref.set(next)
      if(c.readyState!==1)return
      c.profile=next
      if(key==='profile'){
        announce()
        send(c,{profileSaved:next})
      }else send(c,{appearanceSaved:next,field:key})
    }catch{
      fail('Could not save to your profile. Try again.')
    }finally{pending=false}
  }
  c.saveLook=(look,now)=>validLook(look)&&save({look},'look',now)
  c.saveDecor=(decor,now)=>Number.isInteger(decor)&&decor>=0&&decor<24&&save({decor},'decor',now)
  return (data,now)=>{
    const next=preferences(data)
    if(!next)return send(c,{profileError:'Choose another nickname and a valid bunk.'})
    return save(next,'profile',now)
  }
}
