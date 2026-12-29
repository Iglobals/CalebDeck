import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {board,legal,play,attachAyo} from './ayo.js'

test('mandatory feeding and skipping the source on long laps',()=>{
  const g=board()
  g.pits=[1,0,0,0,0,1,0,0,0,0,0,0]
  assert.deepEqual(legal(g),[5])
  assert.equal(play(g,0),false)
  g.pits[5]=14
  play(g,5)
  assert.equal(g.pits[5],0)
  assert.equal(g.move.path.length,14)
})
test('capture backwards and do not sweep the opposing row',()=>{
  for(const spare of [0,1]){
    const g=board()
    g.pits=[1,0,0,0,0,2,2,1,0,0,0,spare]
    play(g,5)
    assert.equal(g.move.count,spare?5:0)
  }
})
test('complete games conserve all 48 seeds and stop accepting moves',()=>{
  for(let k=0;k<50;k++){
    const g=board()
    while(!g.end){
      const choices=legal(g)
      assert.ok(play(g,choices[(k+g.ply*7)%choices.length]))
      assert.equal([...g.pits,...g.score].reduce((a,b)=>a+b),48)
      assert.ok(g.ply<=240)
    }
    assert.equal(play(g,1),false)
  }
})
test('room restricts invitations, acceptance, moves, replay and cleanup',()=>{
  const clients=[1,2].map(id=>Object.assign(new EventEmitter(),{p:{id},links:new Map(),readyState:1}))
  const [a,b]=clients
  for(const c of clients)c.post=attachAyo(c,{clients},(p,m)=>p.last=m.ayo)
  a.post({ayo:'invite',to:2},1)
  assert.ok(a.last.error)
  a.links.set(b,'friends');b.links.set(a,'friends')
  a.post({ayo:'invite',to:2},2)
  const {number}=b.last
  a.post({ayo:'accept',number})
  assert.equal(a.match.g,null)
  b.post({ayo:'accept',number})
  b.post({ayo:'play',number,ply:0,pit:1})
  assert.equal(a.match.g.ply,0)
  a.post({ayo:'play',number,ply:0,pit:1})
  b.post({ayo:'play',number,ply:0,pit:7})
  assert.equal(a.match.g.ply,1)
  b.emit('close')
  assert.equal(a.match,null)
})
test('winning capture ends at 25 and an unfeedable row settles the remainder',()=>{
 const g=board()
 g.pits=[8,0,0,0,0,1,1,0,0,0,0,1]
 g.score=[23,14]
 play(g,5)
 assert.equal(g.score[0],25)
 assert.equal(g.end,'Final score')
 const draw=board()
 draw.pits=[0,0,0,0,0,1,0,0,0,0,0,0]
 draw.score=[24,23]
 play(draw,5)
 assert.deepEqual(draw.score,[24,24])
 assert.equal(draw.end,'Remaining seeds collected')
})

test('Cup progression requires winning, rejects forged levels and pays once per opponent',async()=>{
  const {attachWork}=await import('./work.js')
  const c=Object.assign(new EventEmitter(),{p:{id:1},readyState:1})
  const room={clients:new Set([c])}
  const send=(_,data)=>Object.assign(c,data)
  const act=attachAyo(c,room,send)
  const shop=attachWork(c,room,send)
  for(const level of [1,2,3,-1,'0',.5]){
    act({ayo:'practice',level})
    assert.ok(c.ayo.error)
    assert.ok(!c.match)
  }
  for(const [level,total] of [[0,10],[0,10],[1,30],[2,60]]){
    act({ayo:'practice',level,reward:999})
    const g=c.match.g
    g.pits=[8,0,0,0,0,1,1,0,0,0,0,1]
    g.score=[c.ayo.opponent.target-2,0]
    act({ayo:'play',number:c.ayo.number,ply:0,pit:5})
    assert.equal(c.match,null)
    assert.equal(c.work.balance,total)
  }
  assert.equal(c.work.history.length,3)
  shop(3,500)
  assert.equal(c.work.balance,0)
  assert.equal(c.bag,3)
})
