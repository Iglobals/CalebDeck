// All effects share the campus renderer. Light changes only touch uniforms,
// never shadow maps for mobile, and don't add a second render pass.
export const timeOfDay=hour=>hour>=18?2:hour>=16?1:0
const palettes=[
 // sky, mid-sky, horizon, halo, key, sky light, bounce, key and fill intensity
 [0x1477d2,0x78c5fa,0xfff0d5,0xffefa8,0xffebd0,0xe2f3ff,0xffddd3,2.08,1.82],
 [0x4c58a5,0xf78477,0xffcf82,0xffb24b,0xffbe72,0xffd6c9,0xebaca4,2.16,1.56],
 [0x090e38,0x384397,0xf99584,0xc6ccff,0xcccafe,0x8ea4ff,0xffb595,1.36,1.18]
]
// A single dynamic mesh for the flock, with broad glides between wing beats.
function flock(scene){
 const T=THREE
 const geometry=new T.BufferGeometry(),birds=7
 const vertices=new T.BufferAttribute(new Float32Array(birds*7*3),3)
 geometry.setAttribute('position',vertices)
 const indices=[]
 for(let i=0;i<birds;i++)for(const k of [0,1,5,1,2,5,5,2,6,6,2,3,3,4,6])indices.push(i*7+k)
 geometry.setIndex(indices)
 const group=new T.Mesh(geometry,new T.MeshBasicMaterial({color:0x273243,side:T.DoubleSide,fog:false}))
 group.frustumCulled=false
 scene.add(group)
 let last=-1
 return t=>{
   if(!group.visible||t-last<.05)return
   last=t
   const phase=t%44
   group.material.visible=phase<30
   if(phase>=30)return
   for(let i=0;i<birds;i++){
     const k=i*7,offset=(i%2?-1:1)*Math.ceil(i/2)*4.2
     const x=(phase-8)*1.85+offset
     const z=-62+phase*3.45-Math.abs(offset)*.85
     const y=32+Math.sin(i*1.45+t*.64)*1.08+.27*(i-3)
     const beat=Math.sin(7*t+i)*Math.max(.13,Math.sin(1.33*t+i))*.68
     vertices.setXYZ(k+2,x+.23,y,z+.46)
     vertices.setXYZ(k+5,x-.29,y,z-.28)
     vertices.setXYZ(k+6,x-.07,y,z-.42)
     for(let side of [-1,1]){
       vertices.setXYZ(k+2+side,x+side*.66,y+.35+beat*.4,z-side*.35)
       vertices.setXYZ(k+2+side*2,x+side*1.39-.17,y+.21+beat,z-side*.74-.31)
     }
   }
   vertices.needsUpdate=true
 }
}

export function daylight(scene,sun,fill,panes){
 const T=THREE
 const glide=flock(scene)
 const uniforms={}
 for(const key of ['sky','middle','horizon','halo'])uniforms[key]={value:new T.Color()}
 uniforms.sunDir={value:new T.Vector3()}
 uniforms.night={value:0}
 // Direction-only sky keeps the sun in the same place as the player turns.
 const sky=new T.Mesh(new T.SphereGeometry(1,32,16),new T.ShaderMaterial({
   depthWrite:false,side:T.BackSide,uniforms,
   vertexShader:`
     varying vec3 ray,eye;
     varying vec2 disc;
     uniform vec3 sunDir;
     void main(){
       ray=position;
       eye=mat3(viewMatrix)*position;
       vec3 source=mat3(viewMatrix)*sunDir;
       disc=source.xy/max(.001,-source.z);
       if(source.z>=0.)disc=vec2(100.);
       vec4 clip=projectionMatrix*vec4(eye,1.0);
       gl_Position=clip.xyww;
     }`,
   fragmentShader:`
     varying vec3 ray,eye;
     varying vec2 disc;
     uniform vec3 sky,middle,horizon,halo,sunDir;
     uniform float night;
     void main(){
       vec3 d=normalize(ray);
       float h=max(0.,d.y);
       vec3 color=mix(horizon,middle,smoothstep(0.01,0.43,h));
       color=mix(color,sky,smoothstep(0.27,0.93,h));
       float r=length(d-sunDir);
       float radius=mix(0.078,0.047,night);
       float distanceToDisc=length(eye.xy/max(.001,-eye.z)-disc);
       color+=halo*(0.32*exp(-r*4.)+0.68*exp(-r*15.))*(1.-0.6*night);
       color=mix(color,mix(vec3(1.,0.98,0.8),vec3(0.83,0.89,1.),night),
                 1.-smoothstep(radius-0.003,radius,distanceToDisc));
       gl_FragColor=vec4(color,1.);
       #include <colorspace_fragment>
     }`
 }))
 sky.frustumCulled=false
 sky.renderOrder=20
 scene.add(sky)
 // Star points and illuminated panes cost one draw call each at dusk.
 const points=[]
 for(let i=0;i<710;i++){
   const h=.18+.81*((i*.75487766)%1),radius=Math.sqrt(1-h*h)
   points.push(Math.cos(i*2.4)*radius*112,112*h,Math.sin(i*2.4)*radius*112)
 }
 const stars=new T.BufferGeometry()
 stars.setAttribute('position',new T.Float32BufferAttribute(points,3))
 const starField=new T.Points(stars,new T.PointsMaterial({color:0xfff3dd,fog:false,size:1.5,sizeAttenuation:false,transparent:true,opacity:.84,depthWrite:false}))
 scene.add(starField)
 const lights=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),panes.length)
 const scale=new T.Matrix4().makeScale(.98,.98,1.14)
 panes.forEach((pane,i)=>{
   lights.setMatrixAt(i,pane.matrixWorld.clone().multiply(scale))
   lights.setColorAt(i,new T.Color([0xffdc93,0xe78e47,0xffedc7,0xfbb262][i%4]))
 })
 scene.add(lights)
 let previous=-1
 return function light(index,room,time){
   if(!room)glide(time)
   const key=index*10+room
   if(key===previous)return
   previous=key
   const colors=palettes[index]
   ;['sky','middle','horizon','halo'].forEach((key,i)=>uniforms[key].value.set(colors[i]))
   uniforms.night.value=Number(index===2)
   uniforms.sunDir.value.set(index===2?.14:-.245,[.47,.50,.47][index],-1).normalize()
   scene.fog.color.set(colors[2])
   sun.color.set(colors[4])
   fill.color.set(colors[5])
   fill.groundColor.set(colors[6])
   sun.intensity=colors[7]
   fill.intensity=colors[8]+(room?.25:0)
   starField.material.visible=index===2
   lights.material.visible=index!==0
   lights.material.color.set(index===1?0xf6bd96:0xffffff)
 }
}
