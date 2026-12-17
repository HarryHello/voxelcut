import assert from 'node:assert/strict'
import * as T from 'three'
import {clips,rehearsals,sourceTime,editTime,sample} from '../src/motion.js'
import {character} from '../src/model.js'

for (const [i,shot] of clips.entries()){
  const raw=rehearsals[i]
  let before=-1
  for(let j=0;j<=Math.round(shot.times[2]*60);j++){
    const t=j/60,source=sourceTime(shot,t)
    assert.ok(source>before)
    assert.ok(Math.abs(editTime(shot,source)-t)<1e-8)
    before=source
    const {view,fall,...body}=sample(shot,t)
    assert.deepEqual(body,sample(raw,source))
  }
  for(const t of shot.times.slice(0,2)){
    const v1=sourceTime(shot,t)-sourceTime(shot,t-1e-5)
    const v2=sourceTime(shot,t+1e-5)-sourceTime(shot,t)
    assert.ok(Math.abs(v1-v2)<1e-8)
  }
}

// Guard leaves at exactly rehearsal speed after the return from slow motion.
const [guard,blade,drop,bat,turn]=clips
for(let t=guard.times[1];t<guard.times[2]-.01;t+=.01){
  const rate=(sourceTime(guard,t+.01)-sourceTime(guard,t))/.01
  assert.ok(rate<=1.000001)
  if(t>=guard.times[1]+guard.outRamp)assert.ok(Math.abs(rate-1)<1e-6)
}
assert.ok(sourceTime(blade,blade.times[0]-blade.inRamp)>1.97)
assert.ok(blade.window[0]>1.97)
assert.ok(sample(blade,.25).view[0]>500&&sample(blade,.8).view[0]<50)
assert.ok(sample(drop,0).at[1]>60)
assert.ok((turn.window[1]-turn.window[0])/(turn.times[1]-turn.times[0])>.6)
const eye=t=>sample(bat,t).view
assert.ok(eye(0)[3]<-30&&eye(1.28)[3]>0&&eye(1.8)[2]<eye(0)[2])
const [holdStart,holdEnd]=bat.times
const heldTime=sourceTime(bat,holdEnd)-sourceTime(bat,holdStart)
assert.ok(heldTime>0&&heldTime/(holdEnd-holdStart)<.005)
assert.ok(bat.poster>holdStart&&bat.poster<holdEnd)
const contact=editTime(bat,2.88)
assert.ok(contact>holdEnd+.2&&contact<holdEnd+.3)
const impact=eye(contact),ground=eye(contact+.96)
assert.ok(ground[1]<2&&ground[2]>impact[2]+18&&ground[4]<14)
assert.ok(eye(bat.times[2])[4]>85)

