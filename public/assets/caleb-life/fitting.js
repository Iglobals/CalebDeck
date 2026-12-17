import {model,pose,release,tones,kits} from './student.js'
const T=THREE
const stage=new T.Scene(), lens=new T.PerspectiveCamera(30,1,.1,30)
const sun=new T.DirectionalLight(0xffebd6,2.3),rim=new T.DirectionalLight(0xb7ceff,2)
sun.position.set(3,4,4);rim.position.set(-3,3,-5)
stage.add(sun,rim,new T.HemisphereLight(0xfffaff,0xffdee0,1.7))
stage.background=new T.Color(0xc2deff)
const stand=new T.Mesh(new T.CylinderGeometry(.84,.89,.13,64),new T.MeshStandardMaterial({color:0xfafaff}))
stand.position.y=-.065;stage.add(stand)
const studio=document.querySelector('#studio')
let headset,preview,draft,rotation,zoom=false
const categories=['Skin','Outfit','Hair','Accessories']
const names=[['Cocoa','Ebony','Chestnut','Honey'],['Varsity','Hoodie','Berry','Formal'],['Coils','Fade','Puffs','Braids'],['None','Frames','Cap','Both']]
function refresh(){
 if(preview)release(preview.body)
 preview=model(stage,draft,true);preview.phones.visible=headset
 studio.querySelectorAll('[data-index]').forEach(b=>b.setAttribute('aria-pressed',draft[+b.dataset.index]===+b.dataset.choice))
}
export function fitting(look,save){
 headset=localStorage.rushHeadset==='on';draft=[...look];rotation=Math.PI-.23;zoom=false
 studio.innerHTML='<div id="styler"><small>CALEBLIFE &nbsp; / &nbsp; WARDROBE</small><h2>Make it yours</h2><div id="options"></div><div class="pair"><button id="cancel">Cancel</button><button id="wear">Wear this</button></div></div><div id="rotate"><button aria-label="Turn left">↶</button><button>Face</button><button aria-label="Turn right">↷</button></div>'
 const find=s=>studio.querySelector(s)
 const row=find('#options')
 categories.forEach((title,i)=>{
  const caption=document.createElement('div')
  caption.textContent=title;row.append(caption)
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
 const [left,toggle,right]=find('#rotate').children
 left.onclick=()=>rotation-=Math.PI/4
 right.onclick=()=>rotation+=Math.PI/4
 toggle.onclick=()=>{zoom=!zoom;toggle.textContent=zoom?'Full look':'Face'}
 if(localStorage.rushWinner){
  const gear=document.createElement('button')
  gear.textContent='★ Gold headphones'
  gear.setAttribute('aria-pressed',headset)
  gear.onclick=()=>{headset=!headset;preview.phones.visible=headset;gear.setAttribute('aria-pressed',headset)}
  row.append(gear)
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
 const y=zoom?1.86:1.23
 lens.position.set(0,y+.22,(zoom?3.35:6.2)*Math.max(1,.65/lens.aspect))
 lens.lookAt(0,y,0)
 preview.body.rotation.y=rotation+.075*Math.sin(t*1.9)
 pose(preview,t,0)
 r.setViewport(0,innerHeight-height,width,height)
 r.render(stage,lens);r.setViewport(0,0,innerWidth,innerHeight)
 return true
}
