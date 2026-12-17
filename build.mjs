import { build } from 'esbuild'
import { readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'

async function bundle() {
  const {outputFiles:[script]} = await build({
    entryPoints:['src/main.js'], bundle:true, write:false, minify:true,
    target:'es2020', loader:{'.png':'dataurl'}, legalComments:'inline'
  })
  const template = await readFile('src/page.html','utf8')
  const css = await readFile('src/style.css','utf8')
  const licenses=await Promise.all(['three','lucide','fflate'].map(async name=>
    name+'\n'+await readFile('node_modules/'+name+'/LICENSE','utf8')))
  const html = template.replace('/*STYLE*/',()=>css)
    .replace('/*SCRIPT*/',()=>script.text.replace(/<\/script/gi,'<\\/script'))
  await writeFile('index.html',html+'\n<!--\n'+licenses.join('\n')+'\n-->\n')
  return html
}
await bundle()
if (process.argv.includes('--serve')) {
  createServer(async (req,res)=>{
    if (req.url !== '/') return res.writeHead(404).end()
    try {res.setHeader('content-type','text/html; charset=utf-8'); res.end(await bundle())}
    catch (e) {res.writeHead(500).end(String(e))}
  }).listen(5173,'127.0.0.1',()=>console.log('http://127.0.0.1:5173'))
}
