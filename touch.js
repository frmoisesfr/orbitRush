(() => {
  const pad = document.getElementById("pad");
  const stick = document.getElementById("stick");
  const knob = document.getElementById("knob");
  const look = document.getElementById("look");
  const hint = document.getElementById("swipeHint");
  const pointers = new Map();
  let mode = 0;
  let drawRequest = 0, knobX = 0, knobY = 0;
  function paintStick() {
    drawRequest = 0;
    knob.style.transform = "translate3d(" + knobX + "px," + knobY + "px,0)";
    stick.classList.toggle("sprint", state.x * state.x + state.y * state.y >= .64);
  }
  const state = window.orbitTouch = {
    enabled: navigator.maxTouchPoints > 0 && (matchMedia("(pointer: coarse)").matches || /Android|iPhone|iPad/i.test(navigator.userAgent)),
    x: 0, y: 0, yaw: 0, pitch: 0, buttons: 0,
    setMode(next) {
      if (mode === next) return;
      reset();
      mode = next;
      pad.dataset.mode = String(mode);
      pad.hidden = mode === 0;
      document.getElementById("stage").classList.toggle("using-pad", mode !== 0);
    }
  };
  // Hybrid devices retain the mouse until the first real touch.
  document.addEventListener("pointerdown", e => {
    if (e.pointerType === "touch") state.enabled = true;
  }, true);

  // Keep the browser's native TouchEvents out of the engine's synchronous
  // WebAssembly input callbacks. Menus use one pointer, including slider drags.
  const canvas = document.getElementById("game");
  for (const type of ["touchstart", "touchmove", "touchend", "touchcancel"]) {
    window.addEventListener(type, e => {
      if (e.target !== canvas && !pad.contains(e.target)) return;
      e.stopImmediatePropagation();
      if (e.cancelable) e.preventDefault();
    }, {capture:true, passive:false});
  }
  function mouse(type, e, pressed) {
    canvas.dispatchEvent(new MouseEvent(type, {
      bubbles:true, cancelable:true, view:window, button:0, buttons:pressed ? 1 : 0,
      clientX:e.clientX, clientY:e.clientY, screenX:e.screenX, screenY:e.screenY
    }));
  }
  let menuFinger = null;
  canvas.addEventListener("pointerdown", e => {
    if (e.pointerType !== "touch" || menuFinger !== null || mode) return;
    e.preventDefault();
    menuFinger = e.pointerId;
    canvas.setPointerCapture(menuFinger);
    canvas.focus({preventScroll:true});
    mouse("mousemove", e, false);
    mouse("mousedown", e, true);
  });
  canvas.addEventListener("pointermove", e => {
    if (e.pointerId === menuFinger) mouse("mousemove", e, true);
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    canvas.addEventListener(type, e => {
      if (e.pointerId !== menuFinger) return;
      menuFinger = null;
      // A cancelled gesture must release the UI without clicking the button.
      if (type !== "pointerup") {
        mouse("mousemove", {clientX:-50,clientY:-50}, true);
        mouse("mouseup", {clientX:-50,clientY:-50}, false);
      } else mouse("mouseup", e, false);
    });
  }

  function moveStick(x, y, contact) {
    const dx = (x - contact.x) / contact.radius;
    const dy = (y - contact.y) / contact.radius;
    const length = Math.hypot(dx, dy);
    const scale = 1 / Math.max(1, length);
    const amount = Math.max(0, Math.min(1, (length - .13) / .87));
    state.x = dx * amount / (length || 1);
    state.y = -dy * amount / (length || 1);
    knobX = dx * scale * contact.radius;
    knobY = dy * scale * contact.radius;
    if (!drawRequest) drawRequest = requestAnimationFrame(paintStick);
  }
  function release(id) {
    const contact = pointers.get(id);
    if (!contact) return;
    pointers.delete(id);
    contact.target.classList.remove("down");
    if (contact.target === stick) {
      state.x = state.y = 0;
      if (drawRequest) cancelAnimationFrame(drawRequest);
      drawRequest = 0;
      knob.style.transform = "";
      stick.classList.remove("sprint");
    }
    if (pad.hasPointerCapture(id)) pad.releasePointerCapture(id);
  }
  function reset() {
    for (const id of pointers.keys()) release(id);
    state.buttons = state.yaw = state.pitch = state.x = state.y = 0;
  }
  pad.addEventListener("pointerdown", e => {
    if (e.button !== 0 || !mode) return;
    e.preventDefault();
    const target = e.target.closest("button,#stick,#look");
    if (!target || target.classList.contains("down")) return;
    const contact = {target, x:e.clientX, y:e.clientY};
    pad.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, contact);
    target.classList.add("down");
    if (target === stick) {
      const r = stick.getBoundingClientRect();
      contact.x = r.left + r.width / 2;
      contact.y = r.top + r.height / 2;
      contact.radius = r.width * .33;
      moveStick(e.clientX, e.clientY, contact);
    } else if (target === look) {
      contact.speed = 155 / Math.max(1, Math.min(innerWidth, innerHeight));
    } else state.buttons |= Number(target.dataset.action);
  });
  pad.addEventListener("pointermove", e => {
    const contact = pointers.get(e.pointerId);
    if (!contact) return;
    if (contact.target === stick) moveStick(e.clientX, e.clientY, contact);
    if (contact.target !== look) return;
    const speed = contact.speed;
    state.yaw += (e.clientX - contact.x) * speed;
    state.pitch += (contact.y - e.clientY) * speed * .74;
    contact.x = e.clientX;
    contact.y = e.clientY;
    if (!hint.hidden) hint.hidden = true;
  });
  for (const event of ["pointerup","pointercancel","lostpointercapture"])
    pad.addEventListener(event, e => release(e.pointerId));
  pad.addEventListener("contextmenu", e => e.preventDefault());

  window.addEventListener("blur", reset);
  window.addEventListener("resize", reset);
  document.addEventListener("visibilitychange", reset);
})();
