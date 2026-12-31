import { dailyCorner, practiceCorner } from './daily.js'

self.onmessage=({data})=>self.postMessage(
  typeof data==='number'?dailyCorner(data):practiceCorner(data,data.seed))
