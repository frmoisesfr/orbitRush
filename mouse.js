// The browser can release pointer lock independently of Unity (Escape, focus or permissions).
(() => {
  const view = document.getElementById("game");
  const hint = document.getElementById("mouseHint");
  const locked = () => document.pointerLockElement === view;
  let playing = false, pending = false, released = false, dragging = false;
  const mouse = window.orbitMouse = {
    x: 0, y: 0,
    setPlaying(next) {
      next = next && !window.orbitTouch?.enabled;
      if (playing === next) return;
      playing = next;
      released = false;
      resetMotion();
      if (!playing) release();
      else if (navigator.userActivation?.isActive) acquire();
      else promptForClick();
    }
  };

  function resetMotion() {
    mouse.x = mouse.y = 0;
    dragging = false;
  }
  function promptForClick(denied = false) {
    if (!playing || locked() || !document.hasFocus()) return;
    hint.textContent = denied ? "Arrastra para girar · Clic para reintentar" : "Clic para controlar la cámara";
    hint.hidden = dragging;
  }
  function release() {
    resetMotion();
    hint.hidden = true;
    if (locked()) document.exitPointerLock();
  }
  function acquire() {
    if (!playing || pending || locked() || !document.hasFocus() || document.hidden) return;
    if (!view.requestPointerLock) { promptForClick(true); return; }
    released = false;
    pending = true;
    hint.hidden = true;
    try {
      // Use the gesture immediately. Some browsers only report completion via events.
      const request = view.requestPointerLock();
      if (request) request.catch(denied);
    } catch (error) {
      denied();
    }
  }
  function denied() {
    pending = false;
    promptForClick(true);
  }

  document.addEventListener("pointerlockerror", denied);
  document.addEventListener("pointerlockchange", () => {
    pending = false;
    resetMotion();
    if (locked()) {
      hint.hidden = true;
      if (!playing || released || !document.hasFocus()) release();
    } else promptForClick();
  });
  view.addEventListener("pointerdown", e => {
    if (!playing || e.pointerType !== "mouse" || e.button !== 0 || locked()) return;
    dragging = true;
    acquire();
  });
  window.addEventListener("pointerup", e => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    const retry = dragging && !locked() && !pending;
    dragging = false;
    if (retry) promptForClick(true);
  });
  window.addEventListener("pointercancel", resetMotion);
  window.addEventListener("mousemove", e => {
    if (!playing || !document.hasFocus() || e.sourceCapabilities?.firesTouchEvents) return;
    if (!locked() && !(dragging && (e.buttons & 1))) return;
    mouse.x += e.movementX;
    mouse.y += e.movementY;
  });
  window.addEventListener("keydown", e => {
    if (!playing || e.repeat || e.key !== "Tab" || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    if (locked() || pending) {
      released = true;
      release();
    } else acquire();
  }, true);
  window.addEventListener("blur", () => {
    released = true;
    release();
  });
  window.addEventListener("focus", () => promptForClick());
})();
