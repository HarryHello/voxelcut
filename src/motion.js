import {takes} from './performance.js'
import {linear,smooth,curve,bump} from './pose.js'

// 'window' is measured on the original performance. 'times' uses the
// finished edit's clock: close-up in, close-up out, end of shot.
const shots={
  guard:{name:'低姿戒备',color:'#809cb9',times:[4,6.6,9.9],window:[3.72,4.32],outRamp:.312,side:'left',camera:guard},
  blade:{name:'侧身突刺',color:'#66a595',times:[2.1,4.5,5.8],window:[2.04,2.35],inRamp:.088,side:'right',camera:blade},
  drop:{name:'悬降抱胸',color:'#c49872',times:[4.6,7.2,8.9],window:[4.16,4.75],side:'both',camera:drop},
  bat:{name:'球棒突袭',color:'#b18b82',times:[3.2,5.4,7.2],window:[2.790,2.796],side:'right',camera:bat},
  turn:{name:'驻足回眸',color:'#9385af',times:[4,6.6,10.4],window:[3.7,5.44],side:'left',camera:turn},
  leap:{name:'疾跑跨跃',color:'#798c97',times:[1.8,4.2,5.8],window:[1.515,1.89],side:'right',camera:leap},
  cartwheel:{name:'单手侧翻',color:'#b37860',times:[3.7,6.1,8.4],window:[3.47,3.82],side:'left',camera:cartwheel}
}
export const rehearsals=takes.map(take=>({
  ...take,name:shots[take.id].name,color:shots[take.id].color,poster:take.mark,
  times:[0,take.duration,take.duration],side:'raw'
}))
export const clips=takes.map(({id,action,duration,mark})=>{
  const shot=shots[id]
  const [a,b]=shot.times,[start,end]=shot.window
  return {...shot,id,action,duration,poster:a+(b-a)*(mark-start)/(end-start)}
})

export const progress=(clip,t)=>Math.max(0,Math.min(clip.times[2],t))
// Integrate a continuous rate ramp either side of the slow interval.
// Each mark is hit exactly without resetting the character's velocity.
function approach(t,length,travel,rate,ramp=.36){
  const speed=(travel-rate*ramp/2)/(length-ramp/2)
  const u=Math.max(0,t-length+ramp)
  return speed*t+(rate-speed)*u*u/(2*ramp)
}
export function sourceTime(c,t){
  t=progress(c,t)
  if(c.tripod)return t
  const [a,b,end]=c.times,[r,s]=c.window
  const rate=(s-r)/(b-a)
  if(t<a)return approach(t,a,r,rate,c.inRamp)
  if(t>b)return c.duration-approach(end-t,end-b,c.duration-s,rate,c.outRamp)
  return r+rate*(t-a)
}
export function editTime(c,source){
  if(c.tripod)return progress(c,source)
  let lo=0,hi=c.times[2]
  if(source<=0)return 0
  if(source>=c.duration)return hi
  for(let i=0;i<42;i++){
    const mid=(lo+hi)/2
    if(sourceTime(c,mid)<source)lo=mid
    else hi=mid
  }
  return (lo+hi)/2
}
export function sample(c,t,slim=false){
  t=progress(c,t)
  const time=sourceTime(c,t)
  const p=c.action(time,slim)
  if(!c.tripod){
    const [a,b,end]=c.times
    p.view=c.camera(p,time,t,a,b,end)
  }
  return p
}