const pos=o=>o.getWorldPosition(new T.Vector3())
for(const slim of [false,true]){
  const props=[0,1,2].map(()=>new T.Group())
  const actor=character({},slim,props)
  const [right,left]=actor.limbs
  const body=right.upper.parent
  const pose=(id,t)=>{
    const p=sample(rehearsals.find(c=>c.id===id),t,slim)
    actor.pose(p)
    actor.root.updateMatrixWorld()
    return p
  }
  // The reach is mostly in camera depth and follows the plane of the chest.
  pose('blade',2.13)
  const reach=pos(right.end).sub(pos(right.upper)).normalize()
  assert.ok(reach.z>.995)
  assert.ok(Math.abs(reach.dot(body.getWorldDirection(new T.Vector3())))<.30)
  for(let i=78;i<=126;i++){
    pose('drop',i/60+1.2)
    assert.ok(Math.abs(pos(right.upper).y-pos(left.upper).y)<1e-7)
  }
  pose('drop',2.79)
  assert.ok(Math.abs(new T.Box3().setFromObject(right.upper,true).min.y)<.2)
  for(let i=174;i<=213;i++){
    pose('drop',i/60+1.2)
    const a=body.worldToLocal(pos(right.end)),b=body.worldToLocal(pos(left.end))
    assert.ok(a.x>1.4&&b.x< -1.4)
    assert.ok(Math.abs(a.y-b.y)<2)
    // The glove at the end of each sleeve reaches the opposite upper arm.
    for(const [one,other] of [[right,left],[left,right]]){
      const hand=one.lower.localToWorld(new T.Vector3(0,-5.5,0))
      const halfWidth=slim?1.5:2
      const sleeve=new T.Box3(new T.Vector3(-halfWidth,-4.5,-2),new T.Vector3(halfWidth,1.5,2))
      assert.ok(sleeve.distanceToPoint(other.upper.worldToLocal(hand))<1)
    }
  }
  // The bat stays attached through the high point, downswing and follow-through.
  const tip=t=>{
    pose('bat',t+.8)
    assert.equal(props[0].parent,left.end)
    return props[0].localToWorld(new T.Vector3(0,13.6,0)).sub(pos(actor.root))
  }
  const high=tip(1.78),near=tip(2.04),low=tip(2.25)
  assert.ok(high.x>near.x&&near.x>low.x)
  assert.ok(high.y>near.y&&near.y>low.y)
  assert.ok(near.z>high.z&&near.z>low.z)
  // The foreground should reach the lens just before the camera falls.
  const lensDistance=t=>{
    const p=sample(bat,t,slim)
    actor.pose(p)
    actor.root.updateMatrixWorld()
    const front=props[0].localToWorld(new T.Vector3(0,13.6,0))
    return front.distanceTo(new T.Vector3().fromArray(p.view))
  }
  assert.ok(lensDistance(holdStart)>18)
  assert.ok(lensDistance(holdEnd)>15)
  assert.ok(lensDistance(contact)<5)
  assert.ok(lensDistance(contact+.22)>15)
  // Check real contact points, not the ankle joint (which travels as a
  // shoe rolls onto its toe). Both legs should leave the ground together
  // between normal contacts. Their opposite arms must lead the stride.
  const feet=actor.limbs.slice(2)
  const bottom=o=>new T.Box3().setFromObject(o,true).min.y
  const forward=new T.Vector3(Math.sin(68*Math.PI/180),0,Math.cos(68*Math.PI/180))
  const footMark=(t,j)=>{
    const p=pose('leap',t)
    const sign=Math.sign(p.legs[j][3])
    const pivot=feet[j].end.localToWorld(new T.Vector3(0,-2.25,sign*2.25))
    assert.ok(Math.abs(pivot.y)<.002)
    return pivot.dot(forward)-sign*2.25
  }
  for (const [start,side] of [[.285,0],[.595,1],[.905,0],[2.05,0],[2.36,1],[2.67,0]]){
    const x=footMark(start,side)
    for(let k=1;k<=15;k++)assert.ok(Math.abs(footMark(start+.01*k,side)-x)<.002)
    const next=footMark(start+.31,1-side)
    assert.ok(next-x>19&&next-x<22)
    pose('leap',start+.225)
    const spread=pos(feet[0].end).sub(pos(feet[1].end)).dot(forward)
    const arms=pos(right.end).sub(pos(left.end)).dot(forward)
    assert.ok(Math.abs(spread)>14&&spread*arms<0)
    assert.ok(feet.every(leg=>bottom(leg.upper)>2))
  }
  // The wall is stationary. Both feet stay on the same floor during
  // the initial turn and the figure leans into the back of the partition.
  pose('bat',.8)
  const back=new T.Box3().setFromObject(body,true).max.z
  assert.ok(back<=5.67&&back>5.3)
  for(let j=0;j<280;j++){
    pose('bat',j/120)
    assert.ok(Math.min(...feet.map(l=>bottom(l.upper)))>-.01)
  }
  const lateral=[]
  for(let j=0;j<4;j++){
    pose('cartwheel',j*.5)
    const x=pos(feet[1].end).x
    pose('cartwheel',j*.5+.25)
    assert.ok(pos(feet[1].end).x>x+9)
    lateral.push(x)
  }
  assert.ok(lateral[3]-lateral[0]>28)
  let support
  for(let i=0;i<=5.7*120;i++){
    const t=i/120
    pose('cartwheel',t)
    for(const l of actor.limbs)assert.ok(bottom(l.upper)>-.005)
    assert.ok(bottom(actor.head)>1.8)
    if(t>=3.18&&t<=3.94){
      const corner=left.lower.localToWorld(new T.Vector3(slim?-1.75:-2.25,-6.25,0))
      support??=corner
      assert.ok(Math.abs(corner.y)<.001)
      assert.ok(corner.distanceTo(support)<.001)
    }
  }
  pose('cartwheel',3.64)
  assert.ok(pos(actor.head).y<pos(actor.root).y)
  assert.ok(feet.every(leg=>bottom(leg.upper)>9))
  actor.dispose()
}
console.log('Time mapping, limb poses, sprint and cartwheel contacts passed')
