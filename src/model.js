import * as T from 'three'
import { canvas } from './skin.js'
import { tossEndpoints } from './performance.js'

const rad=Math.PI/180
export function rotate(object,x=0,y=0,z=0) {
  object.rotation.set(x*rad,y*rad,z*rad,'YXZ')
}
function group(parent,x=0,y=0,z=0) {
  const g=new T.Group()
  parent.add(g)
  g.position.set(x,y,z)
  return g
}

// BoxGeometry face order is +X, -X, +Y, -Y, +Z, -Z. The character faces +Z.
export function atlasBox(w,h,d,u,v,pad=0,part='whole') {
  // Split only at texel boundaries. The ankle is independent of the shin,
  // so a foot can stay flat while the knee flexes.
  const [offset,section]=({
    upper:[0,6],lower:[6,6],shin:[6,4],shoe:[10,2],joint:[5,2]
  })[part]||[0,h]
  const top=v+d+offset
  const first=offset===0, last=offset+section===h
  const geo=new T.BoxGeometry(w+pad*2,section+pad*(+first + +last),d+pad*2)
  geo.translate(0,pad*(+first - +last)/2,0)
  const faces=[
    [u+d+w,top,d,section],[u,top,d,section],
    first?[u+d,v,w,d]:[u+d,top,w,1],
    last?[u+d+w,v+d,w,-d]:[u+d,top+section-1,w,1],
    [u+d,top,w,section],[u+2*d+w,top,w,section]
  ]
  faces.forEach(([x,y,width,height],i)=>{
    for(let n=0;n<4;n++) {
      geo.attributes.uv.setXY(i*4+n,(x+width*(n%2))/64,1-(y+height*(n>>1))/64)
    }
  })
  return geo
}

