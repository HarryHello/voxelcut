// Physical time in seconds, positions in skin texels. The performances
// have no camera, slow-motion or title-layout inputs.
import {extendLeg,rad,pi,unit,mix,linear,smooth,bump,arc,blend,curve,body,rotate,ankle,step} from './pose.js'
import {cartwheel} from './cartwheel.js'
const {sin,cos}=Math

function feet(p,...marks){
  const targets=marks.map(ankle).map(([x,z,h,pitch,yaw],i)=>{
    const [lateral,front]=rotate(x-p.at[0],z-p.at[2],-p.yaw)
    const out=lateral-(i?2.1:-2.1)
    // Let the hips yield just before a planted leg would snap straight.
    const max=h+Math.sqrt(Math.max(.25,9.96**2-out*out-front*front))
    const diff=p.at[1]-max
    p.at[1]-=.5*(diff+Math.hypot(diff,.15))
    return [out,h,front,pitch,yaw-p.yaw]
  })
  for(const target of targets)target[1]=p.at[1]-target[1]
  p.legs=targets
  return p
}
// For each stride, the foot stays on its world mark during support. The
// opposite leg passes through a lifted swing, then rolls onto its heel.
function walk(phase,stride,yaw,origin,restPhase,settle,localYaw,lower,shift){
  const dist=(phase-restPhase)*stride
  const weight=1-settle
  const beat=pi*phase
  const sway=-.55*sin(beat-.25)*weight+shift
  const [x,z]=rotate(sway,dist,yaw)
  const p=body(origin[0]+x,11.55-lower-.34*cos(beat*2-.7)*weight,origin[1]+z,
    yaw+localYaw+5*cos(beat-.26)*weight)
  const marks=[0,1].map(i=>{
    const u=((phase+i)%2+2)%2
    const swing=linear(u,1.1,1.98)
    const mark=dist+stride*(.5-u+2*smooth(swing,0,1))
    const side=(i?1:-1)
    const [fx,fz]=rotate(side*(2.25+.38*arc(swing)),mark,yaw)
    const pitch=weight*(22*bump(u,.88,1.24,1.69)-9*(1-smooth(u,0,.18)+smooth(u,1.72,2)))
    return [origin[0]+fx,origin[1]+fz,1.28*arc(swing)*weight,pitch,yaw+side*4]
  })
  return feet(p,...marks)
}

function guard(t){
  const phase=curve(t,[-.8,-2.45,.52,1.02,1.33,3.08,2.04,4.55,2.59,5,
    3.96,5,4.43,4.29,5.95,.36,7.39,-3.31,8,-4.81])
  const still=smooth(t,2.11,2.61)-smooth(t,3.94,4.48)
  const beat=phase*pi,weight=1-still
  const away=smooth(t,1.91,2.52)-smooth(t,2.7,3.26)
  const returnLook=smooth(t,2.77,3.56)-smooth(t,3.87,4.57)
  const shift=-.45*away+.5*returnLook+.48*bump(t,3.82,4.06,4.37)
  const p=walk(phase,7.1,-90,[0,0],5,still,-6*away+13*returnLook,
    .42+.41*away+.3*returnLook+.38*bump(t,3.84,4.04,4.33),shift)
  const torso=curve(t,[0,2,1.58,1,2.34,-24,2.65,-18,2.82,-13,3.38,37,3.63,42,3.95,39,4.5,2,4.79,-2,5.14,1])
  const gaze=curve(t,[0,0,1.36,4,1.64,2,2.05,-51,2.33,-54,2.68,-43,2.86,-21,3.2,59,3.42,76,3.83,74,4.02,65,4.39,17,4.83,7,6.6,3])
  const breath=sin(4.5*t)
  const pitch=11+1.3*breath+1.1*weight*sin(beat*2-.9)+2.6*away-4*bump(t,3.78,4.13,4.55)
  p.chest=[pitch,torso-7.8*cos(beat-.48)*weight,1.85*sin(beat-.38)*weight-2.7*returnLook]
  p.look=[-pitch+2.4+1.2*sin(4.5*t-.6)+2.8*bump(t,2.65,2.89,3.14),
    gaze-(p.yaw+90)-p.chest[1],2*away-1.3*returnLook]
  const dy=.14*sin(beat*2-1.2)*weight+.13*breath+.22*returnLook
  const dz=.19*sin(beat+.25)*weight-.31*away
  p.arms=[[-1.67,5.4+dy,5.25+dz,-.95,-1,-.7],[1.65,5.32+dy,5.24+dz,.95,-1,-.7]]
  p.shoulders=[.09*breath+.18*weight*sin(beat),.09*breath-.18*weight*sin(beat)]
  p.item='guard'
  return p
}

