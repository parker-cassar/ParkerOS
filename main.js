(() => {
  const desktop = document.getElementById("desktop");
  const taskbarItems = document.getElementById("taskbar-items");
  const clockEl = document.querySelector(".taskbar-clock");

  // Clock
  function updateClock() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    clockEl.textContent = `${hh}:${mm}`;
  }
  updateClock();
  setInterval(updateClock, 15000);

  // Z-index and window registry
  let zCounter = 10;
  const windowsById = new Map();

  function bringToFront(win) {
    zCounter += 1;
    win.style.zIndex = String(zCounter);
    document.querySelectorAll(".window").forEach(w => w.classList.remove("focused"));
    win.classList.add("focused");
  }

  function makeDraggable(win, header) {
    let startX = 0, startY = 0, baseLeft = 0, baseTop = 0;
    let dragging = false;

    function onDown(e) {
      if (e.target.closest(".traffic")) return; // avoid when clicking buttons
      dragging = true;
      bringToFront(win);
      const rect = win.getBoundingClientRect();
      baseLeft = rect.left;
      baseTop = rect.top;
      startX = ("touches" in e ? e.touches[0].clientX : e.clientX);
      startY = ("touches" in e ? e.touches[0].clientY : e.clientY);
      document.addEventListener("mousemove", onMove);
      document.addEventListener("mouseup", onUp);
      document.addEventListener("touchmove", onMove, { passive: false });
      document.addEventListener("touchend", onUp);
    }
    function onMove(e) {
      if (!dragging) return;
      if ("preventDefault" in e) e.preventDefault();
      const x = ("touches" in e ? e.touches[0].clientX : e.clientX);
      const y = ("touches" in e ? e.touches[0].clientY : e.clientY);
      const dx = x - startX;
      const dy = y - startY;
      const maxLeft = window.innerWidth - 80;
      const maxTop = window.innerHeight - 80 - 40; // leave taskbar space
      let nextLeft = Math.min(Math.max(baseLeft + dx, 0), maxLeft);
      let nextTop = Math.min(Math.max(baseTop + dy, 0), maxTop);
      win.style.left = `${nextLeft}px`;
      win.style.top = `${nextTop}px`;
    }
    function onUp() {
      dragging = false;
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
      document.removeEventListener("touchmove", onMove);
      document.removeEventListener("touchend", onUp);
    }
    header.addEventListener("mousedown", onDown);
    header.addEventListener("touchstart", onDown, { passive: true });
  }

  function createWindow({ id, title, width = 640, height = 420, onClose, onShown }) {
    if (windowsById.has(id)) {
      const { win } = windowsById.get(id);
      win.style.display = "block";
      bringToFront(win);
      return win;
    }

    const win = document.createElement("div");
    win.className = "window focused";
    win.style.width = `${width}px`;
    win.style.height = `${height}px`;
    win.style.left = `${Math.max(12, 24 + Math.random() * 60)}px`;
    win.style.top = `${Math.max(12, 24 + Math.random() * 40)}px`;
    bringToFront(win);

    const titlebar = document.createElement("div");
    titlebar.className = "titlebar";
    titlebar.innerHTML = `
      <div class="traffic">
        <button class="btn close" aria-label="Close"></button>
        <button class="btn min" aria-label="Minimize"></button>
        <button class="btn max" aria-label="Maximize"></button>
      </div>
      <div class="title">${title}</div>
    `;
    const content = document.createElement("div");
    content.className = "content";
    const contentInner = document.createElement("div");
    contentInner.className = "content-inner";
    content.appendChild(contentInner);
    win.appendChild(titlebar);
    win.appendChild(content);
    desktop.appendChild(win);

    makeDraggable(win, titlebar);

    // Taskbar button
    const taskBtn = document.createElement("button");
    taskBtn.className = "task-button active";
    taskBtn.textContent = title;
    taskBtn.setAttribute("role", "tab");
    taskBtn.addEventListener("click", () => {
      if (win.style.display === "none") {
        win.style.display = "block";
        bringToFront(win);
        taskBtn.classList.add("active");
      } else {
        const isTop = win.style.zIndex === String(zCounter);
        if (isTop) {
          win.style.display = "none";
          taskBtn.classList.remove("active");
        } else {
          bringToFront(win);
        }
      }
    });
    taskbarItems.appendChild(taskBtn);

    // Window controls
    titlebar.querySelector(".close").addEventListener("click", () => {
      if (onClose) onClose();
      win.remove();
      taskBtn.remove();
      windowsById.delete(id);
    });
    titlebar.querySelector(".min").addEventListener("click", () => {
      win.style.display = "none";
      taskBtn.classList.remove("active");
    });
    let maximized = false;
    const prevRect = { left: 0, top: 0, width: 0, height: 0 };
    titlebar.querySelector(".max").addEventListener("click", () => {
      maximized = !maximized;
      if (maximized) {
        const rect = win.getBoundingClientRect();
        prevRect.left = rect.left; prevRect.top = rect.top; prevRect.width = rect.width; prevRect.height = rect.height;
        win.style.left = `8px`;
        win.style.top = `8px`;
        win.style.width = `${window.innerWidth - 16}px`;
        win.style.height = `${window.innerHeight - 48}px`;
      } else {
        win.style.left = `${prevRect.left}px`;
        win.style.top = `${prevRect.top}px`;
        win.style.width = `${prevRect.width}px`;
        win.style.height = `${prevRect.height}px`;
      }
    });

    windowsById.set(id, { win, contentInner, taskBtn });
    if (onShown) onShown(contentInner);
    return win;
  }

  // Apps
  function openBrowser() {
    createWindow({
      id: "app-browser",
      title: "Browser",
      width: 900,
      height: 640,
      onShown: content => {
        const toolbar = document.createElement("div");
        toolbar.className = "toolbar";
        const input = document.createElement("input");
        input.type = "text";
        input.placeholder = "Enter URL (e.g. example.com)";
        const go = document.createElement("button");
        go.textContent = "Go";
        const host = document.createElement("div");
        host.className = "iframe-host";
        const frame = document.createElement("iframe");
        host.appendChild(frame);
        function toUrl(value) {
          if (!value) return "about:blank";
          try {
            const u = new URL(value);
            return u.href;
          } catch {
            return `https://${value}`;
          }
        }
        function navigate() {
          const target = toUrl(input.value.trim());
          frame.src = target;
        }
        input.addEventListener("keydown", e => {
          if (e.key === "Enter") navigate();
        });
        go.addEventListener("click", navigate);
        toolbar.appendChild(input);
        toolbar.appendChild(go);
        content.appendChild(toolbar);
        content.appendChild(host);
      }
    });
  }

  function openResume() {
    createWindow({
      id: "app-resume",
      title: "Resume",
      width: 900,
      height: 640,
      onShown: content => {
        const host = document.createElement("div");
        host.className = "iframe-host";
        const frame = document.createElement("iframe");
        frame.src = "./Parker_Cassar_Resume.pdf";
        host.appendChild(frame);
        content.appendChild(host);
      }
    });
  }

  function openExperiences() {
    const experiencesData = [
      // Edit this data to your real experiences
      { title: "Your Role", company: "Your Company", period: "Year – Year", bullets: ["What you built", "What you improved"] },
    ];
    createWindow({
      id: "app-experiences",
      title: "Experiences",
      width: 760,
      height: 560,
      onShown: content => {
        const wrapper = document.createElement("div");
        wrapper.style.padding = "16px";
        wrapper.style.width = "100%";
        wrapper.style.height = "100%";
        wrapper.style.overflow = "auto";

        const h = document.createElement("h2");
        h.textContent = "Experiences";
        h.style.margin = "0 0 16px 0";
        h.style.fontSize = "18px";
        h.style.fontWeight = "700";
        wrapper.appendChild(h);

        const info = document.createElement("div");
        info.textContent = "Edit experiences in main.js → experiencesData";
        info.style.opacity = "0.7";
        info.style.marginBottom = "12px";
        wrapper.appendChild(info);

        const list = document.createElement("div");
        list.style.display = "grid";
        list.style.gap = "12px";
        experiencesData.forEach(exp => {
          const card = document.createElement("div");
          card.style.border = "1px solid rgba(148,163,184,0.25)";
          card.style.borderRadius = "10px";
          card.style.padding = "12px";
          const title = document.createElement("div");
          title.style.fontWeight = "700";
          title.textContent = `${exp.title} • ${exp.company}`;
          const period = document.createElement("div");
          period.style.opacity = "0.8";
          period.style.fontSize = "13px";
          period.textContent = exp.period;
          const ul = document.createElement("ul");
          ul.style.margin = "8px 0 0 18px";
          exp.bullets.forEach(b => {
            const li = document.createElement("li");
            li.textContent = b;
            ul.appendChild(li);
          });
          card.appendChild(title);
          card.appendChild(period);
          card.appendChild(ul);
          list.appendChild(card);
        });
        wrapper.appendChild(list);
        content.appendChild(wrapper);
      }
    });
  }

  // Snake
  function openSnake() {
    const gameId = "app-snake";
    let raf = 0;
    let running = true;
    createWindow({
      id: gameId,
      title: "Snake",
      width: 520,
      height: 560,
      onClose: () => { running = false; cancelAnimationFrame(raf); },
      onShown: content => {
        const wrap = document.createElement("div");
        wrap.style.display = "flex";
        wrap.style.flex = "1";
        wrap.style.flexDirection = "column";
        const topBar = document.createElement("div");
        topBar.className = "toolbar";
        const scoreEl = document.createElement("div");
        scoreEl.textContent = "Score: 0";
        topBar.appendChild(scoreEl);
        const stage = document.createElement("div");
        stage.style.flex = "1";
        stage.style.display = "flex";
        const canvas = document.createElement("canvas");
        canvas.width = 480; canvas.height = 480;
        stage.appendChild(canvas);
        wrap.appendChild(topBar);
        wrap.appendChild(stage);
        content.appendChild(wrap);

        const ctx = canvas.getContext("2d");
        const gridSize = 24; // 20x20 grid
        const cells = 20;
        let snake = [{ x: 10, y: 10 }];
        let dir = { x: 1, y: 0 };
        let food = spawnFood();
        let lastTime = 0;
        let stepMs = 110;
        let score = 0;
        let pendingDir = dir;

        function spawnFood() {
          let p;
          do {
            p = { x: Math.floor(Math.random() * cells), y: Math.floor(Math.random() * cells) };
          } while (snake.some(s => s.x === p.x && s.y === p.y));
          return p;
        }

        function drawCell(x, y, color) {
          ctx.fillStyle = color;
          ctx.fillRect(x * gridSize, y * gridSize, gridSize - 1, gridSize - 1);
        }

        function step(ts) {
          if (!running) return;
          if (ts - lastTime < stepMs) { raf = requestAnimationFrame(step); return; }
          lastTime = ts;

          // apply pending direction if not reversing
          if (!(pendingDir.x === -dir.x && pendingDir.y === -dir.y)) {
            dir = pendingDir;
          }

          const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
          // wrap around
          head.x = (head.x + cells) % cells;
          head.y = (head.y + cells) % cells;

          // self collision
          if (snake.some(s => s.x === head.x && s.y === head.y)) {
            running = false;
            scoreEl.textContent = `Game Over — Score: ${score}`;
            return;
          }

          snake.unshift(head);
          if (head.x === food.x && head.y === food.y) {
            score += 1;
            stepMs = Math.max(60, stepMs - 3);
            food = spawnFood();
            scoreEl.textContent = `Score: ${score}`;
          } else {
            snake.pop();
          }

          // draw
          ctx.fillStyle = "#020617";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          snake.forEach((s, i) => drawCell(s.x, s.y, i === 0 ? "#22c55e" : "#16a34a"));
          drawCell(food.x, food.y, "#f59e0b");

          raf = requestAnimationFrame(step);
        }

        window.addEventListener("keydown", e => {
          if (e.key === "ArrowUp") pendingDir = { x: 0, y: -1 };
          if (e.key === "ArrowDown") pendingDir = { x: 0, y: 1 };
          if (e.key === "ArrowLeft") pendingDir = { x: -1, y: 0 };
          if (e.key === "ArrowRight") pendingDir = { x: 1, y: 0 };
        });

        raf = requestAnimationFrame(step);
      }
    });
  }

  // Pong
  function openPong() {
    const gameId = "app-pong";
    let raf = 0;
    let running = true;
    createWindow({
      id: gameId,
      title: "Pong",
      width: 720,
      height: 460,
      onClose: () => { running = false; cancelAnimationFrame(raf); },
      onShown: content => {
        const wrap = document.createElement("div");
        wrap.style.display = "flex";
        wrap.style.flex = "1";
        wrap.style.flexDirection = "column";
        const topBar = document.createElement("div");
        topBar.className = "toolbar";
        const hint = document.createElement("div");
        hint.textContent = "Use ↑/↓ to move. First to 7 wins.";
        topBar.appendChild(hint);
        const stage = document.createElement("div");
        stage.style.flex = "1";
        stage.style.display = "flex";
        const canvas = document.createElement("canvas");
        canvas.width = 680; canvas.height = 360;
        stage.appendChild(canvas);
        wrap.appendChild(topBar);
        wrap.appendChild(stage);
        content.appendChild(wrap);

        const ctx = canvas.getContext("2d");
        const W = canvas.width, H = canvas.height;
        const paddleW = 10, paddleH = 64;
        let leftY = (H - paddleH) / 2;
        let rightY = (H - paddleH) / 2;
        let ball = { x: W / 2, y: H / 2, vx: 3.2, vy: 2.2, r: 6 };
        let leftScore = 0, rightScore = 0;
        let upPressed = false, downPressed = false;

        function resetBall(dir = 1) {
          ball = { x: W / 2, y: H / 2, vx: 3.0 * dir, vy: (Math.random() * 3 - 1.5), r: 6 };
        }

        window.addEventListener("keydown", e => {
          if (e.key === "ArrowUp") upPressed = true;
          if (e.key === "ArrowDown") downPressed = true;
        });
        window.addEventListener("keyup", e => {
          if (e.key === "ArrowUp") upPressed = false;
          if (e.key === "ArrowDown") downPressed = false;
        });

        function step() {
          if (!running) return;
          // player move
          const speed = 4.2;
          if (upPressed) leftY -= speed;
          if (downPressed) leftY += speed;
          leftY = Math.max(0, Math.min(H - paddleH, leftY));

          // AI follows ball with smoothing
          const aiCenter = rightY + paddleH / 2;
          const target = ball.y;
          rightY += Math.sign(target - aiCenter) * 3.2; // difficulty
          rightY = Math.max(0, Math.min(H - paddleH, rightY));

          // ball physics
          ball.x += ball.vx; ball.y += ball.vy;
          if (ball.y < ball.r || ball.y > H - ball.r) ball.vy *= -1;

          // left paddle collision
          if (ball.x - ball.r < 20 + paddleW && ball.x - ball.r > 20) {
            if (ball.y > leftY && ball.y < leftY + paddleH) {
              ball.vx = Math.abs(ball.vx) + 0.2;
              const offset = (ball.y - (leftY + paddleH / 2)) / (paddleH / 2);
              ball.vy = 3.0 * offset;
              ball.x = 20 + paddleW + ball.r;
            }
          }
          // right paddle collision
          if (ball.x + ball.r > W - 20 - paddleW && ball.x + ball.r < W - 20) {
            if (ball.y > rightY && ball.y < rightY + paddleH) {
              ball.vx = -Math.abs(ball.vx) - 0.2;
              const offset = (ball.y - (rightY + paddleH / 2)) / (paddleH / 2);
              ball.vy = 3.0 * offset;
              ball.x = W - 20 - paddleW - ball.r;
            }
          }

          // scoring
          if (ball.x < 0) { rightScore += 1; resetBall(1); }
          if (ball.x > W) { leftScore += 1; resetBall(-1); }

          // draw
          ctx.fillStyle = "#020617"; ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = "#1f2937"; for (let y = 0; y < H; y += 16) ctx.fillRect(W/2 - 2, y, 4, 8);
          ctx.fillStyle = "#e5e7eb";
          ctx.fillRect(20, leftY, paddleW, paddleH);
          ctx.fillRect(W - 20 - paddleW, rightY, paddleW, paddleH);
          ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); ctx.fill();
          ctx.font = "24px ui-sans-serif, system-ui"; ctx.textAlign = "center"; ctx.fillText(`${leftScore} : ${rightScore}`, W/2, 28);

          // win condition
          if (leftScore >= 7 || rightScore >= 7) {
            running = false;
            ctx.fillStyle = "#22c55e";
            const text = leftScore > rightScore ? "You Win!" : "AI Wins";
            ctx.fillText(text, W/2, H/2);
            return;
          }

          raf = requestAnimationFrame(step);
        }
        raf = requestAnimationFrame(step);
      }
    });
  }

  // Icon bindings
  document.querySelectorAll(".icon").forEach(btn => {
    btn.addEventListener("click", () => {
      const app = btn.getAttribute("data-app");
      if (app === "browser") openBrowser();
      if (app === "snake") openSnake();
      if (app === "pong") openPong();
      if (app === "resume") openResume();
      if (app === "experiences") openExperiences();
    });
  });
})();


