// A small, deterministic illustration of demand-sensitive signal control.
// The project benchmark uses SUMO and is presented separately in the case study.
(() => {
  const lab = document.querySelector("#lab");
  const canvas = document.querySelector("#junction");
  const ctx = canvas.getContext("2d");
  const demand = document.querySelector("#demand");
  const pauseButton = document.querySelector("#pause-lab");
  const note = document.querySelector("#scenario-note");
  const phaseReadout = document.querySelector("#phase-readout");
  const queueReadout = document.querySelector("#queue-readout");
  const reduced = matchMedia("(prefers-reduced-motion:reduce)");
  const WIDTH = 600,
    HEIGHT = 510,
    CX = 300,
    CY = 255,
    STOP = -62,
    GAP = 21;
  const settings = {
    even: {
      interval: [1.7, 1.7],
      note: "Traffic arrives from all four sides. The controller gives the longer queue a turn.",
    },
    rush: {
      interval: [3.2, 0.44],
      note: "Cars arrive more often from the east and west. Their queue earns a longer green phase.",
    },
    emergency: {
      interval: [1.8, 1.2],
      note: "An ambulance approaches from the north. The east–west light clears before north–south receives priority.",
    },
  };
  let lanes, arrivals, green, stage, elapsed, clock, seed, ambulancePassed;
  let paused = false,
    frame = 0,
    last = 0,
    backdrop;
  const laneX = (lane) => 8 + lane * 12;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  function newCar(position, emergency = false) {
    return {
      position,
      emergency,
      stopped: false,
      shade: Math.floor(random() * 3),
    };
  }
  function reset() {
    seed = 24;
    clock = 0;
    elapsed = 0;
    ambulancePassed = false;
    stage = "green";
    green = demand.value === "emergency" ? 1 : 0;
    lanes = Array.from({ length: 4 }, (_, direction) =>
      Array.from({ length: 3 }, (_, lane) => {
        const count = demand.value === "rush" && direction % 2 === 1 ? 4 : 2;
        return Array.from({ length: count }, (_, i) =>
          newCar(-64 - lane * 8 - i * (25 + random() * 12)),
        );
      }),
    );
    if (demand.value === "emergency")
      lanes[0][1] = [newCar(-122, true), newCar(-168)];
    arrivals = [0.5, 0.2, 0.8, 0.4];
    note.textContent = settings[demand.value].note;
    draw();
    updateStats();
  }
  function pressure(axis) {
    return [axis, axis + 2].reduce(
      (n, dir) =>
        n +
        lanes[dir]
          .flat()
          .filter((car) => car.position >= -190 && car.position <= STOP + 1)
          .length,
      0,
    );
  }
  function update(dt) {
    clock += dt;
    elapsed += dt;
    let priority = false;
    if (demand.value === "emergency" && !ambulancePassed) {
      const ambulance = lanes[0][1].find((v) => v.emergency);
      priority = Boolean(ambulance && ambulance.position < 44);
      ambulancePassed = !priority;
    }
    if (stage === "green") {
      const opposite = pressure(1 - green);
      const yieldToQueue = elapsed >= 4.4 && opposite > pressure(green) + 1;
      const yieldAtLimit = elapsed >= 10 && opposite > 0;
      if (
        (priority && green === 1 && elapsed >= 1.2) ||
        (!(priority && green === 0) && (yieldAtLimit || yieldToQueue))
      ) {
        stage = "amber";
        elapsed = 0;
      }
    } else if (stage === "amber" && elapsed >= 1.25) {
      stage = "clear";
      elapsed = 0;
    } else if (stage === "clear" && elapsed >= 1.9) {
      green = 1 - green;
      stage = "green";
      elapsed = 0;
    }
    for (let dir = 0; dir < 4; dir++) {
      arrivals[dir] -= dt;
      if (arrivals[dir] <= 0) {
        const lane = lanes[dir][Math.floor(random() * 3)];
        if (!lane.length || lane.at(-1).position > -312 + GAP)
          lane.push(newCar(-312));
        arrivals[dir] =
          settings[demand.value].interval[dir % 2] * (0.75 + random() * 0.5);
      }
      for (const lane of lanes[dir]) {
        let leader = Infinity;
        for (const car of lane) {
          const mustStop =
            (stage !== "green" || dir % 2 !== green) && car.position <= STOP;
          const limit = Math.min(leader - GAP, mustStop ? STOP : Infinity);
          const advance = Math.max(0, Math.min(63 * dt, limit - car.position));
          car.position += advance;
          car.stopped = advance < dt * 4 && car.position <= STOP + 1;
          leader = car.position;
        }
        while (lane.length && lane[0].position > 325) lane.shift();
      }
    }
  }
  function updateStats() {
    const label =
      stage === "clear"
        ? "All red · clearing"
        : (green === 0 ? "North–south" : "East–west") + " " + stage;
    if (phaseReadout.textContent !== label) phaseReadout.textContent = label;
    queueReadout.textContent = String(
      lanes.flat(2).filter((v) => v.stopped).length,
    );
  }
  function mapSurface() {
    const map = document.createElement("canvas");
    map.width = WIDTH * 2;
    map.height = HEIGHT * 2;
    const g = map.getContext("2d");
    g.scale(2, 2);
    g.fillStyle = "#19251f";
    g.fillRect(0, 0, WIDTH, HEIGHT);
    g.strokeStyle = "#2c3b30";
    g.lineWidth = 0.6;
    for (let x = 0; x < WIDTH; x += 18) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, HEIGHT);
      g.stroke();
    }
    for (let y = 0; y < HEIGHT; y += 18) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(WIDTH, y);
      g.stroke();
    }
    for (let col = 0; col < 8; col++)
      for (let row = 0; row < 7; row++) {
        const x = col * 81 - 11 + (row % 2) * 5,
          y = row * 78 - 12;
        if (
          (x < CX + 54 && x + 68 > CX - 54) ||
          (y < CY + 54 && y + 57 > CY - 54)
        )
          continue;
        g.fillStyle = "#0f1a14";
        g.fillRect(x + 4, y + 6, 64, 49);
        g.fillStyle = (col + row) % 3 === 0 ? "#354238" : "#2c3931";
        g.fillRect(x, y, 64, 49);
        g.strokeStyle = "#46554a";
        g.lineWidth = 1;
        g.strokeRect(x + 3, y + 3, 58, 43);
        g.fillStyle = "#3c4c40";
        g.fillRect(x + 9, y + 9, 14, 10);
        g.fillRect(x + 29, y + 9, 10, 10);
      }
    const road = (half, paint) => {
      g.fillStyle = paint;
      g.fillRect(0, CY - half, WIDTH, 2 * half);
      g.fillRect(CX - half, 0, 2 * half, HEIGHT);
    };
    road(50, "#677063");
    road(47, "#303638");
    road(42, "#232a2a");
    for (let dir = 0; dir < 4; dir++) {
      g.save();
      g.translate(CX, CY);
      g.rotate((dir * Math.PI) / 2);
      g.setLineDash([11, 11]);
      g.strokeStyle = "#69736a";
      g.lineWidth = 1;
      for (const x of [-26, -14, 14, 26]) {
        g.beginPath();
        g.moveTo(x, -345);
        g.lineTo(x, STOP);
        g.stroke();
      }
      g.setLineDash([]);
      g.strokeStyle = "#a19562";
      for (const x of [-1.4, 1.4]) {
        g.beginPath();
        g.moveTo(x, -340);
        g.lineTo(x, -58);
        g.stroke();
      }
      g.fillStyle = "#b1b6a0";
      for (let x = -36; x < 39; x += 7) g.fillRect(x, -53, 3.8, 7);
      g.fillStyle = "#bdc6ab";
      g.fillRect(3, STOP + 6, 36, 1.5);
      g.restore();
    }
    g.font = "bold 12px Consolas, monospace";
    g.fillStyle = "#d6dfc9";
    g.textAlign = "center";
    for (const [label, x, y] of [
      ["N", CX - 61, 24],
      ["E", WIDTH - 14, CY - 60],
      ["S", CX + 62, HEIGHT - 14],
      ["W", 15, CY + 66],
    ])
      g.fillText(label, x, y);
    return map;
  }
  function draw() {
    if (!ctx || !lanes) return;
    if (!backdrop) backdrop = mapSurface();
    const dpi = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== WIDTH * dpi || canvas.height !== HEIGHT * dpi) {
      canvas.width = WIDTH * dpi;
      canvas.height = HEIGHT * dpi;
    }
    ctx.setTransform(dpi, 0, 0, dpi, 0, 0);
    ctx.drawImage(backdrop, 0, 0, WIDTH, HEIGHT);
    for (let dir = 0; dir < 4; dir++) {
      ctx.save();
      ctx.translate(CX, CY);
      ctx.rotate((dir * Math.PI) / 2);
      const light =
        dir % 2 === green && stage !== "clear"
          ? stage === "green"
            ? "#a4f898"
            : "#ffc86e"
          : "#ff7159";
      ctx.fillStyle = "#101811";
      ctx.fillRect(42, -67, 10, 17);
      ctx.fillStyle = light;
      ctx.shadowColor = light;
      ctx.shadowBlur = 7;
      ctx.beginPath();
      ctx.arc(47, -58, 3, 0, 2 * Math.PI);
      ctx.fill();
      ctx.shadowBlur = 0;
      lanes[dir].forEach((lane, k) =>
        lane.forEach((car) => {
          const x = laneX(k),
            y = car.position;
          ctx.fillStyle = "#101416";
          ctx.fillRect(x - 3.5, y - 6, 8, 16);
          ctx.fillStyle = car.emergency
            ? "#b4c8ff"
            : (dir % 2 === 0
                ? ["#93bda8", "#b9dcc5", "#729b8a"]
                : ["#e5af83", "#db926b", "#efc39a"])[car.shade];
          ctx.beginPath();
          ctx.roundRect(x - 3.5, y - 7.5, 7, 15, 2);
          ctx.fill();
          ctx.fillStyle = "#334441";
          ctx.fillRect(x - 2.5, y - 3, 5, 3.5);
          if (car.emergency) {
            ctx.fillStyle = "#344fd0";
            ctx.fillRect(x - 2.6, y + 1, 5.2, 2.4);
          }
          ctx.fillStyle = "#fff2be";
          ctx.fillRect(x - 2.8, y + 5.3, 1.6, 1.3);
          ctx.fillRect(x + 1.25, y + 5.3, 1.5, 1.3);
        }),
      );
      ctx.restore();
    }
  }
  function loop(time) {
    frame = 0;
    if (!lab.open || document.hidden || paused) return;
    const dt = last ? Math.min((time - last) / 1000, 0.075) : 0;
    last = time;
    if (dt > 0) update(dt);
    draw();
    updateStats();
    frame = requestAnimationFrame(loop);
  }
  function schedule() {
    cancelAnimationFrame(frame);
    last = 0;
    if (lab.open && !paused && !document.hidden)
      frame = requestAnimationFrame(loop);
  }
  function setPaused(value) {
    paused = value;
    pauseButton.textContent = value ? "Play" : "Pause";
    schedule();
  }
  document.querySelector("[data-launch]").addEventListener("click", () => {
    lab.showModal();
    reset();
    setPaused(reduced.matches);
    document.querySelector("#close-lab").focus();
  });
  document
    .querySelector("#close-lab")
    .addEventListener("click", () => lab.close());
  lab.addEventListener("click", (event) => {
    if (event.target === lab) {
      const r = lab.getBoundingClientRect();
      if (
        event.clientX < r.left ||
        event.clientX > r.right ||
        event.clientY < r.top ||
        event.clientY > r.bottom
      )
        lab.close();
    }
  });
  lab.addEventListener("close", () => {
    cancelAnimationFrame(frame);
    document.querySelector("[data-launch]").focus();
  });
  demand.addEventListener("change", reset);
  document.querySelector("#reset-lab").addEventListener("click", reset);
  pauseButton.addEventListener("click", () => setPaused(!paused));
  document.addEventListener("visibilitychange", schedule);
  reduced.addEventListener("change", (event) => {
    if (event.matches) setPaused(true);
  });
})();
