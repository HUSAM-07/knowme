// knowme's starter set, drawn on the 24 grid. Each icon names the region that takes the halftone
// (body), its outlines (stroke) and any solid marks (fill). Run:
//   node ../dither.mjs knowme.mjs --sheet /tmp/sheet.html
export default ({ circle, rect, line }) => {
  const card = rect(2.75, 5.75, 18.5, 12.5, 2.5)
  const wallet = rect(3, 7, 18, 13, 2.75)
  const finder = (x, y) => rect(x, y, 6.5, 6.5, 1.75)
  const view = rect(7.25, 7.25, 9.5, 9.5, 2)
  const share = 'M8.5 9.5H7.5Q4.75 9.5 4.75 12.25V18Q4.75 20.75 7.5 20.75H16.5Q19.25 20.75 19.25 18V12.25Q19.25 9.5 16.5 9.5H15.5'
  const phone = rect(6.25, 2.75, 11.5, 18.5, 3)
  const mail = rect(2.75, 5.25, 18.5, 13.5, 2.75)
  const shoulders = 'M4.75 20.25Q5.5 14.75 12 14.75Q18.5 14.75 19.25 20.25Z'
  const pencil = 'M15.4 4.35Q16.75 3 18.1 4.35L19.65 5.9Q21 7.25 19.65 8.6L9.25 19L4.25 19.75L5 14.75Z'
  const eye = 'M2.75 12Q7 5.25 12 5.25Q17 5.25 21.25 12Q17 18.75 12 18.75Q7 18.75 2.75 12Z'
  const week = rect(3.25, 4.75, 17.5, 16, 2.75)
  const bars = [rect(3, 12.5, 5, 8, 1.5), rect(9.5, 8, 5, 12.5, 1.5), rect(16, 3.5, 5, 17, 1.5)]

  return [
    { name: 'card', body: card, stroke: [card, line([12.75, 10.25], [17.75, 10.25]), line([12.75, 13.75], [16, 13.75])], fill: circle(8, 12, 2) },
    { name: 'wallet', body: wallet, stroke: [wallet, 'M5.75 7L15.6 4.05Q17.6 3.45 17.9 5.5L18.15 7', 'M21 11.25H17.25Q15 11.25 15 13.5Q15 15.75 17.25 15.75H21'], fill: circle(17.4, 13.5, 0.95) },
    { name: 'qr', body: [finder(3.75, 3.75), finder(13.75, 3.75), finder(3.75, 13.75)], stroke: [finder(3.75, 3.75), finder(13.75, 3.75), finder(3.75, 13.75)], fill: [rect(13.75, 13.75, 2.5, 2.5, 0.6), rect(17.75, 17.75, 2.5, 2.5, 0.6), rect(17.75, 13.75, 2.5, 2.5, 0.6), rect(13.75, 17.75, 2.5, 2.5, 0.6)] },
    { name: 'scan', body: view, stroke: [view, 'M3.75 8V6.5Q3.75 3.75 6.5 3.75H8', 'M16 3.75H17.5Q20.25 3.75 20.25 6.5V8', 'M20.25 16V17.5Q20.25 20.25 17.5 20.25H16', 'M8 20.25H6.5Q3.75 20.25 3.75 17.5V16', line([4.75, 12], [19.25, 12])], gap: 0.75 },
    { name: 'share', body: rect(4.75, 9.5, 14.5, 11.25, 2.75), stroke: [share, line([12, 14.25], [12, 3.5]), 'M8.75 6.5L12 3.25L15.25 6.5'] },
    { name: 'globe', body: circle(12, 12, 9.25), stroke: [circle(12, 12, 9.25), 'M12 2.75Q16.25 7.5 16.25 12Q16.25 16.5 12 21.25Q7.75 16.5 7.75 12Q7.75 7.5 12 2.75Z', line([2.75, 12], [21.25, 12])], gap: 0.75 },
    { name: 'phone', body: phone, stroke: [phone, line([10.5, 18.25], [13.5, 18.25])], fill: rect(10.25, 5, 3.5, 1.25, 0.625) },
    { name: 'mail', body: mail, stroke: [mail, 'M3.5 7.25L10.55 12.4Q12 13.45 13.45 12.4L20.5 7.25'] },
    { name: 'user', body: [circle(12, 8, 4), shoulders], stroke: [circle(12, 8, 4), shoulders] },
    { name: 'edit', body: pencil, stroke: [pencil, line([13.5, 6.25], [17.75, 10.5])], gap: 0.75 },
    { name: 'stats', body: bars, stroke: bars, gap: 0.5 },
    { name: 'views', body: eye, stroke: [eye, circle(12, 12, 3.25)], fill: circle(12, 12, 1.1), gap: 0.75 },
    { name: 'week', body: week, stroke: [week, line([3.25, 9.5], [20.75, 9.5]), line([8, 2.75], [8, 6.25]), line([16, 2.75], [16, 6.25])], fill: [rect(7, 13, 2.5, 2.5, 0.6), rect(10.75, 13, 2.5, 2.5, 0.6)] },
  ]
}
