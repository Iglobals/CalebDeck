// Wet paving uses a half-resolution planar pass on request. Mobile defaults
// to a single render, with the same lighting cues, material and colour grade.
export function atmosphere(T,scene,{ground,lamps,pave},mobile){
 const texture=document.createElement('canvas')
 texture.width=texture.height=256
 const ctx=texture.getContext('2d'),image=ctx.createImageData(256,256)
 let seed=66
 for(let i=0;i<image.data.length;i+=4){
  seed=seed*16807%2147483647
  const value=168+Math.floor(seed/2147483647*87)
  image.data.set([value,value,value,255],i)
 }
 ctx.putImageData(image,0,0)
 const grain=new T.CanvasTexture(texture)
 grain.wrapS=grain.wrapT=T.RepeatWrapping
 const surface=new T.MeshStandardMaterial({map:grain,bumpMap:grain,bumpScale:.012,roughnessMap:grain,roughness:.84})
 const wet={value:0},reflection={value:null},size={value:new T.Vector2()}
 surface.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{wet,reflection,size})
  shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
   #include <uv_vertex>
   vec2 pavement=(instanceMatrix*vec4(position,1.)).xz*.19;
   vMapUv=pavement;vRoughnessMapUv=pavement;vBumpMapUv=pavement;`)
  shader.fragmentShader='uniform float wet;uniform sampler2D reflection;uniform vec2 size;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    if(wet>0. && diffuseColor.r<.09){
     float ripple=texture2D(map,vMapUv*.19).g-.82;
     vec2 uv=gl_FragCoord.xy/size+vec2(.009,.068)*ripple;
     vec3 mirror=texture2D(reflection,uv).rgb;
     float fresnel=1.-max(0.,dot(normal,normalize(vViewPosition)));
     outgoingLight=mix(outgoingLight,mirror,wet*(.16+.43*fresnel));
    }
    #include <opaque_fragment>`)
 }
 pave(surface)
 const lights=new T.Group()
 scene.add(lights)
 const halo=document.createElement('canvas')
 halo.width=halo.height=64
 const h=halo.getContext('2d'),gradient=h.createRadialGradient(32,32,0,32,32,32)
 gradient.addColorStop(0,'#fff');gradient.addColorStop(.18,'#ffda89a0');gradient.addColorStop(1,'#ffbc6100')
 h.fillStyle=gradient;h.fillRect(0,0,64,64)
 const flare=new T.SpriteMaterial({map:new T.CanvasTexture(halo),depthWrite:false,blending:T.AdditiveBlending})
 // Integrate light through the cone in view space using its projected chord.
 const beam=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`varying vec3 n,v;varying float height;void main(){
   vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;
   height=uv.y;gl_Position=projectionMatrix*p;}`,
  fragmentShader:`varying vec3 n,v;varying float height;void main(){
   float chord=max(dot(normalize(v),normalize(n)),0.);
   gl_FragColor=vec4(1.,.65,.25,.25*pow(chord,2.)*(.14+height*height));}`})
 const cone=new T.CylinderGeometry(.16,1.85,4.5,16,1,true)
 for(const [x,y,z] of lamps){
  const sprite=new T.Sprite(flare);sprite.position.set(x,y-.2,z);sprite.scale.setScalar(2.8)
  const shaft=new T.Mesh(cone,beam);shaft.position.set(x,y-2.3,z)
  lights.add(sprite,shaft)
 }
 let enhanced=localStorage.getItem('campus.cinema')==='on'||(!mobile&&localStorage.getItem('campus.cinema')!=='off')
 const flat=new T.Scene(),lens=new T.OrthographicCamera(-1,1,1,-1,0,1)
 let mirror,frame,material
 function allocate(){
  mirror=new T.WebGLRenderTarget(2,2)
  reflection.value=mirror.texture
  frame=new T.WebGLRenderTarget(2,2)
  // Filter the bright pass at two scales to avoid repeating text outlines.
  frame.texture.generateMipmaps=true
  frame.texture.minFilter=T.LinearMipmapLinearFilter
  material=new T.ShaderMaterial({
   uniforms:{frame:{value:frame.texture},size,night:{value:0}},
   vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:`varying vec2 coord;uniform sampler2D frame;uniform vec2 size;uniform float night;
   void main(){
    vec3 rgb=texture2D(frame,coord).rgb;
    vec3 bloom=mix(texture2D(frame,coord,2.5).rgb,texture2D(frame,coord,4.).rgb,.48);
    rgb+=bloom*smoothstep(.32,.8,max(bloom.r,bloom.g))*(.11+.38*night);
    rgb=pow(max(vec3(0.),rgb),vec3(1.04))*vec3(1.035,1.,.97)+vec3(.003,.006,.011);
    rgb*=1.06-.32*dot(coord-.5,coord-.5);
    gl_FragColor=vec4(rgb,1.);
    #include <colorspace_fragment>
   }`})
  flat.add(new T.Mesh(new T.PlaneGeometry(2,2),material))
 }
 return {
  enabled:()=>enhanced,
  toggle(){enhanced=!enhanced;localStorage.setItem('campus.cinema',enhanced?'on':'off')},
  render(renderer,camera,tone,room){
   wet.value=0
   lights.visible=!room&&tone!==0
   renderer.toneMapping=enhanced&&!room?T.NoToneMapping:T.ACESFilmicToneMapping
   renderer.toneMappingExposure=1.06
   if(!enhanced||room){renderer.render(scene,camera);return}
   if(!mirror)allocate()
   renderer.getDrawingBufferSize(size.value)
   const {x:w,y:h}=size.value
   frame.setSize(w,h)
   material.uniforms.night.value=tone*.5
   if(tone!==0){
    mirror.setSize(Math.ceil(w/2),Math.ceil(h/2))
    // Reflect the world about the horizontal road surface. Exclude the
    // surface from its own texture and restore transforms before the main pass.
    ground.visible=false
    scene.scale.y=-1;scene.position.y=.05
    renderer.setRenderTarget(mirror)
    try{renderer.render(scene,camera)}finally{
     scene.scale.y=1;scene.position.y=0;ground.visible=true;renderer.setRenderTarget(null)
    }
    wet.value=.82
   }
   renderer.setRenderTarget(frame)
   renderer.render(scene,camera)
   renderer.setRenderTarget(null)
   renderer.render(flat,lens)
  }
 }
}
