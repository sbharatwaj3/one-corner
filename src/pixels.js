export const colors = ['#111729', '#50566b', '#fff3d6', '#51efa0', '#ffb638', '#ff514b', '#215052', '#689958']
export const [ink, tar, white, mint, gold, red, pine, grass] = colors.map((_, i) => i)

// Five bits per scanline, top to bottom.
const font = {
  A:[14,17,17,31,17,17,17], B:[30,17,17,30,17,17,30], C:[15,16,16,16,16,16,15],
  D:[30,17,17,17,17,17,30], E:[31,16,16,30,16,16,31], F:[31,16,16,30,16,16,16],
  G:[15,16,16,23,17,17,15], H:[17,17,17,31,17,17,17], I:[31,4,4,4,4,4,31],
  J:[7,2,2,2,2,18,12], K:[17,18,20,24,20,18,17], L:[16,16,16,16,16,16,31],
  M:[17,27,21,21,17,17,17], N:[17,25,25,21,19,19,17], O:[14,17,17,17,17,17,14],
  P:[30,17,17,30,16,16,16], Q:[14,17,17,17,21,18,13], R:[30,17,17,30,20,18,17],
  S:[15,16,16,14,1,1,30], T:[31,4,4,4,4,4,4], U:[17,17,17,17,17,17,14],
  V:[17,17,17,17,17,10,4], W:[17,17,17,21,21,21,10], X:[17,17,10,4,10,17,17],
  Y:[17,17,10,4,4,4,4], Z:[31,1,2,4,8,16,31],
  0:[14,17,19,21,25,17,14], 1:[4,12,4,4,4,4,14], 2:[30,1,1,14,16,16,31],
  3:[30,1,1,14,1,1,30], 4:[2,6,10,18,31,2,2], 5:[31,16,16,30,1,1,30],
  6:[14,16,16,30,17,17,14], 7:[31,1,2,4,8,8,8], 8:[14,17,17,14,17,17,14],
  9:[14,17,17,15,1,1,14], '?':[14,17,1,6,4,0,4], '!':[4,4,4,4,4,0,4],
  '.':[0,0,0,0,0,0,4], ':':[0,0,4,0,0,4,0], '/':[1,1,2,4,8,16,16],
  '-':[0,0,0,31,0,0,0], '+':[0,4,4,31,4,4,0], '°':[6,9,6,0,0,0,0],
  '*':[4,4,31,14,14,27,17], "'":[4,4,8,0,0,0,0], '#':[10,10,31,10,31,10,10], ',':[0,0,0,0,4,4,8]
}

export function surface(width, height) {
  const data = new Uint8Array(width * height)
  function pixel(x, y, c) {
    if (x >= 0 && y >= 0 && x < width && y < height) data[y * width + x] = c
  }
  function box(x, y, w, h, c) {
    const l = Math.max(0, x), r = Math.min(width, x + w)
    if (l >= r) return
    for (let j = Math.max(0, y); j < Math.min(height, y + h); j++) {
      data.fill(c, j * width + l, j * width + r)
    }
  }
  function line(x, y, x2, y2, c) {
    const n = Math.max(Math.abs(x - x2), Math.abs(y - y2), 1)
    for (let i = 0; i <= n; i++) {
      pixel(Math.round(x + (x2 - x) * i / n), Math.round(y + (y2 - y) * i / n), c)
    }
  }
  function text(str, x, y, c = white, scale = 1, italic = false) {
    for (const letter of String(str)) {
      font[letter]?.forEach((row, j) => {

        for (let i = 0; i < 5; i++) {
          if (!((row >> (4 - i)) & 1)) continue
          if (italic) {
            for (let k=0;k<scale;k++) {
              const lean = Math.floor(((7-j)*scale-k)/4)
              box(x+i*scale+lean, y+j*scale+k, scale+1, 1, c)
            }
          } else box(x + i * scale, y + j * scale, scale, scale, c)
        }
      })
      x += 6 * scale
    }
  }
  // A smaller page inside this one. It keeps its own coordinates, so a
  // menu laid out at 320 x 180 can sit anywhere on a larger screen.
  // bleed fills a box and carries it on to the screen edge on any side
  // where it already touches the edge of the page.
  function page(ox, oy, w, h) {
    function bleed(x, y, bw, bh, c) {
      const left=x<=0?-ox:x, top=y<=0?-oy:y
      box(left+ox, top+oy, (x+bw>=w?width-ox:x+bw)-left, (y+bh>=h?height-oy:y+bh)-top, c)
    }
    return { width:w, height:h, ox, oy, data, full, bleed,
      pixel:(x,y,c)=>pixel(x+ox,y+oy,c), box:(x,y,bw,bh,c)=>box(x+ox,y+oy,bw,bh,c),
      line:(x,y,x2,y2,c)=>line(x+ox,y+oy,x2+ox,y2+oy,c),
      text:(str,x,y,...rest)=>text(str,x+ox,y+oy,...rest) }
  }
  const full = { width, height, ox:0, oy:0, pixel, box, line, text, data, page, bleed:box }
  return full
}
