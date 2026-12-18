(function (global) {
  'use strict';

  const Juus = (global.Juus = global.Juus || {});
  const {
    getActivePost,
    getFilteredPosts,
    getFactionInfo,
    setActivePost,
    toggleFeedDrawer,
    duplicatePost,
    deletePost,
    FALLBACK_AVATAR_SVG,
    FALLBACK_PHOTO_SVG
  } = Juus.state;

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatRichTextHtml(rawText) {
    const escaped = escapeHtml(rawText || '');
    const withTags = escaped
      .replace(/(#[^\s#@<&]+)/g, '<span class="hashtag">$1</span>')
      .replace(/(@[^\s#@<&]+)/g, '<span class="mention">$1</span>');
    return withTags.replace(/\r?\n/g, '<br>');
  }

  function formatCount(num) {
    const n = Number(num) || 0;
    return n.toLocaleString('en-US');
  }

  function attachImgFallback(imgEl, fallbackSrc) {
    if (!imgEl) return;
    imgEl.onerror = () => {
      if (imgEl.dataset.fallbackApplied === '1') return;
      imgEl.dataset.fallbackApplied = '1';
      imgEl.src = fallbackSrc;
    };
  }

  function syncImgSrc(imgEl, desiredSrc, fallbackSrc) {
    if (!imgEl) return;
    const src = desiredSrc || fallbackSrc;
    if (imgEl.dataset.currentSrc !== src) {
      imgEl.dataset.fallbackApplied = '0';
      imgEl.dataset.currentSrc = src;
      imgEl.src = src;
      attachImgFallback(imgEl, fallbackSrc);
    }
  }

  function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.setAttribute('role', 'status');
    toast.textContent = message;
    container.appendChild(toast);

    const duration = type === 'warning' || type === 'error' ? 5200 : 3200;
    global.setTimeout(() => {
      toast.style.transition = 'opacity 220ms ease, transform 220ms ease';
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      global.setTimeout(() => toast.remove(), 240);
    }, duration);
  }

  function renderAppChrome(state) {
    const root = document.getElementById('juus-app');
    if (root) {
      root.dataset.view = state.viewMode || 'ingame';
      root.classList.toggle('studio-collapsed', Boolean(state.studioCollapsed));
    }

    document.querySelectorAll('[data-action="set-view"]').forEach((btn) => {
      const isActive = btn.dataset.view === state.viewMode;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
    });

    const studioBtn = document.getElementById('btn-toggle-studio');
    if (studioBtn) {
      const isOpen = !state.studioCollapsed && state.viewMode !== 'clean';
      studioBtn.classList.toggle('active', isOpen);
      studioBtn.setAttribute('aria-expanded', String(isOpen));
    }

    // Slide-over feed drawer & cyan rail nav state
    const feedOpen = Boolean(state.feedOpen);
    const feedPanel = document.getElementById('feed-list-panel');
    if (feedPanel) {
      feedPanel.classList.toggle('open', feedOpen);
      feedPanel.setAttribute('aria-hidden', String(!feedOpen));
    }

    const railFeedBtn = document.getElementById('btn-rail-feed');
    if (railFeedBtn) {
      railFeedBtn.classList.toggle('active', feedOpen);
      railFeedBtn.setAttribute('aria-expanded', String(feedOpen));
    }

    const railJuusBtn = document.getElementById('btn-rail-juus');
    if (railJuusBtn) {
      railJuusBtn.classList.toggle('active', !feedOpen);
      railJuusBtn.setAttribute('aria-pressed', String(!feedOpen));
    }

    const railBadge = document.getElementById('rail-feed-badge');
    if (railBadge) {
      railBadge.textContent = String(state.posts.length);
      railBadge.hidden = state.posts.length <= 1;
    }

    document.querySelectorAll('[data-feed-tab]').forEach((tabBtn) => {
      const isActive = tabBtn.dataset.feedTab === state.feedTab;
      tabBtn.classList.toggle('active', isActive);
      tabBtn.setAttribute('aria-selected', String(isActive));
    });

    const feedCountEl = document.getElementById('feed-count');
    if (feedCountEl) {
      const visible = getFilteredPosts().length;
      const total = state.posts.length;
      feedCountEl.textContent =
        state.feedTab === 'liked' ? `${visible} / ${total} 条动态` : `${total} 条动态`;
    }
  }

  function renderFeedList(state) {
    const listEl = document.getElementById('feed-list');
    if (!listEl) return;

    const posts = getFilteredPosts();
    if (!posts.length) {
      listEl.innerHTML = `<div class="feed-empty">${
        state.feedTab === 'liked'
          ? '还没有点赞过的动态哦，点亮一颗红心吧 ♥'
          : '暂无动态，点击「新建动态」开始创作！'
      }</div>`;
      return;
    }

    const frag = document.createDocumentFragment();
    for (const post of posts) {
      const isActive = post.id === state.activePostId;
      const item = document.createElement('div');
      item.className = `feed-item${isActive ? ' active' : ''}`;
      item.dataset.postId = post.id;
      item.setAttribute('role', 'button');
      item.setAttribute('tabindex', '0');
      item.setAttribute('aria-current', isActive ? 'true' : 'false');

      const plainCaption = String(post.caption || '').replace(/\s+/g, ' ').trim() || '（暂无文案）';
      const totalReplies = (post.comments || []).reduce((sum, c) => sum + 1 + (c.replies?.length || 0), 0);

      item.innerHTML = `
      <div class="feed-item-avatar-wrap">
        <img class="feed-item-avatar" src="${escapeHtml(post.authorAvatar || FALLBACK_AVATAR_SVG)}" alt="${escapeHtml(post.authorId)}" loading="lazy" />
      </div>
      <div class="feed-item-main">
        <div class="feed-item-top">
          <span class="feed-item-id">${escapeHtml(post.authorId || 'Shipgirl')}</span>
          <span class="feed-item-time">${escapeHtml(post.timestamp || '')}</span>
        </div>
        <div class="feed-item-caption">${escapeHtml(plainCaption)}</div>
        <div class="feed-item-meta">
          <span class="feed-item-likes${post.liked ? ' liked' : ''}">
            <span>${post.liked ? '♥' : '♡'}</span>
            <span>${formatCount(post.likes)}</span>
          </span>
          <span class="feed-item-comments">
            <span>💬</span>
            <span>${totalReplies}</span>
          </span>
        </div>
      </div>
      <img class="feed-item-thumb" src="${escapeHtml(post.image?.src || FALLBACK_PHOTO_SVG)}" alt="" loading="lazy" />
      <div class="feed-item-actions">
        <button type="button" class="feed-action-btn" data-feed-action="duplicate" title="复制动态" aria-label="复制动态">⧉</button>
        <button type="button" class="feed-action-btn danger" data-feed-action="delete" title="删除动态" aria-label="删除动态">✕</button>
      </div>
    `;

      attachImgFallback(item.querySelector('.feed-item-avatar'), FALLBACK_AVATAR_SVG);
      attachImgFallback(item.querySelector('.feed-item-thumb'), FALLBACK_PHOTO_SVG);

      item.addEventListener('click', (e) => {
        const actionBtn = e.target.closest('[data-feed-action]');
        if (actionBtn) {
          e.stopPropagation();
          const act = actionBtn.dataset.feedAction;
          if (act === 'duplicate') duplicatePost(post.id);
          else if (act === 'delete') deletePost(post.id);
          return;
        }
        setActivePost(post.id);
        toggleFeedDrawer(false);
      });

      item.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setActivePost(post.id);
          toggleFeedDrawer(false);
        }
      });

      frag.appendChild(item);
    }

    listEl.replaceChildren(frag);
  }

  function renderActivePost(state, options = {}) {
    const post = getActivePost();
    if (!post) return;

    const frameEl = document.getElementById('post-photo-frame');
    const photoImg = document.getElementById('post-photo-img');
    const photoBlurBg = document.getElementById('post-photo-blur-bg');
    const detailBlurBg = document.getElementById('post-detail-blur-bg');
    const imgConf = post.image || {};
    const desiredSrc = imgConf.src || FALLBACK_PHOTO_SVG;

    if (frameEl) {
      frameEl.dataset.aspect = imgConf.aspect || '1:1';
    }
    if (photoImg) {
      syncImgSrc(photoImg, desiredSrc, FALLBACK_PHOTO_SVG);
      const zoom = Number(imgConf.zoom) || 1;
      const ox = Number(imgConf.offsetX) || 0;
      const oy = Number(imgConf.offsetY) || 0;
      photoImg.style.transform = `scale(${zoom}) translate(${ox}%, ${oy}%)`;
      photoImg.classList.remove('filter-none', 'filter-warm', 'filter-sakura', 'filter-film', 'filter-crisp');
      photoImg.classList.add(`filter-${imgConf.filter || 'none'}`);
    }

    // Sync ambient blurred backdrop images in both photo stage & frosted detail pane
    syncImgSrc(photoBlurBg, desiredSrc, FALLBACK_PHOTO_SVG);
    syncImgSrc(detailBlurBg, desiredSrc, FALLBACK_PHOTO_SVG);

    // Author header & follow toggle
    const followBtn = document.getElementById('btn-follow-toggle');
    if (followBtn) {
      const isFollowing = post.following !== false;
      followBtn.textContent = isFollowing ? '·FOLLOWING·' : '·FOLLOW·';
      followBtn.classList.toggle('unfollowed', !isFollowing);
      followBtn.setAttribute('aria-pressed', String(isFollowing));
    }

    const avatarEl = document.getElementById('post-author-avatar');
    if (avatarEl) {
      syncImgSrc(avatarEl, post.authorAvatar, FALLBACK_AVATAR_SVG);
      avatarEl.alt = post.authorId || 'Shipgirl';
    }

    const idEl = document.getElementById('post-author-id');
    if (idEl) {
      idEl.textContent = post.authorId || 'Shipgirl';
    }

    const subEl = document.getElementById('post-author-sub');
    if (subEl) {
      const faction = getFactionInfo(post.authorFaction);
      const parts = [];
      if (post.authorCnName) parts.push(post.authorCnName);
      if (faction?.labelCn) parts.push(faction.labelCn);
      subEl.textContent = parts.join(' · ') || 'Azur Lane';
    }

    const timeEl = document.getElementById('post-timestamp');
    if (timeEl) {
      timeEl.textContent = post.timestamp || '';
    }

    const captionEl = document.getElementById('post-caption');
    if (captionEl) {
      captionEl.innerHTML = formatRichTextHtml(post.caption || '');
    }

    const likeBtn = document.getElementById('btn-post-like');
    if (likeBtn) {
      likeBtn.classList.toggle('liked', Boolean(post.liked));
      likeBtn.setAttribute('aria-pressed', String(Boolean(post.liked)));
    }

    const likeCountEl = document.getElementById('post-like-count');
    if (likeCountEl) {
      likeCountEl.textContent = formatCount(post.likes);
    }

    const commentCountEl = document.getElementById('post-comment-count');
    if (commentCountEl) {
      commentCountEl.textContent = String(post.comments.length);
    }

    // Official Individual White Comment Cards + Nested Replies
    const commentsEl = document.getElementById('post-comments-list');
    if (commentsEl) {
      if (!post.comments.length) {
        commentsEl.innerHTML = '<div class="comments-empty">暂无评论，在下方或右侧工坊添加评论吧~</div>';
      } else {
        const frag = document.createDocumentFragment();
        for (const c of post.comments) {
          const card = document.createElement('div');
          card.className = 'comment-card';
          card.dataset.commentId = c.id;

          const replies = Array.isArray(c.replies) ? c.replies : [];
          const replyCountHtml =
            replies.length > 0
              ? `<span class="comment-reply-count" title="${replies.length} 条回复">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
                  </svg>
                  <span>${replies.length}</span>
                </span>`
              : '';

          const repliesHtml =
            replies.length > 0
              ? `<div class="comment-replies-list">
                  ${replies
                    .map(
                      (r) => `
                    <div class="comment-reply-item" data-reply-id="${escapeHtml(r.id)}">
                      <div class="comment-reply-avatar-wrap" title="点击更换回复角色">
                        <img class="comment-reply-avatar" src="${escapeHtml(r.avatar || FALLBACK_AVATAR_SVG)}" alt="${escapeHtml(r.authorId)}" loading="lazy" />
                      </div>
                      <div class="comment-reply-body">
                        <div class="comment-inline-line">
                          <span class="comment-author-id">${escapeHtml(r.authorId || 'Shipgirl')}.</span><span class="comment-text">${formatRichTextHtml(r.text || '')}</span>
                        </div>
                      </div>
                    </div>`
                    )
                    .join('')}
                </div>`
              : '';

          card.innerHTML = `
            <div class="comment-main-row">
              <div class="comment-avatar-wrap" title="点击更换评论角色">
                <img class="comment-avatar" src="${escapeHtml(c.avatar || FALLBACK_AVATAR_SVG)}" alt="${escapeHtml(c.authorId)}" loading="lazy" />
              </div>
              <div class="comment-body">
                <div class="comment-inline-line">
                  <span class="comment-author-id">${escapeHtml(c.authorId || 'Shipgirl')}.</span>${
            c.replyTo ? `<span class="comment-reply-tag">@${escapeHtml(c.replyTo)} </span>` : ''
          }<span class="comment-text">${formatRichTextHtml(c.text || '')}</span>
                </div>
                <div class="comment-meta-row">
                  <div class="comment-meta-left">
                    <span class="comment-time">${escapeHtml(c.time || '1h')} reply</span>
                    <button type="button" class="comment-reply-btn" data-reply-comment-id="${escapeHtml(c.id)}">reply</button>
                  </div>
                  ${replyCountHtml}
                </div>
              </div>
            </div>
            ${repliesHtml}
          `;

          attachImgFallback(card.querySelector('.comment-avatar'), FALLBACK_AVATAR_SVG);
          card.querySelectorAll('.comment-reply-avatar').forEach((rImg) => {
            attachImgFallback(rImg, FALLBACK_AVATAR_SVG);
          });

          if (typeof options.onCommentAvatarClick === 'function') {
            const wrap = card.querySelector('.comment-avatar-wrap');
            if (wrap) {
              wrap.style.cursor = 'pointer';
              wrap.addEventListener('click', () => options.onCommentAvatarClick(c));
            }
          }

          if (typeof options.onReplyAvatarClick === 'function') {
            card.querySelectorAll('.comment-reply-item').forEach((rEl) => {
              const rId = rEl.dataset.replyId;
              const replyObj = replies.find((r) => r.id === rId);
              const rWrap = rEl.querySelector('.comment-reply-avatar-wrap');
              if (rWrap && replyObj) {
                rWrap.style.cursor = 'pointer';
                rWrap.addEventListener('click', () => options.onReplyAvatarClick(c, replyObj));
              }
            });
          }

          if (typeof options.onReplyButtonClick === 'function') {
            const replyBtn = card.querySelector('.comment-reply-btn');
            replyBtn?.addEventListener('click', () => options.onReplyButtonClick(c));
          }

          frag.appendChild(card);
        }
        commentsEl.replaceChildren(frag);
      }
    }

    // Quick reply bar avatar & placeholder
    const qrAvatar = document.getElementById('quick-reply-avatar');
    if (qrAvatar && state.quickReply) {
      syncImgSrc(qrAvatar, state.quickReply.avatar, FALLBACK_AVATAR_SVG);
      qrAvatar.alt = state.quickReply.authorId || 'Commander';
      qrAvatar.title = `当前评论身份：${state.quickReply.authorId}（点击切换角色）`;
    }

    const qrInput = document.getElementById('quick-reply-input');
    if (qrInput) {
      const targetComment = state.replyingToCommentId
        ? post.comments.find((c) => c.id === state.replyingToCommentId)
        : null;
      qrInput.placeholder = targetComment
        ? `Reply to ${targetComment.authorId}... (Esc 取消)`
        : 'Add a comment...';
    }
  }

  function renderAll(state, options = {}) {
    renderAppChrome(state);
    renderFeedList(state);
    renderActivePost(state, options);
  }

  Juus.render = {
    escapeHtml,
    formatRichTextHtml,
    formatCount,
    showToast,
    renderAppChrome,
    renderFeedList,
    renderActivePost,
    renderAll
  };
})(window);
