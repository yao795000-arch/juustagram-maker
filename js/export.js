(function (global) {
  'use strict';

  const Juus = (global.Juus = global.Juus || {});
  const { getState, emitToast, FALLBACK_AVATAR_SVG } = Juus.state;

  const FONT_STACK =
    '"PingFang SC", "Microsoft YaHei", "Hiragino Sans GB", "Noto Sans SC", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

  const FILTER_MAP = {
    none: 'none',
    warm: 'sepia(0.18) saturate(1.18) brightness(1.04) contrast(1.02)',
    sakura: 'saturate(1.14) hue-rotate(-10deg) brightness(1.06) contrast(0.98)',
    film: 'contrast(1.08) saturate(0.86) sepia(0.14) brightness(0.98)',
    crisp: 'contrast(1.1) saturate(1.18) brightness(1.03)'
  };

  const FILE_PROTOCOL_EXPORT_HINT =
    '直接双击 HTML 打开时浏览器限制画布导出，请双击运行 start-server.bat 通过 http://127.0.0.1:8080 打开即可一键导出高清 PNG！';

  function loadImage(src) {
    return new Promise((resolve) => {
      if (!src) {
        resolve(null);
        return;
      }
      const img = new Image();
      const isHttp = global.location && (global.location.protocol === 'http:' || global.location.protocol === 'https:');
      if (isHttp && !String(src).startsWith('data:')) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function drawCustomRoundedRect(ctx, x, y, w, h, tl, tr, br, bl) {
    ctx.beginPath();
    ctx.moveTo(x + tl, y);
    ctx.lineTo(x + w - tr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
    ctx.lineTo(x + w, y + h - br);
    ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
    ctx.lineTo(x + bl, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
    ctx.lineTo(x, y + tl);
    ctx.quadraticCurveTo(x, y, x + tl, y);
    ctx.closePath();
  }

  function tokenizeRichText(text) {
    const lines = String(text || '').split(/\r?\n/);
    return lines.map((line) => {
      const tokens = [];
      const regex = /(#[^\s#@]+|@[^\s#@]+)/g;
      let lastIndex = 0;
      let match;
      while ((match = regex.exec(line)) !== null) {
        if (match.index > lastIndex) {
          tokens.push({ text: line.slice(lastIndex, match.index), type: 'plain' });
        }
        const val = match[0];
        tokens.push({
          text: val,
          type: val.startsWith('#') ? 'hashtag' : 'mention'
        });
        lastIndex = regex.lastIndex;
      }
      if (lastIndex < line.length) {
        tokens.push({ text: line.slice(lastIndex), type: 'plain' });
      }
      return tokens;
    });
  }

  function layoutRichLines(ctx, text, maxWidth, font, boldPrefix = '') {
    ctx.save();
    const paragraphs = tokenizeRichText(text);
    const visualLines = [];
    const boldFont = font.replace(/^\d+/, '600');

    paragraphs.forEach((tokens, pIdx) => {
      let currentLine = [];
      let currentWidth = 0;

      if (pIdx === 0 && boldPrefix) {
        ctx.font = boldFont;
        const pw = ctx.measureText(boldPrefix).width;
        currentLine.push({ text: boldPrefix, type: 'boldPrefix', width: pw, font: boldFont });
        currentWidth += pw;
      }

      ctx.font = font;
      if (tokens.length === 0) {
        visualLines.push(currentLine);
        return;
      }

      for (const token of tokens) {
        const units = token.text.match(/[A-Za-z0-9_.\-#@']+|\s+|./gu) || [];
        for (const unit of units) {
          const w = ctx.measureText(unit).width;
          if (currentWidth + w > maxWidth && currentLine.length > 0) {
            visualLines.push(currentLine);
            currentLine = [];
            currentWidth = 0;
            if (/^\s+$/.test(unit)) continue;
          }
          if (w > maxWidth && unit.length > 1) {
            for (const ch of [...unit]) {
              const cw = ctx.measureText(ch).width;
              if (currentWidth + cw > maxWidth && currentLine.length > 0) {
                visualLines.push(currentLine);
                currentLine = [];
                currentWidth = 0;
              }
              currentLine.push({ text: ch, type: token.type, width: cw, font });
              currentWidth += cw;
            }
          } else {
            currentLine.push({ text: unit, type: token.type, width: w, font });
            currentWidth += w;
          }
        }
      }
      if (currentLine.length > 0) {
        visualLines.push(currentLine);
      }
    });

    ctx.restore();
    return visualLines;
  }

  function drawRichLines(ctx, lines, x, startY, lineHeight, defaultFont, baseColor = '#2B3038') {
    ctx.save();
    ctx.textBaseline = 'top';
    let y = startY;
    for (const segs of lines) {
      let cx = x;
      for (const seg of segs) {
        ctx.font = seg.font || defaultFont;
        if (seg.type === 'boldPrefix') {
          ctx.fillStyle = '#1E242D';
        } else if (seg.type === 'hashtag') {
          ctx.fillStyle = '#3A82F6';
        } else if (seg.type === 'mention') {
          ctx.fillStyle = '#FF5C8A';
        } else {
          ctx.fillStyle = baseColor;
        }
        ctx.fillText(seg.text, cx, y);
        cx += seg.width;
      }
      y += lineHeight;
    }
    ctx.restore();
    return y;
  }

  function drawCircularAvatar(ctx, img, cx, cy, radius, opts = {}) {
    const { bgColor = '#F2F5FA', ringColor = '#D2D8E0', ringWidth = 1.5, goldDouble = false } = opts;
    ctx.save();

    if (goldDouble) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius + 2.5, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#C5B388';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = bgColor;
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius - 0.8, 0, Math.PI * 2);
    ctx.clip();

    if (img && img.naturalWidth && img.naturalHeight) {
      const iw = img.naturalWidth;
      const ih = img.naturalHeight;
      const d = radius * 2;
      const scale = Math.min(d / iw, d / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
    }
    ctx.restore();

    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.strokeStyle = goldDouble ? '#DFD4B8' : ringColor;
    ctx.lineWidth = ringWidth;
    ctx.stroke();
    ctx.restore();
  }

  // Official verified double-diamond emblem (❖) in periwinkle blue (open double-diamond matching game UI)
  function drawVerifiedDiamond(ctx, cx, cy, size = 13) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = '#758BD8';
    ctx.lineWidth = 1.75;
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(size, 0);
    ctx.lineTo(0, size);
    ctx.lineTo(-size, 0);
    ctx.closePath();
    ctx.stroke();

    const inner = size * 0.62;
    ctx.fillStyle = '#8FA3E4';
    ctx.beginPath();
    ctx.moveTo(0, -inner);
    ctx.lineTo(inner, 0);
    ctx.lineTo(0, inner);
    ctx.lineTo(-inner, 0);
    ctx.closePath();
    ctx.fill();

    // Small white check/chevron accent inside
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.7;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-3.6, 0.2);
    ctx.lineTo(-0.8, 3.0);
    ctx.lineTo(4.0, -2.6);
    ctx.stroke();
    ctx.restore();
  }

  // Official left-rail Manjuu rounded-square dark navy badge
  function drawRailManjuuLogo(ctx, x, y, size) {
    ctx.save();
    drawRoundedRect(ctx, x, y, size, size, 5);
    ctx.fillStyle = '#1E466E';
    ctx.fill();

    const cx = x + size / 2;
    const cy = y + size * 0.56;
    const r = size * 0.34;
    ctx.fillStyle = '#74C9EE';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    // Little top sprout
    ctx.beginPath();
    ctx.ellipse(cx, cy - r * 1.12, r * 0.28, r * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    // Tiny eyes
    ctx.fillStyle = '#1E466E';
    ctx.beginPath();
    ctx.arc(cx - r * 0.35, cy - r * 0.08, 1.3, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.35, cy - r * 0.08, 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Official bottom-left speech bubble icon on cyan rail
  function drawRailFeedIcon(ctx, cx, cy) {
    ctx.save();
    ctx.fillStyle = 'rgba(72, 166, 212, 0.65)';
    drawRoundedRect(ctx, cx - 18, cy - 13, 36, 23, 3);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + 3, cy + 10);
    ctx.lineTo(cx + 12, cy + 17);
    ctx.lineTo(cx + 12, cy + 10);
    ctx.closePath();
    ctx.fill();

    // 3 small light dots inside
    ctx.fillStyle = '#C7ECF9';
    [-8, 0, 8].forEach((dx) => {
      ctx.fillRect(cx + dx - 1.6, cy - 3.5, 3.2, 3.2);
    });
    ctx.restore();
  }

  // Official active camera aperture white square button on cyan rail
  function drawRailApertureButton(ctx, cx, cy) {
    ctx.save();
    ctx.shadowColor = 'rgba(20, 90, 140, 0.20)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 3;
    drawRoundedRect(ctx, cx - 35, cy - 35, 70, 70, 9);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(cx, cy);
    const r = 22;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = '#4BB4E8';
    ctx.fill();

    // 6 white shutter blade lines radiating from inner hexagon
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 6;
      const sx = Math.cos(a) * 7.2;
      const sy = Math.sin(a) * 7.2;
      const ex = Math.cos(a + 0.58) * (r + 1);
      const ey = Math.sin(a + 0.58) * (r + 1);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(0, 0, 6.8, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.restore();
  }

  function drawWhiteHeart(ctx, x, y, size, liked) {
    ctx.save();
    ctx.translate(x, y);
    const s = size / 24;
    ctx.scale(s, s);
    ctx.beginPath();
    ctx.moveTo(12, 21.1);
    ctx.bezierCurveTo(10.55, 19.8, 2.2, 15.1, 2.2, 8.6);
    ctx.bezierCurveTo(2.2, 5.5, 4.6, 3.2, 7.6, 3.2);
    ctx.bezierCurveTo(9.3, 3.2, 11.0, 4.0, 12, 5.3);
    ctx.bezierCurveTo(13.0, 4.0, 14.7, 3.2, 16.4, 3.2);
    ctx.bezierCurveTo(19.4, 3.2, 21.8, 5.5, 21.8, 8.6);
    ctx.bezierCurveTo(21.8, 15.1, 13.45, 19.8, 12, 21.1);
    ctx.closePath();
    if (liked) {
      ctx.fillStyle = '#FF5A79';
      ctx.fill();
      ctx.strokeStyle = '#FF5A79';
    } else {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
    }
    ctx.lineWidth = 1.9;
    ctx.stroke();
    ctx.restore();
  }

  function drawOutlineCommentBubble(ctx, x, y, size, color = 'rgba(255,255,255,0.94)') {
    ctx.save();
    ctx.translate(x, y);
    const s = size / 24;
    ctx.scale(s, s);
    ctx.beginPath();
    ctx.arc(12, 11.5, 8.5, 0.45, Math.PI * 2 - 0.15);
    ctx.lineTo(20.5, 20.5);
    ctx.closePath();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.85;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
  }

  function drawPaperPlane(ctx, x, y, size) {
    ctx.save();
    ctx.translate(x, y);
    const s = size / 24;
    ctx.scale(s, s);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.lineWidth = 1.85;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(22, 3);
    ctx.lineTo(2, 9.5);
    ctx.lineTo(10.5, 13.5);
    ctx.lineTo(14.5, 22);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(22, 3);
    ctx.lineTo(10.5, 13.5);
    ctx.stroke();
    ctx.restore();
  }

  function drawMoreDotsButton(ctx, cx, cy, r = 16) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = '#B8BFC9';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#9EA7B3';
    [-5.5, 0, 5.5].forEach((dx) => {
      ctx.beginPath();
      ctx.arc(cx + dx, cy, 1.8, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  function drawCoverPhoto(ctx, img, x, y, w, h, imgConf = {}) {
    ctx.save();
    drawRoundedRect(ctx, x, y, w, h, 2);
    ctx.clip();

    ctx.fillStyle = '#DCE2EC';
    ctx.fillRect(x, y, w, h);

    if (img && img.naturalWidth && img.naturalHeight) {
      const iw = img.naturalWidth;
      const ih = img.naturalHeight;
      const baseScale = Math.max(w / iw, h / ih);
      const zoom = Number(imgConf.zoom) || 1;
      const offsetX = Number(imgConf.offsetX) || 0;
      const offsetY = Number(imgConf.offsetY) || 0;

      const dw = iw * baseScale * zoom;
      const dh = ih * baseScale * zoom;
      const tx = (offsetX / 100) * w * zoom;
      const ty = (offsetY / 100) * h * zoom;
      const dx = x + (w - dw) / 2 + tx;
      const dy = y + (h - dh) / 2 + ty;

      const filterCss = FILTER_MAP[imgConf.filter] || 'none';
      if ('filter' in ctx && filterCss !== 'none') {
        ctx.filter = filterCss;
      }
      ctx.drawImage(img, dx, dy, dw, dh);
      ctx.filter = 'none';
    }
    ctx.restore();
  }

  function drawBlurredBackdrop(ctx, img, x, y, w, h, opacity = 1) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    ctx.fillStyle = '#C9B9CC';
    ctx.fillRect(x, y, w, h);

    if (img && img.naturalWidth && img.naturalHeight) {
      const iw = img.naturalWidth;
      const ih = img.naturalHeight;
      const scale = Math.max(w / iw, h / ih) * 1.24;
      const dw = iw * scale;
      const dh = ih * scale;
      ctx.globalAlpha = opacity;
      if ('filter' in ctx) {
        ctx.filter = 'blur(30px) saturate(1.06) brightness(1.06)';
      }
      ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
      ctx.filter = 'none';
    }
    ctx.restore();
  }

  function isSecurityTaintError(err) {
    if (!err) return false;
    const name = String(err.name || '');
    const msg = String(err.message || '');
    return name === 'SecurityError' || /tainted|insecure|cross-origin|security/i.test(msg);
  }

  async function exportPostAsPng(post) {
    if (!post) {
      emitToast('当前没有可导出的动态', 'warning');
      return;
    }

    emitToast('正在生成游戏原版 2x 高清 PNG...', 'info');

    const qr = getState().quickReply || {};
    const avatarUrls = [post.authorAvatar, qr.avatar];
    for (const c of post.comments || []) {
      avatarUrls.push(c.avatar);
      for (const r of c.replies || []) {
        avatarUrls.push(r.avatar);
      }
    }
    const uniqueUrls = [...new Set(avatarUrls.filter(Boolean))];
    const [photoImg, fallbackAvatarImg, ...loadedAvatars] = await Promise.all([
      loadImage(post.image?.src),
      loadImage(FALLBACK_AVATAR_SVG),
      ...uniqueUrls.map((u) => loadImage(u))
    ]);

    const avatarMap = new Map();
    uniqueUrls.forEach((u, i) => {
      avatarMap.set(u, loadedAvatars[i] || fallbackAvatarImg);
    });

    // Pixel-calibrated official Juustagram geometry matching reference (2000x1074 => 1280x688, 1.86:1)
    const scale = 2;
    const totalW = 1280;
    const railW = 122; // 9.53%
    const topBarH = 42; // 6.10%
    const mainW = totalW - railW; // 1158
    const photoColW = 636; // 49.69% of totalW
    const rightColW = mainW - photoColW; // 522 (40.78% of totalW)
    const rightColX = railW + photoColW;

    const aspect = post.image?.aspect || '1:1';
    let photoW = 532; // 41.56% of totalW, 77.3% of 688 height — exact match to reference 830/2000 & 830/1074
    let photoH = 532;
    if (aspect === '4:5') {
      photoW = 426;
      photoH = 532;
    } else if (aspect === '4:3') {
      photoW = 532;
      photoH = 399;
    } else if (aspect === '3:4') {
      photoW = 399;
      photoH = 532;
    }

    const scratch = document.createElement('canvas').getContext('2d');
    const rightPadL = 36;
    const rightPadR = 24;
    const captionFont = `400 20.5px ${FONT_STACK}`;
    const captionLineH = 30;
    const captionLines = layoutRichLines(scratch, post.caption || '', rightColW - rightPadL - rightPadR, captionFont);

    const cardW = rightColW - rightPadL - rightPadR; // 462
    const cardPadX = 18;
    const cardPadTop = 17;
    const cardPadBot = 16;
    const cAvatarR = 24; // 48px diameter
    const rAvatarR = 21; // 42px diameter
    const commentFont = `400 19.5px ${FONT_STACK}`;
    const commentLineH = 28;
    const replyFont = `400 19px ${FONT_STACK}`;
    const replyLineH = 27;

    const measuredCards = (post.comments || []).map((c) => {
      const topPrefix = `${c.authorId || 'Shipgirl'}.`;
      const replyTag = c.replyTo ? `回复 @${c.replyTo} ` : '';
      const topTextMaxW = cardW - cardPadX * 2 - cAvatarR * 2 - 14;
      const topLines = layoutRichLines(scratch, `${replyTag}${c.text || ''}`, topTextMaxW, commentFont, topPrefix);
      const topBlockH = Math.max(cAvatarR * 2, topLines.length * commentLineH);

      const metaH = 34;
      const measuredReplies = (c.replies || []).map((r) => {
        const rPrefix = `${r.authorId || 'Shipgirl'}.`;
        const rTextMaxW = cardW - cardPadX * 2 - (cAvatarR * 2 + 14) - (rAvatarR * 2 + 12);
        const rLines = layoutRichLines(scratch, r.text || '', rTextMaxW, replyFont, rPrefix);
        const rBlockH = Math.max(rAvatarR * 2, rLines.length * replyLineH);
        return { reply: r, lines: rLines, blockH: rBlockH };
      });

      const repliesTotalH = measuredReplies.reduce((acc, item) => acc + item.blockH + 16, 0);
      const cardH =
        cardPadTop +
        topBlockH +
        10 +
        metaH +
        (measuredReplies.length ? 12 + repliesTotalH - 6 : 0) +
        cardPadBot;
      return { comment: c, topLines, topBlockH, measuredReplies, cardH };
    });

    const authorHeaderH = 138; // 20.1% of 688 — matches reference y=66..282
    const captionTopGap = 28;
    const captionBotGap = 24;
    const captionBlockH = captionTopGap + Math.max(1, captionLines.length) * captionLineH + captionBotGap + 22;
    const commentsTotalH = measuredCards.reduce((sum, item) => sum + item.cardH + 14, 0) + 12;
    const bottomInputH = 58; // 8.4% of 688 — matches reference y=986..1074

    const baseBodyH = 646; // 42 + 646 = 688 (exact 1.8605:1 reference aspect)
    const minBodyH = Math.max(baseBodyH, photoH + 114);
    const rightNeededH = authorHeaderH + captionBlockH + commentsTotalH + bottomInputH;
    const bodyH = Math.max(minBodyH, rightNeededH);
    const totalH = topBarH + bodyH;

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(totalW * scale);
    canvas.height = Math.round(totalH * scale);
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);

    // 1. Center Photo Stage Ambient Blurred Backdrop (bright, soft pastel blur matching game UI)
    drawBlurredBackdrop(ctx, photoImg, railW, topBarH, photoColW, bodyH, 1);

    // Soft airy tint + subtle bottom scrim for crisp white icons & metadata
    const scrimGrad = ctx.createLinearGradient(railW, topBarH, railW, totalH);
    scrimGrad.addColorStop(0, 'rgba(255, 255, 255, 0.18)');
    scrimGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0.04)');
    scrimGrad.addColorStop(0.84, 'rgba(42, 32, 44, 0.16)');
    scrimGrad.addColorStop(1, 'rgba(38, 28, 40, 0.38)');
    ctx.fillStyle = scrimGrad;
    ctx.fillRect(railW, topBarH, photoColW, bodyH);

    // 2. Right Pane Frosted Glass Backdrop
    drawBlurredBackdrop(ctx, photoImg, rightColX, topBarH, rightColW, bodyH, 0.28);
    ctx.fillStyle = 'rgba(235, 240, 247, 0.90)';
    ctx.fillRect(rightColX, topBarH, rightColW, bodyH);

    // 3. Top Translucent Cool-Gray Header Bar
    ctx.fillStyle = 'rgba(142, 148, 156, 0.92)';
    ctx.fillRect(railW, 0, mainW, topBarH);

    // Left JUUSTAGRAM pill (tight authentic uppercase tracking)
    drawRoundedRect(ctx, railW + 16, 10, 152, 22, 3);
    ctx.fillStyle = '#DFE4E9';
    ctx.fill();
    ctx.fillStyle = '#8F969F';
    ctx.font = `600 14px ${FONT_STACK}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillText('JUUSTAGRAM', railW + 16 + 76, 21.5);
    ctx.textAlign = 'left';

    // Far-right ? button
    drawRoundedRect(ctx, totalW - 40, 8, 26, 26, 3);
    ctx.fillStyle = '#E5E9ED';
    ctx.fill();
    ctx.fillStyle = '#8C949E';
    ctx.font = `700 16px ${FONT_STACK}`;
    ctx.textAlign = 'center';
    ctx.fillText('?', totalW - 27, 21.5);
    ctx.textAlign = 'left';

    // 4. Center Photo + Bottom White Icons & Meta (exact reference placement: top +31px, bottom strip 83px)
    const photoX = railW + Math.round((photoColW - photoW) / 2);
    const photoY = topBarH + Math.max(30, Math.round((bodyH - photoH - 83) / 2));
    drawCoverPhoto(ctx, photoImg, photoX, photoY, photoW, photoH, post.image || {});

    // Bottom Action Row (aligned flush with photo left/right edges)
    const iconsY = photoY + photoH + 14;
    drawWhiteHeart(ctx, photoX, iconsY, 30, Boolean(post.liked));
    drawOutlineCommentBubble(ctx, photoX + 46, iconsY, 29, 'rgba(255, 255, 255, 0.95)');
    drawPaperPlane(ctx, photoX + photoW - 30, iconsY, 29);

    // Likes & Timestamp Row (large crisp 19.5px text near bottom)
    const metaY = iconsY + 47;
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.30)';
    ctx.shadowBlur = 5;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `500 19.5px ${FONT_STACK}`;
    ctx.textBaseline = 'middle';
    const likesText = `${Number(post.likes || 0).toLocaleString('en-US')} 次赞`;
    ctx.fillText(likesText, photoX, metaY);

    ctx.textAlign = 'right';
    ctx.font = `400 19px ${FONT_STACK}`;
    ctx.fillText(post.timestamp || '', photoX + photoW, metaY);
    ctx.textAlign = 'left';
    ctx.restore();

    // 5. Right Pane: Author Header Card (generous 138px height, curved bottom-left corner)
    ctx.save();
    ctx.shadowColor = 'rgba(26, 40, 62, 0.08)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 4;
    drawCustomRoundedRect(ctx, rightColX, topBarH, rightColW, authorHeaderH, 0, 0, 0, 30);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
    ctx.fill();
    ctx.restore();

    // Top-right ·FOLLOWING·
    const isFollowing = post.following !== false;
    ctx.fillStyle = isFollowing ? '#6E84D6' : '#8C96A6';
    ctx.font = `500 15.5px ${FONT_STACK}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(isFollowing ? '·FOLLOWING·' : '·FOLLOW·', totalW - 12, topBarH + 22);
    ctx.textAlign = 'left';

    // Gold-ringed Q-chibi Avatar (74px diameter) + baseline • + 24.5px Author ID + Verified Diamond
    const authorAvatarImg = avatarMap.get(post.authorAvatar) || fallbackAvatarImg;
    const avatarCx = rightColX + 80;
    const avatarCy = topBarH + 74;
    drawCircularAvatar(ctx, authorAvatarImg, avatarCx, avatarCy, 37, { goldDouble: true });

    // Small dark dot • near baseline
    ctx.fillStyle = '#262B34';
    ctx.beginPath();
    ctx.arc(avatarCx + 55, avatarCy + 10, 3.6, 0, Math.PI * 2);
    ctx.fill();

    // Medium-weight Author ID (matching reference clean typography)
    const authorName = post.authorId || 'Shipgirl';
    ctx.fillStyle = '#2B3038';
    ctx.font = `500 24.5px ${FONT_STACK}`;
    ctx.textBaseline = 'middle';
    const nameX = avatarCx + 68;
    ctx.fillText(authorName, nameX, avatarCy + 4);
    const nameW = ctx.measureText(authorName).width;

    // Double-diamond verified badge
    drawVerifiedDiamond(ctx, Math.min(totalW - 32, nameX + nameW + 20), avatarCy + 4, 13);

    // 6. Caption + Subtle Divider
    let curY = topBarH + authorHeaderH + captionTopGap;
    curY = drawRichLines(ctx, captionLines, rightColX + rightPadL, curY, captionLineH, captionFont, '#2E333B');
    curY += captionBotGap;

    ctx.strokeStyle = 'rgba(170, 182, 198, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rightColX + rightPadL - 6, curY);
    ctx.lineTo(totalW - rightPadR, curY);
    ctx.stroke();
    curY += 22;

    // 7. Individual White Comment Cards + Nested Replies
    for (const item of measuredCards) {
      const c = item.comment;
      const cardX = rightColX + rightPadL;
      const cardY = curY;

      ctx.save();
      ctx.shadowColor = 'rgba(20, 32, 52, 0.06)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 2;
      drawRoundedRect(ctx, cardX, cardY, cardW, item.cardH, 3);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
      ctx.fill();
      ctx.restore();

      const cImg = avatarMap.get(c.avatar) || fallbackAvatarImg;
      const cAvatarCx = cardX + cardPadX + cAvatarR;
      const cAvatarCy = cardY + cardPadTop + cAvatarR;
      drawCircularAvatar(ctx, cImg, cAvatarCx, cAvatarCy, cAvatarR, {
        ringColor: '#D4DAE3'
      });

      const cTextX = cardX + cardPadX + cAvatarR * 2 + 14;
      const cTextY = cardY + cardPadTop;
      drawRichLines(ctx, item.topLines, cTextX, cTextY, commentLineH, commentFont, '#2F343C');

      // Sub-meta row: "<time> reply" | "reply" | "💬 N"
      const rowMetaY = cardY + cardPadTop + item.topBlockH + 22;
      ctx.fillStyle = '#949BA6';
      ctx.font = `400 16px ${FONT_STACK}`;
      ctx.textBaseline = 'middle';
      ctx.fillText(`${c.time || '1h'} reply`, cTextX, rowMetaY);
      ctx.fillText('reply', cTextX + 132, rowMetaY);

      const replyCount = item.measuredReplies.length;
      if (replyCount > 0) {
        drawOutlineCommentBubble(ctx, cardX + cardW - 52, rowMetaY - 9, 19, '#9EA6B2');
        ctx.fillStyle = '#949BA6';
        ctx.font = `400 16px ${FONT_STACK}`;
        ctx.fillText(String(replyCount), cardX + cardW - 28, rowMetaY);
      }

      // Nested Replies inside same white card
      let rY = rowMetaY + 26;
      for (const rItem of item.measuredReplies) {
        const r = rItem.reply;
        const rImg = avatarMap.get(r.avatar) || fallbackAvatarImg;
        const rAvatarCx = cTextX + rAvatarR + 6;
        const rAvatarCy = rY + rAvatarR;
        drawCircularAvatar(ctx, rImg, rAvatarCx, rAvatarCy, rAvatarR, {
          ringColor: '#D4DAE3'
        });

        const rTextX = cTextX + 6 + rAvatarR * 2 + 12;
        drawRichLines(ctx, rItem.lines, rTextX, rY + 2, replyLineH, replyFont, '#2F343C');
        rY += rItem.blockH + 16;
      }

      curY += item.cardH + 14;
    }

    // 8. Bottom Solid White Comment Input Bar
    const inputBarY = totalH - bottomInputH;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(rightColX, inputBarY, rightColW, bottomInputH);
    ctx.strokeStyle = '#E3E8EF';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rightColX, inputBarY);
    ctx.lineTo(totalW, inputBarY);
    ctx.stroke();

    const qrImg = avatarMap.get(qr.avatar) || fallbackAvatarImg;
    drawCircularAvatar(ctx, qrImg, rightColX + 42, inputBarY + bottomInputH / 2, 22, { ringColor: '#B8C2D0' });

    ctx.fillStyle = '#B8BFC9';
    ctx.font = `400 19.5px ${FONT_STACK}`;
    ctx.textBaseline = 'middle';
    ctx.fillText('Add a comment...', rightColX + 82, inputBarY + bottomInputH / 2 + 1);

    drawMoreDotsButton(ctx, totalW - 30, inputBarY + bottomInputH / 2, 18);

    // 9. Far-Left Cyan-Blue Vertical Rail (drawn last for crisp right shadow)
    ctx.save();
    ctx.shadowColor = 'rgba(20, 45, 72, 0.20)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetX = 3;
    const railGrad = ctx.createLinearGradient(0, 0, 0, totalH);
    railGrad.addColorStop(0, '#72CBEF');
    railGrad.addColorStop(0.55, '#9BD9F2');
    railGrad.addColorStop(1, '#CBEBF8');
    ctx.fillStyle = railGrad;
    ctx.fillRect(0, 0, railW, totalH);
    ctx.restore();

    // Subtle right highlight edge on cyan rail
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.fillRect(railW - 1.5, 0, 1.5, totalH);

    // Top Rail Brand: Manjuu Icon + JUUS//
    drawRailManjuuLogo(ctx, 10, 10, 23);
    ctx.fillStyle = '#1D4770';
    ctx.font = `italic 900 17.5px ${FONT_STACK}`;
    ctx.textBaseline = 'middle';
    ctx.fillText('JUUS//', 38, 22);

    // Bottom Rail Icons (exact reference spacing: speech bubble higher, bigger white aperture card at bottom, no divider)
    const railCx = railW / 2;
    drawRailFeedIcon(ctx, railCx, totalH - 208);
    drawRailApertureButton(ctx, railCx, totalH - 72);

    // Download PNG
    const safeName = String(post.authorId || 'post')
      .replace(/[^a-zA-Z0-9_\-\u4e00-\u9fa5]/g, '_')
      .slice(0, 32);
    const now = new Date();
    const stamp =
      `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-` +
      `${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
    const filename = `juustagram-${safeName}-${stamp}.png`;

    let sawSecurityError = false;
    try {
      const blob = await new Promise((resolve, reject) => {
        try {
          canvas.toBlob((result) => resolve(result), 'image/png');
        } catch (err) {
          reject(err);
        }
      });
      if (blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        emitToast(`已导出高清图片：${filename}`, 'success');
        return;
      }
    } catch (err) {
      if (isSecurityTaintError(err)) {
        sawSecurityError = true;
      }
      console.warn('[Juustagram] toBlob fallback:', err);
    }

    try {
      const dataUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      emitToast(`已导出高清图片：${filename}`, 'success');
    } catch (err) {
      console.warn('[Juustagram] Export PNG blocked:', err);
      if (sawSecurityError || isSecurityTaintError(err) || global.location?.protocol === 'file:') {
        emitToast(FILE_PROTOCOL_EXPORT_HINT, 'warning');
      } else {
        emitToast('导出图片失败，请检查图片源是否受限。', 'error');
      }
    }
  }

  Juus.exporter = {
    exportPostAsPng
  };
})(window);
