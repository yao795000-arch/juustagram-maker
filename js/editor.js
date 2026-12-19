(function (global) {
  'use strict';

  const Juus = (global.Juus = global.Juus || {});
  const {
    getActivePost,
    findCharacterById,
    updateActivePost,
    updateActivePostImage,
    addCommentToActivePost,
    addCommanderReplyToActivePost,
    updateComment,
    deleteComment,
    moveComment,
    addReplyToComment,
    updateReply,
    deleteReply,
    resizeImageFileToDataUrl,
    emitToast,
    FALLBACK_AVATAR_SVG,
    FALLBACK_PHOTO_SVG
  } = Juus.state;
  const { escapeHtml } = Juus.render;

  let pickerOpener = null;
  let lastCommentSignature = '';
  let initialized = false;
  const rawImageSourceByPostId = new Map();

  function insertAtCursor(textarea, textToInsert) {
    if (!textarea) return;
    const start = textarea.selectionStart ?? textarea.value.length;
    const end = textarea.selectionEnd ?? textarea.value.length;
    const before = textarea.value.slice(0, start);
    const after = textarea.value.slice(end);
    const spacer =
      before && !before.endsWith(' ') && !before.endsWith('\n') && textToInsert.startsWith('#') ? ' ' : '';
    const inserted = spacer + textToInsert;
    textarea.value = before + inserted + after;
    const newPos = start + inserted.length;
    textarea.focus();
    textarea.setSelectionRange(newPos, newPos);
    updateActivePost({ caption: textarea.value }, 'caption-edit');
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Failed to read image file'));
      reader.readAsDataURL(file);
    });
  }

  async function handlePostImageFile(file) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      emitToast('请上传图片文件（PNG / JPG / WEBP / GIF）', 'warning');
      return;
    }
    try {
      const rawDataUrl = await readFileAsDataUrl(file);
      const post = getActivePost();
      const postId = post?.id;
      const initialAspect = post?.image?.aspect || '1:1';

      if (typeof Juus.cropper?.openImageCropper === 'function') {
        Juus.cropper.openImageCropper({
          src: rawDataUrl,
          initialAspect,
          allowSkip: true,
          onConfirm: ({ dataUrl, aspect }) => {
            if (postId) rawImageSourceByPostId.set(postId, rawDataUrl);
            updateActivePostImage({ src: dataUrl, aspect, zoom: 1, offsetX: 0, offsetY: 0 });
            emitToast(`已按 ${aspect} 比例裁剪并更新动态配图`, 'success');
          },
          onUseOriginal: async ({ aspect }) => {
            if (postId) rawImageSourceByPostId.set(postId, rawDataUrl);
            const resized = await resizeImageFileToDataUrl(file, 1440, 0.9);
            updateActivePostImage({ src: resized, aspect, zoom: 1, offsetX: 0, offsetY: 0 });
            emitToast('已使用原图更新动态配图', 'success');
          }
        });
      } else {
        const dataUrl = await resizeImageFileToDataUrl(file, 1440, 0.9);
        updateActivePostImage({ src: dataUrl, zoom: 1, offsetX: 0, offsetY: 0 });
        emitToast('已更新动态图片', 'success');
      }
    } catch (err) {
      console.error('[Juustagram] Failed to load post image:', err);
      emitToast('读取图片失败，请重试', 'error');
    }
  }

  function handleRecropCurrentImage() {
    const post = getActivePost();
    if (!post) return;
    const rawSrc = rawImageSourceByPostId.get(post.id) || post.image?.src;
    if (!rawSrc) {
      emitToast('请先选择或上传一张图片', 'warning');
      return;
    }
    if (typeof Juus.cropper?.openImageCropper !== 'function') return;

    Juus.cropper.openImageCropper({
      src: rawSrc,
      initialAspect: post.image?.aspect || '1:1',
      allowSkip: false,
      onConfirm: ({ dataUrl, aspect }) => {
        updateActivePostImage({ src: dataUrl, aspect, zoom: 1, offsetX: 0, offsetY: 0 });
        emitToast(`已按 ${aspect} 比例重新裁剪配图`, 'success');
      }
    });
  }

  async function handleCustomAvatarFile(file) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      emitToast('请上传图片文件作为头像', 'warning');
      return;
    }
    try {
      const dataUrl = await resizeImageFileToDataUrl(file, 256, 0.9);
      updateActivePost({ authorAvatar: dataUrl }, 'author-avatar-edit');
      emitToast('已自定义当前动态作者头像', 'success');
    } catch (err) {
      console.error('[Juustagram] Failed to load avatar image:', err);
      emitToast('读取头像失败，请重试', 'error');
    }
  }

  function renderSampleImageStrip(activeSrc) {
    const strip = document.getElementById('sample-image-strip');
    if (!strip) return;

    const rawSamples = Juus.characters?.SAMPLE_IMAGES;
    const samples = Array.isArray(rawSamples) ? rawSamples : [];
    if (!samples.length) {
      strip.innerHTML = '';
      return;
    }

    if (strip.dataset.built !== '1') {
      strip.dataset.built = '1';
      const frag = document.createDocumentFragment();
      for (const item of samples) {
        const src = typeof item === 'string' ? item : item.src || item.url;
        const label = typeof item === 'string' ? '示例图' : item.label || item.title || '示例图';
        if (!src) continue;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sample-thumb';
        btn.dataset.sampleSrc = src;
        btn.title = label;
        btn.innerHTML = `<img src="${escapeHtml(src)}" alt="${escapeHtml(label)}" loading="lazy" />`;
        const img = btn.querySelector('img');
        if (img) {
          img.onerror = () => {
            img.src = FALLBACK_PHOTO_SVG;
          };
        }
        btn.addEventListener('click', () => {
          const post = getActivePost();
          if (post?.id) rawImageSourceByPostId.delete(post.id);
          updateActivePostImage({ src, zoom: 1, offsetX: 0, offsetY: 0 });
        });
        frag.appendChild(btn);
      }
      strip.replaceChildren(frag);
    }

    strip.querySelectorAll('.sample-thumb').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.sampleSrc === activeSrc);
    });
  }

  function buildQuickChips() {
    const tagBox = document.getElementById('quick-hashtags');
    if (tagBox && tagBox.dataset.built !== '1') {
      tagBox.dataset.built = '1';
      const rawTags = Juus.characters?.QUICK_HASHTAGS;
      const tags = Array.isArray(rawTags) ? rawTags : [];
      const frag = document.createDocumentFragment();
      for (const tag of tags) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'chip-btn hashtag-chip';
        btn.textContent = tag;
        btn.addEventListener('click', () => {
          insertAtCursor(document.getElementById('input-caption'), tag);
        });
        frag.appendChild(btn);
      }
      tagBox.replaceChildren(frag);
    }

    const emojiBox = document.getElementById('quick-emojis');
    if (emojiBox && emojiBox.dataset.built !== '1') {
      emojiBox.dataset.built = '1';
      const rawEmojis = Juus.characters?.QUICK_EMOJIS;
      const emojis = Array.isArray(rawEmojis) ? rawEmojis : [];
      const frag = document.createDocumentFragment();
      for (const item of emojis) {
        const text = typeof item === 'string' ? item : item.text || item.emoji || '';
        const label = typeof item === 'string' ? item : item.label || text;
        if (!text) continue;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'emoji-chip-btn';
        btn.title = label;
        btn.textContent = text;
        btn.addEventListener('click', () => {
          insertAtCursor(document.getElementById('input-caption'), text);
        });
        frag.appendChild(btn);
      }
      emojiBox.replaceChildren(frag);
    }
  }

  function buildCommentSignature(post) {
    return (
      post.id +
      '|' +
      (post.comments || [])
        .map((c) => {
          const rSig = (c.replies || [])
            .map((r) => `${r.id}:${r.avatar}:${r.isCommander ? 1 : 0}`)
            .join(';');
          return `${c.id}:${c.avatar}:${c.isCommander ? 1 : 0}[${rSig}]`;
        })
        .join(',')
    );
  }

  function renderStudioComments(post, forceRebuild = false) {
    const listEl = document.getElementById('studio-comments-list');
    if (!listEl) return;

    const sig = buildCommentSignature(post);
    if (!forceRebuild && sig === lastCommentSignature) {
      for (const c of post.comments) {
        const card = listEl.querySelector(`[data-studio-comment-id="${CSS.escape(c.id)}"]`);
        if (!card) continue;
        const idInp = card.querySelector('.studio-comment-id-input');
        const timeInp = card.querySelector('.studio-comment-time-input');
        const textInp = card.querySelector('.studio-comment-text-input');
        if (idInp && document.activeElement !== idInp && idInp.value !== c.authorId) {
          idInp.value = c.authorId;
        }
        if (timeInp && document.activeElement !== timeInp && timeInp.value !== (c.time || '')) {
          timeInp.value = c.time || '';
        }
        if (textInp && document.activeElement !== textInp && textInp.value !== c.text) {
          textInp.value = c.text;
        }
        for (const r of c.replies || []) {
          const rRow = card.querySelector(`[data-studio-reply-id="${CSS.escape(r.id)}"]`);
          if (!rRow) continue;
          const rIdInp = rRow.querySelector('.studio-reply-id-input');
          const rTextInp = rRow.querySelector('.studio-reply-text-input');
          if (rIdInp && document.activeElement !== rIdInp && rIdInp.value !== r.authorId) {
            rIdInp.value = r.authorId;
          }
          if (rTextInp && document.activeElement !== rTextInp && rTextInp.value !== r.text) {
            rTextInp.value = r.text;
          }
        }
      }
      return;
    }

    lastCommentSignature = sig;

    if (!post.comments.length) {
      listEl.innerHTML = '<div class="studio-comments-empty">暂无评论，点击下方按钮添加舰船或指挥官评论</div>';
      return;
    }

    const frag = document.createDocumentFragment();
    post.comments.forEach((c, idx) => {
      const card = document.createElement('div');
      card.className = `studio-comment-card${c.isCommander ? ' is-commander' : ''}`;
      card.dataset.studioCommentId = c.id;

      const replies = Array.isArray(c.replies) ? c.replies : [];
      const repliesHtml =
        replies.length > 0
          ? `<div class="studio-replies-box">
              ${replies
                .map(
                  (r) => `
                <div class="studio-reply-row" data-studio-reply-id="${escapeHtml(r.id)}">
                  <div class="studio-reply-top">
                    <button type="button" class="studio-reply-avatar-btn" title="点击更换嵌套回复角色">
                      <img src="${escapeHtml(r.avatar || FALLBACK_AVATAR_SVG)}" alt="${escapeHtml(r.authorId)}" />
                    </button>
                    <input type="text" class="studio-reply-id-input" value="${escapeHtml(r.authorId)}" placeholder="回复者 ID" aria-label="回复者 ID" />
                    <button type="button" class="icon-mini-btn danger" data-reply-act="delete" title="删除此条回复">✕</button>
                  </div>
                  <textarea class="studio-reply-text-input" rows="2" placeholder="输入嵌套回复内容..." aria-label="嵌套回复内容">${escapeHtml(r.text)}</textarea>
                </div>`
                )
                .join('')}
            </div>`
          : '';

      card.innerHTML = `
      <div class="studio-comment-top">
        <button type="button" class="studio-comment-avatar-btn" title="点击更换评论角色 Q版头像">
          <img class="studio-comment-avatar" src="${escapeHtml(c.avatar || FALLBACK_AVATAR_SVG)}" alt="${escapeHtml(c.authorId)}" />
        </button>
        <input type="text" class="studio-comment-id-input" value="${escapeHtml(c.authorId)}" placeholder="评论者 ID" aria-label="评论者 ID" />
        <div class="studio-comment-tools">
          <button type="button" class="icon-mini-btn" data-comment-act="up" title="上移" ${idx === 0 ? 'disabled' : ''}>↑</button>
          <button type="button" class="icon-mini-btn" data-comment-act="down" title="下移" ${
            idx === post.comments.length - 1 ? 'disabled' : ''
          }>↓</button>
          <button type="button" class="icon-mini-btn danger" data-comment-act="delete" title="删除评论">✕</button>
        </div>
      </div>
      <div class="studio-comment-meta-row">
        <input type="text" class="studio-comment-time-input" value="${escapeHtml(c.time || '1h')}" placeholder="时间（如 9h / 30m）" aria-label="评论时间" />
        <button type="button" class="btn-add-nested-reply" data-comment-act="add-reply">+ 嵌套回复</button>
      </div>
      <textarea class="studio-comment-text-input" rows="2" placeholder="输入评论内容..." aria-label="评论内容">${escapeHtml(c.text)}</textarea>
      ${repliesHtml}
    `;

      const img = card.querySelector('.studio-comment-avatar');
      if (img) {
        img.onerror = () => {
          if (img.dataset.fallbackApplied === '1') return;
          img.dataset.fallbackApplied = '1';
          img.src = FALLBACK_AVATAR_SVG;
        };
      }

      card.querySelector('.studio-comment-avatar-btn')?.addEventListener('click', () => {
        if (typeof pickerOpener !== 'function') return;
        pickerOpener({
          title: '选择评论角色（Q版大头 + ID）',
          currentCharId: c.charId,
          onSelect: (picked) => {
            updateComment(c.id, {
              charId: picked.charId,
              authorId: picked.authorId,
              avatar: picked.avatar,
              isCommander: picked.isCommander
            });
          }
        });
      });

      card.querySelector('.studio-comment-id-input')?.addEventListener('input', (e) => {
        updateComment(c.id, { authorId: e.target.value });
      });

      card.querySelector('.studio-comment-time-input')?.addEventListener('input', (e) => {
        updateComment(c.id, { time: e.target.value });
      });

      card.querySelector('.studio-comment-text-input')?.addEventListener('input', (e) => {
        updateComment(c.id, { text: e.target.value });
      });

      const cmdrBtn = card.querySelector('[data-comment-act="cmdr"]');
      if (cmdrBtn) {
        cmdrBtn.classList.toggle('active', Boolean(c.isCommander));
        cmdrBtn.addEventListener('click', () => {
          updateComment(c.id, { isCommander: !c.isCommander });
        });
      }

      card.querySelector('[data-comment-act="up"]')?.addEventListener('click', () => moveComment(c.id, -1));
      card.querySelector('[data-comment-act="down"]')?.addEventListener('click', () => moveComment(c.id, 1));
      card.querySelector('[data-comment-act="delete"]')?.addEventListener('click', () => deleteComment(c.id));
      card.querySelector('[data-comment-act="add-reply"]')?.addEventListener('click', () => {
        addReplyToComment(c.id);
      });

      // Wire nested reply rows
      card.querySelectorAll('.studio-reply-row').forEach((rRow) => {
        const rId = rRow.dataset.studioReplyId;
        const rObj = replies.find((r) => r.id === rId);
        if (!rObj) return;

        const rImg = rRow.querySelector('.studio-reply-avatar-btn img');
        if (rImg) {
          rImg.onerror = () => {
            rImg.src = FALLBACK_AVATAR_SVG;
          };
        }

        rRow.querySelector('.studio-reply-avatar-btn')?.addEventListener('click', () => {
          if (typeof pickerOpener !== 'function') return;
          pickerOpener({
            title: '选择嵌套回复角色（Q版大头 + ID）',
            currentCharId: rObj.charId,
            onSelect: (picked) => {
              updateReply(c.id, rId, {
                charId: picked.charId,
                authorId: picked.authorId,
                avatar: picked.avatar,
                isCommander: picked.isCommander
              });
            }
          });
        });

        rRow.querySelector('.studio-reply-id-input')?.addEventListener('input', (e) => {
          updateReply(c.id, rId, { authorId: e.target.value });
        });

        rRow.querySelector('.studio-reply-text-input')?.addEventListener('input', (e) => {
          updateReply(c.id, rId, { text: e.target.value });
        });

        rRow.querySelector('[data-reply-act="cmdr"]')?.addEventListener('click', () => {
          updateReply(c.id, rId, { isCommander: !rObj.isCommander });
        });

        rRow.querySelector('[data-reply-act="delete"]')?.addEventListener('click', () => {
          deleteReply(c.id, rId);
        });
      });

      frag.appendChild(card);
    });

    listEl.replaceChildren(frag);
  }

  function renderStudio(state, reason = 'update') {
    const post = getActivePost();
    if (!post) return;

    const studioAvatar = document.getElementById('studio-author-avatar');
    if (studioAvatar) {
      const src = post.authorAvatar || FALLBACK_AVATAR_SVG;
      if (studioAvatar.dataset.currentSrc !== src) {
        studioAvatar.dataset.currentSrc = src;
        studioAvatar.src = src;
        studioAvatar.onerror = () => {
          studioAvatar.src = FALLBACK_AVATAR_SVG;
        };
      }
    }

    const matchedChar = findCharacterById(post.authorCharId);
    const studioName = document.getElementById('studio-author-name');
    if (studioName) {
      studioName.textContent = matchedChar
        ? `${matchedChar.cnName || matchedChar.enName} (${matchedChar.enName})`
        : post.authorCnName || post.authorId || '自定义角色';
    }

    const studioHandle = document.getElementById('studio-author-handle');
    if (studioHandle) {
      studioHandle.textContent = matchedChar?.officialHandle
        ? `游戏原版ID: ${matchedChar.officialHandle}`
        : `当前ID: ${post.authorId}`;
    }

    const inputAuthorId = document.getElementById('input-author-id');
    if (inputAuthorId && document.activeElement !== inputAuthorId) {
      inputAuthorId.value = post.authorId || '';
    }

    const btnUseEn = document.getElementById('btn-id-use-en');
    const btnUseHandle = document.getElementById('btn-id-use-handle');
    if (btnUseEn) {
      btnUseEn.disabled = !matchedChar?.enName;
      btnUseEn.classList.toggle('active', Boolean(matchedChar && post.authorId === matchedChar.enName));
    }
    if (btnUseHandle) {
      btnUseHandle.disabled = !matchedChar?.officialHandle;
      btnUseHandle.classList.toggle(
        'active',
        Boolean(matchedChar?.officialHandle && post.authorId === matchedChar.officialHandle)
      );
    }

    const imgConf = post.image || {};
    renderSampleImageStrip(imgConf.src);

    document.querySelectorAll('#studio-panel [data-aspect]').forEach((btn) => {
      const isActive = btn.dataset.aspect === (imgConf.aspect || '1:1');
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
    });

    document.querySelectorAll('#studio-panel [data-filter]').forEach((btn) => {
      const isActive = btn.dataset.filter === (imgConf.filter || 'none');
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
    });

    const zoomRange = document.getElementById('range-img-zoom');
    const xRange = document.getElementById('range-img-x');
    const yRange = document.getElementById('range-img-y');
    if (zoomRange && document.activeElement !== zoomRange) zoomRange.value = String(imgConf.zoom ?? 1);
    if (xRange && document.activeElement !== xRange) xRange.value = String(imgConf.offsetX ?? 0);
    if (yRange && document.activeElement !== yRange) yRange.value = String(imgConf.offsetY ?? 0);

    const captionInput = document.getElementById('input-caption');
    if (captionInput && document.activeElement !== captionInput) {
      captionInput.value = post.caption || '';
    }

    const timeInput = document.getElementById('input-timestamp');
    if (timeInput && document.activeElement !== timeInput) {
      timeInput.value = post.timestamp || '';
    }

    const likesInput = document.getElementById('input-likes');
    if (likesInput && document.activeElement !== likesInput) {
      likesInput.value = String(post.likes ?? 0);
    }

    const likedCheck = document.getElementById('check-liked');
    if (likedCheck) {
      likedCheck.checked = Boolean(post.liked);
    }

    const forceComments = reason === 'active-post' || reason === 'project-imported';
    renderStudioComments(post, forceComments);
  }

  function initEditor({ openCharacterPicker }) {
    if (initialized) return;
    initialized = true;
    pickerOpener = openCharacterPicker;

    buildQuickChips();

    const btnOpenPicker = document.getElementById('btn-open-author-picker');
    btnOpenPicker?.addEventListener('click', () => {
      const post = getActivePost();
      if (!post || typeof pickerOpener !== 'function') return;
      pickerOpener({
        title: '选择发帖人物（Q版大头 + ID）',
        currentCharId: post.authorCharId,
        onSelect: (picked) => {
          updateActivePost({
            authorCharId: picked.charId,
            authorId: picked.authorId,
            authorAvatar: picked.avatar,
            authorCnName: picked.cnName,
            authorFaction: picked.faction
          });
        }
      });
    });

    const inputAuthorId = document.getElementById('input-author-id');
    inputAuthorId?.addEventListener('input', (e) => {
      updateActivePost({ authorId: e.target.value }, 'author-id-edit');
    });

    document.getElementById('btn-id-use-en')?.addEventListener('click', () => {
      const post = getActivePost();
      const char = findCharacterById(post?.authorCharId);
      if (!char?.enName) return;
      updateActivePost({ authorId: char.enName });
      emitToast(`已切换为默认英文名：${char.enName}`, 'info');
    });

    document.getElementById('btn-id-use-handle')?.addEventListener('click', () => {
      const post = getActivePost();
      const char = findCharacterById(post?.authorCharId);
      if (!char?.officialHandle) return;
      updateActivePost({ authorId: char.officialHandle });
      emitToast(`已切换为游戏原版ID：${char.officialHandle}`, 'info');
    });

    const avatarFileInput = document.getElementById('input-custom-avatar-file');
    document.getElementById('btn-upload-avatar')?.addEventListener('click', () => {
      avatarFileInput?.click();
    });
    avatarFileInput?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) handleCustomAvatarFile(file);
      e.target.value = '';
    });

    const postImageInput = document.getElementById('input-post-image-file');
    document.getElementById('btn-upload-image')?.addEventListener('click', () => {
      postImageInput?.click();
    });
    document.getElementById('btn-recrop-image')?.addEventListener('click', handleRecropCurrentImage);
    postImageInput?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) handlePostImageFile(file);
      e.target.value = '';
    });

    const dropzone = document.getElementById('photo-dropzone');
    const photoFrame = document.getElementById('post-photo-frame');
    dropzone?.addEventListener('click', () => {
      postImageInput?.click();
    });
    dropzone?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        postImageInput?.click();
      }
    });

    [photoFrame, dropzone].filter(Boolean).forEach((target) => {
      target.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone?.classList.add('drag-over');
      });
      target.addEventListener('dragleave', (e) => {
        if (e.relatedTarget && photoFrame?.contains(e.relatedTarget)) return;
        dropzone?.classList.remove('drag-over');
      });
      target.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone?.classList.remove('drag-over');
        const file = e.dataTransfer?.files?.[0];
        if (file) handlePostImageFile(file);
      });
    });

    document.querySelectorAll('#studio-panel [data-aspect]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const aspect = btn.dataset.aspect;
        if (aspect) updateActivePostImage({ aspect });
      });
    });

    document.querySelectorAll('#studio-panel [data-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const filter = btn.dataset.filter;
        if (filter) updateActivePostImage({ filter });
      });
    });

    document.getElementById('range-img-zoom')?.addEventListener('input', (e) => {
      updateActivePostImage({ zoom: Number(e.target.value) || 1 });
    });
    document.getElementById('range-img-x')?.addEventListener('input', (e) => {
      updateActivePostImage({ offsetX: Number(e.target.value) || 0 });
    });
    document.getElementById('range-img-y')?.addEventListener('input', (e) => {
      updateActivePostImage({ offsetY: Number(e.target.value) || 0 });
    });
    document.getElementById('btn-img-reset')?.addEventListener('click', () => {
      updateActivePostImage({ zoom: 1, offsetX: 0, offsetY: 0 });
    });

    document.getElementById('input-caption')?.addEventListener('input', (e) => {
      updateActivePost({ caption: e.target.value }, 'caption-edit');
    });
    document.getElementById('input-timestamp')?.addEventListener('input', (e) => {
      updateActivePost({ timestamp: e.target.value }, 'meta-edit');
    });
    document.getElementById('input-likes')?.addEventListener('input', (e) => {
      const val = Math.max(0, Math.floor(Number(e.target.value) || 0));
      updateActivePost({ likes: val }, 'meta-edit');
    });
    document.getElementById('check-liked')?.addEventListener('change', (e) => {
      updateActivePost({ liked: Boolean(e.target.checked) }, 'meta-edit');
    });

    document.getElementById('btn-add-comment')?.addEventListener('click', () => {
      addCommentToActivePost();
      const list = document.getElementById('studio-comments-list');
      if (list) list.scrollTop = list.scrollHeight;
    });

    document.getElementById('btn-add-commander-reply')?.addEventListener('click', () => {
      addCommanderReplyToActivePost();
      const list = document.getElementById('studio-comments-list');
      if (list) list.scrollTop = list.scrollHeight;
    });
  }

  Juus.editor = {
    initEditor,
    renderStudio
  };
})(window);
