import {point,facing} from './world.js'

export const fabrics=[['Indigo','#3556a0'],['Rust','#c35736'],['Pine','#207364'],['Ochre','#d49b33'],['Plum','#87446b'],['Slate','#4a5a69']]

// Build in doorway coordinates. Batch solid pieces by primitive per room.
export function interior(i){
 const T=THREE, root=new T.Group(),origin=point(i,0,0)
 root.position.set(origin.x,0,origin.z)
 root.rotation.y=facing(i)
 const pieces=[[],[],[]]
 const oak=0xad6741,edge=0x623c31,ink=0x202c35,ivory=0xfff0d6,fern=0x20574c,clay=0xb65334,brass=0xe7ab51
 const accent=[0,0x264860,0x315568,fern,0x773c42,0x314979][i]
 function put(type,c,u,y,v,w,h,d,angle=0){
  const item=new T.Object3D()
  item.position.set(u,y,-v)
  item.scale.set(w,h,d)
  item.rotation.z=angle
  item.updateMatrix()
  pieces[type].push([item.matrix,c])
 }
 const b=(...args)=>put(0,...args),pot=(...args)=>put(1,...args),leaf=(...args)=>put(2,...args)
 function sign(text,u,y,v,w,h,bg='#193833',fg='#ffdf9e'){
  const canvas=document.createElement('canvas')
  canvas.width=768;canvas.height=144
  const ctx=canvas.getContext('2d')
  ctx.fillStyle=bg;ctx.fillRect(0,0,768,144)
  ctx.fillStyle=fg;ctx.font='600 76px system-ui';ctx.textAlign='center';ctx.fillText(text,384,99,700)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const label=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}))
  label.position.set(u,y,-v)
  root.add(label)
  return value=>{
   ctx.fillStyle=bg;ctx.fillRect(0,0,768,144)
   ctx.fillStyle=fg;ctx.fillText(value,384,99,700)
   map.needsUpdate=true
  }
 }
 function plant(u,v){
  pot(clay,u,.4,v,.43,.8,.43)
  pot(edge,u,.8,v,.45,.07,.45)
  for(let n=-3;n<=3;n++)leaf(n%2?0x447440:0x6a983e,u+.135*n,1.32-.06*Math.abs(n),v+Math.sin(n)*.18,.33,1.38,.46,n*-.27)
 }
 function table(u,v,w,d){
  b(oak,u,1.06,v,w,.14,d)
  b(edge,u,.97,v,w-.05,.08,d-.05)
  for(const x of [-1,1])for(const z of [-1,1])b(ink,u+x*(w/2-.14),.5,v+z*(d/2-.14),.1,1,.1)
 }
 function bench(u,v,w,d){
  b(oak,u,.51,v,w,.12,d)
  for(const z of [-1,1])b(ink,u,.24,v+z*(d/2-.12),w*.83,.48,.1)
 }
 // Parquet, deep painted skirting, plaster and high windows.
 for(let row=-6;row<34;row++)for(let n=0;n<5;n++)
  b([0xca9469,0xdbac7a,0xd7a577,0xd3a171][(row+8+n)%4],(n-2)*3+(row%2)*.35,-.055,row*.34,2.992,.11,.336)
 b(0xf1ddbc,0,3,11,14,6,.2)
 b(accent,0,1.04,10.84,14,2.08,.16)
 b(oak,0,2.1,10.74,14,.085,.12)
 b(0xf4e6cb,0,5.92,5,14,.12,14)
 for(const s of [-1,1]){
  b(0xead5b6,s*6.8,3,5, .2,6,14)
  b(accent,s*6.67,.84,5,.1,1.68,14)
  b(oak,s*6.59,1.7,5,.15,.1,14)
  for(const v of [1.5,5,8.5]){
   b(ink,s*6.63,3.13,v,.16,2.68,2.64)
   b(0xafdff5,s*6.53,3.13,v,.06,2.49,2.42)
   b(0x77ac84,s*6.48,2.26,v,.04,.64,2.44)
   b(ink,s*6.45,3.13,v,.05,2.56,.07)
   b(ink,s*6.43,3.56,v,.06,.085,2.52)
   b(oak,s*6.42,1.79,v,.34,.1,2.84)
  }
  plant(s*5.85,1.55)
 }
 for(const v of [2,6,9.6]){
  b(edge,0,5.55,v,14,.24,.3)
  for(const u of [-3.6,0,3.6]){
   pot(ink,u,5.08,v,.023,.92,.023)
   pot(accent,u,4.54,v,.45,.26,.45)
   pot(0xffd585,u,4.4,v,.42,.045,.42)
  }
 }
 if(i===3){
  // Servery, hot wells, trays, bottled drinks and a slatted menu wall.
  for(let k=-22;k<=22;k++)b(k%2?edge:oak,k*.24,3.12,10.68,.205,3.65,.12)
  sign('NEW  CAFETERIA',0,3.66,10.53,6.1,1.04)
  sign('JOLLOF    /    PLANTAIN    /    SUYA',0,2.7,10.54,5.2,.57,'#412821','#fff2c7')
  b(fern,0,.64,9.4,11,1.28,1.22)
  b(ivory,0,1.32,9.4,11.2,.14,1.4)
  for(let n=-18;n<=18;n++)b(0x306656,n*.29,.65,8.77,.08,1.16,.07)
  for(let n=-3;n<=3;n++){
   b(0x788082,n*.89,1.443,9.32,.79,.1,.84)
   b([0xe18b2d,0xa74826,0x739741][(n+3)%3],n*.89,1.506,9.32,.66,.04,.74)
  }
  for(const s of [-1,1]){
   for(let k=0;k<5;k++)pot(k%2?0xd95537:0x62b5b2,s*(3.5+k*.29),1.64,9.35,.11,.5,.11)
   table(s*4.7,4,1.6,2.6)
   for(const z of [3.4,4.6]){
    pot(ivory,s*4.7,1.16,z,.34,.056,.34)
    pot(0xe28435,s*4.7,1.22,z,.23,.125,.23)
   }
   bench(s*3.43,4,.56,2.45)
   bench(s*2,6,.76,2.18)
  }
  b(0x985235,0,.014,6,5.82,.022,3.6)
  b(0xe1b669,0,.027,6,5.56,.012,3.36)
  b(0x91492d,0,.035,6,5.43,.008,3.25)
  table(0,6,2.2,1.6)
  b(edge,0,1.21,6,.99,.16,1.54)
  for(const u of [-.228,.228])for(let n=0;n<6;n++){
   const z=5.395+n*.244
   pot(0x281813,u,1.297,z,.114,.023,.114)

  }
  const seeds=new T.InstancedMesh(new T.SphereGeometry(.034,6,4),new T.MeshLambertMaterial({color:0xffd582}),48)
  seeds.frustumCulled=false
  root.add(seeds)
  let previous=null
  root.userData.updateSeeds=values=>{
   if(previous===values)return
   previous=values
   seeds.count=0
   for(let j=0;j<12;j++)for(let k=0;k<(values?.[j]??4);k++){
    const x=(j<6?-.228:.228)+(k%2?.045:-.045),z=5.395+(j<6?j:11-j)*.244+(k%4>1?.045:-.045)
    seeds.setMatrixAt(seeds.count++,new T.Matrix4().makeTranslation(x,1.32+Math.floor(k/4)*.055,-z))
   }
   seeds.instanceMatrix.needsUpdate=true
  }
  root.userData.updateSeeds(undefined)
  sign('AYO',0,.8,5.192,1.23,.32,'#472516')
 }else if(i===2){
  const number=sign('DAVID   /   204',0,3.68,10.78,4.3,.9,'#223c4a')
  const blankets=[]
  const accessories=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),128)
  accessories.frustumCulled=false
  root.add(accessories)
  function decorate(styles){
   const fabric=root.children.find(mesh=>mesh.isInstancedMesh&&mesh!==accessories)
   accessories.count=0
   for(let bed=0;bed<4;bed++){
    const code=styles[bed],s=bed%2?1:-1,z=bed<2?4:8.5
    const color=code==null?blankets[bed].color:fabrics[code%6][1]
    fabric.setColorAt(blankets[bed].index,new T.Color(color))
    const prop=(c,x,y,v,w,h,d)=>{
     const n=accessories.count++
     const matrix=new T.Matrix4().makeScale(w,h,d)
     matrix.setPosition(s*(4.8+x),y,-z-v)
     accessories.setMatrixAt(n,matrix)
     accessories.setColorAt(n,new T.Color(c))
    }
    // Woven border and turned-down edge on each duvet.
    prop(color,0,.78,-.42,2.02,.24,2.04)
    for(const v of [-1.17,-1.08,.18])prop(ivory,0,.79,v,2.03,.25,.033)
    prop(brass,0,.79,-1.01,2.03,.25,.03)
    const item=Math.floor(code/6)
    if(!item)continue
    prop(oak,.77,1.29,.65,.49,.065,1.42)
    prop(edge,.97,1.17,.65,.08,.22,1.38)
    if(item===1){
     for(let j=0;j<5;j++){
      const h=.34+(j%3)*.06
      prop([clay,fern,brass,ink,ivory][j],.76,1.32+h/2,.25+j*.14,.33,h,.13)
      prop(brass,.59,1.41,.25+j*.14,.02,.03,.12)
     }
    }else if(item===2){
     prop(clay,.76,1.46,.66,.32,.27,.33)
     prop(ivory,.76,1.56,.66,.34,.04,.35)
     for(let j=-2;j<=2;j++)prop(j%2?0x70af57:fern,.76,1.69,.66+j*.09,.15,.47-.11*Math.abs(j),.087)
    }else{
     prop(ink,.76,1.36,.65,.33,.09,.42)
     prop(brass,.76,1.58,.65,.052,.49,.052)
     prop(0xffcd75,.76,1.86,.65,.4,.28,.48)
     prop(ivory,.76,1.74,.65,.41,.035,.49)
    }
   }
   fabric.instanceColor.needsUpdate=true
   accessories.instanceMatrix.needsUpdate=true
   accessories.instanceColor.needsUpdate=true
  }
  root.userData.hall=(flat,lit,styles)=>{
   decorate(styles)
   number('DAVID   /   '+(204+flat))
   for(const mesh of root.children)if(mesh.isInstancedMesh)mesh.material.color.set(lit?0xffffff:0x8490ad)
  }
  b(0x365664,0,.009,5.5,4.3,.016,7.2)
  for(const s of [-1,1]){
   b(brass,s*1.99,.024,5.5,.035,.015,7)
   for(const z of [4,8.5]){
    const u=s*4.8
    const bed=(s===1?1:0)+(z===4?0:2)
    sign('BUNK   '+ 'ABCD'[bed],u,2.39,z-1.58,1.53,.29,'#19323e')
    // Folded laundry and a suitcase beneath each lower bunk.
    b([clay,fern,0x475c90,0xa97832][bed],u,.24,z-1.18,1.46,.42,.55)
    b(brass,u,.29,z-1.47,.38,.065,.04)
    b(ivory,u+.33,2.98,z-.68,.76,.18,.62)
    b(fern,u+.33,3.11,z-.68,.74,.1,.61)
    for(const x of [-.98,.98])for(const d of [-1.5,1.5])b(ink,u+x,1.66,z+d,.09,3.32,.09)
    for(const level of [.52,2.42]){
     b(edge,u,level,z,2.06,.18,3.12)
     b(ivory,u,level+.19,z,1.94,.23,3)
     const fabric=z===4?(s===1?0x296466:0xbe6144):0x475c90
     if(level===.52)blankets[bed]={index:pieces[0].length,color:fabric}
     b(fabric,u,level+.329,z-.42,1.96,.1,2.04)
     b(0xe6d7b7,u,level+.39,z+.39,1.97,.04,.18)
     b(0xfffaf1,u,level+.458,z+1,1.5,.24,.63)
    }
    for(let k=0;k<7;k++)b(ink,u+s*.55,.31+k*.38,z-1.51,.87,.065,.08)
    b(ink,u+s*.13,1.33,z-1.51,.07,2.66,.08)
    b(ink,u-s*.98,3.14,z+.53,.08,.1,1.96)
    b(0x2b3b4a,u,.23,z-.39,1.66,.46,1.6)
   }
   b(oak,s*2.38,1.55,10.05,1.9,3.1,1.4)
   for(let n=0;n<2;n++){
    b(edge,s*(1.96+n*.86),1.53,9.32,.82,2.96,.06)
    b(brass,s*(2.29+n*.18),1.52,9.26,.047,.39,.067)
   }
  }
  table(0,10,2.35,1.52)
  b(ink,0,1.58,10,.99,.76,.07)
  b(0x75aec6,0,1.58,9.95,.88,.65,.05)
  b(ink,0,1.16,9.61,1,.07,.65)
 }else if(i===4){
  b(edge,0,.33,10,12,.66,1.9)
  b(0x6c2439,0,3,10.65,12,5,.15)
  sign('CAMPUS   LIVE',0,3.43,10.46,5.3,1.12,'#401b2d')
  for(const s of [-1,1]){
   for(const v of [3,5,7]){
    table(s*3.8,v,4,1)
    b(0x942e46,s*3.8,1.16,v,4,.18,1)
    b(0x942e46,s*3.8,1.56,v-.46,4,.86,.18)
   }
   b(ink,4*s,1.69,9.8,1.28,2,1)
  }
 }else{
  for(const side of [-1,1])for(const v of [4,7]){
   table(side*3.7,v,3.4,1.2)
   for(const u of [3,4.4]){
    b(ink,u*side,1.18,v,.82,.08,.54)
    b(ink,u*side,1.51,v+.25,.83,.64,.06)
    b(0x6bb2c1,u*side,1.51,v+.21,.72,.52,.03)
   }
  }
  if(i===1){
   for(let j=0;j<4;j++){
    b(edge,0,.5+j*.74,10,12,.12,.9)
    for(let k=-29;k<30;k++)b([fern,clay,brass,ink,ivory][Math.abs(k+j)%5],k*.196,.85+j*.74,10,.17,.53+.04*(k%3),.68)
   }
   sign('LIBRARY',0,4.04,10.5,4.36,.91)
  }else{
   b(fern,0,2.49,10.62,8,3,.12)
   sign('CSC 201    /    Algorithms',0,3.07,10.54,6,.92,'#20574c','#fffde6')
   table(0,9.76,4,1.22)
  }
 }
 const shapes=[new T.BoxGeometry(),new T.CylinderGeometry(1,.94,1,12),new T.DodecahedronGeometry(.5)]
 pieces.forEach((list,j)=>{
  const m=new T.InstancedMesh(shapes[j],new T.MeshLambertMaterial(),list.length)
  list.forEach(([matrix,c],n)=>{m.setMatrixAt(n,matrix);m.setColorAt(n,new T.Color(c))})
  root.add(m)
 })
 return root
}
