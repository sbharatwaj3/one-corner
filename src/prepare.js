import { dailyCorner } from './daily.js'

self.onmessage=event=>self.postMessage(dailyCorner(event.data))
