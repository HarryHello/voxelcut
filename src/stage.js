import * as T from 'three'
import { character,pixelProp } from './model.js'
import { sample } from './motion.js'
import { smooth } from './pose.js'
import { loadImage } from './skin.js'
import bat from '../assets/bat.png'
import knife from '../assets/knife.png'
import revolver from '../assets/revolver.png'

const rad=Math.PI/180
const vec=(...args)=>new T.Vector3(...args)

export async function stage(canvas) {
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true})
  renderer.setClearColor(0,0)
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,16/9,.5,8400)
  const lights=new T.Group()
  scene.add(lights)
  lights.add(new T.HemisphereLight(0xfff8f6,0xc8cee8,1.85))
  function sun(x,y,z,color,power) {
    const light=new T.DirectionalLight(color,power)
    light.position.set(x,y,z)
    lights.add(light,light.target)
    return light
  }
  const key=sun(-26,45,36,0xfff4e7,2.36)
  key.castShadow=true
  key.shadow.mapSize.set(1024,1024)
  Object.assign(key.shadow.camera,{left:-28,right:28,bottom:-28,top:28,near:10,far:110})
  key.shadow.normalBias=.065
  key.shadow.bias=-.00025
  sun(24,12,-26,0xfaf6ff,2.2)
  sun(-21,10,-31,0xffefe0,1.35)
  const wall=brickWall()
  scene.add(wall)
  const props=(await Promise.all([bat,knife,revolver].map(loadImage))).map(pixelProp)
  let actor,thinArms=false
  function setSkin(skin,slim) {
    actor?.dispose()
    thinArms=slim
    actor=character(skin,slim,props)
    scene.add(actor.root)
  }
  function size(w,h) {
    if(w!==canvas.width||h!==canvas.height)renderer.setSize(w,h,false)
    camera.clearViewOffset()
    camera.aspect=w/h
  }
  function aim(target,azimuth,elevation,span,pan,roll,fov) {
    const a=azimuth*rad, e=elevation*rad
    camera.fov=fov
    const distance=span*.5/Math.tan(fov*rad*.5)
    const center=target.clone().addScaledVector(vec(Math.cos(a),0,-Math.sin(a)),pan)
    camera.position.set(Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e))
      .multiplyScalar(distance).add(center)
    camera.lookAt(center)
    camera.rotateZ(roll*rad)
    camera.updateProjectionMatrix()
  }
  function render(clip,t,w,h,mode='frame') {
    size(w,h)
    const p=sample(clip,t,thinArms)
    actor.pose(p)
    wall.visible=clip.id==='bat'
    lights.position.copy(actor.root.position).y+=4
    if(clip.tripod){
      const [height,up,x,z,lens=12]=clip.tripod
      // Only the sprint needs a straight, constant-speed rail to keep
      // full-size strides visible. It has no zoom or edit-time inputs.
      const [vx,vz]=clip.rail||[0,0]
      const dt=t-clip.duration/2
      aim(vec(x+vx*dt,up,z+vz*dt),0,2,height,0,0,lens)
      // Static performances only need a short pan at the two boundaries.
      if(clip.id==='bat'||clip.id==='blade'){
        camera.rotateY(-.94*(1-smooth(t,.067,clip.id==='bat'?.76:.39)))
      }
      if(['bat','blade','cartwheel'].includes(clip.id)){
        camera.rotateY(-.95*smooth(t,clip.duration-.59,clip.duration-.07))
      }
      renderer.render(scene,camera)
      return
    }
    if(clip.id==='bat'){
      const [x,y,z,yaw,pitch,roll,fov,shift]=p.view
      camera.position.set(x,y,z)
      camera.rotation.set(pitch*rad,(mode==='thumb'?0:yaw)*rad,roll*rad,'YXZ')
      camera.fov=fov
      if(mode!=='thumb')camera.setViewOffset(w,h,shift*w,0,w,h)
      camera.updateProjectionMatrix()
      renderer.render(scene,camera)
      return
    }
    const [span,y,anchor,az=0,el=0,fov=24,spin=0]=p.view
    const thumb=mode==='thumb'
    const focus=['blade','leap'].includes(clip.id)
    const center=vec(focus||thumb?p.at[0]:0,y,['drop','cartwheel'].includes(clip.id)?0:p.at[2])
    // Lens shift composes the title area without changing the actor's
    // apparent facing direction or moving the feet to fit each frame.
    aim(center,az,el,span,0,0,fov)
    const pos=thumb?(clip.id==='guard'?.59:.5):anchor
    camera.setViewOffset(w,h,(.5-pos)*w,0,w,h)
    if(spin)camera.rotateY(-spin*rad)
    renderer.render(scene,camera)
  }
  function portrait(w) {
    size(w,w)
    actor.pose({at:[0,0,0],yaw:0,chest:[0],look:[0],arms:[[0,0,0,0],[0,0,0,0]],legs:[[0,9,0],[0,9,0]]})
    const siblings=actor.head.parent.children.filter(s=>s!==actor.head)
    const legs=actor.root.children.filter(s=>s!==actor.head.parent)
    for(const obj of [...siblings,...legs])obj.visible=false
    lights.position.set(0,15,0)
    wall.visible=false
    aim(vec(0,16,0),-32,18,14.8,0,0,22)
    renderer.render(scene,camera)
    for(const obj of [...siblings,...legs])obj.visible=true
  }
  return {render,setSkin,portrait}
}

// The back of the thin partition touches the leaning figure. The bottom
// of the first row is at the same world height as the soles (y = 0).
function brickWall(){
  const wall=new T.Group()
  const colors=[0x85878c,0x87898e,0x818487,0x808389,0x85868a]
  const tile=new T.BoxGeometry(11.94,7.94,1.04)
  const blocks=new T.InstancedMesh(tile,new T.MeshStandardMaterial({roughness:1}),48)
  for(let i=0;i<48;i++){
    const x=i%8,y=Math.floor(i/8)
    blocks.setColorAt(i,new T.Color(colors[(x*7+y*13+x*y)%5]))
    blocks.setMatrixAt(i,new T.Matrix4().makeTranslation(-6-12*x,4+8*y,.52))
  }
  const backing=new T.Mesh(new T.BoxGeometry(96,48,.96),new T.MeshStandardMaterial({color:0x656870}))
  backing.position.set(-48,24,.52)
  wall.add(blocks,backing)
  wall.position.set(-3.66,0,5.66)
  return wall
}
