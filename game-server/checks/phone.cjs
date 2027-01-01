// Run with Playwright and a disposable checks/preview.mjs instance on localhost.
const assert = require('node:assert/strict')
const {chromium} = require('playwright')

async function check() {
  const browser = await chromium.launch({
    executablePath:process.env.CHROMIUM_PATH,
    args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']
  })
  try {
    const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
    const errors = []
    page.on('pageerror',error=>errors.push(error.message))
    page.on('response',response=>{if(!response.ok())errors.push(response.url())})
    const button = name=>page.getByRole('button',{name,exact:true})
    const shot = async name=>{
      if(process.env.SHOT_DIR) await page.screenshot({path:process.env.SHOT_DIR+'/'+name+'.jpg',quality:92})
    }
    await page.goto('http://127.0.0.1:'+Number(process.env.PORT||3000))
    await page.locator('[name=alias]').fill('Bola')
    await page.tap('.savePlayer')
    await page.locator('#balance:enabled').waitFor()
    const cash = page.locator('#cash')
    assert.equal(await cash.textContent(),'0')
    await page.tap('#day')
    await page.getByText(/Energy 70%/).waitFor()
    await page.tap('#close')
    await page.tap('#phone')
    await page.locator('.homeScreen').waitFor()
    assert.equal(await page.locator('.apps button').count(),12)
    await page.locator('dialog').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)))
    await shot('phone')
    for(const [width,height] of [[320,568],[568,320],[844,390],[1280,760],[390,844]]) {
      await page.setViewportSize({width,height})
      const fits=await page.locator('.deviceContent').evaluate(node=>{
        const rect=node.closest('.handset').getBoundingClientRect()
        return rect.left>=0 && rect.right<=innerWidth && rect.bottom<=innerHeight
          && node.scrollWidth<=node.clientWidth && node.scrollHeight<=node.clientHeight
      })
      assert.ok(fits,'App grid must fit '+width+'×'+height)
    }
    await button('Settings').tap()
    assert.equal(await page.locator('.handset [name=alias]').inputValue(),'Bola')
    await button('Home screen').tap()
    await button('People').tap()
    await page.locator('.handset #roster').waitFor()
    await button('Back to phone').tap()
    await button('Chat').tap()
    await page.locator('.handset #draft').fill('Campus test')
    await button('Send').tap()
    await page.locator('#thread .mine .words').filter({hasText:'Campus test'}).waitFor()
    const bar = await page.locator('.homeBar').boundingBox()
    await page.mouse.move(bar.x+bar.width/2,bar.y+10)
    await page.mouse.down()
    await page.mouse.move(bar.x+bar.width/2,bar.y-42,{steps:3})
    await page.mouse.up()
    await button('Put phone away').tap()
    await page.locator('nav').getByText('Chat').tap()
    await page.locator('dialog > .social #thread .mine').waitFor()
    await page.tap('#close')
    await page.tap('#balance')
    await page.getByText('No transactions yet').waitFor()
    await button('Home screen').tap()
    await button('Jobs').tap()
    await button('Accept job · +30 CC').tap()
    for(const place of ['New Cafeteria','Library']){
      await page.locator('#place').filter({hasText:place}).waitFor({timeout:90000})
      await button('Take photo').waitFor({timeout:90000})
      await button('Take photo').tap()
      console.log('Photographed',place)
    }
    await button('Choose a backpack').waitFor()
    assert.equal(await cash.textContent(),'30')
    assert.equal(await page.locator('.prints canvas').count(),2)
    await button('Choose a backpack').tap()
    const clay = page.locator('.pack').filter({hasText:'Clay'})
    await clay.tap()
    await clay.getByText('Wearing').waitFor()
    assert.equal(await cash.textContent(),'0')
    await button('Home screen').tap()
    await button('Wallet').tap()
    const activity=await page.locator('.transaction').allTextContents()
    assert.match(activity[0],/Clay pack−30 CC/)
    assert.match(activity[1],/Campus photography\+30 CC/)
    await shot('history')
    await button('Back to phone').tap()
    await button('Album').tap()
    assert.equal(await page.locator('figure canvas').count(),2)
    await button('Home screen').tap()
    await button('Put phone away').tap()
    await page.locator('dialog').waitFor({state:'hidden'})
    assert.deepEqual(errors,[])
    console.log('Wallet, jobs, album and store passed')
  } finally {
    await browser.close()
  }
}
check().catch(error=>{console.error(error);process.exitCode=1})
