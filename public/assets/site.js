/* Stellar Drift shared scripts: starfield, tilt, cursor, fade-ins, waveform, rotating headline, forms */
(function() {
  var motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  var reduceMotion = motionQuery.matches;
  var motionListeners = [];
  var onMotionChange = function(e) {
    reduceMotion = e.matches;
    motionListeners.forEach(function(fn) { fn(reduceMotion); });
  };
  if (motionQuery.addEventListener) motionQuery.addEventListener("change", onMotionChange);
  else if (motionQuery.addListener) motionQuery.addListener(onMotionChange);

  /* ---------- Starfield ---------- */
  var canvas = document.getElementById("stars");
  if (canvas) {
    var ctx = canvas.getContext("2d");
    // Each page picks a sky with <body data-sky="...">
    var skies = {
      drift: { density: 1, scroll: 1, mouse: 1, tilt: 6 },    // degrees at the edge of the screen; subtle on purpose
      warp: { density: 0.45, scroll: 0, mouse: 0.5, tilt: 3 },
      pulse: { density: 0.8, scroll: 0.6, mouse: 0.5, tilt: 3 },
      still: { density: 0.45, scroll: 0.25, mouse: 0, tilt: 0 }
    };
    var skyName = document.body.getAttribute("data-sky");
    var sky = skies[skyName] || skies.drift;
    var isWarp = skyName === "warp", isPulse = skyName === "pulse";
    var BEAT_FRAMES = 45;          // about 80 bpm at 60fps
    var WARP_SPEED = 0.0012;       // a slow, steady flight
    var layerA = [], layerB = [], warpStars = [];
    var scrollY = 0, targetScroll = 0;
    var mouseX = 0, mouseY = 0, targetMX = 0, targetMY = 0;
    var tiltX = 0, tiltY = 0;      // kept between frames so the easing actually works
    var W, H, frame = 0, running = false;

    var newWarpStar = function(z) {
      return { x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z: z,
        r: Math.random() * 1.1 + 0.4, a: Math.random() * 0.4 + 0.4 };
    };

    var build = function() {
      layerA = []; layerB = []; warpStars = [];
      var total = Math.floor((W * H) / 5500 * sky.density);
      if (isWarp) {
        for (var k = 0; k < total; k++) warpStars.push(newWarpStar(Math.random() * 0.98 + 0.02));
        return;
      }
      for (var i = 0; i < Math.floor(total * 0.65); i++) {
        layerA.push({ baseX: Math.random() * W, baseY: Math.random() * H,
          r: Math.random() * 1.1 + 0.3, a: Math.random() * 0.35 + 0.1,
          speed: Math.random() * 0.003 + 0.001, phase: Math.random() * Math.PI * 2,
          scrollP: 0.1, mouseP: 0.018, beat: 0.1 });
      }
      for (var j = 0; j < Math.floor(total * 0.35); j++) {
        layerB.push({ baseX: Math.random() * W, baseY: Math.random() * H,
          r: Math.random() * 1.8 + 1.0, a: Math.random() * 0.45 + 0.35,
          speed: Math.random() * 0.004 + 0.002, phase: Math.random() * Math.PI * 2,
          scrollP: 0.28, mouseP: 0.045, beat: 0.35 });
      }
    };

    var drawLayer = function(stars) {
      // Falls off sharply after each beat, like a drum hit
      var hit = isPulse && !reduceMotion ? Math.pow(1 - (frame % BEAT_FRAMES) / BEAT_FRAMES, 3) : 0;
      for (var i = 0; i < stars.length; i++) {
        var s = stars[i];
        var scrollDrift = (scrollY * s.scrollP * sky.scroll) % H;
        var y = ((s.baseY - scrollDrift) % H + H) % H;
        var x = ((s.baseX - mouseX * s.mouseP * sky.mouse) % W + W) % W;
        var pulse = reduceMotion ? s.a : s.a + Math.sin(frame * s.speed + s.phase) * 0.07 + hit * s.beat * 0.6;
        ctx.beginPath();
        ctx.arc(x, y, s.r * (1 + hit * s.beat), 0, Math.PI * 2);
        ctx.fillStyle = "rgba(248,247,244," + Math.min(1, pulse) + ")";
        ctx.fill();
      }
    };

    // Stars fly outward from the center of the screen, drawn as short streaks
    var drawWarp = function() {
      var cx = W / 2, cy = H / 2;
      ctx.lineCap = "round";
      for (var i = 0; i < warpStars.length; i++) {
        var s = warpStars[i];
        var tail = s.z + 0.012;
        ctx.beginPath();
        ctx.moveTo(cx + (s.x / tail) * cx * 0.5, cy + (s.y / tail) * cy * 0.5);
        ctx.lineTo(cx + (s.x / s.z) * cx * 0.5, cy + (s.y / s.z) * cy * 0.5);
        ctx.lineWidth = s.r;
        ctx.strokeStyle = "rgba(248,247,244," + Math.min(1, (1.05 - s.z) * s.a) + ")";
        ctx.stroke();
      }
    };

    var render = function() {
      ctx.clearRect(0, 0, W, H);
      if (isWarp) { drawWarp(); return; }
      drawLayer(layerA);
      drawLayer(layerB);
    };

    var draw = function() {
      if (reduceMotion) { running = false; return; }
      scrollY += (targetScroll - scrollY) * 0.07;
      mouseX += (targetMX - mouseX) * 0.06;
      mouseY += (targetMY - mouseY) * 0.06;
      var nx = mouseX / (W / 2);   // -1 .. 1 across the screen
      var ny = mouseY / (H / 2);
      tiltX += (-ny * sky.tilt - tiltX) * 0.06;
      tiltY += (nx * sky.tilt - tiltY) * 0.06;
      canvas.style.transform = "rotateX(" + tiltX.toFixed(3) + "deg) rotateY(" + tiltY.toFixed(3) + "deg)";
      if (isWarp) {
        // Scrolling gives the flight a gentle push
        var boost = Math.min(0.006, Math.abs(targetScroll - scrollY) * 0.00002);
        for (var i = 0; i < warpStars.length; i++) {
          warpStars[i].z -= WARP_SPEED + boost;
          if (warpStars[i].z <= 0.02) warpStars[i] = newWarpStar(1);
        }
      }
      frame++;
      render();
      requestAnimationFrame(draw);
    };

    var start = function() {
      if (running || reduceMotion) return;
      running = true;
      requestAnimationFrame(draw);
    };

    var resize = function() {
      W = canvas.width = window.innerWidth;
      H = canvas.height = window.innerHeight;
      build();
      if (reduceMotion) render();
    };

    window.addEventListener("scroll", function() { targetScroll = window.scrollY; }, { passive: true });
    window.addEventListener("mousemove", function(e) {
      targetMX = e.clientX - W / 2;
      targetMY = e.clientY - H / 2;
    });
    window.addEventListener("resize", resize);
    motionListeners.push(function(reduced) {
      if (reduced) {
        mouseX = mouseY = scrollY = 0;
        canvas.style.transform = "none";
        render();
      } else {
        start();
      }
    });

    resize();
    if (reduceMotion) render(); else start();

    /* ---------- Tilt: on phones, tilting steers the stars the way the mouse does on desktop ---------- */
    var TILT_RANGE = 25;           // degrees away from how the phone is held that reach the screen edge
    var TILT_KEY = "stellar-tilt";
    var restX = null, restY = null, lastAngle = 0;
    var clampUnit = function(n) { return Math.max(-1, Math.min(1, n)); };

    var onTilt = function(e) {
      if (e.beta === null || e.gamma === null) return;
      var angle = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
      var x = e.gamma, y = e.beta;
      if (angle === 90) { x = e.beta; y = -e.gamma; }
      else if (angle === 270 || angle === -90) { x = -e.beta; y = e.gamma; }
      if (restX === null || angle !== lastAngle) { restX = x; restY = y; lastAngle = angle; }
      // "Straight ahead" slowly follows however the phone is being held
      restX += (x - restX) * 0.004;
      restY += (y - restY) * 0.004;
      targetMX = clampUnit((x - restX) / TILT_RANGE) * W / 2;
      targetMY = clampUnit((y - restY) / TILT_RANGE) * H / 2;
    };
    var listenForTilt = function() { window.addEventListener("deviceorientation", onTilt); };

    var dismissTilt = function() { try { localStorage.setItem(TILT_KEY, "dismissed"); } catch (e) {} };
    var tiltDismissed = function() { try { return localStorage.getItem(TILT_KEY) === "dismissed"; } catch (e) { return false; } };

    // iPhones only share motion after a tap and a system dialog, so offer it instead of springing it on people
    var showTiltPrompt = function() {
      if (tiltDismissed()) return;
      var prompt = document.createElement("div");
      prompt.className = "tilt-prompt";
      var enable = document.createElement("button");
      enable.type = "button";
      enable.className = "tilt-enable";
      enable.textContent = "✦ Tilt to move the stars";
      var dismiss = document.createElement("button");
      dismiss.type = "button";
      dismiss.className = "tilt-dismiss";
      dismiss.setAttribute("aria-label", "No thanks");
      dismiss.textContent = "×";
      enable.addEventListener("click", function() {
        DeviceOrientationEvent.requestPermission().then(function(result) {
          if (result === "granted") listenForTilt(); else dismissTilt();
        }).catch(function() {}).then(function() { prompt.remove(); });
      });
      dismiss.addEventListener("click", function() {
        dismissTilt();
        prompt.remove();
      });
      prompt.appendChild(enable);
      prompt.appendChild(dismiss);
      document.body.appendChild(prompt);
    };

    var isTouchOnly = window.matchMedia("(hover: none) and (pointer: coarse)").matches;
    if (!reduceMotion && isTouchOnly && (sky.mouse || sky.tilt) && "DeviceOrientationEvent" in window) {
      if (typeof DeviceOrientationEvent.requestPermission !== "function") {
        listenForTilt();
      } else {
        // Without a tap this can't open a dialog: it says yes if motion is available or was already
        // allowed, and refuses on an iPhone that hasn't been asked yet
        DeviceOrientationEvent.requestPermission().then(function(result) {
          if (result === "granted") listenForTilt();
        }).catch(showTiltPrompt);
      }
    }
  }

  /* ---------- Cursor (mouse only): a thin ring trailing a small drop of star particles ---------- */
  if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    var RING_SIZE = 16, RING_SIZE_LINK = 24, RING_SIZE_PRESSED = 11;
    var MAX_TRAIL = 70;
    var root = document.documentElement;
    var curCanvas = document.createElement("canvas");
    curCanvas.className = "cursor-canvas";
    curCanvas.setAttribute("aria-hidden", "true");
    var cur = curCanvas.getContext("2d");
    var accent = getComputedStyle(document.body).getPropertyValue("--accent").trim();
    var ptrX = 0, ptrY = 0, lastPtrX = 0, lastPtrY = 0, ringX = 0, ringY = 0, ringSize = RING_SIZE;
    var ptrVisible = false, overField = false, overLink = false, pressed = false, curRunning = false, curFrame = 0;
    var trail = [], drop = [];
    for (var d = 0; d < 6; d++) {
      drop.push({ angle: Math.random() * Math.PI * 2, dist: Math.random() * 4 + 1.5,
        r: Math.random() * 0.6 + 0.4, spin: (Math.random() - 0.5) * 0.04, phase: Math.random() * Math.PI * 2 });
    }

    var sizeCursor = function() {
      var dpr = window.devicePixelRatio || 1;
      curCanvas.width = window.innerWidth * dpr;
      curCanvas.height = window.innerHeight * dpr;
      cur.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    var star = function(x, y, r, alpha) {
      cur.globalAlpha = alpha;
      cur.beginPath();
      cur.arc(x, y, r, 0, Math.PI * 2);
      cur.fill();
    };

    var drawCursor = function() {
      curFrame++;
      var showing = ptrVisible && !overField;
      cur.clearRect(0, 0, window.innerWidth, window.innerHeight);
      cur.fillStyle = "#f8f7f4";

      // Moving sheds stars, which slowly fall away and fade
      var moved = Math.sqrt(Math.pow(ptrX - lastPtrX, 2) + Math.pow(ptrY - lastPtrY, 2));
      var shed = showing ? Math.min(4, Math.floor(moved / 8)) : 0;
      for (var s = 0; s < shed && trail.length < MAX_TRAIL; s++) {
        var along = Math.random();
        trail.push({ x: lastPtrX + (ptrX - lastPtrX) * along + (Math.random() - 0.5) * 6,
          y: lastPtrY + (ptrY - lastPtrY) * along + (Math.random() - 0.5) * 6,
          vx: (Math.random() - 0.5) * 0.35, vy: Math.random() * 0.25, r: Math.random() * 0.9 + 0.3, life: 1 });
      }
      lastPtrX = ptrX; lastPtrY = ptrY;
      for (var t = trail.length - 1; t >= 0; t--) {
        var p = trail[t];
        p.x += p.vx; p.y += p.vy; p.vy += 0.012; p.life -= 0.025;
        if (p.life <= 0) trail.splice(t, 1);
        else star(p.x, p.y, p.r, p.life * 0.8);
      }

      if (showing) {
        for (var i = 0; i < drop.length; i++) {
          var o = drop[i];
          o.angle += o.spin;
          star(ptrX + Math.cos(o.angle) * o.dist, ptrY + Math.sin(o.angle) * o.dist, o.r,
            0.55 + Math.sin(curFrame * 0.06 + o.phase) * 0.3);
        }
        star(ptrX, ptrY, 1.3, 1);
        ringX += (ptrX - ringX) * 0.2;
        ringY += (ptrY - ringY) * 0.2;
        ringSize += ((pressed ? RING_SIZE_PRESSED : overLink ? RING_SIZE_LINK : RING_SIZE) - ringSize) * 0.2;
        cur.globalAlpha = overLink ? 0.9 : 0.5;
        cur.strokeStyle = overLink ? accent : "#f8f7f4";
        cur.lineWidth = 1;
        cur.beginPath();
        cur.arc(ringX, ringY, ringSize, 0, Math.PI * 2);
        cur.stroke();
      }
      cur.globalAlpha = 1;

      if (showing || trail.length) requestAnimationFrame(drawCursor);
      else curRunning = false;
    };

    var runCursor = function() {
      if (curRunning) return;
      curRunning = true;
      requestAnimationFrame(drawCursor);
    };

    var restoreNativeCursor = function() {
      ptrVisible = false;
      root.classList.remove("fancy-cursor");
    };

    window.addEventListener("pointermove", function(e) {
      if (reduceMotion) return;
      if (e.pointerType !== "mouse") { restoreNativeCursor(); return; }
      if (!curCanvas.parentNode) {
        sizeCursor();
        document.body.appendChild(curCanvas);
        ringX = lastPtrX = e.clientX;
        ringY = lastPtrY = e.clientY;
      }
      // The real cursor only hides once this one is ready to replace it
      root.classList.add("fancy-cursor");
      if (!ptrVisible) { lastPtrX = ringX = e.clientX; lastPtrY = ringY = e.clientY; }
      ptrX = e.clientX;
      ptrY = e.clientY;
      ptrVisible = true;
      var el = e.target && e.target.closest ? e.target : null;
      overField = !!(el && el.closest("input, textarea, select"));
      overLink = !!(el && el.closest("a, button, label, summary"));
      runCursor();
    }, { passive: true });
    window.addEventListener("pointerdown", function(e) {
      if (e.pointerType === "mouse") pressed = true; else restoreNativeCursor();
    }, { passive: true });
    window.addEventListener("pointerup", function() { pressed = false; }, { passive: true });
    window.addEventListener("resize", function() { if (curCanvas.parentNode) sizeCursor(); });
    // Also fires when the pointer moves onto an embedded video, which draws its own cursor
    root.addEventListener("mouseleave", function() { ptrVisible = false; });
    motionListeners.push(function(reduced) { if (reduced) restoreNativeCursor(); });
  }

  /* ---------- Fade-ins ---------- */
  var fades = document.querySelectorAll(".fade-in");
  if ("IntersectionObserver" in window) {
    var observer = new IntersectionObserver(function(entries) {
      entries.forEach(function(e) {
        if (e.isIntersecting) {
          e.target.classList.add("visible");
          observer.unobserve(e.target);
        }
      });
    }, { threshold: 0.1 });
    fades.forEach(function(el) { observer.observe(el); });
  } else {
    fades.forEach(function(el) { el.classList.add("visible"); });
  }

  /* ---------- Waveform (/music): loud and dense on the left, settling to quiet on the right ---------- */
  document.querySelectorAll("[data-wave]").forEach(function(wave) {
    var BARS = 72;
    for (var i = 0; i < BARS; i++) {
      var t = i / (BARS - 1);
      var jitter = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;  // fixed "random", same on every load
      var bar = document.createElement("span");
      bar.style.height = Math.max(3, (Math.pow(1 - t, 1.6) * (0.35 + jitter * 0.65) + 0.03) * 100) + "%";
      wave.appendChild(bar);
    }
  });

  /* ---------- Rotating headline ---------- */
  document.querySelectorAll("[data-rotator]").forEach(function(rotator) {
    var items = rotator.querySelectorAll(".rotator-item");
    if (!items.length) return;
    var i = 0, timer = null;
    var HOLD = 2200;
    items[0].classList.add("is-active");

    var next = function() {
      var current = items[i];
      i = (i + 1) % items.length;
      var incoming = items[i];
      current.classList.remove("is-active");
      current.classList.add("is-leaving");
      // reset the incoming item below the line before sliding it up
      incoming.classList.remove("is-leaving");
      void incoming.offsetWidth;
      incoming.classList.add("is-active");
      setTimeout(function() { current.classList.remove("is-leaving"); }, 600);
      // linger a little longer on the last (punchline) item
      timer = setTimeout(next, i === items.length - 1 ? HOLD + 1200 : HOLD);
    };

    var play = function() { if (!timer && !reduceMotion) timer = setTimeout(next, HOLD); };
    var stop = function() { clearTimeout(timer); timer = null; };

    motionListeners.push(function(reduced) {
      if (reduced) {
        stop();
        items.forEach(function(el) { el.classList.remove("is-active", "is-leaving"); });
        i = 0;
        items[0].classList.add("is-active");
      } else {
        play();
      }
    });
    // don't spin while the tab is hidden
    document.addEventListener("visibilitychange", function() { document.hidden ? stop() : play(); });
    play();
  });

  /* ---------- Forms ---------- */
  var FALLBACK_EMAIL = "stellar_drift_studio@pm.me";
  var $ = function(id) { return document.getElementById(id); };
  var isEmail = function(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v); };
  var setStatus = function(el, msg, isError) {
    el.textContent = msg;
    el.classList.toggle("error", !!isError);
  };
  var postJSON = function(url, data) {
    return fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    }).then(function(res) {
      return res.json().catch(function() { return {}; }).then(function(body) {
        if (!res.ok || !body.ok) throw new Error(body.error || "Something went wrong.");
        return body;
      });
    });
  };

  // Newsletter
  var signupForm = $("signup-form");
  if (signupForm) {
    signupForm.addEventListener("submit", function(e) {
      e.preventDefault();
      var input = $("email-input");
      var btn = $("signup-btn");
      var status = $("signup-status");
      var email = input.value.trim();

      if (!isEmail(email)) {
        setStatus(status, "Please enter a valid email address.", true);
        input.focus();
        return;
      }
      btn.disabled = true;
      setStatus(status, "");
      postJSON("/api/subscribe", { email: email, company: $("signup-company").value })
        .then(function() {
          signupForm.style.display = "none";
          status.style.display = "none";
          var note = document.querySelector(".signup-note");
          if (note) note.style.display = "none";
          $("signup-done").style.display = "block";
        })
        .catch(function(err) {
          setStatus(status, err.message + " You can also email " + FALLBACK_EMAIL + ".", true);
          btn.disabled = false;
        });
    });
  }

  // Project inquiry
  var inquiryForm = $("inquiry-form");
  if (inquiryForm) {
    inquiryForm.addEventListener("submit", function(e) {
      e.preventDefault();
      var btn = $("inquiry-btn");
      var status = $("inquiry-status");
      var data = {
        name: $("inq-name").value.trim(),
        email: $("inq-email").value.trim(),
        site: $("inq-site").value.trim(),
        budget: $("inq-budget").value,
        project: $("inq-project").value.trim(),
        company: $("inq-company").value
      };

      if (!data.name) { setStatus(status, "Please add your name.", true); $("inq-name").focus(); return; }
      if (!isEmail(data.email)) { setStatus(status, "Please enter a valid email address.", true); $("inq-email").focus(); return; }
      if (data.project.length < 10) { setStatus(status, "Tell me a little more about the project.", true); $("inq-project").focus(); return; }

      btn.disabled = true;
      btn.textContent = "Sending...";
      setStatus(status, "");
      postJSON("/api/inquiry", data)
        .then(function() {
          inquiryForm.style.display = "none";
          $("inquiry-done").style.display = "block";
        })
        .catch(function(err) {
          setStatus(status, err.message + " You can also email " + FALLBACK_EMAIL + ".", true);
          btn.disabled = false;
          btn.textContent = "Send project details";
        });
    });
  }
})();
