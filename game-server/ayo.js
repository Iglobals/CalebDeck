// Oware Abapa. Player zero faces pits 0..5, player one faces 6..11.
const owns=(side,i)=>Math.floor(i/6)===side
const total=(pits,side)=>pits.slice(side*6,side*6+6).reduce((a,b)=>a+b,0)
const key=g=>g.turn+':'+g.pits.join(',')
export function board(){
  const g={pits:Array(12).fill(4),score:[0,0],turn:0,ply:0,seen:new Set()}
  g.seen.add(key(g))
  return g
}
export function legal(g){
  if(g.end) return []
  const feed=!total(g.pits,1-g.turn)
  return g.pits.flatMap((n,i)=>owns(g.turn,i)&&n&&(!feed||i%6+n>=6)?[i]:[])
}
function sow(pits,side,from){
  let left=pits[from],i=from
  const path=[],taken=[]
  pits[from]=0
  while(left){
    i=(i+1)%12
    if(i===from) continue
    path.push(i)
    pits[i]++
    left--
  }
  let count=0
  while(!owns(side,i) && (pits[i]===2||pits[i]===3)){
    count+=pits[i]
    taken.push(i)
    i=(i+11)%12
  }
  // A move which would sweep the other row is legal but captures nothing.
  if(count===total(pits,1-side)) return {from,path,count:0,taken:[]}
  for(const pit of taken) pits[pit]=0
  return {from,path,count,taken}
}
export function play(g,pit){
  if(!legal(g).includes(pit))return false
  g.move=sow(g.pits,g.turn,pit)
  g.score[g.turn]+=g.move.count
  g.turn=1-g.turn
  g.ply++
  if(Math.max(...g.score)>=25 || g.score[0]+g.score[1]===48) g.end='Final score'
  else if(!legal(g).length||g.seen.has(key(g))||g.ply>=240){
    g.end='Remaining seeds collected'
    for(let s=0;s<2;s++) g.score[s]+=total(g.pits,s)
    g.pits.fill(0)
  }
  g.seen.add(key(g))
  return true
}
const opponents=[
  {name:'Tomi',target:6,reward:10},
  {name:'Kola',target:12,reward:20},
  {name:'Zainab',target:25,reward:30}
]
export function practiceMove(g,level=1){
  const choices=legal(g)
  // The first opponent plays casually. The finalist anticipates a counter-capture.
  const value=i=>{
    if(level===0)return Math.random()
    const pits=g.pits.slice()
    const gain=sow(pits,g.turn,i).count
    const turn=1-g.turn
    const risk=level===2&&gain+g.score[g.turn]<25
      ? Math.max(0,...legal({pits,turn}).map(j=>sow(pits.slice(),turn,j).count)) : 0
    return gain-risk+Math.random()
  }
  return choices.map(i=>[i,value(i)]).sort((a,b)=>b[1]-a[1])[0][0]
}

let serial=0
export function attachAyo(c,room,send){
  let cleared=0
  const tell=(player,data)=>send(player,{ayo:data})
  const fail=error=>tell(c,{error})
  function publish(match){
    const {g,seats,number}=match
    seats.forEach((player,side)=>{
      const rival=seats[1-side]
      const data={number,side,rival:rival?.p.id??null}
      if(match.opponent)Object.assign(data,{opponent:match.opponent,level:match.level,cleared,award:match.award})
      if(match.level===0&&g.turn===side&&!g.end){
        const captures=legal(g).map(i=>[i,sow(g.pits.slice(),side,i).count]).sort((a,b)=>b[1]-a[1])
        if(captures[0]?.[1])data.hint=captures[0]
      }
      if(!g) return tell(player,{...data,invite:side?'received':'sent'})
      const {pits,score,turn,ply,move,end}=g
      tell(player,{...data,pits,score,turn,ply,move,end,choices:side===turn?legal(g):[]})
    })
  }
  function release(match,reason){
    clearTimeout(match.timer)
    if(match.approaching)match.seats[1].cancelWalk()
    for(const player of match.seats){
      player.match=null
      if(reason) tell(player,{closed:reason})
    }
  }
  function advance(match){
    clearTimeout(match.timer)
    const {g,opponent,level}=match
    if(opponent){
      if(!g.end&&Math.max(...g.score)>=opponent.target)g.end='Target reached'
      if(g.end&&g.score[0]>g.score[1]&&level===cleared){
        cleared++
        match.award=opponent.reward
        c.earnAyo?.(opponent.reward,opponent.name)
      }
    }
    publish(match)
    if(g?.end) return release(match)
    if(g && g.turn===1 && match.seats.length===1){
      match.timer=setTimeout(()=>{
        play(g,practiceMove(g,level))
        advance(match)
      },1450)
    }else{
      match.timer=setTimeout(()=>release(match,g?'Match timed out':'Invitation expired'),g?120000:30000)
    }
    match.timer.unref?.()
  }
  c.leaveAyo=()=>{if(c.match) release(c.match,'Table closed')}
  c.once('close',c.leaveAyo)
  return (msg,now)=>{
    const match=c.match
    if(!match){
      if(msg.ayo!=='practice' && msg.ayo!=='invite')return fail('Table unavailable')
      if(c.atTable && !c.atTable())return fail('Walk to an Ayo bench first.')
      const seats=[c]
      if(msg.ayo==='invite'){
        if(now-(c.lastAyoInvite??-Infinity)<10000)return fail('Wait 10 seconds between invitations.')
        const peer=Array.from(room.clients).find(p=>p.p.id===msg.to)
        if(!peer||peer.readyState!==1||peer.match||peer.links.get(c)!=='friends'||c.links.get(peer)!=='friends')
          return fail('Friend unavailable')
        c.lastAyoInvite=now
        seats.push(peer)
      }
      const next={seats,number:++serial,g:seats.length===1?board():null}
      if(msg.ayo==='practice'){
        const level=msg.level??0
        if(!Number.isInteger(level)||level<0||level>=opponents.length||level>cleared)return fail('Win the previous match first.')
        next.level=level
        next.opponent=opponents[level]
      }
      for(const player of seats) player.match=next
      return advance(next)
    }
    if(match.number!==msg.number) return fail('Already at a table')
    if(msg.ayo==='leave')return c.leaveAyo()
    if(msg.ayo==='accept'&&!match.g&&match.seats[1]===c){
      if(match.approaching)return
      if(c.atTable && !c.atTable()){
        const seat=match.seats[0].seat===11?12:11
        if(!c.seatFree(seat)||!c.walkTo(seat))return release(match,'The other bench is occupied')
        match.approaching=true
        clearTimeout(match.timer)
        match.timer=setTimeout(()=>release(match,'Invitation expired'),60000)
        match.timer.unref?.()
        for(const player of match.seats)tell(player,{approaching:true})
        c.seated=()=>{
          if(c.match!==match)return
          match.approaching=false
          match.g=board()
          advance(match)
        }
        return
      }
      match.g=board()
      return advance(match)
    }
    const {g}=match
    if(msg.ayo==='play' && g && match.seats[g.turn]===c && msg.ply===g.ply && play(g,msg.pit))
      return advance(match)
    fail('That move is unavailable')
  }
}
