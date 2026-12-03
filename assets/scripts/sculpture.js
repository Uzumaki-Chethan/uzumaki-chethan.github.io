// A trefoil tube. Light and ridges are evaluated in 3D before painter's-order rendering.
(() => {
  const root = document.querySelector(".sculpture");
  if (!root) return;
  const canvas = root.querySelector("canvas");
  const gl = canvas.getContext("webgl", {
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: "low-power",
  });
  const ctx = gl ? null : canvas.getContext("2d");
  if (!gl && !ctx) return;
  const toggle = root.querySelector(".motion");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const tau = 2 * Math.PI;
  const rings = 188,
    sides = 24;
  const unit = (v) => {
    const d = Math.hypot(...v);
    return v.map((x) => x / d);
  };
  const cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const center = (t) => [
    (1.53 + 0.68 * Math.cos(3 * t)) * Math.cos(2 * t),
    (1.53 + 0.68 * Math.cos(3 * t)) * Math.sin(2 * t),
    0.87 * Math.sin(3 * t),
  ];
  const points = [],
    faces = [];
  for (let i = 0; i < rings; i++) {
    const t = (tau * i) / rings,
      c = center(t),
      ahead = center(t + 0.001);
    const tangent = unit(ahead.map((v, j) => v - c[j]));
    const n = unit(cross(tangent, [0, 0, 1])),
      b = cross(tangent, n);
    for (let j = 0; j < sides; j++) {
      const a = (tau * j) / sides;
      const norm = n.map((v, k) => v * Math.cos(a) + b[k] * Math.sin(a));
      const radius = 0.405 + 0.003 * Math.cos(i * Math.PI);
      points.push({ p: c.map((v, k) => v + radius * norm[k]), n: norm });
      const x = i * sides + j,
        y = ((i + 1) % rings) * sides + j;
      faces.push({
        ids: [
          x,
          y,
          ((i + 1) % rings) * sides + ((j + 1) % sides),
          i * sides + ((j + 1) % sides),
        ],
        ridge: i % 2,
      });
    }
  }
  function gpuRenderer() {
    const vertex = `
      attribute vec3 pos, norm;
      attribute float phase;
      uniform vec2 angles, viewport;
      uniform float scale;
      varying vec3 normal;
      varying float wave;
      vec3 rotate(vec3 v) {
        float cy=cos(angles.x),sy=sin(angles.x),cx=cos(angles.y),sx=sin(angles.y);
        vec3 a=vec3(v.x*cy+v.z*sy,v.y,-v.x*sy+v.z*cy);
        return vec3(a.x,a.y*cx-a.z*sx,a.y*sx+a.z*cx);
      }
      void main() {
        vec3 p=rotate(pos);
        normal=rotate(norm);
        wave=phase;
        vec2 q=vec2(.98*p.x+.19*p.y,-.19*p.x+.98*p.y);
        q*=scale*2.0/viewport*(9.0/(9.0-p.z*.25));
        gl_Position=vec4(q.x,-q.y,-p.z*.19,1.);
      }`;
    const fragment = `
      precision highp float;
      varying vec3 normal;
      varying float wave;
      float light(vec3 n, vec3 dir, float exponent) {
        return pow(max(0.,dot(n,normalize(dir))),exponent);
      }
      void main() {
        vec3 n=normalize(normal);
        float flute=pow(.5+.5*cos(wave),2.);
        float primary=light(n,vec3(-.5,-.7,.75),1.6);
        float reflected=light(n,vec3(.85,.2,.55),3.);
        float ribbon=light(n,vec3(-.15,-.65,.8),20.);
        float rim=pow(1.-abs(n.z),2.5);
        vec3 pigment=vec3(.028,.071,.35)+vec3(.07,.14,.54)*primary+vec3(.09,.14,.43)*reflected;
        vec3 gloss=vec3(.75,.81,1.)*ribbon+vec3(.19,.24,.65)*rim;
        vec3 color=pigment*(.78+.22*flute)+gloss*(.40+.60*flute);
        gl_FragColor=vec4(color,1.);
      }`;
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    gl.useProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw Error(gl.getProgramInfoLog(program));
    const mesh = [];
    // Duplicate the seam so the fine rib pattern interpolates continuously around the knot.
    for (let i = 0; i <= rings; i++)
      for (let j = 0; j < sides; j++) {
        const v = points[(i % rings) * sides + j];
        mesh.push(...v.p, ...v.n, (i / rings) * tau * 138);
      }
    const indices = [];
    for (let i = 0; i < rings; i++)
      for (let j = 0; j < sides; j++) {
        const a = i * sides + j,
          b = (i + 1) * sides + j,
          c = (i + 1) * sides + ((j + 1) % sides),
          d = i * sides + ((j + 1) % sides);
        indices.push(a, b, c, a, c, d);
      }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh), gl.STATIC_DRAW);
    for (const [name, length, offset] of [
      ["pos", 3, 0],
      ["norm", 3, 12],
      ["phase", 1, 24],
    ]) {
      const attr = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(attr);
      gl.vertexAttribPointer(attr, length, gl.FLOAT, false, 28, offset);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(
      gl.ELEMENT_ARRAY_BUFFER,
      new Uint16Array(indices),
      gl.STATIC_DRAW,
    );
    const angles = gl.getUniformLocation(program, "angles"),
      viewport = gl.getUniformLocation(program, "viewport"),
      size = gl.getUniformLocation(program, "scale");
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);
    return (w, h, a, t, s) => {
      gl.viewport(0, 0, w, h);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform2f(angles, a, t);
      gl.uniform2f(viewport, w, h);
      gl.uniform1f(size, s);
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
    };
  }
  const paintGpu = gl && gpuRenderer();
  let yaw = -0.24,
    pitch = 0.63,
    phase = 0,
    visible = true,
    paused = reduced.matches;
  let dragging = false,
    lastX = 0,
    lastY = 0,
    previous = 0,
    frame = 0;
  function draw() {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const dpi = Math.min(window.devicePixelRatio || 1, 1.65);
    const w = Math.round(box.width * dpi),
      h = Math.round(box.height * dpi);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const angle = yaw + 0.17 * Math.sin(phase),
      tilt = pitch + 0.09 * Math.sin(phase * 0.72);
    const scale = Math.min(w * 0.182, h * 0.183);
    if (paintGpu) {
      paintGpu(w, h, angle, tilt, scale);
      root.classList.add("drawn");
      return;
    }
    ctx.clearRect(0, 0, w, h);
    const cy = Math.cos(angle),
      sy = Math.sin(angle),
      cx = Math.cos(tilt),
      sx = Math.sin(tilt);
    function rot(v) {
      const x = v[0] * cy + v[2] * sy,
        z = -v[0] * sy + v[2] * cy;
      return [x, v[1] * cx - z * sx, v[1] * sx + z * cx];
    }
    const projected = points.map(({ p, n }) => {
      const [x, y, z] = rot(p),
        normal = rot(n);
      const perspective = 9 / (9 - z * 0.25);
      return {
        x: w * 0.5 + scale * (x * 0.98 + y * 0.19) * perspective,
        y: h * 0.51 + scale * (-x * 0.19 + y * 0.98) * perspective,
        z,
        n: normal,
      };
    });
    const visibleFaces = [];
    for (const f of faces) {
      const [a, b, c, d] = f.ids.map((i) => projected[i]);
      if (a.n[2] + b.n[2] + c.n[2] + d.n[2] < -0.6) continue;
      visibleFaces.push({
        a,
        b,
        c,
        d,
        z: a.z + b.z + c.z + d.z,
        ridge: f.ridge,
      });
    }
    visibleFaces.sort((a, b) => a.z - b.z);
    ctx.lineJoin = "round";
    ctx.lineWidth = 0.7 * dpi;
    for (const { a, b, c, d, ridge } of visibleFaces) {
      const nx = (a.n[0] + c.n[0]) * 0.5,
        ny = (a.n[1] + c.n[1]) * 0.5,
        nz = (a.n[2] + c.n[2]) * 0.5;
      const diffuse = Math.max(0, -nx * 0.46 - ny * 0.66 + nz * 0.56);
      const glint = Math.pow(
        Math.max(0, -nx * 0.28 - ny * 0.45 + nz * 0.84),
        8,
      );
      const sheen = Math.pow(Math.max(0, nx * 0.76 + ny * 0.12 + nz * 0.61), 5);
      const band = ridge ? 0.76 : 1;
      const color = [
        9 + 25 * diffuse + 155 * glint + 24 * sheen,
        22 + 42 * diffuse + 151 * glint + 42 * sheen,
        92 + 117 * diffuse + 49 * glint + 58 * sheen,
      ].map((v) => Math.min(255, Math.round(v * band)));
      ctx.fillStyle = ctx.strokeStyle = "rgb(" + color.join(",") + ")";
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(c.x, c.y);
      ctx.lineTo(d.x, d.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    root.classList.add("drawn");
  }
  function loop(time) {
    frame = 0;
    if (!visible || document.hidden || paused || dragging) return;
    if (time - previous >= 60) {
      phase += (previous ? Math.min(100, time - previous) : 16) * 0.00047;
      previous = time;
      draw();
    }
    frame = requestAnimationFrame(loop);
  }
  function resume() {
    cancelAnimationFrame(frame);
    previous = 0;
    frame = requestAnimationFrame(loop);
  }
  function setPaused(value) {
    paused = value;
    toggle.setAttribute("aria-pressed", String(paused));
    toggle.setAttribute(
      "aria-label",
      paused ? "Play sculpture animation" : "Pause sculpture animation",
    );
    toggle.title = toggle.getAttribute("aria-label");
    resume();
  }
  toggle.addEventListener("click", () => setPaused(!paused));
  reduced.addEventListener("change", (e) => setPaused(e.matches));
  function rotate(dx, dy) {
    yaw += dx * 0.009;
    pitch = Math.max(-1.5, Math.min(1.5, pitch + dy * 0.009));
    draw();
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    rotate(e.clientX - lastX, e.clientY - lastY);
    lastX = e.clientX;
    lastY = e.clientY;
  });
  canvas.addEventListener("lostpointercapture", () => {
    dragging = false;
    resume();
  });
  canvas.addEventListener("keydown", (e) => {
    const delta = {
      ArrowLeft: [-8, 0],
      ArrowRight: [8, 0],
      ArrowUp: [0, -8],
      ArrowDown: [0, 8],
    }[e.key];
    if (delta) {
      e.preventDefault();
      rotate(...delta);
    }
  });
  new ResizeObserver(draw).observe(canvas);
  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    resume();
  }).observe(root);
  document.addEventListener("visibilitychange", resume);
  setPaused(paused);
  draw();
})();