const tossStart=.55,tossEnd=1.24
function blade(t){
  const toss=linear(t,tossStart,tossEnd)
  // A short accent at full extension precedes the held portrait.
  const load=bump(t,1.36,1.755,1.958)
  const drive=curve(t,[1.69,0,1.797,.12,1.922,.95,1.99,1,2.105,.968,2.34,.94,2.58,.57,2.96,.1,3.22,0])
  const reach=curve(t,[1.77,0,1.837,.11,1.937,.94,1.97,1,2.09,.99,2.38,.945,2.68,.3,3.12,0])
  const bounce=bump(t,1.916,1.994,2.109)
  const dip=bump(t,.12,.39,.57)+.94*bump(t,1.22,1.38,1.57)
  const along=-4.7+5.54*drive-.72*load+.22*sin(5*t)*(1-drive)
  const [x,z]=rotate(.26*sin(4*t),along,51)
  const p=body(x,11.78-.46*dip-1.1*load-3.4*drive-.29*bounce,z,62-5*drive-3*load)
  const shoulder=curve(t,[0,19,.17,22,.37,10,.55,57,.64,63,.93,41,1.14,49,1.24,57,1.37,23,1.49,29,1.77,8,1.837,19,1.95,86,1.989,90,2.10,88.4,2.35,88,2.67,48,3.09,13,3.4,17])
  const bend=curve(t,[0,37,.3,30,.41,34,.55,40,.63,44,1.07,30,1.24,40,1.38,41,1.62,68,1.79,79,1.844,66,1.97,5,2.11,8,2.36,9,2.69,47,3.09,27,3.4,31])
  p.chest=[3+3*dip-5*load+9*reach+2*bounce,4+12*drive-6*load+4*bump(t,1.74,1.95,2.26),1-3*drive+.94*sin(t*5)]
  p.look=[2+5*dip-22*sin(toss*pi)-12*reach-5*bump(t,1.3,1.56,1.89),-8-54*(smooth(t,1.32,1.84)-smooth(t,2.8,3.46)),-1.2+sin(t*5)]
  const depth=smooth(t,1.55,1.95)-smooth(t,2.35,3.06)
  p.arms=[[shoulder,-5-3*load,bend,-3-73*depth],
    [-6-27*drive+7*load+3*sin(t*5-.4),8+14*drive,11+12*drive+7*dip,5]]
  p.shoulders=[.35*bump(t,.36,.58,.89)+.45*reach,-.25*drive]
  p.item='blade'
  p.air=toss
  const world=(lateral,front,heading)=>{const [a,b]=rotate(lateral,front,51);return [a,b,0,0,heading]}
  const stride=smooth(t,1.681,1.962)-smooth(t,2.34,3.04)
  const lead=step(world(-2.65,-2.74,55),world(-2.65,6.8,43),stride,1.86)
  const rear=world(2.68,-6.38,47)
  rear[3]=10*bump(t,1.75,2.04,3.04)
  return feet(p,lead,rear)
}

