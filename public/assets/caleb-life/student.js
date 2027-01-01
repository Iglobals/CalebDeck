// Bake details sharing a pivot into one indexed mesh per joint.
const T=THREE
const sphere=new T.SphereGeometry(1,10,7), curl=new T.SphereGeometry(1,7,4)
const ring=new T.TorusGeometry(1,.095,6,20), patch=new T.TorusGeometry(1,.22,5,15,4.85)
const smile=new T.TorusGeometry(1,.145,6,16,2.1)
// Profiles are drawn ankle-to-hip or hem-to-collar and revolved around Y.
const profile=points=>new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),12)
const jacket=profile([[0,0],[.88,0],[.95,.09],[.91,.43],[1,.76],[.97,.87],[.74,.96],[.43,1],[0,1]])
const sleeveShape=profile([[0,0],[.78,0],[.87,.08],[.96,.48],[1,.79],[.93,.9],[.62,.98],[0,1]])
const pants=profile([[0,0],[.79,0],[.86,.12],[.98,.63],[1,.84],[.89,.95],[0,1]])
const band=profile([[0,0],[.97,0],[1,.2],[1,.8],[.97,1],[0,1]])
const skull=new T.SphereGeometry(1,24,18)
const bead=new T.SphereGeometry(1,6,4)
const headband=new T.TorusGeometry(1,.093,6,20,Math.PI)
const fabric=new T.MeshStandardMaterial({vertexColors:true,roughness:.76})
const shadow=new T.MeshBasicMaterial({color:0x302343,transparent:true,opacity:.23,depthWrite:false})
const disk=new T.CircleGeometry(1,20)
const vector=new T.Vector3(),matrix=new T.Matrix4(),normals=new T.Matrix3(),obj=new T.Object3D()
export const tones=[0xaf5e36,0x68331f,0x8c4224,0xe2965f]
export const kits=[0xb56a38,0x35446a,0x8f3046,0x1f5649]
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
export function model(parent,look,champion=false,bag=0){
 const [tone,fit,style,extra=0,shape=0,iris=0,brows=0,nose=0,mouth=0,ears=0,build=0]=look
 const skin=tones[tone],coat=kits[fit],navy=0x19203c,hair=0x211724,cream=0xfff7ea,ink=0x130f1a,gold=0xffba33
 const body=joint(parent),g=joint(body),legs=[],feet=[],arms=[],knees=[],elbows=[],head=joint(g,0,2.025,0)
 head.scale.set([.626,.695,.57,.67][shape],[.703,.65,.77,.735][shape],.626)
 g.scale.x=[1,.92,1.095,1.17][build]
 head.scale.x/=g.scale.x
 const footShadow=new T.Mesh(disk,shadow);footShadow.rotation.x=-Math.PI/2
 footShadow.position.y=.046;footShadow.scale.set(.53,.33,1);body.add(footShadow)
 const face=batch(head),torso=batch(g)
 face(skin,0,0,0,.367,.384,.355,0,skull)
 face(skin,0,-.062,-.35,[.055,.072,.046,.065][nose],[.043,.043,.061,.055][nose],.042)
 face(0x521e27,0,-.102,-.333,[.103,.125,.079,.114][mouth],[.067,.098,.062,.03][mouth],.074,-2.62,smile)
 const eyes=joint(head,0,.005,-.327),eye=batch(eyes)
 eyes.userData.height=[1,1.18,.78,.91][iris]
 eyes.scale.x=[1,.97,1.07,.89][iris]
 for(const s of [-1,1]){
  face(skin,s*.355,-.02,.005,[.073,.058,.092,.074][ears],[.099,.082,.117,.126][ears],.063)
  face(0x81392a,s*.38,-.022,-.045,.031,.054,.017)
  if(style>1)face(gold,s*.384,-.106,-.02,.031,.032,.031)
  eye(cream,s*.139,0,0,.058,.052,.033)
  eye(ink,s*.135,0,-.022,.04,.046,.027)
  eye(0xffffff,s*.135-.014,.029,-.048,.014,.016,.009)
  face(hair,s*.14,.099,-.316,.085,[.016,.027,.012,.019][brows],.021,s*[.04,.01,-.18,.19][brows])
  eye(hair,s*.143,.037,-.017,.068,.011,.016,s*.03)
  face(0x8c4030,s*.046,-.085,-.37,.012,.007,.009,0,bead)
  if(extra&1)face(navy,s*.145,.001,-.37,.119,.109,.116,0,ring)
 }
 if(extra&1)face(navy,0,.015,-.37,.04,.012,.012)
 eye.finish()
 const cap=!!(extra&2)
 face(hair,0,.19,.047,.383,.286,.36,0,skull)
 for(const s of [-1,1])face(hair,.31*s,.148,.053,.066,.149,.207)
 if(style===0||style===2){
  for(let i=0;i<42;i++){
   const a=i*2.4,u=i/42,r=.32*Math.sqrt(1-u*u)
   if(!cap||u<.33)face([hair,0x36202b,0x2a1b27][i%3],Math.cos(a)*r,.257+u*.24,Math.sin(a)*r+.014,.119,.108,.113,0,curl)
  }
  if(style===2)for(const s of [-1,1]){
   const y=cap?.26:.45,z=cap?.27:.088
   face(hair,s*.355,y,z,.224,.23,.23)
   for(let i=0;i<22;i++){
    const u=i/11-1,a=i*2.4,r=.193*Math.sqrt(1-u*u)
    face(i%3?hair:0x39262e,s*.36+r*Math.cos(a),y+u*.2,z+r*Math.sin(a),.088,.093,.088,0,curl)
   }
  }
 }
 if(style===3){
  for(let i=0;i<14;i++){
   const a=i*.275-.22
   for(let k=0;k<8;k++){
    const r=.32+.067*Math.min(1,k*.6)
    face(k===6&&i%3===0?gold:i%3?hair:0x422636,r*Math.cos(a),.355-k*.118,r*Math.sin(a)+.04+k*k*.005,.05,.099,.052,.09,curl,0,-.22)
   }
  }
 }
 if(style===1){
  face(hair,0,.265,.015,.371,.207,.349)
  for(let i=0;i<26;i++){
   const a=i*2.4,u=i/26,r=.312*Math.sqrt(1-u*u)
   face(i%2?0x34202a:hair,r*Math.cos(a),.268+u*.182,r*Math.sin(a),.08,.069,.086,0,curl)
  }
 }
 if(extra&2){
  face(coat,0,.364,0,.466,.267,.468)
  face(navy,0,.256,-.31,.415,.041,.335)
  face(cream,0,.406,-.454,.061,.062,.06,3.85,patch)
 }
 const phones=joint(head)
 if(champion){
  const gear=batch(phones)
  for(const s of [-1,1]){
   gear(navy,s*.4,-.002,.004,.097,.165,.161)
   gear(gold,s*.461,-.002,.004,.067,.136,.134)
   gear(cream,s*.515,-.002,.004,.018,.064,.064)
  }
  gear(gold,0,.06,.012,.45,.548,.39,0,headband)
  gear.finish()
  phones.visible=localStorage.rushHeadset==='on'
 }
 face.finish()
 const trim=fit===0?navy:cream, denim=fit===1?0x34334a:fit===2?0x385282:navy
 torso(skin,0,1.746,0,.098,.16,.103)
 torso(denim,0,1.013,0,.255,.117,.175)
 torso(coat,0,1.01,0,.288,.689,.192,0,jacket)
 torso(trim,0,1.015,0,.269,.073,.181,0,band)
 torso(coat,0,1.04,0,.271,.017,.182,0,band)
 torso(trim,0,1.674,0,.163,.046,.138,0,band)
 if(fit===1) {
  torso(coat,0,1.637,.115,.298,.142,.207)
  torso(0x2d3daa,0,1.176,-.14,.192,.118,.059)
  for(const s of [-1,1])torso(cream,s*.067,1.544,-.184,.009,.14,.012,s*.08)
 } else if(fit===3) {
  torso(cream,0,1.568,-.169,.099,.157,.034)
  torso(navy,0,1.491,-.205,.036,.185,.018)
  torso(navy,0,1.656,-.197,.047,.045,.022)
  for(const s of [-1,1])torso(cream,s*.08,1.651,-.184,.043,.079,.017,s*.69)
 } else {
  torso(cream,.119,1.494,-.178,.057,.061,.065,3.85,patch)
  torso(trim,0,1.36,-.186,.014,.318,.012)
  for(let i=0;i<5;i++)torso(cream,0,1.591-i*.11,-.201,.013,.013,.008,0,bead)
  for(const s of [-1,1])torso(trim,s*.165,1.203,-.146,.017,.077,.013,s*.6)
 }
 // Canvas rucksack with a flap, a brass clasp and a stitched front pocket.
 const [canvas,flap]=[[navy,0x405179],[0x993926,0xef8152],[0x145842,0x4eab83],[0x502979,0xb07de1]][bag]
 torso(canvas,0,1.104,.211,.255,.521,.131,0,jacket)
 torso(flap,0,1.14,.335,.201,.194,.053,0,band)
 torso(gold,0,1.3,.383,.144,.011,.01)
 torso(bag?flap:0x394a73,0,1.414,.316,.223,.13,.053)
 torso(0xb76937,0,1.397,.374,.039,.081,.012)
 torso(gold,0,1.375,.39,.022,.023,.008)
 for(const s of [-1,1]){
  torso(navy,s*.225,1.509,-.096,.041,.201,.072,s*.115)
  const leg=joint(g,s*.131,1.014,0),knee=joint(leg,0,-.443,0),arm=joint(g,s*.309,1.61,0)
  const elbow=joint(arm,0,-.356,0)
  legs.push(leg);knees.push(knee);arms.push(arm);elbows.push(elbow)
  const thigh=batch(leg),shin=batch(knee),sleeve=batch(arm),cuff=batch(elbow)
  thigh(denim,0,-.508,0,.131,.579,.146,0,pants)
  thigh.finish()
  shin(denim,0,-.425,0,.111,.51,.124,0,pants)
  shin(cream,0,-.463,0,.09,.087,.097,0,band)
  shin(coat,0,-.398,0,.092,.034,.1,0,band)
  shin.finish()
  const foot=joint(knee,0,-.47,0),shoe=batch(foot)
  feet.push(foot)
  shoe(cream,0,-.016,-.049,.122,.093,.2)
  shoe(0x242037,0,-.097,-.053,.123,.039,.2,0,band)
  shoe(cream,0,-.075,-.053,.124,.026,.203,0,band)
  shoe(coat,s*.105,-.014,-.049,.024,.019,.087,0,curl,0,.36)
  for(let k=0;k<3;k++)shoe(navy,0,.067-k*.012,-.094-k*.029,.052,.008,.012,0,bead)
  shoe.finish()
  const fabricColor=fit===0?cream:coat
  sleeve(fabricColor,0,-.413,0,.113,.493,.127,0,sleeveShape)
  if(fit===0||fit===2)for(let k=0;k<2;k++)sleeve(fit===0?navy:cream,0,-.192-k*.05,0,.113,.03,.127,0,band)
  sleeve.finish()
  cuff(fabricColor,0,-.301,0,.092,.36,.1,0,sleeveShape)
  cuff(trim,0,-.338,0,.084,.061,.091,0,band)
  cuff(coat,0,-.315,0,.086,.019,.093,0,band)
  cuff(skin,0,-.399,0,.077,.105,.083)
  cuff(skin,-s*.045,-.398,-.06,.04,.063,.043,0,curl)
  cuff.finish()
 }
 torso.finish()
 return {body,g,arms,elbows,legs,knees,feet,eyes,head,phones,look:String(look),phase:0,pace:0}
}

