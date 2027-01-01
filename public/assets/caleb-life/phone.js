import {playerName} from './account.js'
import {places} from './world.js'

const apps=[
 ['Jobs','M4 7h16v13H4z M9 7V4h6v3M4 12q8 4 16 0M12 12v3','#ffb456','#d4451b'],
 ['Store','M5 8h14l2 13H3zM9 11V6a3 3 0 0 1 6 0v5','#fe8ec1','#d62d7c'],
 ['Album','M3 4h18v16H3zM3 17l6-6 4 4 3-3 5 5M15 8h1','#60d8fb','#145dc7'],
 ['Inbox','M3 5h18v14H3zM3 6l9 7 9-7','#a896ff','#5c48dd'],
 ['Ayo','M3 5h18v14H3zM7 10v-1m5 1v-1m5 1v-1M7 15v-1m5 1v-1m5 1v-1','#f7b475','#963718'],
 ['Rush','M13 3 7 9l4 3-3 4H3M11 12l5 2 2 7M13 4l3 5h5M3 5h4M2 10h2','#ff8960','#d22f3a'],
 ['Avatar','M8 3q4 6 8 0l6 4-3 5-2-1v10H7V11l-2 1-3-5z','#b498ff','#6b40d0'],
 ['Settings','M4 7h4m6 0h6M4 17h8m6 0h2M14 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0M18 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0','#97a5b9','#445368'],
 ['Wallet','M4 7l13-4v4M3 7h18v13H3zM21 11h-6v5h6','#ffc859','#ed8c17'],
 ['Map','M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3zM9 3v15M15 6v15','#51e9ce','#089b8d'],
 ['Chat','M3 5h18v13H10l-5 3v-3H3zM7 11h.1m4.9 0h.1m4.9 0h.1','#71ef88','#12aa4c'],
 ['People','M15 21v-2a6 6 0 0 0-12 0v2M9 11a4 4 0 1 1 0-8 4 4 0 1 1 0 8M16 4q6 3 0 7M17 14q5 1 4 7','#77baff','#2755e3']
]
const names=['Navy','Clay','Forest','Orchid']
function add(parent,tag,text='',cls=''){
 const node=document.createElement(tag)
 node.textContent=text
 node.className=cls
 parent.append(node)
 return node
}
export function makePhone({openCamera,settings,avatar,playAyo,sprint,schedule,menu,panel,button,icon,dialog,social,send,walk,travel,day,toast,capture,location}){
 let state,photo,view
 const album=[],assignment=[]
 const $=id=>document.getElementById(id)
 const dock=$('phone'),balance=$('balance'),change=$('cashChange')
 let changeTimer
 dock.onclick=home
 balance.onclick=wallet
 const format=n=>n.toLocaleString('en-US')
 function updateBalance(next){
   balance.disabled=!next
   $('cash').textContent=next?format(next.balance):'—'
   balance.ariaLabel=next?'Open wallet, '+format(next.balance)+' CalebCoins':'Wallet disconnected'
   if(!next||!state){
     change.textContent=''
     return
   }
   const delta=next.balance-state.balance
   if(!delta)return
   change.textContent=(delta>0?'+':'−')+format(Math.abs(delta))+' CC'
   change.classList.toggle('spent',delta<0)
   clearTimeout(changeTimer)
   changeTimer=setTimeout(()=>change.textContent='',2500)
 }
 const active=()=>dialog.open&&panel.classList.contains('handset')
 const task=()=>state&&state.step>=0?state.route[state.step]:0
 // Every phone view keeps the status strip, camera cutout and home gesture.
 const screen=document.createElement('div')
 screen.className='device'
 const top=add(screen,'div','','deviceTop')
 const clock=add(top,'span')
 const island=add(top,'span','','cameraIsland')
 island.ariaHidden='true'
 const meters=add(top,'div','','meters')
 meters.innerHTML='<svg viewBox="0 0 20 16" aria-hidden="true"><path fill="currentColor" d="M1 15v-4h3v4zm5 0V8h3v7zm5 0V5h3v10zm5 0V1h3v14z"/></svg><div class="battery"><div></div></div>'
 const content=add(screen,'div','','deviceContent')
 const goHome=()=>view===home?dialog.close():home()
 let swipeStart,swiped
 const handle=button('',e=>{if(!swiped||!e.detail)goHome()},screen)
 handle.className='homeBar'
 // The shared game menu owns the section. Only mount the device while using the phone.
 function page(title,render){
   view=render
   menu(title)
   panel.className='handset'
   panel.append(screen)
   screen.classList.toggle('homeScreen',render===home)
   const {hour,energy}=schedule()
   clock.textContent=String(hour).padStart(2,'0')+':00'
   meters.querySelector('.battery div').style.width=energy+'%'
   meters.ariaLabel=energy+'% student energy'
   handle.ariaLabel=render===home?'Put phone away':'Home screen'
   content.replaceChildren()
   content.scrollTop=0
   if(render!==home){
     const row=add(content,'div','','deviceTitle')
     const back=button('',home,row)
     back.innerHTML=icon('m15 5-7 7 7 7')
     back.ariaLabel='Back to phone'
     add(row,'span',title)
   }
 }
 handle.onpointerdown=e=>{
   handle.setPointerCapture(e.pointerId)
   swipeStart=e.clientY
   swiped=false
 }
 handle.onpointerup=e=>{
   // A touch swipe may not produce a click. Avoid navigating twice on mouse.
   if(swipeStart-e.clientY>24){
     swiped=true
     goHome()
   }
 }
 function openApp(title,kind){
   page(title,null)
   return add(content,'div','',kind)
 }
 function home(){
   page('Caleb Life phone',home)
   const info=button('',day,content)
   info.className='clockWidget'
   info.ariaLabel='My day'
   add(info,'span','Day '+schedule().days+'  ·  '+location())
   add(info,'time',clock.textContent)
   const stats=add(content,'div','','phoneInfo')
   add(stats,'span',schedule().energy+'% energy')
   add(stats,'span',$('online').textContent)
   const widget=button('',jobs,content)
   widget.className='jobWidget'
   widget.innerHTML=icon('M3 6h5l2-3h4l2 3h5v14H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0')
   const summary=add(widget,'div')
   add(summary,'span',task()?'Shot '+(state.step+1)+' of 2':'Campus job')
   add(summary,'div',task()?places[task()][0]:'Photo assignment')
   add(widget,'span','+30 CC')
   const search=add(content,'input','','appSearch')
   search.type='search';search.placeholder='Search apps';search.ariaLabel='Search apps'
   const grid=add(content,'div','','apps')
   const tray=add(content,'div','','apps appDock')
   const actions=[jobs,store,gallery,inbox,playAyo,sprint,avatar,settings,wallet,travel,()=>social.chat(),()=>social.people()]
   const empty=add(content,'p','No apps found')
   empty.hidden=true
   search.oninput=()=>{
    const query=search.value.toLowerCase().trim()
    for(const group of [grid,tray]){
     for(const b of group.children)b.hidden=!b.textContent.toLowerCase().includes(query)
     group.hidden=![...group.children].some(b=>!b.hidden)
    }
    empty.hidden=!(grid.hidden&&tray.hidden)
   }
   const alerts=social.inbox().alerts
   apps.forEach(([label,path,light,dark],i)=>{
     const tile=button('',actions[i],i<8?grid:tray)
     tile.style.setProperty('--light',light)
     tile.style.setProperty('--dark',dark)
     tile.innerHTML=icon(path)
     add(tile,'span',label)
     if(label==='Inbox'&&alerts)add(tile,'span',String(alerts),'appBadge')
   })
 }
 function action(label,fn){return button(label,fn,content)}
 function jobs(){
   page('Photo desk',jobs)
   if(!state)return add(content,'p','Connect to the updated campus to take jobs.')
   add(content,'h3','Campus photographer')
   add(content,'p','Take two photos for the student magazine. Drag to frame each shot inside the building. Photos stay on this device for the session.')
   state.route.forEach((i,j)=>add(content,'div',(state.step>j?'✓  ':'0'+(j+1)+'   ')+places[i][0],j===state.step?'currentStop':'lineItem'))
   if(task()){
     action('Walk to '+places[task()][0],()=>walk(task()+5)).className='primary'
     action('Cancel assignment',()=>send({work:'cancel'}))
   }else action('Accept job · +30 CC',()=>send({work:'start'})).className='primary'
 }
 function wallet(){
   page('Wallet',wallet)
   const card=add(content,'div','','walletCard')
   add(card,'div','CALEB  /  LIFE')
   add(card,'span','Session balance')
   const money=add(card,'div',format(state?.balance??0)+' CC','cardMoney')
   money.prepend(add(card,'span','','coin'))
   add(card,'small','CalebCoins  ·  No cash value')
   const actions=add(content,'div','','walletActions')
   for(const [label,fn,d] of [['Find work',jobs,apps[0][1]],['Store',store,apps[1][1]],['Play Ayo',playAyo,apps[4][1]]]){
     const shortcut=button('',fn,actions)
     shortcut.innerHTML=icon(d)
     add(shortcut,'span',label)
   }
   add(content,'div','Recent activity','historyTitle')
   for(const {amount,item} of state?.history??[]){
     const row=add(content,'div','','transaction')
     add(row,'div').innerHTML=icon(amount>0?'M18 6 6 18M6 7v11h11':'M6 18 18 6M7 6h11v11')
     add(row,'span',item)
     add(row,'span',(amount>0?'+':'−')+format(Math.abs(amount))+' CC',amount>0?'credit':'')
   }
   if(!state?.history.length){
     const empty=add(content,'div','','noHistory')
     add(empty,'div','No transactions yet')
     add(empty,'p','Earn 30 CC with two campus photos, or win your first Ayo match for 10 CC.')
   }
   add(content,'p','Your coins and gear reset when you disconnect.')
 }
 function store(){
   page('Backpacks',store)
   if(!state)return add(content,'p','Waiting for the campus server.')
   add(content,'p',state.balance+' CC available · Visible to other players this session')
   names.forEach((name,i)=>{
     const own=state.owned.includes(i),worn=state.bag===i
     const row=action('',()=>send({work:i}))
     row.className='pack'
     row.innerHTML=icon('M8 6V4h8v2M4 12q0-6 6-6h4q6 0 6 6v9H4zM8 21v-7h8v7M8 10h8')
     add(row,'span',name)
     add(row,'span',worn?'Wearing':own?'Wear':'Buy · '+state.prices[i]+' CC')
     row.disabled=worn||(!own&&state.balance<state.prices[i])
   })
   action('Find work',jobs)
 }
 function keep(shot){
   album.unshift(shot)
   album.length=Math.min(6,album.length)
 }
 function gallery(){
   page('Photo album',gallery)
   const lens=action('',openCamera)
   lens.className='primary openLens'
   lens.innerHTML=icon('M3 6h5l2-3h4l2 3h5v14H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0')
   add(lens,'span','Campus camera')
   add(content,'p','Your last six photos stay here until you disconnect. Download your favourites to keep them.')
   for(const {image,title} of album){
     image.ariaLabel=title
     const print=add(content,'figure')
     print.append(image)
     const row=add(print,'figcaption','','photoCaption')
     add(row,'span',title)
     const link=add(row,'a','Download ↓')
     link.download='caleb-life-'+title.replace(/[^a-z0-9]+/gi,'-').toLowerCase()+'.jpg'
     link.href='#'
     link.onclick=()=>{link.href=image.toDataURL('image/jpeg',.92)}
   }
   action('Photo desk',jobs)
 }
 function inbox(){
   page('Inbox',inbox)
   const {threads,requests}=social.inbox()
   if(requests)action('Friend requests · '+requests,()=>social.people('Requests')).className='primary'
   if(!threads.length)add(content,'p','Add someone from People. Once they accept, you can message them and invite them to meet.')
   for(const t of threads){
     const row=action(playerName(t.id)+(t.unread?'  • New':''),()=>social.chat('direct',t.id))
     row.className='convo'
     add(row,'span',t.preview)
   }
   action('Find people',()=>social.people())
 }
 function refresh(){
   dock.classList.toggle('unread',!!social.inbox().alerts)
   if(active()&&(view===home||view===inbox))view()
 }
 function shoot(){
   if(!task())return
   photo={title:places[task()][0],image:capture()}
   send({work:'shoot'})
 }
 function receive(data){
   updateBalance(data)
   state=data
   const event=data.event
   if(event==='started'){assignment.length=0;walk(task()+5);return}
   if(event==='shot'||event==='paid'){
     if(photo){keep(photo);assignment.push(photo);photo=null}
     if(event==='shot'){toast('Shot saved · Next stop, '+places[task()][0]);walk(task()+5)}
     else{
       page('Assignment complete',wallet)
       add(content,'h3','+30 CalebCoins')
       add(content,'p','Two shots saved · Balance '+state.balance+' CC')
       const strip=add(content,'div','','prints')
       for(const item of assignment)strip.append(item.image)
       assignment.length=0
       action('Choose a backpack',store).className='primary'
       action('Photo album',gallery)
     }
     return
   }
   if(event==='cancelled'){assignment.length=0;photo=null}
   if(event==='wrongPlace')toast('Stop inside the assigned building first.')
   if(active())view?.()
 }
 function reset(){
   if(active())dialog.close()
   updateBalance(null)
   state=photo=null
   album.length=assignment.length=0
   content.replaceChildren()
   dock.classList.remove('unread')
 }
 return {receive,task,shoot,refresh,reset,active,openApp,keep,gallery}
}
