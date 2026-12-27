import {playerName} from './account.js'
import {places,zone,inside} from './world.js'
import {tones,kits} from './student.js'

const $=id=>document.getElementById(id)
const name=playerName
const color=n=>'#'+n.toString(16).padStart(6,'0')
const clock=new Intl.DateTimeFormat(undefined,{hour:'2-digit',minute:'2-digit'})
function add(parent,tag,cls,text='') {
  const item=document.createElement(tag)
  item.className=cls
  item.textContent=text
  parent.append(item)
  return item
}
function face(parent,look=[0,0]) {
  const badge=add(parent,'span','portrait')
  badge.setAttribute('aria-hidden','true')
  badge.style.setProperty('--skin',color(tones[look[0]]))
  badge.style.setProperty('--shirt',color(kits[look[1]]))
  add(badge,'span','hair')
}

export function social({flatOf,players,self,panel,dialog,menu,button,locate,send,connected,toast}) {
  const muted=new Set(), history=[], unread=new Set()
  const area=()=>self()?zone(self().p.x,self().p.z):0
  const links=new Map(), pending=new Set()
  let enabled=false, filter='All', peer=null
  const inHall=()=>self()&&inside(self().p.x,self().p.z)===2
  const localKey=key=>inHall()?key+'-hall-'+flatOf(self().p.id):key
  const channel=()=>peer!==null?'dm-'+peer:localKey(scope==='nearby'?'nearby':area())
  const distance=p=>self()&&(!inHall()||flatOf(p.id)===flatOf(self().p.id))&&inside(p.x,p.z)===inside(self().p.x,self().p.z)?Math.hypot(self().p.x-p.x,self().p.z-p.z):Infinity
  let scope='area',lastKey='',lastPost=0,shownChannel
  const active=id=>dialog.open && $(id)
  const nav=document.querySelectorAll('nav button')
  function badge() {
    nav[1].classList.toggle('unread',pending.size>0 || [...links.values()].includes('incoming'))
    nav[2].classList.toggle('unread',unread.size>0)
    for(const id of ['area','nearby']) $('tab-'+id)?.classList.toggle('unread',unread.has(localKey(id==='area'?area():id)))
  }
  let nearbySupported=false
  function reset(supported,friends) {
    enabled=friends
    links.clear()
    pending.clear()
    peer=null
    nearbySupported=supported
    history.length=0
    muted.clear()
    unread.clear()
    badge()
    if(active('roster')||active('thread')) dialog.close()
  }
  function contact(m) {
    if(m.socialError) {
      if(active('notice')) $('notice').textContent=m.socialError
      else if(active('feedback')) $('feedback').textContent=m.socialError
      else toast(m.socialError)
      return
    }
    if(m.direct) {
      const other=m.from===self()?.p.id?m.to:m.from
      if(links.get(other)!=='friends'||muted.has(other)) return
      history.push({...m,key:'dm-'+other,chat:m.text??'Meet me at '+places[m.place][0],
        time:clock.format(new Date()),look:players.get(m.from)?.p.look})
      if(history.length>100) history.shift()
      if(active('thread') && peer===other) renderChat(true)
      else if(m.from===other) {
        pending.add(other)
        if(!dialog.open) toast('New message from '+name(other))
      }
    } else {
      const {contact:id,state}=m
      if(state==='left') links.delete(id)
      else links.set(id,state)
      if(state==='blocked') muted.add(id)
      if(state!=='friends') {
        pending.delete(id)
        for(let i=history.length-1;i>=0;i--) if(history[i].key==='dm-'+id) history.splice(i,1)
        if(active('thread') && peer===id) people()
      }
      if(!dialog.open && state==='incoming') toast(name(id)+' sent a friend request')
      if(!dialog.open && state==='friends') toast('You and '+name(id)+' are now friends')
    }
    if(active('roster')) roster(true)
    badge()
  }
  function receive(m) {
    if(muted.has(m.from)) return
    const key=localKey(m.scope==='nearby'?'nearby':m.area)
    history.push({...m,key,time:clock.format(new Date()),look:players.get(m.from)?.p.look})
    if(history.length>100) history.shift()
    if(active('thread') && key===channel()) renderChat(true)
    else if(m.from!==self()?.p.id) {
      unread.add(key)
      badge()
      if(!dialog.open) toast(name(m.from)+' · '+m.chat)
    }
  }
  function people(tab) {
    peer=null
    filter=tab==='Requests'?'Requests':'All'
    menu('People')
    panel.className='social'
    panel.innerHTML='<div class="signal" id="population"></div><input id="find" type="search" placeholder="Search guest or location" aria-label="Search this room"><div class="channels" id="views"></div><div id="roster"></div><div id="feedback" role="status">Friends and messages last for this room session.</div>'
    if(enabled) for(const title of ['All','Requests','Friends']) button(title,()=>{
      filter=title
      $('find').value=''
      roster(true)
    },$('views'))
    else $('views').remove()
    $('find').oninput=()=>roster(true)
    lastKey=''
    roster(true)
  }
  function roster(force=false) {
    const query=$('find').value.trim().toLowerCase()
    const others=Array.from(players.values()).filter(o=>o!==self()).map(o=>o.p)
    const here=others.filter(p=>distance(p)<=8).length
    const key=others.map(p=>[p.id,flatOf(p.id),zone(p.x,p.z),inside(p.x,p.z),distance(p)<=8,p.look,muted.has(p.id)].join()).join('|')+'#'+players.size
    if(!force && key===lastKey) return
    lastKey=key
    $('population').textContent=players.size+' in this room  ·  '+here+' nearby'
    const root=$('roster')
    root.replaceChildren()
    const states=[...links.values()]
    for(const [i,b] of Array.from($('views')?.children||[]).entries()) {
      const title=['All','Requests','Friends'][i]
      b.setAttribute('aria-pressed',filter===title)
      if(i===1)b.textContent='Requests '+states.filter(s=>s==='incoming').length
      if(i===2)b.textContent='Friends '+states.filter(s=>s==='friends').length
    }
    for(const p of others.sort((a,b)=>distance(a)-distance(b))) {
      const place=places[zone(p.x,p.z)][0]+(inside(p.x,p.z)===2?' · Room '+(204+flatOf(p.id)):inside(p.x,p.z)?' · Inside':'')
      if(!(name(p.id)+' '+place).toLowerCase().includes(query)) continue
      const state=links.get(p.id)
      if(filter==='Requests' && state!=='incoming') continue
      if(filter==='Friends' && state!=='friends') continue
      const row=add(root,'div','person')
      face(row,p.look)
      const info=add(row,'div','personInfo',name(p.id))
      add(info,'div','sub',place+(distance(p)<=8?' · Nearby':''))
      button('Map',()=>{
        const live=players.get(p.id)?.p
        if(live) locate(zone(live.x,live.z))
        else roster(true)
      },row)
      if(state==='blocked') { add(row,'span','sub','Blocked');continue }
      const toggle=button(muted.has(p.id)?'Unmute':'Mute',()=>{
        if(!muted.delete(p.id)) muted.add(p.id)
        roster(true)
      },row)
      toggle.className='quiet'
      if(!enabled) continue
      const controls=add(row,'div','contactActions')
      function action(label,kind,confirmText) {
        button(label,()=>{
          if(confirmText && !window.confirm(confirmText)) return
          send({action:kind,to:p.id})
        },controls)
      }
      if(!state) action('Add friend','request')
      if(state==='incoming') { action('Accept','accept');action('Decline','remove') }
      if(state==='sent') action('Cancel request','remove')
      if(state==='friends') {
        const message=button(muted.has(p.id)?'Unmute to chat':'Message',()=>{
          muted.delete(p.id)
          chat('direct',p.id)
        },controls)
        message.classList.toggle('unread',pending.has(p.id))
        action('Remove','remove','Remove this friend for this session?')
      }
      if(state==='closed') add(controls,'span','sub','Contact closed')
      action('Block','block','Block contact and hide messages for this room session?')
    }
    if(!root.childElementCount) add(root,'div','empty',filter==='Friends'?'Add a friend from All to start a private chat.':filter==='Requests'?'No pending requests.':others.length?'No matches in this room.':'You’re first here. Other players will appear as they join.')
  }
  function chat(next='area',recipient=null) {
    peer=recipient
    pending.delete(peer)
    scope=next
    menu(peer===null?'Campus chat':name(peer))
    panel.className='social'
    panel.innerHTML='<div class="channels"><button id="tab-area">Area</button><button id="tab-nearby">Nearby</button></div><div class="signal" id="audience"></div><div role="log" id="thread"></div><div id="chips"></div><form id="compose"><input autocomplete="off" aria-label="Message" placeholder="Say something…" maxlength="120" id="draft"><button>Send</button></form><div id="notice" role="status"></div>'
    $('tab-nearby').disabled=!nearbySupported
    if(!nearbySupported) $('tab-nearby').textContent='Nearby offline'
    for(const id of ['area','nearby']) $('tab-'+id).onclick=()=>{
      scope=id
      $('notice').textContent=''
      renderChat(true)
    }
    if(peer!==null) {
      const tabs=panel.querySelector('.channels')
      tabs.replaceChildren()
      button('‹ People',people,tabs)
      button('Invite here',()=>{
        if(connected())send({action:'invite',to:peer})
      },tabs).className='invite'
    }
    for(const phrase of ['Hey 👋','Meet here?','Let’s go!']) button(phrase,()=>{
      $('draft').value=phrase
      $('draft').focus()
    },$('chips'))
    $('compose').onsubmit=e=>{
      e.preventDefault()
      const draft=$('draft'), text=draft.value.trim()
      if(!text || (scope==='nearby' && !nearbySupported)) return
      if(!connected()) { $('notice').textContent='Reconnecting. Try again shortly.';return }
      if(Date.now()-lastPost<1250) { $('notice').textContent='Wait a moment, then tap Send.';return }
      lastPost=Date.now()
      if(peer!==null) send({action:'message',text,to:peer})
      else send({chat:text,scope})
      draft.value=''
      $('notice').textContent=''
    }
    renderChat(true)
  }
  function renderChat(force) {
    const key=channel()
    if(!force && shownChannel===key) return
    shownChannel=key
    unread.delete(key)
    for(const id of ['area','nearby']) $('tab-'+id)?.setAttribute('aria-pressed',id===scope)
    $('audience').textContent=peer!==null?'Private · just you two':scope==='area'?(inHall()?'Room '+(204+flatOf(self().p.id))+' · Inside only':'Public · '+places[area()][0]):'Nearby · 8 m in this space'
    badge()
    const thread=$('thread')
    thread.replaceChildren()
    for(const item of history.filter(m=>m.key===key&&!muted.has(m.from)).slice(-30)) {
      const mine=item.from===self()?.p.id
      const line=add(thread,'div',mine?'line mine':'line')
      if(!mine) face(line,item.look)
      const body=add(line,'div','bubble')
      add(body,'div','stamp',(mine?'You':name(item.from))+' · '+item.time)
      add(body,'div','words',item.chat)
      if(item.direct && item.place!==undefined) button('View on map',()=>locate(item.place),body)
    }
    if(!thread.childElementCount) add(thread,'div','empty','Start the conversation. Keep personal details private.')
    thread.scrollTop=thread.scrollHeight
    if(force && !document.activeElement?.matches('input'))dialog.scrollTop=0
  }
  function update(){
    if(active('roster')) roster()
    if(active('thread')) renderChat(false)
  }
  const friendIds=()=>Array.from(links.keys()).filter(id=>links.get(id)==='friends')
  function inbox(){
    const requests=[...links.values()].filter(state=>state==='incoming').length
    const threads=friendIds().filter(id=>!muted.has(id)).map(id=>{
      const last=history.findLast(m=>m.key==='dm-'+id)
      return {id,unread:pending.has(id),preview:last?.chat??'Start a conversation'}
    }).sort((a,b)=>Number(b.unread)-Number(a.unread))
    return {threads,requests,alerts:requests+threads.filter(t=>t.unread).length}
  }
  return {inbox,people,chat,receive,contact,reset,update,friendIds}
}