// Vertical span, height of focus, horizontal composition, azimuth,
// elevation, lens angle and (optionally) a pan independent of the actor.
function guard(p,time,t,a,b){
  const push=smooth(t,a-.8,a)-smooth(t,b,b+.77)
  return [42-12*push-.65*smooth(t,a,b),16+3.7*push,.617+.205*push,0,1,26-5*push]
}
function blade(p,time,t,a,b,end){
  // Begin beyond the far plane and accelerate through the long shot.
  // Preserve a full silhouette for the toss and the entire fast accent.
  const far=1-smooth(t,0,.87)
  const settle=smooth(t,.73,1.53)
  const zoom=smooth(t,a-.09,a+.19)
  const orbit=smooth(t,a-.09,a+.56)
  const pan=smooth(t,a,b)
  const exit=smooth(t,b,end-.14)
  return [44+5200*far**5-3*settle-11.5*zoom+53*exit,
    17.5+1.4*zoom,.47-.155*settle-.038*zoom,12*orbit+3.5*pan,
    2+5*orbit-3.1*pan,27+12*zoom,180*exit*exit]
}
function drop(p,time,t,a,b){
  time-=1.2
  // Follow the drop into a closer full-body landing, then let the
  // head lead the rise. Only the folded pose has to fit the middle third.
  const follow=smooth(time,1.08,1.58)
  const stand=smooth(time,1.81,2.49)
  const push=smooth(t,a-.68,a)
  const exit=smooth(t,b,b+.8)
  const span=48-16.5*follow+5.5*stand-5.4*push+10*exit
  const up=23.3-10.8*follow+3.65*stand+2.7*push-2.7*exit
  return [span,up,.5-.006*push,0,0,13]
}
// A first-person shot uses a world-space eye, then yaw, pitch, roll and
// field of view. The corner and the feet stay put during the entire move.
function bat(p,time,t,a,b,end){
  const walk=1-smooth(t,1.46,2.32)
  const beat=2*Math.PI*(1.12*t+.08)
  // Let the near-still portrait finish before the last step and recoil.
  const contact=b+.24
  const x=curve(t,[0,14,1.16,6,1.75,4.5,2.45,8.1,a,11.95,b,11.71,b+.12,10.3,b+.2,6.55,contact+.025,3.33])+walk*.59*Math.sin(beat)
  const z=curve(t,[-.2,126,1,99,1.82,86.5,2.45,71,2.85,58,a,46.8,b,46.02,b+.14,42.5,contact,35.38])
  const eye=curve(t,[1.76,21.58,2.65,24.6,a,23.55,b,23.26,b+.14,21.56,b+.2,18.68,contact+.02,15.91])+.47*walk*Math.sin(beat*2-.8)
  const yaw=curve(t,[0,-41,.27,-38,.83,-10.9,1.24,1.4,1.72,-.25,2.37,-5.8,a,-6.19,b,-6.37,b+.14,-7.8,contact,-14])
  const pitch=curve(t,[1.86,-4.6,2.47,-2.4,2.89,4.8,a,.02,b,-.12,b+.14,3.55,contact,10])+.23*walk*Math.cos(beat*2)
  const fov=curve(t,[1.75,25,2.43,35,2.88,46,a,33.35,b,33.12,b+.14,41,contact,58,contact+.13,61])
  // Keep the top of the prop outside the frame and reserve the right half.
  const shift=curve(t,[2,0,2.65,.122,a,.214,b,.216,b+.14,.242,contact,.303])
  const dt=t-contact
  // Translate the eyes about the feet, with the gaze lagging the fall.
  // At ground contact the height bottoms out, rebounds, then settles.
  const fall=linear(dt,0,.96)**1.75
  const theta=fall*Math.PI/2
  const recoil=bump(dt,.02,.25,.65)
  const ring=bump(dt,.96,1.055,1.22)
  const h=1.63+(eye-1.63)*Math.cos(theta)+.91*ring
  return [x+4.3*fall,h,z+20.6*Math.sin(theta)+2.8*recoil,
    yaw-3*fall-2.22*recoil-8*smooth(dt,.924,1.12),pitch+curve(dt,[0,0,.14,2,.38,-3.1,.72,-.7,.94,1.8,1.125,39,1.27,86,1.43,77,1.67,80]),
    .87*walk*Math.sin(beat-.4)-5.3*recoil-11*fall+2*ring, fov-14*fall,shift-.053*fall-.024*smooth(dt,.1,.44)]
}
function turn(p,time,t,a,b,end){
  const close=smooth(t,a-.84,a)-smooth(t,b,b+.73)
  const exit=smooth(t,b+.27,b+3.81)
  return [48-20*close+19*exit,16+5.1*close,.59+.157*close-.294*exit,0,3-5*close,25]
}
function leap(p,time,t,a,b,end){
  const push=smooth(t,a-.57,a+.32)-smooth(t,b,b+.5)
  const u=linear(time,1.37,2.05)
  const air=4*u*(1-u)
  const arc=smooth(t,a-.38,b+.29)
  // Catch up at the start, track several complete strides, then let the
  // runner pass the lens. Keep lateral movement through the slow close-up.
  const track=.345-.54*(1-linear(t,0,.81))**2-.112*push
  const exit=.88*linear(t,b+.63,end)**1.48
  return [44-8.06*push,17+8.48*air+.96*push,
    track+.016*arc+exit,-8+23*arc,-3+3*arc,21+4*arc]
}
function cartwheel(p,time,t,a,b,end){
  // The supporting hand becomes the centre of the orbit. Follow the
  // rebound with a lateral pan, leaving the title side empty while held.
  const close=smooth(t,a-.56,a)-smooth(t,b,b+.45)
  const orbit=smooth(t,a-.28,b+.22)
  const land=smooth(t,b+.14,b+.98)
  const leave=smooth(t,end-.58,end)
  time-=1.9
  const enter=smooth(time,-1.81,-1.21)
  const rebound=smooth(time,1.99,2.2)-smooth(time,2.23,2.54)
  return [48.5-4.7*close-4.1*land,16.9+.78*close+3.7*rebound,
    .658+.204*enter-.129*smooth(time,-.98,.8)+.035*close-.023*orbit-.378*land,-29+46*orbit,4-7*close,20,-66*leave*leave]
}
