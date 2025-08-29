(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

  // Responsive scaling (keeps aspect ratio)
  function fitCanvas() {
    const scale = Math.min(window.innerWidth * 0.95 / canvas.width, window.innerHeight * 0.7 / canvas.height);
    canvas.style.transform = `scale(${scale})`;
    canvas.style.transformOrigin = 'top center';
  }
  window.addEventListener('resize', fitCanvas);
  fitCanvas();

  const keys = new Set();
  const pressed = (k) => keys.has(k);

  // Touch controls
  const leftBtn = document.getElementById('left');
  const rightBtn = document.getElementById('right');
  const fireBtn = document.getElementById('fire');
  const touchState = { left: false, right: false, fire: false };
  const press = (key, down) => { if (down) keys.add(key); else keys.delete(key); };

  function bindHold(btn, on, off) {
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); on(); btn.setPointerCapture(e.pointerId); });
    btn.addEventListener('pointerup', (e) => { e.preventDefault(); off(); });
    btn.addEventListener('pointercancel', (e) => { e.preventDefault(); off(); });
    btn.addEventListener('pointerleave', (e) => { e.preventDefault(); off(); });
  }
  bindHold(leftBtn, () => press('ArrowLeft', true), () => press('ArrowLeft', false));
  bindHold(rightBtn, () => press('ArrowRight', true), () => press('ArrowRight', false));
  bindHold(fireBtn, () => press('Space', true), () => press('Space', false));

  // HUD
  const scoreEl = document.getElementById('score');
  const livesEl = document.getElementById('lives');
  const waveEl = document.getElementById('wave');

  // Buttons
  const playBtn = document.getElementById('btn-play');
  const pauseBtn = document.getElementById('btn-pause');
  const resetBtn = document.getElementById('btn-reset');

  // Game state
  const state = {
    running: true,
    score: 0,
    lives: 3,
    wave: 1,
    cooldown: 0,
    time: 0
  };

  const player = {
    x: canvas.width / 2,
    y: canvas.height - 50,
    w: 36,
    h: 16,
    speed: 5
  };

  /** Entities **/
  const bullets = [];
  const enemies = [];
  const particles = [];

  function rand(a, b) { return Math.random() * (b - a) + a; }

  function spawnWave() {
    const count = 6 + state.wave * 2;
    for (let i = 0; i < count; i++) {
      enemies.push({
        x: rand(30, canvas.width - 30),
        y: rand(-200, -20),
        w: 32, h: 18,
        vy: rand(1.2, 2.0) + state.wave * 0.1,
        hp: 1 + Math.floor(state.wave / 3)
      });
    }
  }

  function reset() {
    state.score = 0; state.lives = 3; state.wave = 1; state.time = 0;
    bullets.length = 0; enemies.length = 0; particles.length = 0;
    player.x = canvas.width/2;
    spawnWave();
    updateHUD();
  }

  function updateHUD() {
    scoreEl.textContent = state.score;
    livesEl.textContent = state.lives;
    waveEl.textContent = state.wave;
  }

  function drawShip(x, y, w, h, colorOuter, colorInner) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = colorOuter;
    ctx.beginPath();
    ctx.moveTo(-w/2, h/2);
    ctx.lineTo(0, -h/2);
    ctx.lineTo(w/2, h/2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = colorInner;
    ctx.fillRect(-3, -h/4, 6, h/2);
    ctx.restore();
  }

  function drawEnemy(x, y, w, h) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#ff376e';
    ctx.fillRect(-w/2, -h/2, w, h);
    ctx.fillStyle = '#ffc1d4';
    ctx.fillRect(-w/4, -h/6, w/2, h/3);
    ctx.restore();
  }

  function shoot() {
    if (state.cooldown > 0) return;
    bullets.push({ x: player.x, y: player.y - player.h/2, vy: -8 });
    state.cooldown = 8; // frames
  }

  function explode(x, y, count = 10) {
    for (let i = 0; i < count; i++) {
      particles.push({
        x, y,
        vx: rand(-2, 2), vy: rand(-2, 2),
        life: rand(20, 40)
      });
    }
  }

  // Input
  window.addEventListener('keydown', (e) => {
    if (['ArrowLeft','ArrowRight',' ','Space','KeyA','KeyD','KeyK'].includes(e.code) || e.key === ' ') e.preventDefault();
    if (e.code === 'Space' || e.code === 'KeyK') shoot();
    keys.add(e.key === ' ' ? 'Space' : e.code);
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.key === ' ' ? 'Space' : e.code);
  });

  playBtn.addEventListener('click', () => state.running = true);
  pauseBtn.addEventListener('click', () => state.running = false);
  resetBtn.addEventListener('click', reset);

  reset();

  function step() {
    if (state.running) {
      state.time++;
      if (state.cooldown > 0) state.cooldown--;

      // Player movement
      const left = pressed('ArrowLeft') || pressed('KeyA');
      const right = pressed('ArrowRight') || pressed('KeyD');
      if (left) player.x -= player.speed;
      if (right) player.x += player.speed;
      player.x = Math.max(20, Math.min(canvas.width - 20, player.x));

      if (pressed('Space') || pressed('KeyK')) shoot();

      // Bullets
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.y += b.vy;
        if (b.y < -20) bullets.splice(i, 1);
      }

      // Enemies
      if (enemies.length === 0) {
        state.wave++;
        spawnWave();
        updateHUD();
      }
      for (let i = enemies.length - 1; i >= 0; i--) {
        const en = enemies[i];
        en.y += en.vy;
        // Collision with player (lose life)
        if (Math.abs(en.x - player.x) < (en.w/2 + player.w/2) && Math.abs(en.y - player.y) < (en.h/2 + player.h/2)) {
          enemies.splice(i,1);
          explode(player.x, player.y, 24);
          state.lives--;
          updateHUD();
          if (state.lives <= 0) {
            state.running = false;
          }
          continue;
        }
        // Off-screen (penalty)
        if (en.y > canvas.height + 40) {
          enemies.splice(i, 1);
          state.lives--;
          updateHUD();
          continue;
        }
        // Bullet collisions
        for (let j = bullets.length - 1; j >= 0; j--) {
          const b = bullets[j];
          if (Math.abs(en.x - b.x) < en.w/2 && Math.abs(en.y - b.y) < en.h/2) {
            bullets.splice(j,1);
            en.hp -= 1;
            explode(en.x, en.y, 12);
            if (en.hp <= 0) {
              enemies.splice(i,1);
              state.score += 10;
              updateHUD();
            }
            break;
          }
        }
      }

      // Particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx; p.y += p.vy; p.life -= 1;
        if (p.life <= 0) particles.splice(i, 1);
      }
    }

    // Render
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Background grid
    ctx.save();
    ctx.globalAlpha = 0.25;
    const grid = 40;
    ctx.strokeStyle = '#0c2a3a';
    ctx.lineWidth = 1;
    for (let x = 0; x < canvas.width; x += grid) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke();
    }
    for (let y = 0; y < canvas.height; y += grid) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke();
    }
    ctx.restore();

    // Draw player
    drawShip(player.x, player.y, player.w, player.h, '#00eaff', '#a7f7ff');

    // Draw bullets
    ctx.fillStyle = '#ffe66b';
    bullets.forEach(b => {
      ctx.beginPath();
      ctx.arc(b.x, b.y, 3, 0, Math.PI * 2);
      ctx.fill();
    });

    // Draw enemies
    enemies.forEach(en => drawEnemy(en.x, en.y, en.w, en.h));

    // Draw particles
    particles.forEach(p => {
      ctx.globalAlpha = Math.max(0, p.life / 40);
      ctx.fillStyle = '#ff7ea2';
      ctx.fillRect(p.x, p.y, 2, 2);
      ctx.globalAlpha = 1;
    });

    if (!state.running) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.fillStyle = '#c9f2ff';
      ctx.font = '28px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('Game Paused / Over', canvas.width/2, canvas.height/2 - 20);
      ctx.font = '18px system-ui';
      ctx.fillText('Press ▶ Play or ↻ Reset', canvas.width/2, canvas.height/2 + 12);
    }

    requestAnimationFrame(step);
  }

  requestAnimationFrame(step);
})();