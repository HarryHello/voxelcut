import {Zip,ZipPassThrough} from 'fflate'
import {progress} from './motion.js'

function png(canvas) {
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('无法编码 PNG，请降低分辨率后重试。')),'image/png'))
}
function save(blob,name) {
  const link=document.createElement('a')
  link.href=URL.createObjectURL(blob)
  link.download=name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(()=>URL.revokeObjectURL(link.href),60000)
}

export async function download({clip,seconds,fps,height,single,draw,signal,report}) {
  const count=Math.round(clip.times[2]*fps)
  const base='VoxelCut_'+clip.id+(clip.tripod?'_raw_':'_')+height+'p'
  const frame=async time=>png(draw(progress(clip,time),height*16/9,height))
  if(single){
    const blob=await frame(seconds)
    signal.throwIfAborted()
    save(blob,base+'_'+Math.round(seconds*1000)+'ms.png')
    return
  }
  // PNG already uses deflate. Store it directly and keep compressed chunks
  // only. No screen capture or real-time playback is involved.
  const parts=[]
  const zip=new Zip((error,data)=>{
    if(error)throw error
    parts.push(data)
  })
  try{
    for(let i=0;i<count;i++){
      signal.throwIfAborted()
      const bytes=await (await frame(i/fps)).arrayBuffer()
      signal.throwIfAborted()
      const file=new ZipPassThrough(clip.id+'_'+String(i).padStart(4,'0')+'.png')
      zip.add(file)
      file.push(new Uint8Array(bytes),true)
      report(i+1,count)
    }
    zip.end()
    save(new Blob(parts,{type:'application/zip'}),base+'_'+fps+'fps.zip')
  }finally{
    zip.terminate()
  }
}
