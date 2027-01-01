import {edges,junctions,locations,blocks,trees} from './tour-map.js'

export function buildCampus(T,scene,panes){
 const pi=Math.PI
 const ground=new T.Group(),lamps=[]
 scene.add(ground)
 const cube=new T.BoxGeometry(),disk=new T.CylinderGeometry(1,1,1,32)
 const canopy=new T.DodecahedronGeometry(1,0),post=new T.CylinderGeometry(1,1,1,8)
 const batches=new Map(),paving=new Map(),o=new T.Object3D()
 const sand=0xe7c799,white=0xfff4df,navy=0x183657,red=0xac4635,glass=0x255069,green=0x4e9858
 function shape(g,c,x,y,z,w,h,d,a=0){
  const batch=y<=.04&&h<=.34?paving:batches
  if(!batch.has(g))batch.set(g,[])
  o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.y=a;o.updateMatrix()
  if(c===glass&&y>1.5&&w<2&&d<2)panes.push({matrixWorld:o.matrix.clone()})
  batch.get(g).push([o.matrix.clone(),c])
 }
 const box=(...args)=>shape(cube,...args)
 function sign(text,x,y,z,w,a,bg='#112e4c'){
  const canvas=document.createElement('canvas')
  canvas.width=512;canvas.height=96
  const ctx=canvas.getContext('2d')
  ctx.fillStyle=bg;ctx.fillRect(0,0,512,96)
  ctx.strokeStyle='#fbc26b';ctx.lineWidth=3;ctx.strokeRect(5,5,502,86)
  ctx.fillStyle='#fff6dc';ctx.textAlign='center';ctx.font='bold 42px sans-serif'
  ctx.fillText(text.toUpperCase(),256,63,476)
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
  const m=new T.Mesh(new T.PlaneGeometry(w,w*.1875),new T.MeshBasicMaterial({map}))
  m.position.set(x,y,z);m.rotation.y=a;scene.add(m)
 }
 box(0x729654,48,-.21,-20,420,.34,340)
 // Broad paved shoulders and a continuous central lane. Leave the island clear.
 for(const [a,b] of edges){
  const [x,z]=junctions[a],[u,v]=junctions[b],d=Math.hypot(x-u,z-v)
  const angle=Math.atan2(u-x,v-z)
  for(const [w,y,c] of [[8,0,0xc8b495],[5.9,.025,0x40484f]]){
   box(c,(x+u)/2,y-.04,(z+v)/2,w,.08,d+.1,angle)
   for(const [tx,tz] of [[x,z],[u,v]])shape(disk,c,tx,y-.04,tz,w/2,.08,w/2)
  }
  for(let i=2;i<d-1;i+=3.8)box(white,x+(u-x)*i/d,.031,z+(v-z)*i/d,.12,.01,1.55,angle)
 }
 for(const [r,y,c] of [[3.1,.12,white],[2.85,.24,0x266b4f],[2.35,.33,0x7aaf44],[1.4,.48,sand],[1.1,.5,0x40a8b0]])
  shape(disk,c,0,y/2,0,r,y,r)
 for(let i=0;i<36;i++){
  const a=i*pi/18
  shape(canopy,i%3?0xffb43d:0xeb6556,2*Math.cos(a),.48,2*Math.sin(a),.23,.19,.23)
 }
 shape(post,white,0,1.65,0,.29,2.4,.29)
 shape(canopy,0xfcb744,0,3,0,.66,.66,.66)
 for(const s of [-1,1]){
  box(sand,5*s,3,38,1.42,6,1.6)
  box(navy,5*s,2.8,38.82,.85,4.9,.08)
  box(white,5*s,6,38,2,.3,2)
  shape(canopy,0xffbc43,5*s,6.55,38,.45,.5,.45)
  box(sand,16*s,1.12,38,21,2.24,.6)
  box(red,16*s,2.3,38,21,.2,.9)
 }
 box(sand,0,5.1,38,10,1.85,1.2)
 box(red,0,6.1,38,11,.33,1.9)
 sign('Caleb University',0,5.1,38.62,9,0)
 sign('Main Gate',0,5.1,37.38,9,pi)
 function building(site,front,title,width){
  const [x,z,q]=front,a=q*pi/2,c=Math.cos(a),s=Math.sin(a)
  const local=(col,u,y,v,w,h,d)=>box(col,x+c*u+s*v,y,z-s*u+c*v,w,h,d,a)
  const type=site.asset
  const floors=type==='food'?1:type==='david'||type==='admin'?3:2
  const h=floors*3.1,feature=['admin','library','david','hall'].includes(type)
  const accent=type==='bank'?0xa82830:type==='david'?0x156253:feature?navy:0x99412d
  local(0x577447,.5,.001,-2.6,width+2,.06,8.8)
  local(0xe5c69d,0,.024,2,3,.05,5)
  local(sand,0,h/2,-3,width,h,6)
  local(accent,0,.34,.01,width,.65,.09)
  for(let j=0;j<floors;j++){
   const y=j*3.1
   local(white,0,y+3,-3,width+.48,.24,6.78)
   for(let i=1;i<=Math.floor((width-1)/2);i++){
    const u=i*2-width/2
    if(Math.abs(u)<1.4&&j===0)continue
    local(glass,u,y+1.75,.05,1.46,1.69,.1)
    local(0x79abc0,u,y+2.28,.11,1.4,.53,.04)
    local(white,u,y+1.75,.12,.07,1.71,.06)
    local(white,u,y+.87,.16,1.65,.12,.26)
   }
   for(const side of [-1,1])for(let k=1;k<6;k+=2)
    local(glass,side*width/2,y+1.72,-k,.12,1.48,1.35)
  }
  for(let i=0;i<6;i++)local(i%2?0xbd523e:red,0,h+i*.2,-3,width+1-i*.9,.24,7-i)
  local(site.room?0x121d23:glass,0,1.34,.08,2.2,2.68,.14)
  local(white,0,1.32,.17,.08,2.66,.07)
  for(const side of [-1,1]){
   local(accent,side*(width/2-.25),h/2,.11,.5,h,.35)
   local(white,side*2.2,1.33,1.12,.34,2.66,.34)
   if(feature)local(white,side*2.2,h/2,.53,.48,h,.6)
   for(let k=0;k<4;k++)shape(canopy,0x347444,x+c*side*(2.95+k*.41)+s*.65,.48,z-s*side*(2.95+k*.41)+c*.65,.53,.57,.53)
  }
  local(accent,0,2.9,.68,6.55,.35,1.65)
  sign(title,x+s*1.54,3.18,z+c*1.54,6.48,a,type==='bank'?'#ae2730':undefined)
  if(type==='bank'){
   local(0xbd2234,-2,.96,.48,1.15,1.92,.94)
   local(navy,-2,1.28,.98,.88,.66,.08)
   local(0x88dcbc,-2,1.28,1.04,.7,.45,.05)
   local(white,-2,.78,1,.56,.08,.07)
  }
 }
 for(const {site,room,name,front,width} of blocks){
  building({...site,room},front,name,width)
 }
 const [x,z]=locations.find(p=>p.asset==='site').front
 for(let i=-5;i<=5;i+=2)box(sand,x+i,2,z,.5,4,.5)
 box(white,x,4,z,11,.4,.6)
 sign('Chapel site',x,2.9,z-.3,7,pi)
 // Illustrative athletics layout, all four sports share a single field stop.
 const [fx,fz]=locations.find(p=>p.asset==='field').front
 const turf=(c,x,z,w,d,y=.04)=>box(c,fx+x,y,fz+z,w,.01,d)
 turf(0xba6344,0,0,23,28)
 for(let k=0;k<3;k++)for(const s of [-1,1])turf(white,s*(11-k*.56),0,.07,27,.06)
 turf(green,0,0,19,25,.07)
 for(const s of [-1,1]){
  turf(white,s*8,0,.12,22,.08);turf(white,0,s*11,16,.12,.08)
  for(const v of [-1,1])box(white,fx+v*2,1,fz+11*s,.1,2,.1)
  box(white,fx,2,fz+11*s,4.1,.1,.1)
 }
 turf(white,0,0,16,.12,.08)
 for(const s of [-1,1]){
  turf(s===1?0xdb8949:0x418d9d,18,s*7,10,12)
  turf(white,18,s*7,10,.12,.065)
 }
 for(const s of [-1,1]){
  box(navy,fx+18,1.4,fz+7+s*5.6,.12,2.8,.12)
  box(white,fx+18,2.8,fz+7+s*5.6,1.6,1,.12)
  box(white,fx+18+s*5,1.1,fz-7,.12,2.2,.12)
 }
 box(0x48646a,fx+18,1.65,fz-7,10,.95,.05)
 function tree(x,z,k){
  shape(disk,0x678f51,x+.6,-.015,z-.5,2.1,.07,1.45)
  shape(post,0x765238,x,1.64,z,.21,3.3,.21)
  shape(canopy,k%2?0x307d50:0x408844,x,3.65,z,1.8,2+k%3*.32,1.9)
  shape(canopy,0x6fa445,x-.48,4.72,z+.34,1.28,1.55,1.31)
 }
 for(const [x,z] of trees)tree(x,z,Math.abs(x+z))
 for(const side of [-1,1]){
  for(let i=0;i<48;i++)tree(-56+i*4.6,side===1?55:-98,i)
  for(let i=0;i<26;i++)tree(side===1?161:-53,-94+i*5.6,i)
 }
 // Paired walkway lights and benches, spaced clear of the entrances.
 for(const [x,z] of [[-4,31],[4,21],[-4,11],[17,-19],[25,-37],[17,-61],...[14,32,50,74,90,107,128,144].map((x,i)=>[x,i%2?4:-4])]){
  shape(post,0x213142,x,2.4,z,.075,4.8,.075)
  shape(post,0x283744,x,.28,z,.17,.56,.17)
  box(0x223546,x,4.86,z,.75,.14,.75)
  box(0xffedb5,x,4.66,z,.48,.32,.48)
  lamps.push([x,4.6,z])
 }
 for(const [x,z] of [[-5,16],[-5,30],[46,6],[57,-6],[99,-6],[135,-6]]){
  for(let i=-1;i<=1;i++)box(0x985537,x,.54,z+.18*i,2,.1,.15)
  for(const s of [-1,1])box(navy,x+.8*s,.27,z,.11,.54,.5)
  for(let i=0;i<2;i++)box(0xa86740,x,.74+i*.2,z-.27,2,.15,.08)
 }
 const create=(parent,batch,material)=>{
  for(const [g,items] of batch){
   const mesh=new T.InstancedMesh(g,material,items.length)
   items.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,new T.Color(color))})
   mesh.castShadow=parent!==ground;mesh.receiveShadow=true
   parent.add(mesh)
  }
 }
 create(scene,batches,new T.MeshStandardMaterial({roughness:.84,flatShading:true}))
 return {ground,lamps,pave:material=>create(ground,paving,material)}
}
