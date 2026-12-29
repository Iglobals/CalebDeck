// PRD 21.1 and blueprint Gate 2. Run on an empty, disposable loopback room.
// The two browsers have independent cookies, storage, input and WebGL scenes.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const path=require('node:path')
const WebSocket=require('ws')

// Stand in for the signed-in CalebDeck parent and TLS ingress only. All game
// assets are unmodified and the real room verifies each demo Firebase token.
async function embedded(page,account){
  const origin='https://campus.example'
  const endpoint='wss://campus.example/room'
  await page.route('**/*',route=>{
    const url=new URL(route.request().url())
    if(url.origin!==origin)return route.abort()
    if(url.pathname==='/caleb-life')return route.fulfill({contentType:'text/html',
      body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">'+
        '<iframe style="position:fixed;inset:0;width:100%;height:100%;border:none" src="/assets/caleb-life/index.html"></iframe>'})
    if(!/^\/assets\/caleb-life\/[\w.-]+\.(js|html|css|svg)$/.test(url.pathname))return route.abort()
    return route.fulfill({path:path.join(__dirname,'../../public',url.pathname)})
  })
  await page.addInitScript(({origin,login})=>{
    if(window!==parent||location.origin!==origin)return
    window.addEventListener('message',e=>{
      if(e.origin===origin&&e.source===frames[0]&&e.data==='life-ready')
        e.source.postMessage(login,origin)
    })
  },{origin,login:{pilot:true,endpoint,...account}})
  await page.routeWebSocket(endpoint,async route=>{
    const room=new WebSocket('ws://127.0.0.1:8791/room',{origin})
    page.once('close',()=>room.terminate())
    route.onClose(()=>room.close())
    room.on('message',(data,binary)=>route.send(binary?data:data.toString()))
    room.on('close',code=>{if(!page.isClosed())void route.close({code})})
    room.on('error',()=>room.terminate())
    await new Promise(resolve=>{room.once('open',resolve);room.once('close',resolve)})
    route.onMessage(data=>room.send(data))
  })
  await page.goto(origin+'/caleb-life')
  return page.frame({url:origin+'/assets/caleb-life/index.html'})
}

async function check(accounts){
  const browsers=[]
  const errors=[]
  async function player(name,index){
    const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
      args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
    browsers.push(browser)
    const page=await browser.newPage({viewport:{width:480,height:640},isMobile:true,hasTouch:true})
    page.setDefaultTimeout(45000)
    page.on('pageerror',e=>errors.push(e.message))
    let frame=page.mainFrame()
    if(accounts)frame=await embedded(page,accounts[index])
    else await page.goto('http://127.0.0.1:'+Number(process.env.PORT||3000))
    await frame.locator('[name=alias]').fill(name)
    await frame.tap('.savePlayer')
    await frame.locator('#balance:enabled').waitFor()
    // Observe the real other-player nameplate drawn by Three, not just
    // a network packet, the online counter or a background character.
    await frame.evaluate(()=>{
      const sprite=window.THREE.Sprite.prototype
      const previous=sprite.onBeforeRender
      sprite.onBeforeRender=function(...args){
        const avatar=this.parent
        if(avatar?.userData.tag===this){
          const pos=this.getWorldPosition(new window.THREE.Vector3()).project(args[2])
          if([pos.x,pos.y,pos.z].every(v=>Math.abs(v)<1)){
            window.lastPeer={z:avatar.position.z,frame:(window.lastPeer?.frame??0)+1}
          }
        }
        return previous.apply(this,args)
      }
    })
    return frame
  }
  const peers=async page=>{
    await page.locator('#online').filter({hasText:'2 online'}).waitFor()
    await page.waitForFunction(()=>window.lastPeer?.frame>=2)
  }
  async function move(actor,observer){
    const before=await observer.evaluate(()=>window.lastPeer)
    const stick=await actor.locator('#stick').boundingBox()
    const pointer=actor.page().mouse
    await pointer.move(stick.x+stick.width/2,stick.y+stick.height*.3)
    await pointer.down()
    try{
      await observer.waitForFunction(({frame,z})=>
        window.lastPeer.frame>frame && window.lastPeer.z<z-.18,before)
    }finally{await pointer.up()}
  }
  const shot=(frame,name)=>process.env.SHOT_DIR && frame.page().screenshot({
    path:path.join(process.env.SHOT_DIR,name+'.jpg'),quality:90
  })
  const openChat=page=>page.locator('nav').getByText('Chat',{exact:true}).tap()
  async function say(from,to,text,name){
    await from.locator('#draft').fill(text)
    await from.locator('#compose button').tap()
    const line=to.locator('#thread .line:not(.mine)').filter({hasText:text})
    await line.waitFor()
    assert.match(await line.locator('.stamp').textContent(),new RegExp('^'+name+' '))
  }
  try{
    const a=await player('Kemi',0),b=await player('Tolu',1)
    await Promise.all([peers(a),peers(b)])
    console.log('Both views drew the other player at Main Gate')
    await move(a,b)
    await move(b,a)
    console.log('Movement rendered in both directions')
    await shot(a,'meeting-campus')
    await Promise.all([openChat(a),openChat(b)])
    await say(a,b,'Meet me at New Cafeteria?','Kemi')
    await say(b,a,'Yes, let’s play Ayo.','Tolu')
    await shot(a,'meeting-chat')
    await a.tap('#close')
    await b.page().close()
    await a.locator('#online').filter({hasText:'1 online'}).waitFor()
    await a.locator('nav').getByText('People',{exact:true}).tap()
    assert.equal(await a.locator('#roster .person').count(),0)
    assert.deepEqual(errors,[])
    console.log('Both received area chat and the remaining player saw the other leave')
  }finally{await Promise.all(browsers.map(browser=>browser.close()))}
}
module.exports={check}
if(require.main===module)check().catch(e=>{console.error(e);process.exitCode=1})
