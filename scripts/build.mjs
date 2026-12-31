import {copyFile, mkdir, readdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'

// Keep paths relative so the same folder works at / or under a game portal.
const source=new URL('../src/',import.meta.url)
const output=new URL('../dist/one-corner/',import.meta.url)
const files=(await readdir(source)).filter(file=>
  file==='index.html' || file==='style.css' ||
  (file.endsWith('.js') && !['main.js','server.js'].includes(file)))
await mkdir(output,{recursive:true})
for(const file of files) await copyFile(new URL(file,source),new URL(file,output))
console.log('One Corner built in '+fileURLToPath(output))