function drop(t){
  // Feet first over the lip. Alternate the descending knee and the
  // searching foot before the arms take the weight of the hang.
  const climbing=1-smooth(t,-.25,.12)
  const first=bump(t,-1.2,-.89,-.45)
  const second=bump(t,-.84,-.56,-.12)
  const third=bump(t,-.54,-.28,.08)
  const lower=smooth(t,-.03,.64)
  const release=smooth(t,.93,1.3)
  const fall=linear(t,.98,1.405)
  const rise=smooth(t,1.82,2.58)
  const fold=smooth(t,2.27,2.93)
  const proud=bump(t,2.76,3.24,3.66)
  const lean=linear(t,3.57,4.5)**2
  const landing=curve(t,[1.37,0,1.45,.75,1.56,1,1.75,.9,1.87,.87,2.25,.32,2.49,-.014,2.69,.025,2.94,.01])
  const h=25.8+7.6*(1-lower)-13.8*fall*fall-3.8*landing+
    curve(t,[-1.25,30,-.9,21,-.66,17.8,-.37,7.7,0,0])
  const yaw=(8*fold+2*proud)*(1-smooth(t,3.57,4.13))
  const p=body(-.63*first+.74*second-.54*third+.18*sin(7*t)*(1-release)+.55*bump(t,1.68,1.98,2.43),h,0,yaw)
  const bend=curve(t,[0,7,.48,-6,.84,1,1.07,-4,1.29,12,1.44,61,1.58,74.1,1.77,73,1.91,70,2.31,22,2.63,-5,2.86,-1,3.18,-4,3.54,-2,4.13,-8])
  const head=curve(t,[0,12,.52,21,.9,15,1.26,24,1.56,45,1.86,6,2.32,0,2.67,6,2.87,4,3.26,-8,3.65,-5,4.01,9,4.45,-7])
  p.chest=[bend+9*second+7*third,5*first-6*second+3*third+3*bump(t,2.27,2.62,3.09),0]
  p.look=[Math.max(-53,head-bend),-yaw-3*sin(4*t)*(1-fold),2*proud]
  p.shrug=1.78*lower*(1-release)+.37*bump(t,1.4,1.61,1.81)
  const hang=smooth(t,.066,.31)-smooth(t,.98,1.18)
  const recover=smooth(t,1.93,2.55)
  p.arms=[blend([172,5,6,0],[79,-10,6,0],smooth(t,1,1.43)),
          blend([176,-5,5,0],[-28,33,36,8],smooth(t,.95,1.61))]
  p.arms[0]=blend(p.arms[0],[7,-6,12,0],recover)
  p.arms[1]=blend(p.arms[1],[2,7,14,0],smooth(t,1.86,2.47))
  if(t<.31){
    const lift=smooth(t,-.43,.31)
    p.arms[0]=[12+133*lift,-16,114-76*lift,-7]
    p.arms[1]=[14+132*lift,16,112-74*lift,7]
  }
  if(hang>0){
    p.hang=hang
    p.hands=[-1,1].map(s=>[s*6.8-p.at[0],46.5-h,.6+(46.5-h)*sin(bend*rad),s*.72,0,1])
  }
  // Both elbows come forward, then fold across the chest in one beat.
  // A small fore/aft offset separates the two cuffs in the front view.
  const prepare=bump(t,2.18,2.52,2.91)
  for (const [i,arm] of p.arms.entries()){
    arm[0]+=39*prepare
    arm[1]+=(i?1:-1)*14*prepare
    arm[2]+=26*prepare
  }
  p.fold=smooth(t,2.31,2.93)
  if(p.fold>0){
    p.shrug+=(-.95+.15*proud)*p.fold
    p.hands=[[1.56,6.51+.15*proud,4.64,2.14,-3.15,2.41],
             [-1.55,8.28+.15*proud,5.36,-2.14,-1.75,3.35]]
  }
  const swing=sin(7*t)*1.46
  const touch=smooth(t,1.1,1.407)
  const right=step([-3,-2,0,69,-8],[-2.74,1.14,0,0,-5],smooth(t,1.91,2.34),1.54)
  const left=step([4.65,6.42,0,0,12],[2.72,-1,0,0,16],smooth(t,2.21,2.64),1.58)
  right[3]=69*smooth(t,1.26,1.59)*(1-smooth(t,1.93,2.26))
  if(t<1.407){
    const ground=smooth(t,1.23,1.407)
    right[2]=Math.max(0,h-11.57)+1.7*(1-ground)
    left[2]=Math.max(0,h-11.57)
    right[1]=mix(1.4+swing,right[1],touch)
    left[1]=mix(-1.2-swing,left[1],touch)
    right[2]+=3.8*first+3.4*third
    left[2]+=4.78*second+1.05*third
    right[0]-=.82*climbing
    left[0]-=1.64*climbing
    right[1]+=3.1*first+2.05*third
    left[1]+=3.38*second
    right[3]+=20*(1-touch)+25*first+21*third
    left[3]=15*(1-touch)+34*second
  }
  feet(p,right,left)
  const radius=p.at[1]
  p.tilt=-96*lean
  p.at[1]=radius*cos(p.tilt*rad)-31*lean*lean
  p.at[2]=radius*sin(p.tilt*rad)-16*lean*lean
  return p
}

