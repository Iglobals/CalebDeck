// Run from the repository root. No real account, server or launch setting.
const {chromium}=require('playwright')
const {build}=require('esbuild')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')

async function test(){
  const mocks={
    firebase:`export const auth={currentUser:window.viewer},db={app:{options:{projectId:'demo'}}}`,
    AuthContext:`export const useAuth=()=>({user:window.viewer})`,
    MartCartContext:`export const useMartCart=()=>({items:[]})`,
    messaging:`export function requestNotificationPermissionAndSaveToken(){}`,
    SEO:`export default ()=>null`,
    firestore:`export function doc(){};export function onSnapshot(_,opts,next){
        next({metadata:{},data:()=>({live:window.live})});return ()=>{}
      }
      export function runTransaction(){window.writes++}`
  }
  const bundle=await build({
    stdin:{resolveDir:process.cwd(),loader:'jsx',contents:`
      import React from 'react'
      import {createRoot} from 'react-dom/client'
      import {BrowserRouter} from 'react-router'
      import {CalebLifeControl} from './src/app/pages/admin/CalebLifeControl'
      import CalebLifePage from './src/app/pages/student/CalebLifePage'
      const page=location.pathname==='/admin'?<CalebLifeControl/>:<CalebLifePage/>
      createRoot(document.getElementById('root')).render(<BrowserRouter>{page}</BrowserRouter>)
    `},
    loader:{'.css':'empty'},define:{'import.meta.env.VITE_CALEB_LIFE_WS':JSON.stringify('wss://pilot.example/room')},
    plugins:[{name:'demo',setup(b){
      b.onResolve({filter:/\/(AuthContext|MartCartContext|messaging|SEO|firebase|firestore)$/},args=>(
        {path:args.path.split('/').pop(),namespace:'demo'}))
      b.onLoad({filter:/.*/,namespace:'demo'},args=>({contents:mocks[args.path]}))
    }}],bundle:true,write:false
  })
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}})
    page.setDefaultTimeout(8000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('**/*',route=>{
      const url=new URL(route.request().url())
      if(url.pathname==='/api/auth/admin-life')return route.fulfill({json:{testers:[],next:null}})
      if(url.pathname==='/assets/caleb-life/campus-dusk.svg')
        return route.fulfill({path:path.resolve('public'+url.pathname)})
      if(url.pathname==='/assets/caleb-life/index.html')
        return route.fulfill({contentType:'text/html',body:`<script>
          onmessage=e=>document.body.textContent=e.data.token==='fake'?'Connected':'Failed'
          parent.postMessage('life-ready',location.origin)
        </script><body></body>`})
      if(['/admin','/caleb-life'].includes(url.pathname))
        return route.fulfill({contentType:'text/html',body:'<!doctype html><div id="root"></div>'})
      return route.abort()
    })
    await page.routeWebSocket('wss://pilot.example/room',ws=>ws.onMessage(data=>{
      assert.equal(data,'caleb-life:check:v1')
      ws.send(JSON.stringify({service:'caleb-life:v1',ready:true,project:'demo',pilotOnly:true,campus:2}))
    }))
    async function visit(url,role='guest',live=false){
      await page.goto(url)
      await page.evaluate(({role,live})=>{
        window.live=live
        window.writes=0
        Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>window.copied=value}})
        if(role!=='guest')window.viewer={uid:'demo',icaSub:'student',getIdToken:async()=>'fake',
          getIdTokenResult:async refresh=>{
            window.refreshed=refresh
            if(role==='error')throw Error('offline')
            return {claims:{calebLifePilot:role==='approved'}}
          }}
      },{role,live})
      if(process.env.SHOT_DIR){
        for(const file of fs.readdirSync('dist/assets').filter(f=>f.endsWith('.css')))
          await page.addStyleTag({path:'dist/assets/'+file})
      }
      await page.addScriptTag({content:bundle.outputFiles[0].text})
    }
    const button=name=>page.getByRole('button',{name})
    const launch=page.getByRole('switch',{name:'Public launch'})
    const admin='https://admin.calebdeck.com/admin'
    const home='https://calebdeck.com/caleb-life'
    const link=home+'?pilot=1'
    await visit(admin,'admin')
    await page.getByText('Game room connected').waitFor()
    await button('Public access').click()
    assert(await launch.isDisabled())
    assert.equal(await launch.getAttribute('aria-checked'),'false')
    await button('Testers').click()
    await button('Copy tester link').click()
    assert.equal(await page.evaluate(()=>window.copied),link)
    assert.equal(await page.getByText('Student page').getAttribute('href'),home)
    assert.equal(await page.evaluate(()=>window.writes),0)
    await visit(admin,'admin',true)
    await page.getByText('Game room connected').waitFor()
    await button('Public access').click()
    assert(await launch.isEnabled()) // Must still be able to pause.
    await button('Testers').click()
    assert.equal(await button('Copy tester link').count(),0)
    await visit(link)
    const href=await page.getByRole('link',{name:'Sign in with i-CON'}).getAttribute('href')
    assert.equal(href,'/api/auth/login?return_to='+encodeURIComponent(home))
    for(const [url,role] of [[home,'guest'],[home,'regular'],[link,'regular']]){
      await visit(url,role)
      await page.getByText('In Development',{exact:true}).waitFor()
      assert.equal(await button('Enter campus').count(),0)
      assert.equal(await page.locator('iframe').count(),0)
    }
    await visit(link,'error')
    await button('Retry').waitFor()
    assert.equal(await button('Enter campus').count(),0)
    for(const url of [home,link]){
      await visit(url,'approved')
      await button('Enter campus').waitFor()
      assert.equal(await page.evaluate(()=>window.refreshed),url===link)
      assert.equal(await page.getByText('In Development',{exact:true}).count(),0)
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      if(process.env.SHOT_DIR && url===link){
        assert.equal(await page.locator('h1').evaluate(h=>getComputedStyle(h).color),'rgb(255, 255, 255)')
        await page.screenshot({path:path.join(process.env.SHOT_DIR,'tester-page.png')})
        await page.setViewportSize({width:844,height:390})
        const box=await button('Enter campus').boundingBox()
        assert(box.y+box.height<=390)
        await page.screenshot({path:path.join(process.env.SHOT_DIR,'tester-landscape.png')})
        await page.setViewportSize({width:390,height:844})
      }
      await button('Enter campus').click()
      await page.frameLocator('iframe').getByText('Connected').waitFor()
      await button('Leave campus').click()
      await button('Enter campus').waitFor()
    }
    await visit(home,'regular',true)
    await page.getByText('Campus is live').waitFor()
    await button('Enter campus').waitFor()
    assert.deepEqual(errors,[])
    console.log('PASS: private launch guard, tester link, sign-in, claim refresh, access errors, student preview, tester entry/exit and public mode')
  }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
