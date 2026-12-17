import {extendLeg,rad,mix,linear,smooth,bump,blend,curve,body,rotate,ankle,step} from './pose.js'

const {sin,cos}=Math
const plant=1.28, release=2.04, landing=2.45, heading=-11

// The body travels from left to right in a plane turned slightly towards
// the viewer. Separate the chest from the pelvis so that the legs can lead.
const turn=t=>curve(t,[
  0,4,.32,-6,.54,8,.78,-5,.94,-9,1.08,9,1.19,35,plant,64,
  1.393,99,1.51,121,1.64,132,1.8,137,1.92,143,2,154,release,164,
  2.13,198,2.29,261,landing,308,2.56,338,2.78,363,2.99,365,3.21,357,3.55,359
])
const armAngle=t=>curve(t,[0,22,.38,65,.54,39,.82,100,1,116,1.14,87,
  1.22,92,plant,100,1.395,119,1.54,131,1.64,132])
const supportRaise=t=>.48*bump(t,1.15,1.43,1.68)+1.65*bump(t,1.98,2.07,2.25)

// Four step-together beats flow into the prep step of the cartwheel.
// Each shoe stays over its mark until the other takes the weight.
function lateralStep(from,to,u){
  const foot=step(from,to,u,1.66)
  foot[3]*=.36
  return foot
}
function sideSteps(t){
  const phase=(t+1.9)/.5
  const lead=linear(phase%1,0,.47)
  const close=linear(phase%1,.49,.99)
  const base=-75.04+10*Math.floor(phase)
  const front=lateralStep([base+2,1.19,0,0,0],[base+12,1.19,0,0,0],lead)
  const back=lateralStep([base-3.25,-.39,0,0,0],[base+6.75,-.39,0,0,0],close)
  const beat=2*Math.PI*phase
  const x=-75.54+10*phase-.61*sin(beat)
  const y=10.55+.57*cos(beat-.53)-.32*cos(beat*2+.26)
  return {front,back,x,y,beat}
}

// Roll the block palm from the inside corner onto its face. Solve the
// pelvis from that fixed contact point, including the raised shoulder.
function onHand(t,slim){
  const angle=turn(t)*rad
  const spread=t<1.64?(armAngle(t)-turn(t))*rad:0
  const shoulder=slim?5.5:6, width=slim?1.75:2.25
  const length=10.75, height=10.5+supportRaise(t)
  const x=-shoulder*cos(angle)-height*sin(angle)-length*sin(spread)-width*(1-cos(spread))
  const y=shoulder*sin(angle)-height*cos(angle)+length*cos(spread)+width*sin(spread)
  return [x,y]
}

function path(t,slim){
  if(t<=plant){
    const x=curve(t,[0,-38.58,.26,-36.6,.5,-35.23,.65,-32.86,.81,-28.98,.97,-24.5,
      1.12,-21.91,1.23,-20.54,1.31,-18.07])
    const y=curve(t,[0,10.9,.15,11.31,.31,11.54,.51,9.68,.65,11.15,
      .792,12.94,.96,10.52,1.11,9.67,1.218,9.45])
    if(t<.3){
      const step=sideSteps(t)
      const join=smooth(t,-.19,.3)
      return [mix(step.x,x,join),mix(step.y,y,join)]
    }
    const contact=onHand(plant,slim)
    // Match the vertical speed at the hand plant. Narrow sleeves have
    // less distance to rise before the outside of the cuff meets the floor.
    const up=(contact[1]-9.45)*linear(t,1.22,plant)**(slim?8.86:3.72)
    return [mix(x,onHand(t,slim)[0],smooth(t,1.232,plant)),y+up]
  }
  if(t<=release)return onHand(t,slim)
  const end=[18.34,12.36]
  if(t<=landing){
    const u=linear(t,release,landing)
    const [x,y]=onHand(release,slim)
    const r=7.6, a=turn(release)*rad, b=turn(landing)*rad, c=turn(t)*rad
    // In flight the centre of mass follows a parabola. The pelvis rotates
    // around that centre instead of spinning at a fixed screen position.
    return [mix(x+r*sin(a),end[0]+r*sin(b),u)-r*sin(c),
      mix(y+r*cos(a),end[1]+r*cos(b),u)-r*cos(c)+18*u*(1-u)]
  }
  return [
    curve(t,[landing,end[0],2.57,19.08,2.79,21.16,2.99,21.87,3.25,20.8,3.56,21.08]),
    curve(t,[2.365,16.94,landing,end[1],2.55,9.67,2.7,10.59,2.81,10.34,3.18,11.31,3.34,11.15,3.6,11.25])
  ]
}

