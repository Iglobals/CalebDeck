import {playerName} from './account.js'
import {places} from './world.js'

const apps=[
 ['Jobs','M4 7h16v13H4z M9 7V4h6v3M4 12q8 4 16 0M12 12v3'],
 ['Inbox','M3 5h18v13H9l-5 3v-3H3zM7 10h10M7 13h6'],
 ['Wallet','M4 7l13-4v4M3 7h18v13H3zM21 11h-6v5h6'],
 ['Store','M5 8h14l2 13H3zM9 11V6a3 3 0 0 1 6 0v5'],
 ['Album','M3 4h18v16H3zM3 17l6-6 4 4 3-3 5 5M15 8h1'],
 ['People','M15 21v-2a6 6 0 0 0-12 0v2M9 11a4 4 0 1 1 0-8 4 4 0 1 1 0 8M16 4q6 3 0 7M17 14q5 1 4 7'],
 ['Campus','M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3zM9 3v15M15 6v15'],
 ['Chat','M3 4h18v13H9l-6 4zM7 10h1m3 0h1m3 0h1'],
 ['My day','M4 6h16v15H4zM8 3v6m8-6v6M4 11h16M9 16l2 2 4-4']
]
const names=['Navy','Clay','Forest','Orchid']
function add(parent,tag,text='',cls=''){
 const node=document.createElement(tag)
 node.textContent=text
 node.className=cls
 parent.append(node)
 return node
}
export function makePhone({settings,menu,panel,button,icon,dialog,social,send,walk,travel,day,toast,capture,location}){
 let state,photo,view
 const album=[]
 const dock=button('Phone',home,document.querySelector('nav'))
 dock.id='phone'
 dock.innerHTML=icon('M6 5q0-3 3-3h6q3 0 3 3v14q0 3-3 3H9q-3 0-3-3zM11 18h2')+'Phone'
 const active=()=>dialog.open&&panel.classList.contains('handset')
 const task=()=>state&&state.step>=0?state.route[state.step]:0
 function page(title,render){
   view=render
   menu(title)
   panel.className='handset'
   if(render!==home)button('‹ Phone',home).className='returnHome'
 }
 function home(){
   page('Caleb Life',home)
   const card=button('',jobs)
   card.className='cover'
   add(card,'span',location()+'   /   '+(state?.balance??0)+' CC')
   add(card,'div',task()?'Shoot · '+places[task()][0]:'Campus photographer')
   add(card,'span',task()?'Shot '+(state.step+1)+' of 2   →':'2 shots   ·   Earn 30 CalebCoins   →')
   const grid=add(panel,'div','','apps')
   const actions=[jobs,inbox,wallet,store,gallery,()=>social.people(),travel,()=>social.chat(),day]
   apps.forEach(([label,path],i)=>{
     const tile=button('',actions[i],grid)
     tile.innerHTML=icon(path)
     add(tile,'span',label)
     if(i===1&&social.inbox().alerts)tile.classList.add('unread')
   })
   button('Settings',settings)
   add(panel,'p','Coins, gear and photos last for this session.')
 }
 function jobs(){
   page('Photo desk',jobs)
   if(!state)return add(panel,'p','Connect to the updated campus to take jobs.')
   add(panel,'h3','Campus photographer')
   add(panel,'p','Take two photos for the student magazine. Drag to frame each shot inside the building. Photos stay on this device for the session.')
   state.route.forEach((i,j)=>add(panel,'div',(state.step>j?'✓  ':'0'+(j+1)+'   ')+places[i][0],j===state.step?'currentStop':'lineItem'))
   if(task()){
     button('Walk to '+places[task()][0],()=>walk(task()+5)).className='primary'
     button('Cancel assignment',()=>send({work:'cancel'}))
   }else button('Accept job · +30 CC',()=>send({work:'start'})).className='primary'
 }
 function wallet(){
   page('Wallet',wallet)
   add(panel,'h3',(state?.balance??0)+' CalebCoins')
   add(panel,'p','Session balance · No cash value')
   for(const {amount,item} of state?.history??[]){
     const row=add(panel,'div',item,'lineItem')
     add(row,'span',(amount>0?'+':'')+amount+' CC')
   }
   if(!state?.history.length)add(panel,'p','Complete a photo assignment to earn your first coins.')
   button('Find work',jobs)
   button('Backpack store',store)
 }
 function store(){
   page('Backpacks',store)
   if(!state)return add(panel,'p','Waiting for the campus server.')
   add(panel,'p',state.balance+' CC available · Visible to other players this session')
   names.forEach((name,i)=>{
     const own=state.owned.includes(i),worn=state.bag===i
     const row=button('',()=>send({work:i}))
     row.className='pack'
     row.innerHTML=icon('M8 6V4h8v2M4 12q0-6 6-6h4q6 0 6 6v9H4zM8 21v-7h8v7M8 10h8')
     add(row,'span',name)
     add(row,'span',worn?'Wearing':own?'Wear':'Buy · '+state.prices[i]+' CC')
     row.disabled=worn||(!own&&state.balance<state.prices[i])
   })
   button('Find work',jobs)
 }
 function gallery(){
   page('Photo album',gallery)
   if(!album.length)add(panel,'p','Your last six campus shots will appear here.')
   for(const {image,title} of album){
     image.ariaLabel=title
     const print=add(panel,'figure')
     print.append(image)
     add(print,'figcaption',title)
   }
   button('Photo desk',jobs)
 }
 function inbox(){
   page('Inbox',inbox)
   const {threads,requests}=social.inbox()
   if(requests)button('Friend requests · '+requests,()=>social.people('Requests')).className='primary'
   if(!threads.length)add(panel,'p','Add someone from People. Once they accept, you can message them and invite them to meet.')
   for(const t of threads){
     const row=button(playerName(t.id)+(t.unread?'  • New':''),()=>social.chat('direct',t.id))
     row.className='convo'
     add(row,'span',t.preview)
   }
   button('Find people',()=>social.people())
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
   state=data
   const event=data.event
   if(event==='started'){walk(task()+5);return}
   if(event==='shot'||event==='paid'){
     if(photo){album.unshift(photo);album.length=Math.min(6,album.length);photo=null}
     if(event==='shot'){toast('Shot saved · Next stop, '+places[task()][0]);walk(task()+5)}
     else{
       page('Assignment complete',wallet)
       add(panel,'h3','+30 CalebCoins')
       add(panel,'p','Two shots saved · Balance '+state.balance+' CC')
       const strip=add(panel,'div','','prints')
       for(const item of album.slice(0,2))strip.append(item.image)
       button('Choose a backpack',store).className='primary'
       button('Photo album',gallery)
     }
     return
   }
   if(event==='wrongPlace')toast('Stop inside the assigned building first.')
   if(active())view()
 }
 function reset(){
   if(active())dialog.close()
   state=photo=null
   album.length=0
   dock.classList.remove('unread')
 }
 return {receive,task,shoot,refresh,reset}
}
