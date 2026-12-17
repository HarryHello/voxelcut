import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {unzipSync} from 'fflate'
import {openBrowser} from './browser.mjs'
import {clips,progress,sample} from '../src/motion.js'
import {atlasBox} from '../src/model.js'

for (const c of clips) {
  for(const fps of [24,30,60]) {
    for(let i=0;i<c.times[2]*fps;i++) {
      const pose=sample(c,progress(c,i/fps))
      for(const [channel,value] of Object.entries(pose)){
        if(channel==='item'){
          assert.ok(['bat','blade','guard'].includes(value))
          continue
        }
        if(value!==undefined) assert.ok([value].flat(Infinity).every(Number.isFinite))
      }
    }
  }
}
for(const size of [3,4]){
  for(const [u,v] of [[40,16],[40,32],[32,48],[48,48]]){
    const upper=atlasBox(size,12,4,u,v,0,'upper').attributes.uv
    const lower=atlasBox(size,12,4,u,v,0,'lower').attributes.uv
    assert.equal(upper.getX(16)*64,u+4)
    assert.equal(upper.getX(17)*64,u+4+size)
    assert.equal(upper.getY(18),lower.getY(16))
    assert.equal(lower.getY(18)*64,64-v-16)
  }
}
const {browser,page}=await openBrowser()
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.setDefaultTimeout(10000)
const click=selector=>page.locator(selector).click()
const digest=()=>page.locator('#view').evaluate(c=>c.toDataURL().split(',')[1])
const save=async()=>{
  const d=page.waitForEvent('download',{timeout:150000})
  await click('#start')
  const file=await d
  const path='checks/'+file.suggestedFilename()
  await file.saveAs(path)
  console.log(path)
  return readFile(path)
}
const samePixels=async(a,b)=>{
  const changes=await page.evaluate(async data=>{
    const arrays=await Promise.all(data.map(async s=>{
      const img=new Image()
      img.src='data:image/png;base64,'+s
      await img.decode()
      const c=document.createElement('canvas')
      c.width=img.width
      c.height=img.height
      const ctx=c.getContext('2d')
      ctx.drawImage(img,0,0)
      return ctx.getImageData(0,0,c.width,c.height).data
    }))
    return arrays[0].reduce((n,v,i)=>n+(v!==arrays[1][i]?1:0),0)
  },[a,b])
  assert.equal(changes,0,'decoded PNG channel differences')
}
const verify=async bytes=>page.evaluate(async data=>{
  const img=new Image()
  img.src='data:image/png;base64,'+data
  await img.decode()
  const canvas=document.createElement('canvas')
  canvas.width=img.width
  canvas.height=img.height
  const ctx=canvas.getContext('2d')
  ctx.drawImage(img,0,0)
  const pixels=ctx.getImageData(0,0,img.width,img.height).data
  let clear=0,solid=0,partial=0
  for(let j=3;j<pixels.length;j+=4){
    if(!pixels[j])clear++
    else if(pixels[j]===255)solid++
    else partial++
  }
  return {clear,solid,partial}
},Buffer.from(bytes).toString('base64'))
await mkdir('checks',{recursive:true})
try{
  await page.goto(pathToFileURL(resolve('index.html')).href)
  await page.waitForSelector('#loading',{state:'hidden'})
  assert.equal(clips.length,7)
  assert.equal(await page.locator('.card').count(),clips.length)
  assert.equal(await page.textContent('#lastShortcut'),String(clips.length))
  assert.equal(await page.textContent('#duration'),'00:07.50')
  const fixed=await digest()
  await click('#filmMode')
  assert.equal(await page.textContent('#duration'),'00:09.90')
  const hero=await digest()
  assert.notEqual(fixed,hero)
  await click('#rawMode')
  assert.equal(await digest(),fixed)
  await click('#filmMode')
  await click('[data-arm=slim]')
  assert.notEqual(await digest(),hero)
  await click('[data-arm=wide]')
  assert.equal(await digest(),hero)
  assert.equal(await page.locator('#fx').count(),0)
  await click('button[data-bg=alpha]')
  assert.equal(await digest(),hero)
  await page.setInputFiles('#upload','assets/bat.png')
  await page.waitForSelector('#notice')
  assert.equal(await page.textContent('#filename'),'Ember.png')
  for(const height of [32,64,128]){
    const data=await page.evaluate(h=>{
      const c=document.createElement('canvas')
      c.width=h===32?64:h;c.height=h
      const ctx=c.getContext('2d')
      ctx.scale(c.width/64,c.width/64)
      ctx.fillStyle='#50ee92'
      ctx.fillRect(0,0,32,16);ctx.fillRect(0,16,64,16)
      ctx.fillRect(16,48,32,16)
      ctx.fillStyle='#fa1031'
      ctx.fillRect(40,8,8,6)
      return c.toDataURL().split(',')[1]
    },height)
    await page.setInputFiles('#upload',{name:'test'+height+'.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')})
    await page.waitForFunction(h=>document.querySelector('#filename').textContent==='test'+h+'.png',height)
    assert.notEqual(await digest(),hero)
  }
  await click('#restore')
  assert.equal(await digest(),hero)
  for(const [index,c] of clips.entries()){
    await page.locator('.card').nth(index).click()
    await page.keyboard.press('Home')
    assert.equal(await page.textContent('#sceneName'),c.name)
    assert.equal(await page.textContent('#elapsed'),'00:00.00')
    await page.keyboard.press('ArrowRight')
    assert.equal(await page.textContent('#elapsed'),'00:00.03')
    await page.keyboard.press('End')
    assert.equal(await page.textContent('#elapsed'),await page.textContent('#duration'))
  }
  await page.keyboard.press('1')
  await page.keyboard.press('Home')
  await click('#export')
  await click('#start')
  await click('#cancel')
  await page.waitForSelector('#output',{state:'hidden'})
  await page.setViewportSize({width:390,height:844})
  const hud=await page.locator('.hud').boundingBox()
  const stage=await page.locator('#stage').boundingBox()
  assert.ok(hud.y+hud.height<=stage.y,'Mobile controls must leave the frame unobstructed')
  await page.setViewportSize({width:1440,height:900})
  await page.addStyleTag({content:'#stage{width:960px!important}'})
  await page.waitForFunction(()=>document.querySelector('#view').width===960)
  await click('button[data-bg=light]')
  await page.selectOption('#speed','2')
  const rect=await page.locator('#timeline').boundingBox()
  await page.mouse.click(rect.x+rect.width/2,rect.y+9)
  assert.equal(await page.textContent('#elapsed'),'00:04.95')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowRight')
  const mid=await digest()
  await click('#export')
  await page.selectOption('#resolution','540')
  await page.selectOption('#format','single')
  const single=await save()
  await samePixels(single.toString('base64'),mid)
  await click('#export')
  await page.selectOption('#format','all')
  const full=process.argv.includes('--full')
  if(full)await page.selectOption('#resolution','1080')
  const files=unzipSync(await save())
  assert.equal(Object.keys(files).length,297)
  for(let i=0;i<297;i++){
    const frame=files['guard_'+String(i).padStart(4,'0')+'.png']
    const header=new DataView(frame.buffer,frame.byteOffset)
    assert.equal(header.getUint32(16),full?1920:960)
    assert.equal(header.getUint32(20),full?1080:540)
    assert.equal(header.getUint8(25),6)
    if(i%30===0&&i>=30&&i<=210){
      const {clear,solid,partial}=await verify(frame)
      assert(clear>50000&&solid>4000&&partial>20)
      console.log(i,{clear,solid,partial})
    }
  }
  if(!full)await samePixels(Buffer.from(files['guard_0149.png']).toString('base64'),mid)
  await writeFile('checks/frame.png',files['guard_0149.png'])
  assert.equal(await digest(),mid)
  await click('#rawMode')
  await page.keyboard.press('3')
  await page.keyboard.press('Home')
  const track=await page.locator('#timeline').boundingBox()
  await page.mouse.click(track.x+track.width*.70,track.y+8)
  const folded=await digest()
  await click('#filmMode')
  assert.notEqual(await digest(),folded)
  await click('#rawMode')
  assert.equal(await digest(),folded)
  await click('#export')
  await page.selectOption('#format','single')
  await page.selectOption('#resolution','540')
  const raw=await save()
  await samePixels(raw.toString('base64'),folded)
  const gridOffset=()=>page.locator('.grid-floor').evaluate(el=>parseFloat(el.style.getPropertyValue('--travel'))||0)
  for(const [key,rawDuration,filmDuration] of [['6','00:03.40','00:05.80'],['7','00:05.70','00:08.40']]){
    await page.keyboard.press(key)
    await page.keyboard.press('Home')
    assert.equal(await page.textContent('#duration'),rawDuration)
    assert.equal(await page.textContent('#sceneName'),clips[Number(key)-1].name)
    assert.equal(await page.textContent('#space'),key==='6'?'匀速跟拍':'进出摇镜')
    await page.mouse.click(track.x+track.width*.49,track.y+8)
    const offset=await gridOffset()
    assert.ok(key==='6'?offset<0:offset===0)
    const rawFrame=await digest()
    await click('#filmMode')
    assert.equal(await gridOffset(),0)
    assert.equal(await page.textContent('#duration'),filmDuration)
    const frame=await digest()
    assert.notEqual(frame,rawFrame)
    await click('#export')
    const exported=await save()
    await samePixels(exported.toString('base64'),frame)
    await click('#rawMode')
    assert.ok(Math.abs(await gridOffset()-offset)<.001)
    assert.equal(await digest(),rawFrame)
  }
  assert.deepEqual(errors,[])
  console.log('All tests passed')
} finally {await browser.close()}