function bat(t){
  const lean=1-smooth(t,.39,1.24)

  const peek=smooth(t,.22,.85)
  const coil=bump(t,.56,1.01,1.42)
  const unwind=curve(t,[1.4,0,1.71,.22,1.91,.62,2.12,.96,2.31,1,2.74,.83,3.28,.72])
  const x=curve(t,[0,-.6,.69,-.18,.96,.94,1.26,3.44,1.62,7.88,1.9,10.86,2.24,12.13,2.77,11.24,3.4,11.4])
  const z=curve(t,[0,0,1,.15,1.29,.46,1.66,3.01,2.15,6.92,2.44,7.08,3.33,6.53])
  const y=curve(t,[0,11.85,.86,11.55,1.06,10.37,1.32,10.97,1.59,10.2,1.84,10.78,2.17,10.26,2.4,10.62,3.22,11.5])
  const yaw=curve(t,[0,171,.85,163,1.26,115,1.53,80,1.91,20,2.21,-15,2.42,-18,3.32,-4])
  const p=body(x-5.2*lean,y,z-.58*bump(t,.29,.52,.82)+1.42*bump(t,.73,1.055,1.415),yaw)
  p.item='bat'
  p.chest=[1.3*lean+1+10*coil+11*unwind-5*smooth(t,2.5,3.3),9+24*lean-23*peek+27*coil-16*unwind+13*smooth(t,2.35,3.18),-6+10*coil-6*unwind+4*smooth(t,2.16,2.68)]
  const headYaw=curve(t,[0,168,.27,170,.81,113,1.04,101,1.52,26,1.86,3,2.17,-4,2.47,2,3.31,1])
  p.look=[4*lean-2-7*coil-7*unwind+8*smooth(t,2.3,3.2),headYaw-yaw-p.chest[1],5-7*peek+4*unwind]
  const lift=smooth(t,.95,1.64)
  // A high diagonal arc. Let the shoulder rise on the turn and settle
  // before the hand, then carry the momentum into a low recovery.
  const high=bump(t,1.22,1.78,2.1)
  const down=bump(t,1.89,2.24,2.86)
  const swing=curve(t,[0,6,.98,9,1.25,27,1.51,76,1.73,110,1.83,114,1.95,109,2.045,96,2.23,57,2.37,52,2.65,61,3.36,10])
  const elbow=curve(t,[0,14,.96,17,1.33,51,1.62,62,1.8,55,1.93,40,2.06,10,2.18,6,2.46,20,2.73,26,3.35,15])
  p.chest[0]+=6*down-7*high
  p.chest[2]+=12*high-4*down
  p.look[0]+=6*high-4*down
  p.look[2]-=8*high
  p.arms=[
    [5+28*lift-51*unwind+11*smooth(t,2.28,2.9),-8-12*coil-10*down,10+42*lift-31*unwind-10*smooth(t,2.34,3.34),0],
    [swing,8+19*lift-27*high-19*down,elbow,8+5*high-21*down+10*bump(t,1.75,1.992,2.155)]
  ]
  p.shoulders=[-.27*coil-.48*high,.3*lift+1.18*high-.74*down]
  p.wrist=5+6*lift-35*high-7*down-9*bump(t,1.8,1.994,2.102)
  const lead=step([-3,.24,0,0,175],[7.45,-1.17,0,0,75],smooth(t,.835,1.45),1.86)
  lead[3]*=.48
  lead[1]-=1.91*arc(linear(t,.835,1.45))
  const plant=step([2.27,2.11,0,0,159],[8.25,6.12,0,0,9],smooth(t,1.31,1.79),1.65)
  plant[1]+=1.5*arc(linear(t,1.31,1.79))
  plant[4]-=41*smooth(t,1.04,1.31)*(1-smooth(t,1.31,1.6))
  const trail=step(lead,[14.43,7.18,0,0,4],smooth(t,1.72,2.09),1.49)
  plant[0]-=3.65*(1-smooth(t,1.31,1.79))
  trail[0]-=5.2*(1-smooth(t,.835,1.45))
  return feet(p,plant,trail)
}

