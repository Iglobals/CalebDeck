// From the repository root after npm run build. The real admin layout and
// controls use disposable browser data. No existing student accounts are read.
const {chromium}=require('playwright')
const {build}=require('esbuild')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')

async function test(){
  const mocks={
    firebase:"export const auth={currentUser:{getIdToken:async()=> 'demo'}},db={app:{options:{projectId:'demo'}}}",
    firestore:`export function doc(){};export function onSnapshot(_,opts,next){
      next({metadata:{},data:()=>({live:false})});return ()=>{}
    };export function runTransaction(){throw Error('Unexpected launch')}`,
    AuthContext:'export const useAuth=()=>({user:{uid:"admin",fullName:"CalebDeck Admin"}})',
    ThemeContext:'export const useTheme=()=>({adminTheme:"dark"})',
    NotificationPanel:'export const NotificationPanel=()=>null',
    monitoring:'export const subscribeToOpenIncidentCount=()=>()=>{}',
    messaging:'export const onForegroundMessage=()=>()=>{}, requestNotificationPermissionAndSaveToken=()=>{}',
    archivePrint:'export const PATH_TO_ARCHIVE_VAULT={}, printLegacyArchiveReport=()=>{}'
  }
  const bundle=await build({
    stdin:{resolveDir:process.cwd(),loader:'jsx',contents:`
      import React from 'react'
      import {createRoot} from 'react-dom/client'
      import {BrowserRouter} from 'react-router'
      import AdminCalebLife from './src/app/pages/admin/AdminCalebLife'
      createRoot(document.body.appendChild(document.createElement('div'))).render(<BrowserRouter><AdminCalebLife/></BrowserRouter>)
    `},
    loader:{'.css':'empty'},
    define:{'import.meta.env.VITE_CALEB_LIFE_WS':JSON.stringify('wss://pilot.example/room')},
    plugins:[{name:'demo',setup(b){
      b.onResolve({filter:/\/(firebase|firestore|AuthContext|ThemeContext|NotificationPanel|messaging|monitoring|archivePrint)$/},
        args=>({path:args.path.split('/').pop(),namespace:'demo'}))
      b.onLoad({filter:/.*/,namespace:'demo'},args=>({contents:mocks[args.path]}))
    }}],bundle:true,write:false
  })
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}})
    page.setDefaultTimeout(9000)
    const calls=[],approved=new Map(),errors=[]
    const url='https://admin.calebdeck.com/admin/caleb-life'
    const a='tobi@example.org',b='amara@example.org'
    const uid=email=>'id-'+email.split('@')[0]
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('**/*',route=>{
      const req=route.request()
      if(req.url()===url)return route.fulfill({contentType:'text/html',body:'<!doctype html><html class="dark"><body></body></html>'})
      if(req.url().endsWith('/calebdeck-logo.jpeg'))return route.fulfill({path:path.resolve('public/calebdeck-logo.jpeg')})
      if(req.method()!=='POST'||req.headers().authorization!=='Bearer demo')return route.abort()
      const data=req.postDataJSON()
      if(req.url().endsWith('/api/auth/admin-life')){
        if(data.view==='testers')return route.fulfill({json:{testers:[...approved.values()],next:null}})
        if(data.view==='overview')return route.fulfill({json:{profiles:2,visits:7,today:20515,weekly:2,monthly:2,daily:[0,1,0,2,0,1,2]}})
        if(data.view==='players')return route.fulfill({json:{players:[{nickname:'Tobi',visits:4,lastAt:1772500000000},{nickname:'Amara',visits:3,lastAt:1772500300000}],next:null}})
      }
      if(!req.url().endsWith('/api/auth/admin-life-tester'))return route.abort()
      calls.push(data)
      const {operation,email}=data
      if(email==='missing@example.org')return route.fulfill({status:404,json:{error:'No account found.'}})
      if(operation==='grant')approved.set(email,{uid:uid(email),eligible:true,email,...(email===a?{nickname:'Tobi',lastAt:1772500000000}:{})})
      if(operation==='remove')approved.delete(email)
      return route.fulfill({json:{eligible:true,approved:approved.has(email),uid:uid(email)}})
    })
    let offline=false
    await page.routeWebSocket('wss://pilot.example/room',ws=>ws.onMessage(data=>{
      assert.equal(data,'caleb-life:check:v1')
      if(offline)return ws.close()
      ws.send(JSON.stringify({service:'caleb-life:v1',ready:true,project:'demo',pilotOnly:true,campus:2}))
    }))
    const button=name=>page.getByRole('button',{name,exact:true})
    const input=n=>page.getByLabel('Tester '+n+' email')
    const shot=async name=>{
      if(!process.env.SHOT_DIR)return
      await page.evaluate(()=>document.querySelector('main').parentElement.scrollTop=0)
      await page.screenshot({path:path.join(process.env.SHOT_DIR,'life-'+name+'.png')})
    }
    await page.goto(url)
    for(const file of fs.readdirSync('dist/assets').filter(f=>f.endsWith('.css')))
      await page.addStyleTag({path:path.join('dist/assets',file)})
    await page.addScriptTag({content:bundle.outputFiles[0].text})
    await page.getByText('Game room connected').waitFor()
    await button('Open menu').click()
    const sidebar=page.locator('aside').getByRole('link',{name:'Caleb Life'})
    assert.equal(await sidebar.getAttribute('href'),'/admin/caleb-life')
    await sidebar.click()
    await page.getByPlaceholder(/Jump to/).fill('testers')
    await page.getByText(/Active Products · \/admin\/caleb-life/).click()
    assert.equal(await page.locator('input[type=email]').count(),2)
    await input(1).fill(a)
    await input(2).fill(b)
    await button('Check accounts').click()
    await button('Approve 2 testers').waitFor()
    await shot('review')
    page.once('dialog',d=>d.dismiss())
    await button('Approve 2 testers').click()
    assert.equal(calls.length,2)
    page.on('dialog',d=>d.accept())
    await button('Approve 2 testers').click()
    await page.getByText('Approved testers (2)').waitFor()
    assert.deepEqual(calls.filter(c=>c.operation==='grant').map(c=>[c.email,c.uid]),[[a,uid(a)],[b,uid(b)]])
    await button('Clear form').click()
    await page.setViewportSize({width:1400,height:940})
    await page.getByText(/Tobi · Last visit/).waitFor()
    await page.getByText('No visit recorded yet').waitFor()
    await shot('admin')
    await button('Players & visits').click()
    await page.getByText('4 visits').waitFor()
    await shot('activity')
    await button('Testers').click()
    await button('Remove '+b).click()
    await page.getByText('Approved testers (1)').waitFor()
    assert(!approved.has(b))
    assert(approved.has(a))
    await button('Add another email').click()
    await input(3).waitFor()
    await button('Delete row 3').click()
    await input(1).evaluate(el=>{
      const clipboardData=new DataTransfer()
      clipboardData.setData('text','tobi@example.org, AMARA@example.org amara@example.org\nmissing@example.org')
      el.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,clipboardData,cancelable:true}))
    })
    assert.equal(await input(4).inputValue(),'missing@example.org')
    await button('Check accounts').click()
    await page.getByText('This email is already listed above.').waitFor()
    await page.getByText('No account found.').waitFor()
    await button('Approve 1 tester').waitFor()
    await input(2).fill('fresh@example.org')
    assert.equal(await button('Approve 1 tester').count(),0)
    await button('Check accounts').click()
    await button('Approve 2 testers').click()
    await page.getByText('Approved testers (3)').waitFor()
    assert.equal(calls.filter(c=>c.operation==='grant'&&c.email===b).length,2)
    await button('Clear form').click()
    for(const width of [320,390,768,1024,1366]){
      await page.setViewportSize({width,height:844})
      assert(await page.locator('.life-admin').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Overflow at '+width)
    }
    offline=true
    await button('Recheck').click()
    await page.getByText('Room connection unconfirmed').waitFor()
    await button('Public access').click()
    assert(await page.getByRole('switch').isDisabled())
    offline=false
    await button('Retry').click()
    await page.getByText('Game room connected').waitFor()
    assert(await page.getByRole('switch').isDisabled())
    assert.deepEqual(errors,[])
    console.log('PASS: admin sidebar, search, approval and removal, separate inputs, paste, errors, activity, connection retry and public lock')
  }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
