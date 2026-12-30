for (const file of ["src/records.js","src/navigation.js"]) console.log(file,require('node:fs').readFileSync(file,'utf8'))