function turn(t){
  const phase=curve(t,[-2,-5.26,.69,1.5,1.49,3.33,2.07,4,3.88,4,4.59,5.24,8.25,14.78])
  const stop=smooth(t,1.51,2.26)-smooth(t,3.95,4.73)
  const touch=smooth(t,1.77,2.42)-smooth(t,3.71,4.33)
  const glance=curve(t,[1.31,0,1.56,.11,1.87,.62,2.18,.93,2.51,1,3.18,.976,3.67,1,4.05,.76,4.51,-.05,4.77,0])
  const twist=smooth(t,1.66,2.38)-smooth(t,3.93,4.69)
  const p=walk(phase,7.45,-135,[0,0],4,stop,16*twist,.32*bump(t,1.58,1.87,2.17),.61*stop)
  const beat=phase*pi
  const counter=cos(beat-.48)*(1-stop)
  const nod=bump(t,2.36,2.63,3.16)-.45*bump(t,3.18,3.52,3.93)
  p.chest=[5-9*stop+1.9*sin(beat*2-.56)*(1-stop)+5*bump(t,3.92,4.21,4.67),
    39*twist-9*counter,-5*stop+2.8*sin(beat)*(1-stop)]
  p.look=[-3+7*stop-7*glance+6*nod,62*glance+6*counter,-6*glance]
  p.shoulders=[.22*sin(beat-.42),-.2*sin(beat-.42)+.64*touch]
  p.arms=[[-24*counter-6*stop,-7,14+7*(1-stop)*sin(beat),0],
    [25*counter+10*touch,7+12*touch,14+106*touch+5*sin(beat-.32)*(1-stop)+5*nod,-8*touch]]
  return p
}

// One phase unit is the time from a right foot strike to a left one.
// The heel, flat sole and toe share a fixed world mark throughout stance.
const stepSeconds=.31, stepLength=20.4, strideYaw=68
function sprintFoot(phase,i,catchHeel){
  const u=((phase+i)%2+2)%2
  const side=i?1:-1
  const v=u>1.5?u-2:u
  const pitch=curve(v,[-.21,-10,0,-8,.12,0,.31,0,.5,32,.75,61])-catchHeel
  const [x,z,y]=ankle([2.32*side,4-stepLength*v,0,pitch])
  const flight=smooth(u,.5,.65)-smooth(u,1.87,2)
  // Unfold the leg behind the hips. Bring the heel up before the knee
  // passes the pelvis, then open the shin for the next ground contact.
  const angle=rad*curve(u,[.44,-24,.58,-38,.76,-52,.91,-57,1.13,-49,
    1.27,-31,1.4,5,1.52,42,1.68,57,1.8,48,1.93,30,2.06,16])
  const reach=curve(u,[.48,9.5,.66,9.79,.79,9.51,.97,7.53,1.16,5.13,1.31,4.83,
    1.45,5.23,1.58,6.46,1.79,9.15,1.93,9.52,2.12,9.12])
  const toe=curve(u,[.45,20,.82,70,1.04,79,1.28,55,1.5,13,1.77,-10,1.98,-5])
  return {x,z,y,pitch,flight,angle,reach,toe}
}

