// Ember, an original Java skin. Coordinates are in texels of the 64 × 64 atlas.
const palette = {
  k:'14131f', d:'252535', b:'35354b', h:'50536a', g:'747993', i:'9fa7b9',
  r:'b54521', t:'e95816', o:'ff7d19', y:'ffad39', a:'ffd36a',
  s:'ffbd8f', p:'ffdbb2', c:'dc835d', w:'fff7ea', l:'e4e1dc', e:'752f1f'
}
export function canvas(w,h=w) {
  const c=document.createElement('canvas')
  c.width=w
  c.height=h
  return c
}
export function ember() {
  const skin=canvas(64)
  const ctx=skin.getContext('2d')
  function fill(x,y,w,h,key){
    ctx.fillStyle='#'+palette[key]
    ctx.fillRect(x,y,w,h)
  }
  function draw(x,y,art,flip=false) {
    art.split(' ').forEach((row,j)=>[...row].forEach((key,i)=>{
      if(key!=='.') fill(x+(flip?row.length-1-i:i),y+j,1,1,key)
    }))
  }
  fill(0,8,32,8,'d')
  fill(8,0,16,8,'k')
  for (let x of [0,16,24]) draw(x,8,'dbdbbbdd bbdhbbdb dhbbbbdd bdbdddkd ddkkdkdk kdkdkdkk dkkdkkkd kdkdkkdk')
  draw(8,8,'bdbbbddd ddbdbbbd kkddkdkk dckscckd swkppkws pwyppywp pppppppp ssppppss')
  draw(8,0,'bbbdhbbd dhbbdbdd dbdbhbbd dbdhbbdd bdbhbbbb dbbbhbdb dbbdhbbb bdbddbbb')
  draw(40,8,'dbbbhbbd bhbbbdbb bdbddd.b dk.d...d k....... ........ ........ ........')
  draw(40,0,'..dbbd.. ...bb... ........ kkkkkkkk hhhhhhhh kkkkkkkk .bb..d.. bb..bb.d')
  for(let x of [32,48]) draw(x,8,'...dhk.. .b.dhk.. ..ktttk. .koyyyok .tykkkot .tokwkot .ktotok. ..krkk..',x===48)
  draw(56,8,'.....d.. .d.bbb.d bb..dbbd ddd..d.. .k..d..d k..kk... .k.....k .....k..')
  fill(16,20,24,12,'o')
  fill(20,16,16,4,'t')
  draw(20,20,'rtkkkktr otddddto oydkkdyo ooydkyoo ooodkooo tootkoot otodkoto oootttoo ottyytoo tttttttt dddddddd kkkkdkhk')
  draw(20,36,'to....ot oyo..oyo .wyooyw. .w....w. .w....w. .b....w. ......b. ..d..d.. .ddbbdd. .dkddkd. ........ .......h')
  draw(32,20,'ooottooo tootttot rttttttr ottootto oooooooo ookkkkoo ookwwkoo ookkkkoo tttttttt trttrtrt dddddddd kkdkdkkk')
  draw(32,36,'oooooooo yoyooooy ooyyyyoo tooyyoot .tttttt. ..rrrr..')
  for(let x of [16,28]) draw(x,20,'tttt trrt rrrr rrrr rrtt trtt ttoo ttoo rtoo rrtt dkdd kkkk')
  for(let left of [false,true]) {
    const ax=left?32:40, ay=left?48:16, ox=left?48:40, oy=left?48:32
    fill(ax+4,ay,4,4,'o')
    draw(ax+8,ay,'kkdk dbbd dbbk dkdk',left)
    fill(ax,ay+4,16,12,'t')
    for(let i=0;i<4;i++) {
      draw(ax+4*i,ay+4,'oyoo oooo ooot ttto toot kkkk oooo ttoo dddd kkkk spps cccc',left)
      draw(ox+4*i,oy+4,'..y. .... .... .... .... .... ..o. .to. dbdd kkkk .... dbdk',left)
    }
    draw(ox+(left?8:0),oy+4,left?'.... .tt. llll wwww .rr. dddd':'.... dkkd kwwk kkwk dkkd ....')
    const lx=left?16:0, ly=left?48:16, ex=0, ey=left?48:32
    fill(lx+4,ly,4,4,'d')
    fill(lx+8,ly,4,4,'k')
    fill(lx,ly+4,16,12,'k')
    for(let i=0;i<4;i++){
      draw(lx+4*i,ly+4,'dddd dbdd dddb dddd kddk ddkk bkdd dddd kkkk ooto lwww kkdk',left)
      draw(ex+4*i,ey+4,'.... .... .... .... .... .... .... .... .kk. ..to llww ....',left)
    }
    draw(ex+4,ey+4,left?'.... ..kk hhhh kkkk .... ..dd .... .... .to. .ww. wwww ....':'.... .... .... .... .... .b.. .kkk .... .to. .ww. wwww ....')
    draw(ex+(left?8:0),ey+4,'.... dbbb khhk ddtd dkdk kkkd .... .... kkkk tlyt wwww ....',left)
  }
  return skin
}

export async function loadImage(src) {
  const img=new Image()
  img.src=src
  await img.decode()
  return img
}

export function normalizeSkin(image) {
  const width=image.width, height=image.height, scale=width/64
  const legacy=height*2===width
  if(!Number.isInteger(scale)||scale<1||scale>16||(!legacy && height!==width))
    throw Error('请使用 64×64、64×32 或等比例高清版 Java 皮肤（最大宽度 1024）。')
  const out=canvas(width)
  const ctx=out.getContext('2d',{willReadFrequently:true})
  ctx.drawImage(image,0,0)
  // Older files use one texture for both sides. Mirror the individual faces,
  // exchanging the inner and outer side panels, not the entire UV strip.
  if(legacy) {
    const hat=ctx.getImageData(width/2,0,width/2,16*scale).data
    if(!hat.some((v,i)=>i%4===3 && v<128)) ctx.clearRect(width/2,0,width/2,16*scale)
    ctx.save()
    ctx.scale(-scale,scale)
    for(const [sx,dx] of [[0,16],[40,32]]) {
      for(const [from,to,y,h] of [[4,4,0,4],[8,8,0,4],[0,8,4,12],[4,4,4,12],[8,0,4,12],[12,12,4,12]]) {
        ctx.drawImage(image,(sx+from)*scale,(16+y)*scale,4*scale,h*scale,-dx-to-4,48+y,4,h)
      }
    }
    ctx.restore()
  }
  // Java treats the base regions as opaque, even when part of the PNG is clear.
  for(const [x,y,w,h] of [[0,0,32,16],[0,16,64,16],[16,48,32,16]]) {
    const pixels=ctx.getImageData(x*scale,y*scale,w*scale,h*scale)
    for(let i=3;i<pixels.data.length;i+=4) pixels.data[i]=255
    ctx.putImageData(pixels,x*scale,y*scale)
  }
  return out
}