// A complete cycle is two steps. Advance it from actual ground displacement.
export function stride(rig,dt,travel,run=false){
 const amount=travel>.0001 && travel<1.2?travel:0
 // The stance foot travels one stride length times the stance fraction.
 rig.phase=(rig.phase+amount*2*Math.PI/(run?2.68:2.02))%(2*Math.PI)
 rig.run=(rig.run||0)+(Number(!!run)-(rig.run||0))*(1-Math.exp(-dt*9))
 rig.pace+=((amount?(run?1:.68):0)-rig.pace)*(1-Math.exp(-dt*18))
 return Math.cos(rig.phase)*rig.pace*.65
}

export function pose(o,t,step,dance=false,sit=false,wave=false){
 const {g,head,eyes,legs,knees,feet,arms,elbows,pace}=o
 const beat=Math.sin(t*3.1)
 const run=o.run??1,weight=Math.min(1,pace/.68)
 const contact=.5-.14*run
 const advance=(2.02+.66*run)*contact*.5*weight
 const bob=Math.cos(2*o.phase)*(.062+.01*run)*weight
 const drop=.905-.09*weight-bob
 g.rotation.z=dance?.23*Math.cos(t*9):step*.045
 g.rotation.x=-pace*.065
 g.rotation.y=-step*.09
 head.rotation.y=Math.sin(t*1.5)*.072+step*.12
 head.rotation.z=dance?.16*Math.sin(t*8):-.024
 head.rotation.x=pace*.078
 eyes.scale.y=t%3.7<.115?.09:eyes.userData.height
 for(let i=0;i<2;i++){
  const sign=i?1:-1,phase=step*sign
  // Solve the thigh and shin against an ankle target. The planted shoe
  // moves back linearly with ground distance while the free heel lifts.
  const cycle=(o.phase/(2*Math.PI)+(i?0:.5))%1
  const swing=Math.max(0,(cycle-contact)/(1-contact))
  const forward=advance*(swing?-Math.cos(Math.PI*swing):1-2*cycle/contact)
  const lift=Math.sin(Math.PI*swing)**2*weight*(.155+.18*run)
  const y=drop-lift
  const bend=Math.acos(Math.max(-1,Math.min(1,(forward*forward+y*y-.443**2-.47**2)/(2*.443*.47))))
  const hip=Math.atan2(forward,y)+Math.atan2(.47*Math.sin(bend),.443+.47*Math.cos(bend))
  legs[i].rotation.x=sit?1.5:hip-g.rotation.x
  knees[i].rotation.x=sit?-1.5:-bend
  feet[i].rotation.x=sit?0:bend-hip-lift*1.4
  arms[i].rotation.x=sit?.46:-phase*.94-.18*pace
  elbows[i].rotation.x=i&&wave?.53:sit?1.09:.135+.84*pace
  arms[i].rotation.z=dance?sign*(1.4+Math.cos(t*8)*.7):i&&wave?2.58+Math.sin(t*13)*.45:sign*(.15+beat*.018)
 }
 g.position.y=sit?-.46:drop+.10-1.014+.003*beat
}
export function release(body){
 body.traverse(o=>{if(o.userData.baked)o.geometry.dispose()})
 body.removeFromParent()
}
