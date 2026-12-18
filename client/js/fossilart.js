// Small original field-guide illustrations. Draw only when the kit opens.
export function drawFossil(canvas, kind) {
  const c = canvas.getContext('2d');
  c.clearRect(0, 0, canvas.width, canvas.height);
  c.save();
  c.scale(canvas.width / 360, canvas.height / 360);

  const rock = c.createLinearGradient(0, 0, 360, 360);
  rock.addColorStop(0, '#f3d9a2');
  rock.addColorStop(1, '#c48c54');
  c.fillStyle = rock;
  c.fillRect(0, 0, 360, 360);
  // Deterministic speckles and strata. No textures or assets to download.
  for (let i = 0; i < 100; i++) {
    const x = (i * 91.7) % 360, y = (i * 37.3) % 360;
    c.fillStyle = i % 3 ? '#90623d32' : '#fff5ce82';
    c.beginPath();
    c.ellipse(x, y, 1 + i % 5, 1 + i % 3, i, 0, Math.PI * 2);
    c.fill();
  }
  c.strokeStyle = '#95633c38';
  c.lineWidth = 3;
  for (let y = 21; y < 360; y += 46) {
    c.beginPath();
    c.moveTo(0, y);
    c.bezierCurveTo(80, y - 15, 230, y + 30, 360, y + 6);
    c.stroke();
  }
  c.translate(180, 180);
  c.lineJoin = c.lineCap = 'round';
  if (kind === 'shell') {
    // A coiled shell with ribs following the growing spiral.
    c.rotate(-.35);
    c.fillStyle = '#764b36';
    c.beginPath();
    c.ellipse(2, 7, 117, 110, .1, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#f8ca80';
    c.beginPath();
    c.ellipse(0, 0, 114, 106, .1, 0, Math.PI * 2);
    c.fill();
    for (let a = 0; a < Math.PI * 2; a += .24) {
      const x = Math.cos(a), y = Math.sin(a);
      c.strokeStyle = '#a86b43';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(x * 71, y * 64);
      c.quadraticCurveTo(x * 88 - y * 9, y * 81 + x * 9, x * 108, y * 99);
      c.stroke();
    }
    c.beginPath();
    for (let i = 0; i <= 190; i++) {
      const a = i / 190 * Math.PI * 5, r = 3 + 108 * i / 190;
      const x = Math.cos(a) * r, y = Math.sin(a) * r * .94;
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.strokeStyle = '#754a35'; c.lineWidth = 8; c.stroke();
    c.strokeStyle = '#ffebb3'; c.lineWidth = 3; c.translate(1, -3); c.stroke();
  } else if (kind === 'tooth') {
    c.rotate(-.26);
    c.beginPath();
    c.moveTo(-77, -95); c.quadraticCurveTo(0, -132, 77, -95);
    c.quadraticCurveTo(62, 28, -46, 126);
    c.quadraticCurveTo(-16, 23, -77, -95);
    c.closePath();
    c.fillStyle = '#8d5d3e'; c.strokeStyle = '#67432f';
    c.lineWidth = 7; c.stroke(); c.fill();
    const enamel = c.createLinearGradient(-55, 0, 53, 0);
    enamel.addColorStop(0, '#a87446');
    enamel.addColorStop(.42, '#ffe9ac');
    enamel.addColorStop(1, '#bf8852');
    c.beginPath();
    c.moveTo(-63, -67); c.quadraticCurveTo(0, -92, 62, -63);
    c.quadraticCurveTo(42, 36, -46, 122);
    c.quadraticCurveTo(-20, 14, -63, -67);
    c.closePath(); c.fillStyle = enamel; c.fill();
    c.strokeStyle = '#fff7d2'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(-19, -54); c.quadraticCurveTo(16, -8, -24, 65); c.stroke();
  } else if (kind === 'leaf') {
    c.rotate(.35);
    c.beginPath();
    c.moveTo(0, -133); c.bezierCurveTo(-100, -66, -115, 30, 0, 106);
    c.bezierCurveTo(112, 32, 95, -67, 0, -133);
    c.fillStyle = '#8c7145'; c.strokeStyle = '#6a5035'; c.lineWidth = 5;
    c.fill(); c.stroke();
    c.strokeStyle = '#d8b578'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(0, -121); c.quadraticCurveTo(-11, 0, 0, 145); c.stroke();
    c.strokeStyle = '#c9a66b'; c.lineWidth = 3;
    for (let y = -73; y < 82; y += 30) {
      const width = 78 - Math.abs(y) * .43;
      for (const side of [-1, 1]) {
        c.beginPath(); c.moveTo(-4, y + 18);
        c.quadraticCurveTo(side * width * .5, y, side * width, y - 22);
        c.stroke();
      }
    }
  }
  c.restore();
}
