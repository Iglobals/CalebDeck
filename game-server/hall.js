import {inside} from '../public/assets/caleb-life/world.js'

// Seven four-person rooms cover the 25 connections in a campus instance.
export function joinHall(c,instance,send){
 const beds=instance.beds??=Array(28).fill(null)
 const lights=instance.lights??=Array(7).fill(true)
 const styles=instance.styles??=Array(28).fill(null)
 let restored=false
 function assign(index){
   if(c.bunk!==undefined){
     beds[c.bunk]=null
     styles[c.bunk]=null
   }
   styles[index]=c.style??null
   c.bunk=index
   c.flat=Math.floor(index/4)
   beds[index]=c.p.id
 }
 function publish(){
   const hall={beds,lights,styles}
   for(const peer of instance.clients)send(peer,{hall})
 }
 c.style=c.profile?.decor??null
 const preferred=c.profile?.bed
 assign(beds[preferred]===null?preferred:beds.indexOf(null))
 publish()
 c.once('close',()=>{
   beds[c.bunk]=null
   styles[c.bunk]=null
   publish()
 })
 return (action,now)=>{
   // Only allow a single preference restore before the first hall action.
   if(action?.restore===true){
     if(c.profile?.decor!==undefined||restored||c.path||c.match||c.seat||inside(c.p.x,c.p.z))return
     restored=true
     const {bed,style}=action
     if(!Number.isInteger(bed)||bed<0||bed>=beds.length)return
     if(style!==null&&(!Number.isInteger(style)||style<0||style>=24))return
     c.style=style
     assign(beds[bed]===null?bed:c.bunk)
     publish()
     if(c.bunk!==bed)send(c,{walkNotice:'Your usual bunk is taken. Your decor moved with you.'})
     return
   }
   restored=true
   if(c.match||inside(c.p.x,c.p.z)!==2||now-(c.lastHall??-Infinity)<500)return
   c.lastHall=now
   if(Number.isInteger(action?.style)&&action.style>=0&&action.style<24){
     styles[c.bunk]=c.style=action.style
     publish()
     if(c.saveDecor)c.saveDecor(c.style,now)
     else send(c,{decorSaved:true})
     return
   }
   if(action==='light'){
     lights[c.flat]=!lights[c.flat]
     publish()
     return
   }
   if(!Number.isInteger(action)||action<0||action>=beds.length)return
   if(beds[action]!==null&&action!==c.bunk)return send(c,{walkNotice:'That bunk is taken. Pick an open one.'})
   if(!c.walkTo(13+action%4))return send(c,{walkNotice:'Move clear of the wall and try again.'})
   assign(action)
   publish()
   send(c,{walking:c.seat})
 }
}
