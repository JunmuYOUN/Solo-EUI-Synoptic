// Decorative heliographic grid. No observational pixels are embedded.
const ctx = document.getElementById("sun").getContext("2d");
ctx.translate(646, 335);
const circle = Math.PI * 2;
const radius = 290;
function ring(r, color) {
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, circle);
  ctx.strokeStyle = color;
  ctx.stroke();
}
const glow = ctx.createRadialGradient(0, 0, 280, 0, 0, 510);
glow.addColorStop(0, "#ec782c50");
glow.addColorStop(1, "#ec782c00");
ctx.fillStyle = glow;
ctx.fillRect(-540, -530, 1080, 1060);
ctx.lineWidth = 1.3;
ring(325, "#f8be7940");
ctx.setLineDash([4, 10]);
ring(373, "#ffc67b70");
ctx.setLineDash([]);
ring(411, "#ffc67b28");
const disc = ctx.createRadialGradient(-90, -80, 12, 0, 0, radius);
disc.addColorStop(0, "#ffae38");
disc.addColorStop(.74, "#f68529");
disc.addColorStop(.96, "#fb9a2c");
disc.addColorStop(1, "#ffce66");
ctx.fillStyle = disc;
ring(radius, "#ffe994");
ctx.fill();
ctx.rotate(-.27);
ctx.strokeStyle = "#fff1bd7a";
const tilt = .27;
function grid(lon, lat) {
  const x = Math.cos(lat) * Math.sin(lon);
  const y = Math.sin(lat);
  const z = Math.cos(lat) * Math.cos(lon);
  if (y * Math.sin(tilt) + z * Math.cos(tilt) < 0) return false;
  const py = z * Math.sin(tilt) - y * Math.cos(tilt);
  return [x * radius, py * radius];
}
function curve(coords) {
  ctx.beginPath();
  let drawing = false;
  for (let i = 0; i <= 480; i++) {
    const point = grid(...coords(i / 480));
    if (point) {
      if (drawing) ctx.lineTo(...point);
      else ctx.moveTo(...point);
    }
    drawing = Boolean(point);
  }
  ctx.stroke();
}
for (let i = 0; i < 24; i++) curve(t => [i * circle / 24, (t - .5) * Math.PI]);
for (let i = -5; i <= 5; i++) curve(t => [t * circle, i * circle / 24]);
ctx.lineWidth = 2;
ctx.beginPath();
ctx.ellipse(0, 0, 566, 125, -.07, -.21, Math.PI + .04);
ctx.strokeStyle = "#fff0c3af";
ctx.stroke();
ctx.beginPath();
ctx.arc(-470, 108, 9, 0, circle);
ctx.fillStyle = "#fff4cf";
ctx.fill();
