import test from 'node:test'
import assert from 'node:assert/strict'
import {route,stops} from '../public/assets/caleb-life/routes.js'
import {free} from '../public/assets/caleb-life/world.js'

test('walkable directions from across campus to every tour stop',()=>{
  for (let x=-26.6;x<27;x+=2.5) for (let z=-24.7;z<22;z+=2.5) {
    if (!free(x,z)) continue
    for (const [i,stop] of stops.entries()) {
      const path=route({x,z},i)
      assert.deepEqual(path.at(-1),stop)
      for (let k=1;k<path.length;k++) {
        const a=path[k-1],b=path[k]
        for (let step=0;step<=100;step++) {
          const t=step/100
          assert.ok(free(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t))
        }
      }
    }
  }
})
