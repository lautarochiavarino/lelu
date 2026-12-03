(function () {
  var fotos = document.querySelectorAll("main figure img");
  if (!fotos.length) return;

  var lupa = document.createElement("canvas");
  lupa.className = "lupa";
  lupa.hidden = true;
  lupa.setAttribute("aria-hidden", "true");
  document.body.appendChild(lupa);
  var ctx = lupa.getContext("2d");
  if (!ctx) return;

  var vista = document.createElement("div");
  vista.className = "vista";
  vista.hidden = true;
  vista.setAttribute("role", "dialog");
  vista.setAttribute("aria-modal", "true");
  var figura = document.createElement("figure");
  var vistaImg = document.createElement("img");
  var vistaCap = document.createElement("figcaption");
  var cerrarBtn = document.createElement("button");
  cerrarBtn.type = "button";
  cerrarBtn.textContent = "Cerrar";
  figura.appendChild(vistaImg);
  figura.appendChild(vistaCap);
  vista.appendChild(figura);
  vista.appendChild(cerrarBtn);
  document.body.appendChild(vista);

  var ladoActual = 0;
  var silencioHasta = 0;
  var marco = 0;
  var pendiente = null;
  var activa = null;

  function ladoDe() {
    var ancho = window.innerWidth || 360;
    return Math.round(Math.min(196, Math.max(140, ancho * 0.32)));
  }

  function aumento(img, rect) {
    var cabe = img.naturalWidth / rect.width;
    if (!cabe || cabe < 0) return 2;
    var mag = Math.min(2, cabe * 1.5);
    return mag < 1.45 ? 1.45 : mag;
  }

  function preparar(lado) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var buf = Math.round(lado * dpr);
    if (lupa.width !== buf || ladoActual !== lado) {
      lupa.width = buf;
      lupa.height = buf;
      lupa.style.width = lado + "px";
      lupa.style.height = lado + "px";
      ladoActual = lado;
    }
    return dpr;
  }

  function ocultar() {
    lupa.hidden = true;
    if (activa) {
      activa.classList.remove("lupa-activa");
      activa = null;
    }
  }

  function mover(img, cx, cy) {
    if (!vista.hidden) return;
    if (!img.naturalWidth || !img.naturalHeight) return;
    var rect = img.getBoundingClientRect();
    var x = cx - rect.left;
    var y = cy - rect.top;
    if (x < 0 || y < 0 || x > rect.width || y > rect.height) {
      ocultar();
      return;
    }
    var lado = ladoDe();
    var dpr = preparar(lado);
    var mag = aumento(img, rect);
    var sw = (lado / mag) * (img.naturalWidth / rect.width);
    var sh = (lado / mag) * (img.naturalHeight / rect.height);
    var sx = x / rect.width * img.naturalWidth - sw / 2;
    var sy = y / rect.height * img.naturalHeight - sh / 2;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, lado, lado);
    ctx.fillStyle = "#fbf8f3";
    ctx.beginPath();
    ctx.arc(lado / 2, lado / 2, lado / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.arc(lado / 2, lado / 2, lado / 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, lado, lado);
    ctx.restore();

    lupa.style.left = (cx - lado / 2) + "px";
    lupa.style.top = (cy - lado / 2) + "px";
    lupa.hidden = false;
    if (activa && activa !== img) activa.classList.remove("lupa-activa");
    img.classList.add("lupa-activa");
    activa = img;
  }

  function agendar(img, cx, cy) {
    pendiente = { img: img, x: cx, y: cy };
    if (marco) return;
    marco = window.requestAnimationFrame(function () {
      marco = 0;
      var pedido = pendiente;
      pendiente = null;
      if (pedido) mover(pedido.img, pedido.x, pedido.y);
    });
  }

  function textoPie(img) {
    var fig = img.parentNode;
    if (!fig || fig.tagName !== "FIGURE") return "";
    var caps = fig.getElementsByTagName("figcaption");
    return caps.length ? caps[0].textContent : "";
  }

  function abrir(img) {
    ocultar();
    var texto = textoPie(img);
    vistaImg.src = img.currentSrc || img.src;
    vistaImg.alt = img.alt || "";
    vistaCap.textContent = texto;
    if (texto) {
      vistaCap.hidden = false;
      vistaCap.id = "vista-titulo";
      vista.removeAttribute("aria-label");
      vista.setAttribute("aria-labelledby", "vista-titulo");
    } else {
      vistaCap.hidden = true;
      vistaCap.removeAttribute("id");
      vista.removeAttribute("aria-labelledby");
      vista.setAttribute("aria-label", img.alt || "Foto en grande");
    }
    vista.dataset.origen = img.src;
    vista.hidden = false;
    document.body.classList.add("vista-abierta");
    try {
      cerrarBtn.focus({ preventScroll: true });
    } catch (err) {
      cerrarBtn.focus();
    }
  }

  function cerrar() {
    if (vista.hidden) return;
    vista.hidden = true;
    vistaImg.removeAttribute("src");
    delete vista.dataset.origen;
    document.body.classList.remove("vista-abierta");
  }

  function alternar(img) {
    if (!vista.hidden && vista.dataset.origen === img.src) cerrar();
    else abrir(img);
  }

  Array.prototype.forEach.call(fotos, function (img) {
    img.classList.add("con-zoom");

    img.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") return;
      if (Date.now() < silencioHasta) return;
      agendar(img, e.clientX, e.clientY);
    });

    img.addEventListener("pointerleave", function (e) {
      if (e.pointerType === "touch") return;
      pendiente = null;
      ocultar();
    });

    img.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "touch") {
        silencioHasta = Date.now() + 900;
        img.setAttribute("data-toque", "1");
        pendiente = null;
        ocultar();
      } else {
        img.removeAttribute("data-toque");
      }
    });

    img.addEventListener("click", function (e) {
      if (img.getAttribute("data-toque") !== "1") return;
      img.removeAttribute("data-toque");
      e.preventDefault();
      alternar(img);
    });
  });

  cerrarBtn.addEventListener("click", function (e) {
    e.stopPropagation();
    cerrar();
  });

  vista.addEventListener("click", cerrar);

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" || e.key === "Esc") cerrar();
  });

  window.addEventListener("scroll", function () {
    pendiente = null;
    ocultar();
  }, true);
})();
