/**
 * Azur Lane Juustagram Maker — Interactive Frame-Aspect Image Cropper
 * Zero-dependency HiDPI Canvas cropper supporting mouse drag/wheel and mobile touch/pinch zoom.
 */

(function (global) {
  'use strict';

  const Juus = (global.Juus = global.Juus || {});

  const ASPECT_MAP = {
    '1:1': { ratio: 1, outW: 1280, outH: 1280, label: '1:1' },
    '4:5': { ratio: 4 / 5, outW: 1120, outH: 1400, label: '4:5' },
    '4:3': { ratio: 4 / 3, outW: 1440, outH: 1080, label: '4:3' },
    '3:4': { ratio: 3 / 4, outW: 1080, outH: 1440, label: '3:4' }
  };

  let initialized = false;
  let activeSession = null;

  let stageW = 560;
  let stageH = 380;
  let cropX = 0;
  let cropY = 0;
  let cropW = 300;
  let cropH = 300;

  let currentImg = null;
  let currentAspect = '1:1';
  let zoom = 1;
  let panX = 0;
  let panY = 0;
  let rotation = 0; // 0, 90, 180, 270
  let baseScale = 1;

  // Pointer & pinch tracking
  const activePointers = new Map();
  let dragStart = null;
  let pinchStart = null;

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function getEls() {
    return {
      modal: document.getElementById('image-cropper-modal'),
      stage: document.getElementById('cropper-stage'),
      canvas: document.getElementById('cropper-canvas'),
      zoomRange: document.getElementById('cropper-zoom-range'),
      zoomVal: document.getElementById('cropper-zoom-val'),
      sizeHint: document.getElementById('cropper-size-hint'),
      btnClose: document.getElementById('btn-close-cropper'),
      btnCancel: document.getElementById('btn-cropper-cancel'),
      btnRotate: document.getElementById('btn-cropper-rotate'),
      btnReset: document.getElementById('btn-cropper-reset'),
      btnSkip: document.getElementById('btn-cropper-skip'),
      btnConfirm: document.getElementById('btn-cropper-confirm')
    };
  }

  function getEffectiveDims() {
    if (!currentImg) return { effW: 1, effH: 1 };
    const natW = currentImg.naturalWidth || currentImg.width || 1;
    const natH = currentImg.naturalHeight || currentImg.height || 1;
    const swapped = rotation % 180 !== 0;
    return {
      natW,
      natH,
      effW: swapped ? natH : natW,
      effH: swapped ? natW : natH
    };
  }

  function computeGeometry() {
    const { stage, canvas } = getEls();
    if (!stage || !canvas) return;

    const rect = stage.getBoundingClientRect();
    stageW = Math.max(240, Math.floor(rect.width || 560));
    stageH = Math.max(220, Math.floor(rect.height || 360));

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(stageW * dpr);
    canvas.height = Math.round(stageH * dpr);
    canvas.style.width = `${stageW}px`;
    canvas.style.height = `${stageH}px`;

    const padX = Math.max(18, Math.round(stageW * 0.07));
    const padY = Math.max(18, Math.round(stageH * 0.08));
    const availW = Math.max(120, stageW - padX * 2);
    const availH = Math.max(120, stageH - padY * 2);

    const conf = ASPECT_MAP[currentAspect] || ASPECT_MAP['1:1'];
    if (availW / availH > conf.ratio) {
      cropH = availH;
      cropW = cropH * conf.ratio;
    } else {
      cropW = availW;
      cropH = cropW / conf.ratio;
    }
    cropX = (stageW - cropW) / 2;
    cropY = (stageH - cropH) / 2;

    if (currentImg) {
      const { effW, effH } = getEffectiveDims();
      baseScale = Math.max(cropW / effW, cropH / effH);
      clampPan();
    }
  }

  function clampPan() {
    if (!currentImg) return;
    const { effW, effH } = getEffectiveDims();
    const scale = baseScale * zoom;
    const maxPanX = Math.max(0, (effW * scale - cropW) / 2);
    const maxPanY = Math.max(0, (effH * scale - cropH) / 2);
    panX = clamp(panX, -maxPanX, maxPanX);
    panY = clamp(panY, -maxPanY, maxPanY);
  }

  function syncToolbar() {
    const { modal, zoomRange, zoomVal, sizeHint } = getEls();
    if (zoomRange && document.activeElement !== zoomRange) {
      zoomRange.value = String(zoom.toFixed(2));
    }
    if (zoomVal) {
      zoomVal.textContent = `${Math.round(zoom * 100)}%`;
    }
    if (modal) {
      modal.querySelectorAll('[data-crop-aspect]').forEach((btn) => {
        const active = btn.dataset.cropAspect === currentAspect;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
    }
    if (sizeHint && currentImg) {
      const conf = ASPECT_MAP[currentAspect] || ASPECT_MAP['1:1'];
      const { natW, natH } = getEffectiveDims();
      sizeHint.textContent = `原图 ${natW}×${natH} · 裁剪比例 ${conf.label}`;
    }
  }

  function draw() {
    const { canvas } = getEls();
    if (!canvas || !currentImg) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = canvas.width / stageW;
    ctx.save();
    ctx.scale(dpr, dpr);

    // Dark studio canvas background
    ctx.fillStyle = '#161a20';
    ctx.fillRect(0, 0, stageW, stageH);

    // Draw positioned & rotated image
    const { natW, natH } = getEffectiveDims();
    const scale = baseScale * zoom;
    ctx.save();
    ctx.translate(stageW / 2 + panX, stageH / 2 + panY);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.scale(scale, scale);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(currentImg, -natW / 2, -natH / 2, natW, natH);
    ctx.restore();

    // Semi-transparent outer mask outside crop box
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, stageW, stageH);
    ctx.rect(cropX, cropY, cropW, cropH);
    ctx.fillStyle = 'rgba(12, 16, 22, 0.64)';
    ctx.fill('evenodd');
    ctx.restore();

    // Subtle 3x3 rule-of-thirds grid inside crop box
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cropX + cropW / 3, cropY);
    ctx.lineTo(cropX + cropW / 3, cropY + cropH);
    ctx.moveTo(cropX + (cropW * 2) / 3, cropY);
    ctx.lineTo(cropX + (cropW * 2) / 3, cropY + cropH);
    ctx.moveTo(cropX, cropY + cropH / 3);
    ctx.lineTo(cropX + cropW, cropY + cropH / 3);
    ctx.moveTo(cropX, cropY + (cropH * 2) / 3);
    ctx.lineTo(cropX + cropW, cropY + (cropH * 2) / 3);
    ctx.stroke();

    // Crisp crop border
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cropX + 0.5, cropY + 0.5, cropW - 1, cropH - 1);

    // Corner L-handles (visual framing cues)
    const arm = 16;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    // Top-left
    ctx.moveTo(cropX, cropY + arm);
    ctx.lineTo(cropX, cropY);
    ctx.lineTo(cropX + arm, cropY);
    // Top-right
    ctx.moveTo(cropX + cropW - arm, cropY);
    ctx.lineTo(cropX + cropW, cropY);
    ctx.lineTo(cropX + cropW, cropY + arm);
    // Bottom-left
    ctx.moveTo(cropX, cropY + cropH - arm);
    ctx.lineTo(cropX, cropY + cropH);
    ctx.lineTo(cropX + arm, cropY + cropH);
    // Bottom-right
    ctx.moveTo(cropX + cropW - arm, cropY + cropH);
    ctx.lineTo(cropX + cropW, cropY + cropH);
    ctx.lineTo(cropX + cropW, cropY + cropH - arm);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  function exportCroppedDataUrl() {
    if (!currentImg) return '';
    const conf = ASPECT_MAP[currentAspect] || ASPECT_MAP['1:1'];
    const { natW, natH } = getEffectiveDims();
    const scale = baseScale * zoom;

    // Preserve sharpness without upscaling tiny images unnecessarily
    const sourceCropW = cropW / scale;
    const outW = Math.min(conf.outW, Math.max(480, Math.round(sourceCropW)));
    const outH = Math.round(outW / conf.ratio);

    const outCanvas = document.createElement('canvas');
    outCanvas.width = outW;
    outCanvas.height = outH;
    const ctx = outCanvas.getContext('2d');
    if (!ctx) return '';

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, outW, outH);

    const outRatio = outW / cropW;
    ctx.save();
    ctx.translate(outW / 2 + panX * outRatio, outH / 2 + panY * outRatio);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.scale(scale * outRatio, scale * outRatio);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(currentImg, -natW / 2, -natH / 2, natW, natH);
    ctx.restore();

    try {
      return outCanvas.toDataURL('image/jpeg', 0.92);
    } catch (err) {
      console.error('[Juustagram] Crop canvas export failed:', err);
      throw err;
    }
  }

  function closeCropper() {
    const { modal } = getEls();
    if (!modal) return;
    modal.hidden = true;
    modal.classList.remove('open');
    activePointers.clear();
    dragStart = null;
    pinchStart = null;
    activeSession = null;
    currentImg = null;
  }

  function setZoom(nextZoom) {
    const clamped = clamp(nextZoom, 1, 3.5);
    if (Math.abs(clamped - zoom) < 0.0005) return;
    const ratio = clamped / zoom;
    zoom = clamped;
    panX *= ratio;
    panY *= ratio;
    clampPan();
    syncToolbar();
    draw();
  }

  function handlePointerDown(e) {
    if (!currentImg) return;
    const { canvas } = getEls();
    canvas?.setPointerCapture?.(e.pointerId);
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size === 1) {
      dragStart = { x: e.clientX, y: e.clientY, panX, panY };
      pinchStart = null;
    } else if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      pinchStart = { dist: Math.max(10, dist), zoom, midX, midY, panX, panY };
      dragStart = null;
    }
  }

  function handlePointerMove(e) {
    if (!currentImg || !activePointers.has(e.pointerId)) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size === 2 && pinchStart) {
      const pts = Array.from(activePointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      const nextZoom = clamp(pinchStart.zoom * (dist / pinchStart.dist), 1, 3.5);
      const ratio = nextZoom / pinchStart.zoom;
      zoom = nextZoom;
      panX = pinchStart.panX * ratio + (midX - pinchStart.midX);
      panY = pinchStart.panY * ratio + (midY - pinchStart.midY);
      clampPan();
      syncToolbar();
      draw();
    } else if (activePointers.size === 1 && dragStart) {
      panX = dragStart.panX + (e.clientX - dragStart.x);
      panY = dragStart.panY + (e.clientY - dragStart.y);
      clampPan();
      draw();
    }
  }

  function handlePointerUp(e) {
    activePointers.delete(e.pointerId);
    if (activePointers.size === 1) {
      const remaining = Array.from(activePointers.values())[0];
      dragStart = { x: remaining.x, y: remaining.y, panX, panY };
      pinchStart = null;
    } else {
      dragStart = null;
      pinchStart = null;
    }
  }

  function initCropperDom() {
    if (initialized) return;
    initialized = true;

    const {
      modal,
      canvas,
      zoomRange,
      btnClose,
      btnCancel,
      btnRotate,
      btnReset,
      btnSkip,
      btnConfirm
    } = getEls();
    if (!modal || !canvas) return;

    btnClose?.addEventListener('click', closeCropper);
    btnCancel?.addEventListener('click', closeCropper);

    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeCropper();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !modal.hidden) {
        closeCropper();
      }
    });

    modal.querySelectorAll('[data-crop-aspect]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextAspect = btn.dataset.cropAspect;
        if (!ASPECT_MAP[nextAspect] || nextAspect === currentAspect) return;
        currentAspect = nextAspect;
        zoom = 1;
        panX = 0;
        panY = 0;
        computeGeometry();
        syncToolbar();
        draw();
      });
    });

    zoomRange?.addEventListener('input', (e) => {
      setZoom(Number(e.target.value) || 1);
    });

    btnRotate?.addEventListener('click', () => {
      rotation = (rotation + 90) % 360;
      panX = 0;
      panY = 0;
      computeGeometry();
      syncToolbar();
      draw();
    });

    btnReset?.addEventListener('click', () => {
      zoom = 1;
      panX = 0;
      panY = 0;
      rotation = 0;
      computeGeometry();
      syncToolbar();
      draw();
    });

    btnSkip?.addEventListener('click', () => {
      const cb = activeSession?.onUseOriginal;
      const aspect = currentAspect;
      closeCropper();
      if (typeof cb === 'function') cb({ aspect });
    });

    btnConfirm?.addEventListener('click', () => {
      if (!currentImg || !activeSession) return;
      try {
        const dataUrl = exportCroppedDataUrl();
        const cb = activeSession.onConfirm;
        const aspect = currentAspect;
        closeCropper();
        if (typeof cb === 'function') cb({ dataUrl, aspect });
      } catch (err) {
        Juus.state?.emitToast?.('当前图片受浏览器本地文件安全策略限制无法裁剪，请重新上传本地图片或通过 HTTP 访问', 'warning');
      }
    });

    canvas.addEventListener('pointerdown', handlePointerDown);
    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('pointerup', handlePointerUp);
    canvas.addEventListener('pointercancel', handlePointerUp);
    canvas.addEventListener(
      'wheel',
      (e) => {
        if (!currentImg) return;
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.12 : -0.12;
        setZoom(zoom + delta);
      },
      { passive: false }
    );

    window.addEventListener('resize', () => {
      if (modal.hidden || !currentImg) return;
      computeGeometry();
      draw();
    });
  }

  function openImageCropper({ src, initialAspect = '1:1', allowSkip = true, onConfirm, onUseOriginal }) {
    initCropperDom();
    const { modal, btnSkip } = getEls();
    if (!modal || !src) return;

    const img = new Image();
    if (window.location.protocol !== 'file:' && !src.startsWith('data:') && !src.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }

    img.onload = () => {
      currentImg = img;
      currentAspect = ASPECT_MAP[initialAspect] ? initialAspect : '1:1';
      zoom = 1;
      panX = 0;
      panY = 0;
      rotation = 0;
      activeSession = { onConfirm, onUseOriginal };

      if (btnSkip) btnSkip.hidden = !allowSkip;

      modal.hidden = false;
      modal.classList.add('open');

      requestAnimationFrame(() => {
        computeGeometry();
        syncToolbar();
        draw();
      });
    };

    img.onerror = () => {
      Juus.state?.emitToast?.('无法加载图片进入裁剪器，请重试', 'error');
    };

    img.src = src;
  }

  Juus.cropper = {
    openImageCropper,
    closeCropper
  };
})(window);