// A foot locked in the scene is transformed into the rolling pelvis frame.
// While airborne, swing each leg in its own plane and keep the knee hinged.
function grounded(foot,side,x,y,roll){
  const [px,z,py,pitch]=ankle(foot)
  const c=cos(rad*roll),s=sin(rad*roll)
  return [(px-x)*c+(y-py)*s-2.1*side,(y-py)*c-(px-x)*s,z,pitch,0,roll]
}
function sweep(spread,flex,knee,point){
  const thigh=flex*rad,shin=(flex-knee)*rad
  const reach=6*cos(thigh)+4*cos(shin)
  return [reach*sin(spread*rad),reach*cos(spread*rad),6*sin(thigh)+4*sin(shin),
    knee-flex+point,0,spread]
}
function legs(t,x,y,roll){
  const right=lateralStep([-48.29,-.39,0,0,0],[-38.25,-.62,0,0,0],linear(t,-.15,.31))
  const leading=step([-33.04,1.19,0,0,0],[-17.68,1.1,0,0,0],smooth(t,.5,.978),4.9)
  if(t<-.15){
    const {back,front}=sideSteps(t)
    return [grounded(back,-1,x,y,roll),grounded(front,1,x,y,roll)]
  }
  const liftR=smooth(t,.647,.87)-smooth(t,2.33,landing)
  const liftL=smooth(t,1.275,1.421)-smooth(t,2.51,2.72)
  const a=t<1.6?grounded(right,-1,x,y,roll):grounded([16.52,-.64],-1,x,y,roll-360)
  const b=t<1.6?grounded(leading,1,x,y,roll):grounded([26,1.39],1,x,y,roll-360)
  const first=sweep(
    curve(t,[.66,-37,.95,-52,1.15,-59,1.37,-65,1.63,-74,1.89,-49,2.16,-61,2.38,-55,2.49,-34]),
    curve(t,[.71,12,.99,3,1.29,-8,1.56,15,1.84,46,2.18,12,2.43,19]),
    curve(t,[.72,38,1.09,23,1.42,21,1.79,99,2.09,42,2.26,29,landing,41]),10)
  const trailing=sweep(
    curve(t,[1.25,58,1.47,54,1.72,71,1.96,74,2.17,64,2.36,53,2.58,62,2.72,57]),
    curve(t,[1.28,18,1.5,7,1.77,5,2.14,24,2.38,32,2.63,13]),
    curve(t,[1.28,34,1.49,20,1.75,19,1.94,31,2.31,58,2.54,51,2.75,27]),12)
  // Roll the sole during the last few degrees of each handoff. Keep the
  // low corner on or above the floor even while the pelvis is inverted.
  return [blend(a,first,liftR),blend(b,trailing,liftL)].map((leg,i)=>{
    const tilt=rad*(leg[5]-roll),toe=leg[3]*rad
    const depth=2.25*(Math.abs(sin(tilt))+Math.abs(cos(tilt))*(Math.abs(sin(toe))+Math.max(0,cos(toe))))
    const bank=rad*roll
    const h=y-sin(bank)*(leg[0]+(i?2.1:-2.1))-cos(bank)*leg[1]
    const raise=Math.max(0,depth-h)
    leg[0]-=sin(bank)*raise
    leg[1]-=cos(bank)*raise
    return extendLeg(leg)
  })
}

export function cartwheel(t,slim=false){
  const angle=turn(t)
  const roll=curve(t,[0,0,.29,-3,.53,1,.96,0,1.1,4,1.28,46,1.42,91,1.58,131,
    1.78,146,1.92,154,2.08,195,2.3,281,2.45,322,2.62,354,2.79,362,3.04,358,3.39,361,3.6,360])
  const [x,y]=path(t,slim)
  const [dx,dz]=rotate(x,0,heading)
  const p=body(dx,y,dz,heading)
  p.bank=-roll
  const enter=1-smooth(t,.85,1.235)
  const recover=smooth(t,2.12,2.72)
  const flourish=smooth(t,2.81,3.21)
  const accent=bump(t,2.34,2.57,2.91)
  p.chest=[7*enter+7*bump(t,.32,.55,.79)+16*accent+4*recover-8*flourish,enter*(24+19*bump(t,.24,.52,.83))+recover*(18-23*flourish),roll-angle]
  const glance=bump(t,1.34,1.69,2.09)
  p.look=[-2+14*bump(t,.79,1.21,1.54)+15*bump(t,2.09,2.37,2.58)-13*accent,
    24*enter+11*glance+recover*(-9+24*flourish),
    -9*bump(t,.94,1.29,1.55)+13*glance-8*accent]
  const raise=smooth(t,.87,1.23)-smooth(t,release,2.49)
  const bearing=t<1.64?armAngle(t):t<=release?angle:
    curve(t,[release,164,2.16,143,2.36,109,2.59,75,2.86,18,3.11,55,3.24,92,3.58,82])
  p.shoulders=[.57*glance-.55*accent,supportRaise(t)]
  p.arms=[
    [curve(t,[0,19,.31,-4,.54,31,.96,-37,1.24,-14,1.53,20,1.87,28,2.13,18,
      2.42,-18,2.6,32,2.91,7,3.17,-8,3.29,-5,3.58,0]),
     curve(t,[0,-9,.42,-24,.65,-11,.96,-32,1.38,-63,1.66,-65,1.93,-77,
       2.25,-72,2.54,-82,2.79,-31,2.93,-17,3.24,-124,3.6,-111]),
     18+16*enter+49*glance+27*recover-35*flourish,4-22*glance],
    [(-16+23*cos(6*t)+26*flourish)*(1-raise),bearing,(26+14*recover-30*flourish)*(1-raise),-4*(1-raise)]
  ]
  if(t<.4){
    const {beat}=sideSteps(t)
    const u=1-smooth(t,-.13,.4)
    p.chest=blend(p.chest,[6-2*cos(beat),13+7*sin(beat),-4*cos(beat-.6)],u)
    p.look=blend(p.look,[-3,26-5*sin(beat),3*cos(beat-.6)],u)
    p.arms[0]=blend(p.arms[0],[13+16*sin(beat-.57),-18-15*sin(beat-1.35),36+9*cos(beat),-5],u)
    p.arms[1]=blend(p.arms[1],[14-17*sin(beat-.57),25+17*sin(beat-1.68),31-6*cos(beat),1],u)
  }
  p.legs=legs(t,x,y,roll)
  return p
}
