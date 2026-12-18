(function (global) {
  'use strict';

  const Juus = (global.Juus = global.Juus || {});
  const {
    getState,
    getActivePost,
    subscribe,
    setViewMode,
    toggleStudio,
    toggleFeedDrawer,
    setFeedTab,
    setReplyingTo,
    createNewPost,
    togglePostLike,
    toggleFollowing,
    updateActivePost,
    updateComment,
    updateReply,
    addCommentToActivePost,
    addReplyToComment,
    setQuickReplyCharacter,
    exportProjectJson,
    importProjectJson,
    emitToast
  } = Juus.state;
  const { renderAll, showToast } = Juus.render;
  const { initCharacterPicker, openCharacterPicker } = Juus.picker;
  const { initEditor, renderStudio } = Juus.editor;
  const { exportPostAsPng } = Juus.exporter;

  function handleAuthorPickerOpen() {
    const post = getActivePost();
    if (!post) return;
    openCharacterPicker({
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
  }

  function handleCommentAvatarClick(comment) {
    if (!comment) return;
    openCharacterPicker({
      title: '更换评论角色（Q版大头 + ID）',
      currentCharId: comment.charId,
      onSelect: (picked) => {
        updateComment(comment.id, {
          charId: picked.charId,
          authorId: picked.authorId,
          avatar: picked.avatar,
          isCommander: picked.isCommander
        });
      }
    });
  }

  function handleReplyAvatarClick(parentComment, reply) {
    if (!parentComment || !reply) return;
    openCharacterPicker({
      title: '更换嵌套回复角色（Q版大头 + ID）',
      currentCharId: reply.charId,
      onSelect: (picked) => {
        updateReply(parentComment.id, reply.id, {
          charId: picked.charId,
          authorId: picked.authorId,
          avatar: picked.avatar,
          isCommander: picked.isCommander
        });
      }
    });
  }

  function handleReplyButtonClick(comment) {
    if (!comment) return;
    setReplyingTo(comment.id);
    const qrInput = document.getElementById('quick-reply-input');
    qrInput?.focus();
  }

  async function triggerPngExport(btn) {
    if (btn && btn.disabled) return;
    if (btn) btn.disabled = true;
    try {
      await exportPostAsPng(getActivePost());
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function wireToolbarAndPreview() {
    document.querySelectorAll('[data-action="set-view"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setViewMode(btn.dataset.view);
      });
    });

    document.getElementById('btn-toggle-studio')?.addEventListener('click', () => {
      const st = getState();
      if (st.viewMode === 'clean') {
        setViewMode('ingame');
        toggleStudio(false);
      } else {
        toggleStudio();
      }
    });

    // Left Cyan Rail Navigation & Slide-Over Feed Drawer
    document.getElementById('btn-rail-feed')?.addEventListener('click', () => {
      toggleFeedDrawer();
    });

    document.getElementById('btn-rail-juus')?.addEventListener('click', () => {
      toggleFeedDrawer(false);
    });

    document.getElementById('btn-close-feed-drawer')?.addEventListener('click', () => {
      toggleFeedDrawer(false);
    });

    // Top Gray Bar ? Help Button
    document.getElementById('btn-juus-help')?.addEventListener('click', () => {
      emitToast('提示：点击头像/ID可选择70位舰娘Q版大头 · 点击左侧 💬 切换多条动态 · 点击右侧工坊自定义图文与嵌套回复！', 'info');
    });

    // New Post buttons
    document.getElementById('btn-new-post')?.addEventListener('click', () => createNewPost());
    document.getElementById('btn-feed-add')?.addEventListener('click', () => {
      createNewPost();
      toggleFeedDrawer(false);
    });

    // Feed filter tabs
    document.querySelectorAll('[data-feed-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setFeedTab(btn.dataset.feedTab);
      });
    });

    // Import / Export JSON
    const importInput = document.getElementById('input-import-json');
    document.getElementById('btn-import-json')?.addEventListener('click', () => {
      importInput?.click();
    });
    importInput?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        importProjectJson(String(reader.result || ''));
      };
      reader.onerror = () => emitToast('读取工程文件失败', 'error');
      reader.readAsText(file, 'utf-8');
      e.target.value = '';
    });

    document.getElementById('btn-export-json')?.addEventListener('click', () => {
      exportProjectJson();
    });

    // Export High-Res 2x PNG (topbar button + paper plane share icon)
    const exportPngBtn = document.getElementById('btn-export-png');
    exportPngBtn?.addEventListener('click', () => triggerPngExport(exportPngBtn));

    const shareBtn = document.getElementById('btn-post-share');
    shareBtn?.addEventListener('click', () => triggerPngExport(exportPngBtn));

    // Official Author Header: Follow toggle + Author avatar & ID open picker
    document.getElementById('btn-follow-toggle')?.addEventListener('click', () => {
      toggleFollowing();
    });

    const postAvatar = document.getElementById('post-author-avatar');
    const postAvatarBtn = postAvatar?.closest('button') || postAvatar;
    postAvatarBtn?.addEventListener('click', handleAuthorPickerOpen);

    document.getElementById('post-author-id')?.addEventListener('click', handleAuthorPickerOpen);

    // Like & Comment buttons over blurred photo footer
    document.getElementById('btn-post-like')?.addEventListener('click', () => {
      togglePostLike();
    });

    document.getElementById('btn-quick-comment')?.addEventListener('click', () => {
      setReplyingTo(null);
      document.getElementById('quick-reply-input')?.focus();
    });

    // Quick reply avatar opens character picker
    const qrAvatar = document.getElementById('quick-reply-avatar');
    const qrAvatarBtn = qrAvatar?.closest('button') || qrAvatar;
    qrAvatarBtn?.addEventListener('click', () => {
      const st = getState();
      openCharacterPicker({
        title: '选择快捷评论身份（Q版大头 + ID）',
        currentCharId: st.quickReply?.charId,
        onSelect: (picked) => {
          setQuickReplyCharacter({
            charId: picked.charId,
            authorId: picked.authorId,
            avatar: picked.avatar,
            isCommander: picked.isCommander
          });
        }
      });
    });

    // Quick reply submit (top-level comment OR nested reply if replyingToCommentId is set)
    const qrInput = document.getElementById('quick-reply-input');
    const submitQuickReply = () => {
      const text = String(qrInput?.value || '').trim();
      if (!text) return;
      const st = getState();
      const qr = st.quickReply;
      const targetId = st.replyingToCommentId;

      if (targetId) {
        addReplyToComment(targetId, {
          charId: qr?.charId || 'commander',
          authorId: qr?.authorId || 'Commander',
          avatar: qr?.avatar,
          text,
          isCommander: Boolean(qr?.isCommander)
        });
        setReplyingTo(null);
      } else {
        addCommentToActivePost({
          charId: qr?.charId || 'commander',
          authorId: qr?.authorId || 'Commander',
          avatar: qr?.avatar,
          replyTo: '',
          time: '刚刚',
          text,
          isCommander: Boolean(qr?.isCommander),
          replies: []
        });
      }

      if (qrInput) qrInput.value = '';
      const commentsScroll = document.querySelector('.post-content-scroll');
      if (commentsScroll) {
        commentsScroll.scrollTop = commentsScroll.scrollHeight;
      }
    };

    document.getElementById('btn-quick-reply-send')?.addEventListener('click', submitQuickReply);
    qrInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        submitQuickReply();
      } else if (e.key === 'Escape' && getState().replyingToCommentId) {
        e.preventDefault();
        setReplyingTo(null);
      }
    });
  }

  function bootstrap() {
    global.addEventListener('juus:toast', (e) => {
      const detail = e.detail || {};
      if (detail.message) {
        showToast(detail.message, detail.type || 'info');
      }
    });

    initCharacterPicker();
    initEditor({ openCharacterPicker });
    wireToolbarAndPreview();

    const renderCycle = (state, reason) => {
      renderAll(state, {
        onCommentAvatarClick: handleCommentAvatarClick,
        onReplyAvatarClick: handleReplyAvatarClick,
        onReplyButtonClick: handleReplyButtonClick
      });
      renderStudio(state, reason);
    };

    subscribe(renderCycle);
    renderCycle(getState(), 'init');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})(window);
