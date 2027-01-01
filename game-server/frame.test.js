import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8')
const {headers}=JSON.parse(read('vercel.json'))
const frame='/assets/caleb-life/index.html'
function values(path,key){
  // The game uses only plain paths and explicit regular expressions.
  return headers.filter(rule=>!rule.has && (rule.source.includes('(')
    ?new RegExp('^'+rule.source+'$').test(path):rule.source===path))
    .flatMap(rule=>rule.headers.filter(h=>h.key===key).map(h=>h.value))
}

test('CalebDeck can embed the game, while other origins cannot',()=>{
  const src=read('src/app/pages/student/CalebLifePage.tsx').match(/<iframe[^>]+src="([^"]+)"/)[1]
  assert.equal(new URL(src,'https://calebdeck.com').pathname,frame)
  assert.deepEqual(values(frame,'X-Frame-Options'),['SAMEORIGIN'])
  assert.deepEqual(values(frame,'Content-Security-Policy'),["frame-ancestors 'self'"])
  assert.deepEqual(values(frame,'X-Content-Type-Options'),['nosniff'])
  for(const path of ['/','/caleb-life','/admin','/assets/caleb-life/game.js',frame+'/other',frame.replace('.','x')]){
    assert.deepEqual(values(path,'X-Frame-Options'),['DENY'],path)
  }
})

test('unversioned game files revalidate without changing other asset caching',()=>{
  for(const file of ['index.html','game.js','phone.js','phone.css','hud.css','camera-mode.js','daylight.js','camera.css','campus-dusk.svg','campus.css','atmosphere.js','campus.js','tour-map.js','tour-scene.js']){
    const path='/assets/caleb-life/'+file
    assert.deepEqual(values(path,'Cache-Control'),['public, max-age=0, must-revalidate'])
    assert.ok(read('public'+path))
  }
  assert.deepEqual(values('/assets/app-123.js','Cache-Control'),['public, max-age=31536000, immutable'])
})

test('lighting follows the study day without changing its clock',async()=>{
  const {timeOfDay}=await import('../public/assets/caleb-life/daylight.js')
  assert.deepEqual([8,15,16,17,18].map(timeOfDay),[0,0,1,1,2])
})
