// Bundle the small, fixed module graph into one portable page with no runtime imports.
import { readFileSync, writeFileSync } from 'node:fs'
const file = name => new URL(name, import.meta.url)
const read = name => readFileSync(file(name), 'utf8')
function bundle(name, namespace, imports='') {
  const src = read(name+'.js')
  const names = [...src.matchAll(/^export (?:function|const) (\w+)/gm)].map(m=>m[1])
  if(name==='sim') names.push('OVERHEAD','OWNER_RATE')
  const code = src.replace(/^export /gm,'').replace(/^import .*$/gm,'')
  return `const ${namespace}=(()=>{\n${imports}\n${code}\nreturn {${names.join(',')}}\n})();\n`
}
const script = bundle('plan','P') + bundle('site','M') + bundle('night','N') + bundle('sim','S') + bundle('icons','I') +
  bundle('art','A','const {layout,colors,guest,targetRoom,room,jobFloor,plots,stairs,availablePlots,publicClean}=S') +
  bundle('editor','E','const {drawMap,itemURL,accessSigns}=A') +
  'const {draw,faceURL,spiritURL}=A,{icon}=I,{openStudio}=E;' + read('main.js').replace(/^import .*$/gm,'')
const html = read('index.html')
  .replace('<link rel="stylesheet" href="./style.css">',()=>'<style>'+read('style.css')+'</style>')
  .replace(/  <script type="module".*?<\/script>/,'')
  .replace('</body>',()=>'<script>\n"use strict";\n'+script+'\n</script></body>')
writeFileSync(file('play.html'), html)
