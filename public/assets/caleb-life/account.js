// Only room aliases cross the public presence channel.
let aliases={}
export function playerName(id){
 return aliases[id]?aliases[id]+' · '+id:'Guest '+id
}
export function accountUI({openPanel,dialog,send,toast,avatar}){
 let profile=null,first=false
 const embedded=window.parent!==window
 function leave(){
   if(embedded)window.parent.postMessage('life-exit',location.origin)
   else location.reload()
 }
 dialog.addEventListener('cancel',event=>{if(first)event.preventDefault()})
 function open(setup=false){
   first=setup
   const panel=openPanel(setup?'Make campus yours':'Settings','playerSetup',setup)
   panel.innerHTML=`
    <div class="identity"><span></span><div><b></b><p></p></div></div>
    <form>
     <label>Campus nickname<input name="alias" placeholder="Choose a nickname" autocomplete="off" spellcheck="false" required minlength="3" maxlength="16" pattern="[A-Za-z][A-Za-z0-9_]{2,15}"></label>
     <p>Visible to other players. Start with a letter and use 3–16 letters, numbers or underscores.</p>
     <label>David Hall · preferred room<select name="room"></select></label>
     <div class="beds" role="group" aria-label="Preferred bunk"></div>
     <p>Only for the game. If this bunk is taken, you’ll get a free one. Changes apply on your next visit.</p>
     <div class="profileError" role="alert"></div>
     <button class="savePlayer" type="submit"></button>
    </form>`
   const el=s=>panel.querySelector(s)
   el('.identity b').textContent=embedded?'CalebDeck connected':'Private preview'
   el('.identity p').textContent=embedded?'Your existing account · No extra login':'Demo profile on this browser'
   const input=el('input'),select=el('select'),form=el('form')
   input.value=profile?.nickname||''
   input.oninput=()=>el('.identity span').textContent=input.value.slice(0,2).toUpperCase()||'CL'
   input.oninput()
   for(let i=0;i<7;i++)select.add(new Option('Room '+(204+i),String(i)))
   select.value=String(Math.floor((profile?.bed??0)/4))
   let bunk=(profile?.bed??0)%4
   function control(parent,text,action){
     const b=document.createElement('button')
     b.type='button'
     b.textContent=text
     b.onclick=action
     parent.append(b)
     return b
   }
   const beds=el('.beds')
   function choose(i){
     bunk=i
     Array.from(beds.children).forEach((item,j)=>item.setAttribute('aria-pressed',String(i===j)))
   }
   for(let i=0;i<4;i++)control(beds,'Bunk '+'ABCD'[i],()=>choose(i))
   choose(bunk)
   el('.savePlayer').textContent=setup?'Save & enter campus':'Save changes'
   form.onsubmit=e=>{
     e.preventDefault()
     el('.profileError').textContent=''
     send({profile:{nickname:input.value.trim(),bed:Number(select.value)*4+bunk}})
   }
   if(!setup)control(panel,'Customize avatar',()=>{dialog.close();avatar()})
   control(panel,embedded?'Leave campus':'Restart preview',leave)
   if(embedded&&!setup)control(panel,'Sign out of CalebDeck',()=>window.parent.postMessage('life-signout',location.origin)).className='signout'
 }
 return {
   settings:()=>open(false),
   receive(m){
     if(m.names){aliases=m.names;return true}
     if(m.onboarding){profile=null;open(true);return true}
     if(m.profileError){
       const error=dialog.querySelector('.profileError')
       if(error)error.textContent=m.profileError
       else toast(m.profileError)
       return true
     }
     if(m.profileSaved||m.id){
       profile=m.profileSaved||m.profile
       first=false
       if(dialog.querySelector('.playerSetup'))dialog.close()
       if(m.profileSaved){toast('Game profile saved');return true}
       aliases={}
     }
     return false
   }
 }
}
