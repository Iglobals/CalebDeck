// Bake details sharing a pivot into one indexed mesh per joint.
const T=THREE
const sphere=new T.SphereGeometry(1,12,9), curl=new T.SphereGeometry(1,8,5)
const ring=new T.TorusGeometry(1,.095,6,20), patch=new T.TorusGeometry(1,.22,5,15,4.85)
const smile=new T.TorusGeometry(1,.145,6,16,2.1)
const fabric=new T.MeshStandardMaterial({vertexColors:true,roughness:.76})
const shadow=new T.MeshBasicMaterial({color:0x302343,transparent:true,opacity:.23,depthWrite:false})
const disk=new T.CircleGeometry(1,20)
const vector=new T.Vector3(),matrix=new T.Matrix4(),normals=new T.Matrix3(),obj=new T.Object3D()
export const tones=[0xaf5e36,0x68331f,0x8c4224,0xe2965f]
export const kits=[0xf4a20a,0x2956cb,0xd72851,0x068267]
function joint(parent,x=0,y=0,z=0){
 const node=new T.Group()
 node.position.set(x,y,z)
 parent.add(node)
 return node
}
function batch(parent){
 const pos=[],col=[],normal=[],index=[]
 function add(color,x,y,z,w,h,d,rz=0,shape=sphere,ry=0,rx=0){
  obj.position.set(x,y,z);obj.rotation.set(rx,ry,rz);obj.scale.set(w,h,d);obj.updateMatrix()
  matrix.copy(obj.matrix); normals.getNormalMatrix(matrix)
  const c=new T.Color(color),offset=pos.length/3
  for(const i of shape.index.array)index.push(i+offset)
  for(let i=0;i<shape.attributes.position.count;i++){
   vector.fromBufferAttribute(shape.attributes.position,i).applyMatrix4(matrix)
   pos.push(vector.x,vector.y,vector.z)
   vector.fromBufferAttribute(shape.attributes.normal,i).applyNormalMatrix(normals)
   normal.push(vector.x,vector.y,vector.z);col.push(c.r,c.g,c.b)
  }
 }
 add.finish=()=>{
  const geometry=new T.BufferGeometry()
  for(const [key,values] of [['position',pos],['normal',normal],['color',col]])geometry.setAttribute(key,new T.Float32BufferAttribute(values,3))
  geometry.setIndex(index)
  const m=new T.Mesh(geometry,fabric)
  m.userData.baked=true
  parent.add(m)
 }
 return add
}
export function model(parent,look,champion=false){
 const [tone,fit,style,extra=0]=look
 const skin=tones[tone],coat=kits[fit],navy=0x19203c,hair=0x211724,cream=0xfff7ea,ink=0x130f1a,gold=0xffba33
 const body=joint(parent),g=joint(body),legs=[],arms=[],knees=[],head=joint(g,0,1.79,0)
 const footShadow=new T.Mesh(disk,shadow);footShadow.rotation.x=-Math.PI/2
 footShadow.position.y=.014;footShadow.scale.set(.53,.33,1);body.add(footShadow)
 const face=batch(head),torso=batch(g)
 face(skin,0,0,0,.367,.405,.355)
 face(skin,0,-.062,-.35,.055,.043,.042)
 face(0x521e27,0,-.102,-.333,.103,.067,.074,-2.62,smile)
 const eyes=joint(head,0,.005,-.327),eye=batch(eyes)
 for(const s of [-1,1]){
  face(skin,s*.355,-.02,.005,.073,.099,.063)
  face(0x81392a,s*.38,-.022,-.045,.031,.054,.017)
  if(style>1)face(gold,s*.384,-.106,-.02,.031,.032,.031)
  eye(cream,s*.139,0,0,.071,.085,.035)
  eye(ink,s*.135,0,-.022,.052,.072,.028)
  eye(0xffffff,s*.135-.014,.029,-.048,.016,.02,.009)
  face(hair,s*.14,.117,-.314,.081,.018,.022,-s*.135)
  if(extra&1)face(navy,s*.145,.001,-.37,.119,.109,.116,0,ring)
 }
 if(extra&1)face(navy,0,.015,-.37,.04,.012,.012)
 eye.finish()
 face(hair,0,.17,.045,.389,.306,.369)
 if(style===0||style===2){
  for(let i=0;i<30;i++){
   const angle=i*2.4,u=i/30,r=.34*Math.sqrt(1-u*u)
   face(i%3?hair:0x30202b,Math.cos(angle)*r,.236+u*.245,Math.sin(angle)*r+.032,.123,.12,.12,0,curl)
  }
  if(style===2)for(const s of [-1,1])face(hair,s*.337,.438,.06,.221,.23,.235)
 }
 if(style===3){
  for(let i=0;i<16;i++){
   const a=i*.27-.46
   for(let k=0;k<7;k++)face(k===5&&i%3===0?gold:hair,.38*Math.cos(a),.265-k*.117,.36*Math.sin(a)+.04+k*.026,.056,.103,.059,0,curl)
  }
 }
 if(style===1)face(hair,0,.215,.015,.393,.219,.374)
 if(extra&2){
  face(coat,0,.342,0,.454,.267,.448)
  face(navy,0,.24,-.31,.415,.041,.335)
  face(cream,0,.386,-.434,.061,.062,.06,3.85,patch)
 }
 const phones=joint(head)
 if(champion){
  const gear=batch(phones)
  for(const s of [-1,1]){
   gear(navy,s*.4,-.002,.004,.097,.165,.161)
   gear(gold,s*.461,-.002,.004,.067,.136,.134)
   gear(cream,s*.515,-.002,.004,.018,.064,.064)
  }
  gear(gold,0,.06,.012,.45,.548,.39,0,new T.TorusGeometry(1,.093,6,20,Math.PI))
  gear.finish()
  phones.visible=localStorage.rushHeadset==='on'
 }
 face.finish()
 torso(skin,0,1.399,0,.135,.174,.131)
 torso(coat,0,1.077,0,.32,.393,.213)
 torso(coat,0,.91,0,.306,.215,.204)
 torso(navy,0,.805,0,.303,.104,.205)
 torso(cream,0,.842,0,.312,.073,.208)
 torso(navy,0,1.387,0,.205,.069,.174)
 torso(cream,0,1.409,0,.168,.047,.153)
 if(fit===1)torso(coat,0,1.359,.135,.318,.14,.207)
 if(fit===3){
  torso(cream,0,1.238,-.176,.09,.184,.04)
  torso(navy,0,1.21,-.212,.038,.14,.022)
 }else{
  torso(cream,.125,1.197,-.184,.064,.073,.076,3.85,patch)
  for(let i=0;i<4;i++)torso(cream,0,1.25-i*.1,-.213,.015,.015,.012)
 }
 torso(navy,0,1.095,.245,.29,.354,.151)
 torso(0x39477c,0,1.012,.343,.243,.167,.092)
 torso(gold,0,1.06,.43,.174,.014,.009)
 torso(cream,0,1.25,.381,.057,.048,.012)
 for(const s of [-1,1]){
  torso(navy,s*.236,1.249,-.076,.045,.183,.105,s*.17)
  const leg=joint(g,s*.144,.8,0),knee=joint(leg,0,-.346,0),arm=joint(g,s*.331,1.314,0)
  legs.push(leg);knees.push(knee);arms.push(arm)
  const thigh=batch(leg),shin=batch(knee),sleeve=batch(arm)
  thigh(navy,0,-.157,0,.143,.261,.155);thigh.finish()
  shin(navy,0,-.119,0,.12,.235,.133)
  shin(coat,0,-.279,.005,.114,.04,.128)
  shin(cream,0,-.34,-.042,.139,.108,.219)
  shin(0x242037,0,-.422,-.047,.146,.036,.222)
  shin(coat,s*.109,-.34,-.05,.033,.022,.104)
  shin.finish()
  sleeve(fit===0?cream:coat,0,-.168,0,.121,.277,.146)
  sleeve(fit===0?cream:coat,0,-.424,-.04,.107,.212,.117)
  sleeve(navy,0,-.541,-.071,.111,.055,.112)
  sleeve(coat,0,-.506,-.065,.109,.029,.112)
  sleeve(skin,0,-.648,-.086,.098,.123,.102)
  sleeve(skin,-s*.048,-.637,-.162,.042,.062,.052)
  sleeve.finish()
 }
 torso.finish()
 return {body,g,arms,legs,knees,eyes,head,phones,look:String(look)}
}
export function pose(o,t,step,dance=false,sit=false,wave=false){
 const {g,head,eyes,legs,knees,arms}=o
 g.position.y=sit?-.39:Math.abs(step)*.095+.012*Math.sin(t*3)
 g.rotation.z=dance?.23*Math.cos(t*9):step*.035
 head.rotation.y=Math.sin(t*1.5)*.092
 head.rotation.z=dance?.16*Math.sin(t*8):-.04
 eyes.scale.y=t%3.7<.115?.09:1
 for(let i=0;i<2;i++){
  const sign=i?1:-1,phase=step*sign
  legs[i].rotation.x=sit?1.5:phase
  knees[i].rotation.x=sit?-1.5:Math.min(0,phase)*.7
  arms[i].rotation.x=-phase*.85
  arms[i].rotation.z=dance?sign*(1.4+Math.cos(t*8)*.7):i&&wave?2.58+Math.sin(t*13)*.45:sign*(.12+Math.sin(t*3)*.023)
 }
}
export function release(body){
 body.traverse(o=>{if(o.userData.baked)o.geometry.dispose()})
 body.removeFromParent()
}
