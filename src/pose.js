export const rad=Math.PI/180, pi=Math.PI
const {sin,cos}=Math
export const unit=x=>Math.max(0,Math.min(1,x))
export const mix=(a,b,u)=>a+(b-a)*u
export const linear=(t,a,b)=>unit((t-a)/(b-a))
export function smooth(t,a,b){
  const u=linear(t,a,b)
  return u*u*(3-2*u)
}
export const bump=(t,a,b,c)=>smooth(t,a,b)-smooth(t,b,c)
export const arc=x=>sin(pi*unit(x))**2
export const blend=(a,b,x)=>a.map((n,i)=>mix(n,b[i],x))
// Shape-preserving timed keys, with a shared velocity across intermediate
// keys. Only actual direction changes and explicit holds come to rest.
export function curve(t,keys){
  if(t<=keys[0])return keys[1]
  if(t>=keys.at(-2))return keys.at(-1)
  let i=0
  while(t>keys[i+2])i+=2
  const tangent=j=>{
    if(j===0||j+2===keys.length)return 0
    const l=(keys[j+1]-keys[j-1])/(keys[j]-keys[j-2])
    const r=(keys[j+3]-keys[j+1])/(keys[j+2]-keys[j])
    return l*r>0?2*l*r/(l+r):0
  }
  const dt=keys[i+2]-keys[i],u=(t-keys[i])/dt
  return mix(keys[i+1],keys[i+3],u*u*(3-2*u))+dt*u*(1-u)*((1-u)*tangent(i)-u*tangent(i+2))
}
export function body(x,y,z,yaw){
  return {at:[x,y,z],yaw,tilt:0,bank:0,chest:[0,0,0],look:[0,0,0],
    arms:[],legs:[],wrist:0,air:0,shoulders:[0,0]}
}

export function rotate(x,z,yaw){
  const a=yaw*rad
  return [cos(a)*x+sin(a)*z,-sin(a)*x+cos(a)*z]
}
// A foot key is world X, Z, sole lift, toe pitch, heading. Rock around a
// heel or toe rather than rotating the shoe through the ground.
export function ankle([x,z,lift=0,pitch=0,yaw=0]){
  const a=pitch*rad
  const dz=2.25*(sin(a)+Math.sign(a)*(1-cos(a)))
  const [dx,dzWorld]=rotate(0,dz,yaw)
  return [x+dx,z+dzWorld,lift+2.25*(cos(a)+Math.abs(sin(a))),pitch,yaw]
}
export function step(from,to,u,height=1.6){
  const w=smooth(u,0,1)
  const [x,z,lift,pitch,heading]=blend(from,to,w)
  return [x,z,lift+height*arc(u),pitch+17*arc(u*1.32)-6*arc((u-.5)*2),heading]
}

// When a foot leaves the ground, soften the last few degrees of extension
// instead of letting a clamped IK leg hit the straight-leg singularity.
export function extendLeg(leg){
  const d=Math.hypot(...leg.slice(0,3))
  if(d>9.54){
    const scale=(9.54+.22*Math.tanh((d-9.54)/.22))/d
    for(let j=0;j<3;j++)leg[j]*=scale
  }
  return leg
}