export function character(skin,slim,props) {
  const map=new T.CanvasTexture(skin)
  map.magFilter=map.minFilter=T.NearestFilter
  map.generateMipmaps=false
  map.colorSpace=T.SRGBColorSpace
  const base=new T.MeshStandardMaterial({map,roughness:1})
  const layer=new T.MeshStandardMaterial({map,roughness:1,alphaTest:0.01,transparent:true,side:T.DoubleSide})
  const root=new T.Group(),torso=group(root),head=group(torso,0,12)
  const geos=[]
  function box(parent,pos,size,uv,part='whole') {
    for(let i=0;i<2;i++) {
      const pad=i?(parent===head?.5:.25):0
      const geo=atlasBox(...size,...uv[i],pad,part)
      geos.push(geo)
      const mesh=new T.Mesh(geo,i?layer:base)
      mesh.castShadow=mesh.receiveShadow=true
      mesh.position.y=pos
      parent.add(mesh)
    }
  }
  box(torso,6,[8,12,4],[[16,16],[16,32]])
  box(head,4,[8,8,8],[[0,0],[32,0]])
  const limbs=[-1,1,-1,1].map((side,i)=>{
    const arm=i<2, left=side>0
    const w=arm&&slim?3:4
    const upper=group(arm?torso:root,(arm?4+w/2:2.1)*side,arm?10.5:0)
    const lower=group(upper,0,arm?-4.5:-6)
    const joint=group(upper,0,lower.position.y)
    const end=group(lower,0,arm?-4.55:-4)
    const uv=arm?(left?[[32,48],[48,48]]:[[40,16],[40,32]]):
      (left?[[16,48],[0,48]]:[[0,16],[0,32]])
    box(upper,arm?-1.5:-3,[w,12,4],uv,'upper')
    box(lower,arm?-3:-2,[w,12,4],uv,arm?'lower':'shin')
    box(joint,0,[w,12,4],uv,'joint')
    joint.scale.set(.994,1,.994)
    if(!arm)box(end,-1,[4,12,4],uv,'shoe')
    return {upper,lower,joint,end,side}
  })
  const flight=group(root)
  // Each prop has one fixed transform relative to its socket while attached.
  // Both the grip and the alternate airborne pivot share the same mesh.
  const [bat,blade,guard]=props
  limbs[1].end.add(bat)
  limbs[0].end.add(blade,guard)
  const bladeRest=new T.Quaternion().setFromEuler(new T.Euler(0,Math.PI/2,Math.PI,'YXZ'))
  function rig(p) {
    root.position.fromArray(p.at)
    rotate(root,p.tilt,p.yaw,p.bank)
    rotate(torso,...p.chest)
    rotate(head,...p.look)
    limbs.forEach((limb,i)=>{
      if(i<2){
        const fold=p.fold||0
        const shoulder=slim?5.5:6
        limb.upper.position.set(
          limb.side*(shoulder+(5.36-shoulder)*fold),
          10.5+(p.shrug||0)+(p.shoulders?.[i]||0),1.66*fold
        )
        armPose(limb,p.arms[i])
        const influence=p.hang||fold
        if(influence>0){
          const before=limb.upper.quaternion.clone()
          const angle=limb.lower.rotation.x
          armPose(limb,p.hands[i])
          limb.upper.quaternion.slerp(before,1-influence)
          limb.lower.rotation.x=angle+(limb.lower.rotation.x-angle)*influence
        }
      } else legPose(limb,p.legs[i-2])
      const {joint,lower}=limb
      joint.quaternion.identity().slerp(lower.quaternion,.5)
      // Cover the inside of a bent joint gradually, without a one-frame pop.
      joint.scale.y=Math.min(1,Math.max(.001,Math.abs(lower.rotation.x)*1.75))
    })
  }
  // Cache release and catch in world space. While airborne the sprite does
  // not inherit any subsequent movement of the hand, chest or pelvis.
  const center=vector(0,3,0)
  const [outgoing,incoming]=tossEndpoints.map(p=>{
    rig(p)
    const hand=limbs[0].end
    const q=hand.getWorldQuaternion(new T.Quaternion()).multiply(bladeRest)
    const pos=hand.getWorldPosition(vector()).add(center.clone().applyQuaternion(q))
    return {q,pos}
  })
  const axis=vector(1,0,0).applyAxisAngle(vector(0,1,0),tossEndpoints[0].yaw*rad)
  const propRest=new T.Quaternion().setFromEuler(new T.Euler(0,Math.PI/2,Math.PI/2+6*rad,'YXZ'))
  return {
    root,head,limbs,
    pose(p) {
      rig(p)
      bat.visible=p.item==='bat'
      blade.visible=p.item==='blade'
      guard.visible=p.item==='guard'
      if(guard.visible){
        guard.quaternion.copy(limbs[0].upper.quaternion)
          .multiply(limbs[0].lower.quaternion).invert().multiply(propRest)
      }
      if(bat.visible) {
        bat.rotation.set(Math.PI,0,0)
        bat.rotateZ(p.wrist*rad)
      }
      if(blade.visible) {
        const socket=limbs[0].end
        if(p.air>0&&p.air<1){
          if(blade.parent!==flight)flight.add(blade)
          const u=p.air
          const q=outgoing.q.clone().slerp(incoming.q,u).premultiply(
            new T.Quaternion().setFromAxisAngle(axis,-2*Math.PI*u))
          blade.position.copy(outgoing.pos).lerp(incoming.pos,u)
            .sub(center.clone().applyQuaternion(q))
          blade.position.y+=u*(1-u)*48
          const inv=root.quaternion.clone().invert()
          blade.position.sub(root.position).applyQuaternion(inv)
          blade.quaternion.copy(inv).multiply(q)
        } else {
          if(blade.parent!==socket)socket.add(blade)
          blade.position.set(0,0,0)
          blade.quaternion.copy(bladeRest)
        }
      }
    },
    dispose() {
      for(const geo of geos) geo.dispose()
      map.dispose()
      base.dispose()
      layer.dispose()
      root.removeFromParent()
    }
  }
}

