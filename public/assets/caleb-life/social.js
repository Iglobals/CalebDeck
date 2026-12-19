import {places,zone} from './world.js'
import {tones,kits} from './student.js'

const $=id=>document.getElementById(id)
const name=id=>'Guest '+id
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

export function social({players,self,panel,dialog,menu,button,locate,send,connected,toast}) {
  const muted=new Set(), history=[], unread=new Set()
  const area=()=>self()?zone(self().p.x,self().p.z):0
  const channel=()=>scope==='nearby'?'nearby':area()
  const distance=p=>self()?Math.hypot(self().p.x-p.x,self().p.z-p.z):Infinity
  let scope='area',lastKey='',lastPost=0,shownChannel
  const active=id=>dialog.open && $(id)
  const nav=document.querySelectorAll('nav button')
  function badge() {
    nav[2].classList.toggle('unread',unread.size>0)
    for(const id of ['area','nearby']) $('tab-'+id)?.classList.toggle('unread',unread.has(id==='area'?area():id))
  }
  let nearbySupported=false
  function reset(supported) {
    nearbySupported=supported
    history.length=0
    muted.clear()
    unread.clear()
    badge()
    if(active('roster')||active('thread')) dialog.close()
  }
  function receive(m) {
    if(muted.has(m.from)) return
    const key=m.scope==='nearby'?'nearby':m.area
    history.push({...m,key,time:clock.format(new Date()),look:players.get(m.from)?.p.look})
    if(history.length>100) history.shift()
    if(active('thread') && key===channel()) renderChat(true)
    else if(m.from!==self()?.p.id) {
      unread.add(key)
      badge()
      if(!dialog.open) toast(name(m.from)+' · '+m.chat)
    }
  }
  function people() {
    menu('People')
    panel.className='social'
    panel.innerHTML='<div class="signal" id="population"></div><input id="find" type="search" placeholder="Search guest or location" aria-label="Search this room"><div id="roster"></div>'
    $('find').oninput=()=>roster(true)
    lastKey=''
    roster(true)
  }
  function roster(force=false) {
    const query=$('find').value.trim().toLowerCase()
    const others=Array.from(players.values()).filter(o=>o!==self()).map(o=>o.p)
    const here=others.filter(p=>distance(p)<=8).length
    const key=others.map(p=>[p.id,zone(p.x,p.z),distance(p)<=8,p.look,muted.has(p.id)].join()).join('|')+'#'+players.size
    if(!force && key===lastKey) return
    lastKey=key
    $('population').textContent=players.size+' in this room  ·  '+here+' nearby'
    const root=$('roster')
    root.replaceChildren()
    for(const p of others.sort((a,b)=>distance(a)-distance(b))) {
      const place=places[zone(p.x,p.z)][0]
      if(!(name(p.id)+' '+place).toLowerCase().includes(query)) continue
      const row=add(root,'div','person')
      face(row,p.look)
      const info=add(row,'div','personInfo',name(p.id))
      add(info,'div','sub',place+(distance(p)<=8?' · Nearby':''))
      button('Map',()=>{
        const live=players.get(p.id)?.p
        if(live) locate(zone(live.x,live.z))
        else roster(true)
      },row)
      const toggle=button(muted.has(p.id)?'Unmute':'Mute',()=>{
        if(!muted.delete(p.id)) muted.add(p.id)
        roster(true)
      },row)
      toggle.className='quiet'
    }
    if(!root.childElementCount) add(root,'div','empty',others.length?'No matches in this room.':'You’re first here. Other players will appear as they join.')
  }
  function chat(next='area') {
    scope=next
    menu('Campus chat')
    panel.className='social'
    panel.innerHTML='<div class="channels"><button id="tab-area">Area</button><button id="tab-nearby">Nearby</button></div><div class="signal" id="audience"></div><div role="log" id="thread"></div><div id="chips"></div><form id="compose"><input autocomplete="off" aria-label="Message" placeholder="Say something…" maxlength="120" id="draft"><button>Send</button></form><div id="notice" role="status"></div>'
    $('tab-nearby').disabled=!nearbySupported
    if(!nearbySupported) $('tab-nearby').textContent='Nearby offline'
    for(const id of ['area','nearby']) $('tab-'+id).onclick=()=>{
      scope=id
      $('notice').textContent=''
      renderChat(true)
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
      send({chat:text,scope})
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
    for(const id of ['area','nearby']) $('tab-'+id).setAttribute('aria-pressed',id===scope)
    $('audience').textContent=scope==='area'?'Public · '+places[area()][0]:'Public · within 8 m of you'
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
    }
    if(!thread.childElementCount) add(thread,'div','empty','Start the conversation. Keep personal details private.')
    thread.scrollTop=thread.scrollHeight
  }
  function update(){
    if(active('roster')) roster()
    if(active('thread')) renderChat(false)
  }
  return {people,chat,receive,reset,update}
}
