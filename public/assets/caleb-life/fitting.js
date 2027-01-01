import {model,pose,release,stride,tones,kits} from './student.js'
const T=THREE
const stage=new T.Scene(), lens=new T.PerspectiveCamera(30,1,.1,30)
const sun=new T.DirectionalLight(0xffebd6,2.3),rim=new T.DirectionalLight(0xb7ceff,2)
sun.position.set(3,4,4);rim.position.set(-3,3,-5)
stage.add(sun,rim,new T.HemisphereLight(0xfffaff,0xffdee0,1.7))
const backdrop=document.createElement('canvas')
backdrop.width=backdrop.height=512
const ctx=backdrop.getContext('2d')
const glow=ctx.createRadialGradient(256,224,40,256,216,364)
glow.addColorStop(0,'#ffffff')
glow.addColorStop(.56,'#d3eee7')
glow.addColorStop(1,'#88afca')
ctx.fillStyle=glow
ctx.fillRect(0,0,512,512)
stage.background=new T.CanvasTexture(backdrop)
stage.background.colorSpace=T.SRGBColorSpace
const stand=new T.Mesh(new T.CylinderGeometry(.84,.89,.13,64),new T.MeshStandardMaterial({color:0x35494a}))
stand.position.y=-.065;stage.add(stand)
const studio=document.querySelector('#studio')
let headset,preview,draft,rotation,zoom=false,motion=0,previous=0
const categories=['Skin','Outfit','Hair','Extras','Face','Eyes','Brows','Nose','Mouth','Ears','Build']
const names=[['Cocoa','Ebony','Chestnut','Honey'],['Varsity','Hoodie','Berry','Formal'],['Coils','Fade','Puffs','Braids'],['None','Frames','Cap','Both'],
 ['Oval','Round','Long','Wide'],['Classic','Open','Almond','Close'],['Natural','Bold','Angled','Raised'],
 ['Classic','Broad','Long','Full'],['Smile','Bright','Small','Relaxed'],['Classic','Small','Wide','Long'],
 ['Regular','Slim','Broad','Solid']]
function refresh(){
 if(preview)release(preview.body)
 preview=model(stage,draft,true);preview.phones.visible=headset
 studio.querySelectorAll('[data-index]').forEach(b=>b.setAttribute('aria-pressed',draft[+b.dataset.index]===+b.dataset.choice))
}
export function fitting(look,save){
 headset=localStorage.rushHeadset==='on';draft=categories.map((_,i)=>look[i]??0);rotation=Math.PI-.23;zoom=false;motion=0;previous=0
 studio.innerHTML='<div id="styler"><small>CALEBLIFE &nbsp; / &nbsp; WARDROBE</small><h2>Your look</h2><div id="options"></div><div class="pair"><button id="cancel">Cancel</button><button id="wear">Save look</button></div></div><div id="rotate"><button aria-label="Turn left">↶</button><button>Face</button><button aria-label="Turn right">↷</button><button id="motion">Walk</button></div>'
 const find=s=>studio.querySelector(s)
 const row=find('#options')
 const tabs=document.createElement('div')
 tabs.id='styleTabs'
 row.before(tabs)
 let pointerX
 studio.onpointerdown=e=>{
  if(e.target!==studio)return
  pointerX=e.clientX
  studio.setPointerCapture(e.pointerId)
 }
 studio.onpointermove=e=>{
  if(!studio.hasPointerCapture(e.pointerId))return
  rotation+=(e.clientX-pointerX)*.012
  pointerX=e.clientX
 }
 categories.forEach((title,i)=>{
  const tab=document.createElement('button')
  tab.textContent=title
  tabs.append(tab)
  tab.onclick=()=>{
   Array.from(tabs.children).forEach((item,index)=>item.setAttribute('aria-pressed',index===i))
   row.querySelectorAll('.choices').forEach((group,index)=>group.hidden=index!==i)
   zoom=i!==1&&i!==10
   toggle.textContent=zoom?'Full look':'Face'
  }
  const choices=document.createElement('div');choices.className='choices';row.append(choices)
  names[i].forEach((name,j)=>{
   const b=document.createElement('button')
   b.textContent=name;b.dataset.index=i;b.dataset.choice=j
   if(i<2){
    const color=document.createElement('span')
    color.style.background='#'+[tones,kits][i][j].toString(16).padStart(6,'0')
    b.prepend(color)
   }
   b.onclick=()=>{draft[i]=j;refresh()};choices.append(b)
  })
 })
 const [left,toggle,right,mode]=find('#rotate').children
 tabs.children[1].click()
 mode.onclick=()=>{
  motion=(motion+1)%3
  mode.textContent=['Walk','Run','Stand'][motion]
  mode.setAttribute('aria-pressed',motion!==0)
  if(motion && zoom)toggle.click()
 }
 left.onclick=()=>rotation-=Math.PI/4
 right.onclick=()=>rotation+=Math.PI/4
 toggle.onclick=()=>{zoom=!zoom;toggle.textContent=zoom?'Full look':'Face'}
 if(localStorage.rushWinner){
  const gear=document.createElement('button')
  gear.textContent='★ Gold headphones'
  gear.setAttribute('aria-pressed',headset)
  gear.onclick=()=>{headset=!headset;preview.phones.visible=headset;gear.setAttribute('aria-pressed',headset)}
  row.children[3].append(gear)
 }
 find('#wear').onclick=()=>{localStorage.rushHeadset=headset?'on':'off';save(draft,headset);closeStudio()}
 find('#cancel').onclick=closeStudio
 document.body.classList.add('editing')
 studio.hidden=false;refresh()
}
export function closeStudio(){
 if(preview)release(preview.body)
 preview=null;studio.hidden=true;document.body.classList.remove('editing')
}
export function renderStudio(r,t){
 if(!preview)return false
 const narrow=innerWidth<770&&innerHeight>590
 const height=narrow?innerHeight-document.querySelector('#styler').offsetHeight:innerHeight
 const width=narrow?innerWidth:innerWidth-document.querySelector('#styler').offsetWidth-36
 lens.aspect=width/height;lens.updateProjectionMatrix()
 const y=zoom?2.05:1.29
 lens.position.set(0,y+.22,(zoom?2.58:5.85)*Math.max(1,.65/lens.aspect))
 lens.lookAt(0,y,0)
 preview.body.rotation.y=rotation+.075*Math.sin(t*1.9)
 const dt=Math.min(.08,t-previous)
 previous=t
 const travel=dt*[0,2.15,4.6][motion]
 pose(preview,t,stride(preview,dt,travel,motion===2))
 r.setViewport(0,innerHeight-height,width,height)
 r.render(stage,lens);r.setViewport(0,0,innerWidth,innerHeight)
 return true
}