// Grip center in sprite pixels, rotation into the hand, pixel size and
// thickness in model units. Thickness is independent of texture resolution.
const grips=[
  [15.5,26,5,.54,1.5],       // bat, barrel up
  [3.5,15.5,90,.297,.56],    // knife, point right
  [24,19.5,-62,.36,1.2]      // revolver, muzzle left
]
export function pixelProp(img,index) {
  const [cx,cy,rz,unit,depth]=grips[index]
  const {width,height}=img
  const ctx=canvas(width,height).getContext('2d')
  ctx.drawImage(img,0,0)
  const pixels=ctx.getImageData(0,0,width,height).data
  const pieces=new T.InstancedMesh(new T.BoxGeometry(1,1,depth/unit),new T.MeshStandardMaterial({roughness:.75}),width*height)
  let count=0
  for(let i=0;i<width*height;i++) {
    const [r,g,b,a]=pixels.slice(i*4,i*4+4)
    if(a<64)continue
    pieces.setColorAt(count,new T.Color().setRGB(r/255,g/255,b/255,T.SRGBColorSpace))
    pieces.setMatrixAt(count++,new T.Matrix4().makeTranslation(i%width+.5-cx,cy-Math.floor(i/width)-.5,0))
  }
  pieces.count=count
  pieces.castShadow=pieces.receiveShadow=true
  pieces.rotation.z=rz*rad
  pieces.scale.setScalar(unit)
  const holder=new T.Group()
  holder.add(pieces)
  return holder
}

const vector=(...v)=>new T.Vector3(...v)
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x))

function armPose({upper,lower},pose) {
  if(pose.length===4){
    // Swing, outward angle, elbow flexion and shoulder yaw. No axial
    // forearm turn: the elbow is a single hinge, including in close-ups.
    const [swing,spread,bend,yaw]=pose
    upper.rotation.set(-swing*rad,yaw*rad,spread*rad,'YZX')
    lower.rotation.set(-bend*rad,0,0)
    return
  }
  // Two-bone solution for constrained gestures, in the ribcage frame.
  const reach=vector(...pose.slice(0,3)).sub(upper.position)
  const d=clamp(reach.length(),3.65,9.04)
  reach.normalize()
  const pole=vector(...pose.slice(3))
  pole.addScaledVector(reach,-pole.dot(reach)).normalize()
  const cosA=(4.5**2+d*d-4.55**2)/(9*d)
  const axis=reach.clone().cross(pole).normalize()
  const up=reach.clone().multiplyScalar(-cosA).addScaledVector(pole,-Math.sqrt(1-cosA*cosA))
  upper.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(axis,up,axis.clone().cross(up)))
  lower.rotation.set(-Math.acos(clamp((d*d-4.5**2-4.55**2)/(9*4.55),-1,1)),0,0)
}

function legPose({upper,lower,end},[out,down,front,pitch=0,heading=0,roll=0]) {
  // Solve the knee in the leg's sagittal plane; the shin can only fold back.
  const swivel=heading*rad*.6
  const lateral=out*Math.cos(swivel)-front*Math.sin(swivel)
  front=front*Math.cos(swivel)+out*Math.sin(swivel)
  const drop=Math.hypot(down,lateral)
  const length=clamp(Math.hypot(front,drop),4.4,9.999)
  const knee=Math.acos(clamp((length*length-52)/48,-1,1))
  const hip=-Math.atan2(front,drop)-Math.atan2(4*Math.sin(knee),6+4*Math.cos(knee))
  upper.rotation.set(hip,swivel,Math.atan2(lateral,down),'YZX')
  lower.rotation.set(knee,0,0)
  end.quaternion.copy(upper.quaternion).multiply(lower.quaternion).invert()
  if(roll)end.rotateZ(roll*rad)
  end.rotateY(heading*rad)
  end.rotateX(pitch*rad)
}
