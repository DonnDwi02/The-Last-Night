import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';
import { Vector3 } from 'three';

test('a moving goal cannot trigger a full grid search every frame', async t => {
  const server = await createServer({configFile:false,server:{middlewareMode:true,hmr:false,ws:false,watch:null}});
  t.after(() => server.close());
  const { GuardPath } = await server.ssrLoadModule('/src/systems/GuardPath.ts');
  const nav = new GuardPath({}, [], 1.89, 0.24);
  const at = new Vector3();
  let probes = 0;
  // A continuous wall: accessible space beside it, but no passage to the goal.
  nav.sample = (_, x, z) => {
    probes++;
    return x <= 0 ? new Vector3(x,0,z) : undefined;
  };
  const goal = new Vector3(3,0,0);
  let batches = 0;
  for (let frame=0; frame<90; frame++) {
    probes = 0;
    if (frame===10) goal.z += 1;
    nav.advance(at,goal,0.05,1/60);
    assert.ok(probes<=48*4+1, 'work is divided across frames');
    if (probes>1) batches++;
    assert.equal(at.x,0);
  }
  assert.ok(batches>1);
  nav.reset();
  nav.sample = (_,x,z) => new Vector3(x,0,z);
  for (let frame=0;frame<100;frame++) nav.advance(at,goal,0.05,1/60);
  assert.ok(at.distanceTo(goal)<0.01);
  // A moving player behind a partition with an opening at the far end.
  nav.reset();
  nav.sample = (_, x, z) => Math.abs(x) < .2 && z < 2.2 ? undefined : new Vector3(x,0,z);
  at.set(-1,0,0);
  let crossed = false;
  for (let frame=0;frame<180;frame++) {
    goal.set(1,0,Math.min(1.5,frame*.05));
    const previous = at.clone();
    nav.advance(at,goal,.09,1/30);
    assert.ok(at.distanceTo(previous)<=.090001);
    if (Math.abs(at.x)<.2) {
      assert.ok(at.z>=2.2);
      crossed = true;
    }
  }
  assert.ok(crossed && at.distanceTo(goal)<.01);
});