const launch=1.37, touchDown=2.05
const springHeight=s=>11.29-.95*cos(2*pi*(s-.25))
function hipHeight(t,phase,u){
  // Join the parabola with matching incoming/outgoing velocities. The
  // extra knee bend is restricted to the last and first support phases.
  const peak=9.3
  if(t>=launch&&t<=touchDown)return springHeight(0)+4*peak*u*(1-u)
  const duringApproach=t<launch
  const extraSpeed=4*peak/(touchDown-launch)-.95*2*pi/stepSeconds
  const span=duringApproach?.155:.185
  const weight=unit(1+(duringApproach?t-launch:touchDown-t)/span)
  return springHeight(phase)-extraSpeed*span*weight*weight*(1-weight)
}
function leap(t){
  const u=linear(t,launch,touchDown)
  // Slow the alternating gait through the long flight. The cycle has the
  // same derivative on each side of takeoff and landing.
  const edge=.092
  const cruise=(.5-edge/stepSeconds)/(touchDown-launch-edge)
  const easeOut=dt=>dt*cruise+(.5*(1/stepSeconds-cruise)/edge)*
    (edge**2-Math.max(0,edge-dt)**2)
  const phase=t<launch?5.5+(t-launch)/stepSeconds:t>touchDown?6+(t-touchDown)/stepSeconds:
    u<.5?5.5+easeOut(t-launch):6-easeOut(touchDown-t)
  const beat=pi*phase
  const lift=smooth(t,launch-.024,launch+.19)-smooth(t,touchDown-.22,touchDown+.025)
  const split=smooth(t,launch,launch+.22)-smooth(t,touchDown-.23,touchDown)
  const gather=bump(t,launch-.29,launch-.08,launch)
  const land=bump(t,touchDown,touchDown+.079,touchDown+.27)
  const air=4*u*(1-u)
  const speed=stepLength/stepSeconds
  const dist=speed*(t-(launch+touchDown)/2)
  const sway=-.32*cos(beat-.49)
  const pelvis=6.8*cos(beat+.87)+4*lift
  const y=hipHeight(t,phase,u)
  const [x,z]=rotate(sway,dist,strideYaw)
  const p=body(x,y,z,strideYaw+pelvis)
  const catchHeel=10*bump(t,touchDown-.115,touchDown-.013,touchDown+.052)
  p.legs=[0,1].map(i=>{
    const side=i?1:-1
    const foot=sprintFoot(phase,i,catchHeel)
    const [lateral,front]=rotate(foot.x-sway,foot.z,-pelvis)
    // A soft heel catch starts tucking the knee before contact. The
    // compression grows with drop speed and ends exactly at the footfall.
    const soften=.37*bump(t,touchDown-.065,touchDown-.014,touchDown)
    const contact=[lateral-2.1*side,y-foot.y-soften,front,foot.pitch,-pelvis]
    const swing=[.41*side,foot.reach*cos(foot.angle),foot.reach*sin(foot.angle),foot.toe,0]
    const leg=blend(contact,swing,foot.flight)
    const shape=i?
      [.85,6.6-3.25*u,-7.86+1.66*u,39+35*u,-6]:
      [-.8,4.97+2.24*u-3.56*air,6.71+2.52*air,10-29*u,3]
    return extendLeg(blend(leg,shape,split))
  })
  const twist=cos(beat+.73)
  const pitch=8.5+1.52*sin(2*beat-.21)+8*gather+10.5*land
  p.chest=[pitch-4*lift+7*u*lift,-pelvis-12*twist-3*lift,2.8*sin(beat+.48)-5*lift]
  p.look=[-p.chest[0]+1.6+1.15*sin(2*beat-1.3),
    -9+10*twist-19*lift,-p.chest[2]*.6]
  p.arms=[0,1].map(i=>{
    const side=i?1:-1
    const pump=side*cos(beat+.59)
    const elbow=66+18*pump+7*side*sin(beat+.59)
    const arm=[-6+63*pump,side*(10-4*pump),elbow,-side*(2+3*pump)]
    const atPeak=i?[68-12*u,12,71-13*u,-4]:[-69+18*u,-14,26+16*u,1]
    return blend(arm,atPeak,lift)
  })
  p.shoulders=[-.52*twist-.37*lift,.52*twist+.37*lift]
  return p
}

export const takes=[
  {id:'guard',action:t=>guard(t-.5),duration:7.5,mark:3.96,tripod:[42,16,-8,0]},
  {id:'blade',action:blade,duration:3.4,mark:2.12,tripod:[44,17.7,0,0,29]},
  {id:'drop',action:t=>drop(t-1.2),duration:5.9,mark:4.44,tripod:[49,22.8,0,0]},
  {id:'bat',action:t=>bat(t-.8),duration:4.5,mark:2.793,tripod:[52,20,9,0]},
  {id:'turn',action:t=>turn(t-1.6),duration:9,mark:4.57,tripod:[41,16,6,0,8]},
  {id:'leap',action:leap,duration:3.4,mark:1.72,tripod:[48,19.5,4.2,0,9],
    rail:rotate(0,.436*stepLength/stepSeconds,strideYaw)},
  {id:'cartwheel',action:(t,slim)=>cartwheel(t-1.9,slim),duration:5.7,mark:3.64,tripod:[53.5,18.6,-9,0,9]}
]
export const tossEndpoints=[blade(tossStart),blade(tossEnd)]
