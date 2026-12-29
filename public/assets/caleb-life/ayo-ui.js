import {playerName} from './account.js'
const $=id=>document.getElementById(id)
const name=id=>id?playerName(id):'Practice bot'
const rules='You play the bottom row. Tap a gold pit to sow its seeds one by one to the right and around, skipping the starting pit. If your last seed makes 2 or 3 in an opponent’s pit, take those seeds and work backwards through consecutive 2s and 3s. No capture can empty their whole row. Feed an empty row if possible. Reach the target shown for your round. Friend matches play to 25. At a repeat, 240 turns or no legal move, each side keeps its remaining seeds.'
function add(parent,tag,cls,text){
  const el=document.createElement(tag)
  el.className=cls
  if(text!==undefined)el.textContent=text
  parent.append(el)
  return el
}
export function ayoTable({menu,button,panel,dialog,send,toast,friends,locate}){
  const launcher=$('ayo')
  let state,animation,enabled=false,cleared=0
  const history=[]
  const visible=()=>dialog.open&&panel.classList.contains('ayoPanel')
  const post=(ayo,fields={})=>send({ayo,number:state?.number,...fields})
  function reset(ready){
    if(visible())dialog.close()
    clearInterval(animation)
    state=null
    enabled=ready
    history.length=0
    cleared=0
    launcher.hidden=!ready
    launcher.textContent='✦ Ayo'
    launcher.classList.remove('unread')
  }
  function details(){
    const info=add(panel,'details','ayoRules')
    add(info,'summary','','How to play · Oware Abapa')
    add(info,'p','',rules)
  }
  function home(){
    menu('Ayo')
    panel.className='ayoPanel'
    const title=add(panel,'div','ayoCover')
    add(title,'small','','NEW CAFETERIA')
    add(title,'div','','Cafeteria Cup')
    add(title,'span','',cleared===3?'Champion  ·  60 CC earned':cleared+' of 3 wins  ·  Earn up to 60 CC this session')
    if(!enabled){add(panel,'p','','Waiting for the room server…');return}
    const list=add(panel,'div','cupList')
    for(const [level,opponent] of ['Tomi','Kola','Zainab'].entries()){
      const locked=level>cleared,won=level<cleared
      const row=button('',()=>post('practice',{level}),list)
      row.disabled=locked
      row.className=won?'cupWon':locked?'cupLocked':'cupNext'
      add(row,'span','',won?'✓':'0'+(level+1))
      const label=add(row,'div','')
      add(label,'strong','',opponent)
      add(label,'small','',['Easy','Tactical','Expert'][level]+' · First to '+[6,12,25][level])
      add(row,'b','',won?'Replay':locked?'Locked':'+'+(10*(level+1))+' CC')
    }
    const peers=friends()
    for(const id of peers)button('Challenge '+name(id),()=>post('invite',{to:id}))
    if(!peers.length)add(panel,'div','ayoHint','Add a friend in People to challenge them here.')
    add(panel,'div','ayoHint','Win each round once to earn coins. Spend them in Phone → Store.')
    details()
    if(history.length){
      add(panel,'small','','RECENT GAMES · THIS SESSION')
      for(const line of history)add(panel,'div','ayoHint',line)
    }
  }
  function open(){
    clearInterval(animation)
    launcher.classList.remove('unread')
    if(!state)return home()
    menu('Ayo')
    panel.className='ayoPanel'
    if(state.invite){
      const incoming=state.invite==='received'
      add(panel,'div','ayoHint',incoming?name(state.rival)+' wants to play Ayo.':'Waiting for '+name(state.rival)+'…')
      if(incoming)button('Accept challenge',()=>post('accept')).className='ayoGold'
      button(incoming?'Decline':'Cancel invitation',()=>post('leave'))
      return
    }
    render()
  }
  function render(previous){
    const {side,turn,rival,pits,score,end,choices,ply,move}=state
    const opponent=state.opponent?.name||name(rival)
    const target=state.opponent?.target||25
    const mine=side===turn
    const other=1-side
    panel.replaceChildren()
    const scores=add(panel,'div','ayoScores')
    for(const i of [side,other]){
      const box=add(scores,'div',turn===i&&!end?'current':'')
      add(box,'span','',i===side?'You':opponent)
      add(box,'strong','',score[i])
    }
    const note=add(panel,'div','ayoStatus')
    note.setAttribute('role','status')
    const board=add(panel,'div','ayoBoard')
    const buttons=[]
    for(let i of [11,10,9,8,7,6,0,1,2,3,4,5]){
      const pit=(i+6*side)%12
      const b=button('',()=>{
        for(const cell of buttons)cell.disabled=true
        post('play',{pit,ply})
      },board)
      b.disabled=true
      buttons[pit]=b
    }
    function draw(values,active){
      values.forEach((n,pit)=>{
        const cell=buttons[pit]
        cell.replaceChildren()
        cell.classList.toggle('dropping',active===pit)
        cell.classList.toggle('taken',active===undefined&&!!move?.taken.includes(pit))
        cell.setAttribute('aria-label','Pit '+(pit%6+1)+', '+n+' seeds')
        const cup=add(cell,'span','cup')
        const count=Math.min(n,12)
        for(let j=0;j<count;j++){
          const angle=j*2.4,radius=count===1?0:33*Math.sqrt((j+.45)/count)
          const seed=add(cup,'span','seed')
          seed.style.left=(50+Math.cos(angle)*radius)+'%'
          seed.style.top=(50+Math.sin(angle)*radius)+'%'
          seed.style.rotate=(j*71)+'deg'
        }
        add(cell,'span','seedCount',n)
      })
    }
    function finish(){
      draw(pits)
      for(const pit of choices) buttons[pit].disabled=false
      if(state.hint){
        const [pit,count]=state.hint
        buttons[pit].classList.add('pickup')
        note.textContent='Pit '+(pit+1)+' captures '+count+' seeds'
      }else if(end){
        note.textContent=score[side]===score[other]?'Draw!':score[side]>score[other]?'You won!':opponent+' won'
      }else note.textContent=mine?'Your turn · tap a gold pit':opponent+' is thinking…'
    }
    if(previous&&move&&previous.ply+1===ply&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      const preview=previous.pits.slice()
      preview[move.from]=0
      let j=0
      note.textContent='Sowing '+move.path.length+' seeds…'
      draw(preview,move.from)
      animation=setInterval(()=>{
        if(!visible()){clearInterval(animation);return}
        const pit=move.path[j++]
        preview[pit]++
        draw(preview,pit)
        if(j===move.path.length){clearInterval(animation);setTimeout(()=>{if(board.isConnected)finish()},90)}
      },Math.min(104,900/move.path.length))
    }else finish()
    const last=move?.count?(mine?opponent:'You')+' captured '+move.count:'First to '+target
    add(panel,'div','ayoHint',(end||last)+' · '+ply+' moves')
    if(end){
      if(state.award)add(panel,'div','cupPrize','+'+state.award+' CalebCoins · '+(cleared===3?'Cup champion':'Next round unlocked'))
      button('Back to tables',()=>{state=null;home()}).className='ayoGold'
    }
    else {
      details()
      button('Leave match',()=>{if(confirm('Close this match for both players?'))post('leave')}).className='ayoLeave'
    }
  }
  function receive(data){
    if(data.approaching){
      if(visible())dialog.close()
      toast('Meeting at the Ayo table…')
      return
    }
    if(data.error){
      if(visible()){
        open()
        add(panel,'div','ayoHint',data.error)
      }else toast(data.error)
      return
    }
    if(data.closed){
      state=null
      launcher.textContent='✦ Ayo'
      launcher.classList.remove('unread')
      if(visible())dialog.close()
      toast(data.closed)
      return
    }
    const previous=state
    state=data
    if(Number.isInteger(data.cleared))cleared=data.cleared
    launcher.textContent=data.invite?'Ayo invite':data.end?'Ayo result':'Resume Ayo'
    if(data.end){
      const {score,side,rival}=data
      history.unshift('You '+score[side]+' – '+score[1-side]+' '+(data.opponent?.name||name(rival)))
      history.length=Math.min(history.length,5)
    }
    if(data.ply===0&&previous?.invite&&!dialog.open){open();return}
    if(visible()){
      clearInterval(animation)
      if(previous?.number===data.number&&previous.pits&&data.pits)render(previous)
      else open()
    }else{
      launcher.classList.add('unread')
      if(data.invite==='received')toast(name(data.rival)+' invited you to Ayo')
    }
  }
  launcher.onclick=open
  return {open,reset,receive,busy:()=>!!state,board:()=>state?.pits,
    locked:()=>state&&!state.end&&!state.invite,
    level:()=>state?.level,practice:()=>state?.rival===null&&!state.end}
}
