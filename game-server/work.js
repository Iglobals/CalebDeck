import {inside} from '../public/assets/caleb-life/world.js'

// Session-only. Only cosmetics are public. Balances and history stay with the owner.
const assignments=[[3,1],[5,4],[2,3]]
const prices=[0,30,45,60]
export function attachWork(c,room,send){
 let balance=0,issue=0,step=-1,last=-Infinity
 const owned=[0],history=[]
 c.bag=0
 const wardrobe=()=>Object.fromEntries([...room.clients].map(peer=>[peer.p.id,peer.bag||0]))
 function publish(){
   const bags=wardrobe()
   for(const peer of room.clients)send(peer,{bags})
 }
 function sync(event=''){
   send(c,{work:{balance,owned,history,step,route:assignments[issue],prices,bag:c.bag,event}})
 }
 function book(amount,item){
   balance+=amount
   history.unshift({amount,item})
   history.length=Math.min(history.length,10)
 }
 c.earnAyo=(amount,name)=>{
   book(amount,'Ayo · '+name)
   sync('ayo')
 }
 send(c,{bags:wardrobe()})
 sync()
 return (action,now)=>{
   if(now-last<250)return
   last=now
   if(action==='start'&&step===-1){
     step=0
     return sync('started')
   }
   if(action==='cancel'&&step!==-1){
     step=-1
     return sync('cancelled')
   }
   if(action==='shoot'&&step!==-1){
     const route=assignments[issue],{x,z}=c.p
     if(c.match||c.path||inside(x,z)!==route[step])return sync('wrongPlace')
     step++
     if(step<route.length)return sync('shot')
     book(30,'Campus photography')
     issue=(issue+1)%assignments.length
     step=-1
     return sync('paid')
   }
   if(Number.isInteger(action)&&action>=0&&action<prices.length){
     if(!owned.includes(action)){
       if(balance<prices[action])return sync('short')
       book(-prices[action],['','Clay pack','Forest pack','Orchid pack'][action])
       owned.push(action)
     }
     c.bag=action
     publish()
     sync('worn')
   }
 }
}
