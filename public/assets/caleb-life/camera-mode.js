const $=id=>document.getElementById(id)
const looks=['Daylight','Golden hour','Blue hour']
const poses=['Stand','Wave','Dance']

// Pose and lighting are local to the viewfinder. No game time passes, no
// movement commands are generated and a personal shot cannot earn job credit.
export function makeCamera({start,finish,album,snap,resetInput}){
 let opened=false,pose=0,tone=0,zoom=1,pending=false,timer
 const root=$('viewfinder'),status=$('shotStatus'),thumb=$('lastShot')
 function select(group,choice){
   Array.from(group.children).forEach((button,index)=>button.setAttribute('aria-pressed',index===choice))
 }
 function controls(id,items,choose){
   const group=$(id)
   items.forEach((text,index)=>{
     const button=document.createElement('button')
     button.textContent=text
     button.onclick=()=>{select(group,index);choose(index)}
     group.append(button)
   })
 }
 controls('shotTones',looks,i=>tone=i)
 controls('shotPoses',poses,i=>pose=i)
 function open(){
   if(opened)return
   const entry=start()
   if(!entry)return
   resetInput()
   opened=true
   tone=entry.tone;pose=0;zoom=1
   $('shotPlace').textContent=entry.place
   $('shotZoom').textContent='1×'
   select($('shotTones'),tone)
   select($('shotPoses'),pose)
   $('shotPoses').hidden=entry.seated
   status.textContent='Drag to frame your shot'
   root.hidden=false
   document.body.classList.add('takingPhoto')
   $('takeShot').focus({preventScroll:true})
 }
 function close(){
   if(!opened)return
   opened=pending=false
   clearTimeout(timer)
   root.hidden=true
   document.body.classList.remove('takingPhoto')
   finish()
   resetInput()
 }
 $('openCamera').onclick=open
 $('closeCamera').onclick=close
 $('shotZoom').onclick=()=>{
   zoom=zoom===1?1.5:zoom===1.5?2:1
   $('shotZoom').textContent=zoom+'×'
 }
 $('takeShot').onclick=()=>{if(opened)pending=true}
 $('openAlbum').onclick=()=>{close();album()}
 function afterRender(){
   if(!pending)return
   pending=false
   const image=snap(looks[tone])
   const ctx=thumb.getContext('2d')
   const size=Math.min(image.width,image.height)
   ctx.drawImage(image,(image.width-size)/2,(image.height-size)/2,size,size,0,0,96,96)
   thumb.hidden=false
   status.textContent='Saved to Album'
   clearTimeout(timer)
   timer=setTimeout(()=>status.textContent='',1700)
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
     $('takeShot').animate([{transform:'scale(.82)'},{transform:'scale(1)'}],{duration:230})
 }
 return {open,close,afterRender,reset(){close();thumb.hidden=true;thumb.width=96},
   get active(){return opened},get tone(){return tone},get zoom(){return zoom},get pose(){return pose}}
}
