// Run from the repository root with Playwright and Chromium installed.
const {chromium}=require('playwright')
const {build}=require('esbuild')
const assert=require('node:assert/strict')

async function test(){
  const bundle=await build({
    stdin:{resolveDir:process.cwd(),loader:'jsx',contents:`
      import React from 'react'
      import {createRoot} from 'react-dom/client'
      import {LifeTesters} from './src/app/pages/admin/LifeTesters'
      createRoot(document.body.appendChild(document.createElement('div'))).render(<LifeTesters/>)
    `},
    plugins:[{name:'fake-auth',setup(b){
      b.onResolve({filter:/^\.\/firebase$/},()=>({path:'firebase',namespace:'demo'}))
      b.onLoad({filter:/.*/,namespace:'demo'},()=>({contents:"export const auth={currentUser:{getIdToken:async()=> 'demo'}}"}))
    }}],bundle:true,write:false
  })
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
  try{
    const page=await browser.newPage({viewport:{width:360,height:760}})
    page.setDefaultTimeout(6000)
    const calls=[]
    await page.route('**/*',route=>{
      const req=route.request()
      if(req.url()==='https://admin.example/')return route.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'})
      if(req.url()!=='https://admin.example/api/auth/admin-life-tester'||req.method()!=='POST'||req.headers().authorization!=='Bearer demo')return route.abort()
      const data=req.postDataJSON()
      calls.push(data)
      return route.fulfill({json:{eligible:true,approved:data.operation==='grant',uid:'tester'}})
    })
    await page.goto('https://admin.example/')
    await page.addScriptTag({content:bundle.outputFiles[0].text})
    await page.getByText('Private testers').click()
    const button=name=>page.getByRole('button',{name})
    const input=page.getByLabel('Tester email')
    await input.fill('tester@example.org')
    await button('Check account').click()
    page.once('dialog',d=>d.dismiss())
    await button('Approve tester').click()
    assert.equal(calls.length,1)
    page.on('dialog',d=>d.accept())
    await button('Approve tester').click()
    await button('Remove tester').click()
    await button('Approve tester').waitFor()
    await input.fill('other@example.org')
    assert.equal(await button('Approve tester').count(),0)
    assert.deepEqual(calls.map(c=>[c.operation,c.uid]),[['lookup',undefined],['grant','tester'],['remove','tester']])
    console.log('PASS: tester lookup, cancel, approve, remove and reset on edit')
  }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
