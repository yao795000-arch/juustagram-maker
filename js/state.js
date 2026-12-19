(function (global) {
  'use strict';

  const Juus = (global.Juus = global.Juus || {});
  const STORAGE_KEY = 'juustagram_maker_v2';
  const STORAGE_VERSION = 2;

  const FALLBACK_AVATAR_SVG =
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
      <rect width="128" height="128" rx="64" fill="#FFF4C2"/>
      <circle cx="64" cy="68" r="38" fill="#FFE066" stroke="#5A4632" stroke-width="4"/>
      <circle cx="50" cy="62" r="5" fill="#3B2F2F"/>
      <circle cx="78" cy="62" r="5" fill="#3B2F2F"/>
      <polygon points="64,67 56,77 72,77" fill="#FF8C42"/>
      <ellipse cx="42" cy="72" rx="6" ry="3.5" fill="#FF8FA3" opacity="0.7"/>
      <ellipse cx="86" cy="72" rx="6" ry="3.5" fill="#FF8FA3" opacity="0.7"/>
    </svg>`
    );

  const FALLBACK_PHOTO_SVG =
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#3B6AA0"/>
          <stop offset="55%" stop-color="#76A5D6"/>
          <stop offset="100%" stop-color="#FFD1A9"/>
        </linearGradient>
      </defs>
      <rect width="800" height="800" fill="url(#bg)"/>
      <circle cx="610" cy="210" r="80" fill="#FFF3C4" opacity="0.9"/>
      <path d="M0 540 Q200 490 400 540 T800 530 L800 800 L0 800 Z" fill="#2A4D7C" opacity="0.75"/>
      <text x="400" y="420" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-size="38" font-weight="700" opacity="0.9">AZUR LANE PORT</text>
    </svg>`
    );

  let _idCounter = Date.now();
  function nextUid(prefix = 'id') {
    _idCounter += 1;
    return `${prefix}-${_idCounter.toString(36)}`;
  }

  function emitToast(message, type = 'info') {
    global.dispatchEvent(new CustomEvent('juus:toast', { detail: { message, type } }));
  }

  function getSafeCharacters() {
    const chars = Juus.characters?.CHARACTERS;
    return Array.isArray(chars) ? chars : [];
  }

  function getSafeFactions() {
    const factions = Juus.characters?.FACTIONS;
    return Array.isArray(factions) ? factions : [];
  }

  function getSafeSamples() {
    const samples = Juus.characters?.SAMPLE_IMAGES;
    return Array.isArray(samples) ? samples : [];
  }

  function getFactionInfo(factionId) {
    const list = getSafeFactions();
    const found = list.find((f) => f.id === factionId);
    if (found) return found;
    if (factionId === 'custom') {
      return { id: 'custom', labelCn: '自定义', labelEn: 'Custom', color: '#FF6B8B' };
    }
    return { id: factionId || 'special', labelCn: '港区', labelEn: 'Port', color: '#4A8FE7' };
  }

  function pickCharacterByIds(preferredIds = [], fallbackIndex = 0) {
    const chars = getSafeCharacters();
    if (!chars.length) {
      return {
        id: 'manjuu',
        enName: 'Manjuu',
        officialHandle: 'Manjuu_Port',
        cnName: '蛮啾',
        faction: 'special',
        factionName: '港区',
        avatar: FALLBACK_AVATAR_SVG
      };
    }
    for (const rawId of preferredIds) {
      const key = String(rawId).toLowerCase();
      const match = chars.find(
        (c) =>
          String(c.id || '').toLowerCase() === key ||
          String(c.enName || '').toLowerCase() === key
      );
      if (match) return match;
    }
    return chars[Math.abs(fallbackIndex) % chars.length];
  }

  function pickSampleImage(index = 0) {
    const samples = getSafeSamples();
    if (!samples.length) return FALLBACK_PHOTO_SVG;
    const item = samples[Math.abs(index) % samples.length];
    if (typeof item === 'string') return item;
    return item?.src || item?.url || FALLBACK_PHOTO_SVG;
  }

  function createSeedPosts() {
    const c1 = pickCharacterByIds(['enterprise', 'new_jersey', 'laffey', 'bremerton'], 0);
    const c2 = pickCharacterByIds(['belfast', 'formidable', 'illustrious', 'sirius'], 1);
    const c3 = pickCharacterByIds(['prinz_eugen', 'ayanami', 'akagi', 'bismarck'], 2);
    const c4 = pickCharacterByIds(['essex', 'laffey', 'cleveland', 'helena'], 3);
    const c5 = pickCharacterByIds(['queen_elizabeth', 'unicorn', 'cheshire', 'javelin'], 4);
    const c6 = pickCharacterByIds(['akashi', 'shimakaze', 'taihou', 'z23'], 5);
    const cmdr = pickCharacterByIds(['commander', 'manjuu'], 0);

    const isCmdrReal =
      String(cmdr.id || '').toLowerCase().includes('commander') ||
      String(cmdr.enName || '').toLowerCase().includes('commander');

    const cmdrAvatar = isCmdrReal ? cmdr.avatar : FALLBACK_AVATAR_SVG;
    const cmdrCharId = isCmdrReal ? cmdr.id : 'commander';

    return [
      {
        id: 'post-seed-1',
        authorCharId: c1.id,
        authorId: c1.enName,
        authorAvatar: c1.avatar || FALLBACK_AVATAR_SVG,
        authorCnName: c1.cnName || '',
        authorFaction: c1.faction || 'uss',
        following: true,
        image: {
          src: pickSampleImage(0),
          aspect: '1:1',
          zoom: 1,
          offsetX: 0,
          offsetY: 0,
          filter: 'none'
        },
        caption: '难得没有紧急出击任务，在港区泳池边晒晒太阳吹吹海风。连蛮啾们都很惬意呢！ #港区日常 #夏日海滩',
        timestamp: '9小时前',
        likes: 516,
        liked: false,
        comments: [
          {
            id: 'c-seed-101',
            charId: c2.id,
            authorId: c2.enName,
            avatar: c2.avatar || FALLBACK_AVATAR_SVG,
            replyTo: '',
            time: '9h',
            text: '已经为您和指挥官准备好了冰镇红茶与点心，请务必不要只吃军粮哦。',
            isCommander: false,
            replies: [
              {
                id: 'r-seed-101a',
                charId: c1.id,
                authorId: c1.enName,
                avatar: c1.avatar || FALLBACK_AVATAR_SVG,
                text: '谢谢你，贝尔法斯特！一会儿就过去。',
                isCommander: false
              }
            ]
          },
          {
            id: 'c-seed-102',
            charId: c4.id,
            authorId: c4.enName,
            avatar: c4.avatar || FALLBACK_AVATAR_SVG,
            replyTo: '',
            time: '6h',
            text: '前辈今天的演习表现还是那么厉害！下次请务必再指点我一下！',
            isCommander: false,
            replies: [
              {
                id: 'r-seed-102a',
                charId: cmdrCharId,
                authorId: 'Commander',
                avatar: cmdrAvatar,
                text: '大家今天都辛苦了，好好放松一下吧！',
                isCommander: true
              }
            ]
          }
        ]
      },
      {
        id: 'post-seed-2',
        authorCharId: c2.id,
        authorId: c2.enName,
        authorAvatar: c2.avatar || FALLBACK_AVATAR_SVG,
        authorCnName: c2.cnName || '',
        authorFaction: c2.faction || 'hms',
        following: true,
        image: {
          src: pickSampleImage(1),
          aspect: '1:1',
          zoom: 1,
          offsetX: 0,
          offsetY: 0,
          filter: 'warm'
        },
        caption: '皇家花园午后茶会准备就绪。今天特别烤制了司康饼与伯爵茶慕斯，欢迎港区的各位同伴光临~ #茶会 #港区日常',
        timestamp: '2小时前',
        likes: 962,
        liked: true,
        comments: [
          {
            id: 'c-seed-201',
            charId: c5.id,
            authorId: c5.enName,
            avatar: c5.avatar || FALLBACK_AVATAR_SVG,
            replyTo: '',
            time: '1h',
            text: '做得很好！本王这就过来品尝今天的限定点心！',
            isCommander: false,
            replies: [
              {
                id: 'r-seed-201a',
                charId: c2.id,
                authorId: c2.enName,
                avatar: c2.avatar || FALLBACK_AVATAR_SVG,
                text: '恭候陛下大驾光临。',
                isCommander: false
              }
            ]
          },
          {
            id: 'c-seed-202',
            charId: cmdrCharId,
            authorId: 'Commander',
            avatar: cmdrAvatar,
            replyTo: '',
            time: '32m',
            text: '处理完这份文件马上就到，给我留一块司康饼！',
            isCommander: true,
            replies: []
          }
        ]
      },
      {
        id: 'post-seed-3',
        authorCharId: c3.id,
        authorId: c3.enName,
        authorAvatar: c3.avatar || FALLBACK_AVATAR_SVG,
        authorCnName: c3.cnName || '',
        authorFaction: c3.faction || 'kms',
        following: true,
        image: {
          src: pickSampleImage(2),
          aspect: '1:1',
          zoom: 1,
          offsetX: 0,
          offsetY: 0,
          filter: 'sakura'
        },
        caption: '哼哼~ 晚宴礼堂的灯光和钢琴声气氛刚刚好呢。指挥官，一会儿开场舞可不许迟到呀~ #休假中 #JUUSTAGRAM',
        timestamp: '5小时前',
        likes: 1540,
        liked: true,
        comments: [
          {
            id: 'c-seed-301',
            charId: c6.id,
            authorId: c6.enName,
            avatar: c6.avatar || FALLBACK_AVATAR_SVG,
            replyTo: '',
            time: '4h',
            text: '喵？！欢迎光临明石的小店喵！今晚限定礼服周边全场九九折喵~',
            isCommander: false,
            replies: [
              {
                id: 'r-seed-301a',
                charId: c3.id,
                authorId: c3.enName,
                avatar: c3.avatar || FALLBACK_AVATAR_SVG,
                text: '哎呀，那账单就记在指挥官名下好了~',
                isCommander: false
              }
            ]
          }
        ]
      }
    ];
  }

  function getDefaultQuickReplyChar() {
    const cmdr = pickCharacterByIds(['commander'], -1);
    if (
      String(cmdr.id || '').toLowerCase().includes('commander') ||
      String(cmdr.enName || '').toLowerCase().includes('commander')
    ) {
      return {
        charId: cmdr.id,
        authorId: cmdr.enName || 'Commander',
        avatar: cmdr.avatar || FALLBACK_AVATAR_SVG,
        isCommander: true
      };
    }
    return {
      charId: 'commander',
      authorId: 'Commander',
      avatar: FALLBACK_AVATAR_SVG,
      isCommander: true
    };
  }

  function createDefaultState() {
    const posts = createSeedPosts();
    const qr = getDefaultQuickReplyChar();
    return {
      version: STORAGE_VERSION,
      posts,
      activePostId: posts[0]?.id || null,
      viewMode: 'ingame',
      feedTab: 'all',
      feedOpen: false,
      studioCollapsed: false,
      pickerIdMode: 'en',
      replyingToCommentId: null,
      quickReply: qr,
      customCharacters: []
    };
  }

  function sanitizeReply(raw, fallbackChar, idx = 0) {
    return {
      id: String(raw?.id || nextUid(`r${idx}`)),
      charId: String(raw?.charId || fallbackChar.id),
      authorId: String(raw?.authorId ?? fallbackChar.enName),
      avatar: String(raw?.avatar || fallbackChar.avatar || FALLBACK_AVATAR_SVG),
      text: String(raw?.text ?? ''),
      isCommander: Boolean(raw?.isCommander)
    };
  }

  function sanitizePost(raw, index = 0) {
    const fallbackChar = pickCharacterByIds([], index);
    const img = raw?.image && typeof raw.image === 'object' ? raw.image : {};
    const allowedAspects = ['1:1', '4:5', '4:3', '3:4'];
    const allowedFilters = ['none', 'warm', 'sakura', 'film', 'crisp'];
    const comments = Array.isArray(raw?.comments)
      ? raw.comments.map((c, idx) => ({
          id: String(c?.id || nextUid(`c${idx}`)),
          charId: String(c?.charId || fallbackChar.id),
          authorId: String(c?.authorId ?? fallbackChar.enName),
          avatar: String(c?.avatar || fallbackChar.avatar || FALLBACK_AVATAR_SVG),
          replyTo: String(c?.replyTo || ''),
          time: String(c?.time ?? '1h'),
          text: String(c?.text ?? ''),
          isCommander: Boolean(c?.isCommander),
          replies: Array.isArray(c?.replies)
            ? c.replies.map((r, rIdx) => sanitizeReply(r, fallbackChar, rIdx))
            : []
        }))
      : [];

    return {
      id: String(raw?.id || nextUid(`post${index}`)),
      authorCharId: String(raw?.authorCharId || fallbackChar.id),
      authorId: String(raw?.authorId ?? fallbackChar.enName),
      authorAvatar: String(raw?.authorAvatar || fallbackChar.avatar || FALLBACK_AVATAR_SVG),
      authorCnName: String(raw?.authorCnName ?? fallbackChar.cnName ?? ''),
      authorFaction: String(raw?.authorFaction || fallbackChar.faction || 'special'),
      following: raw?.following !== undefined ? Boolean(raw.following) : true,
      image: {
        src: String(img.src || pickSampleImage(index)),
        aspect: allowedAspects.includes(img.aspect) ? img.aspect : '1:1',
        zoom: Number.isFinite(Number(img.zoom)) ? Math.min(2.5, Math.max(1, Number(img.zoom))) : 1,
        offsetX: Number.isFinite(Number(img.offsetX)) ? Math.min(50, Math.max(-50, Number(img.offsetX))) : 0,
        offsetY: Number.isFinite(Number(img.offsetY)) ? Math.min(50, Math.max(-50, Number(img.offsetY))) : 0,
        filter: allowedFilters.includes(img.filter) ? img.filter : 'none'
      },
      caption: String(raw?.caption ?? ''),
      timestamp: String(raw?.timestamp ?? '刚刚'),
      likes: Number.isFinite(Number(raw?.likes)) ? Math.max(0, Math.floor(Number(raw.likes))) : 0,
      liked: Boolean(raw?.liked),
      comments
    };
  }

  function sanitizeCustomCharacter(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const enName = String(raw.enName || raw.id || '').trim();
    if (!enName) return null;
    return {
      id: String(raw.id || nextUid('custom')),
      enName,
      officialHandle: String(raw.officialHandle || enName),
      cnName: String(raw.cnName || '自定义角色'),
      faction: 'custom',
      factionName: '自定义',
      avatar: String(raw.avatar || FALLBACK_AVATAR_SVG),
      isCustom: true
    };
  }

  function loadState() {
    try {
      const rawText = global.localStorage.getItem(STORAGE_KEY);
      if (!rawText) return createDefaultState();
      const parsed = JSON.parse(rawText);
      if (!parsed || !Array.isArray(parsed.posts) || parsed.posts.length === 0) {
        return createDefaultState();
      }
      const posts = parsed.posts.map((p, i) => sanitizePost(p, i));
      const activeExists = posts.some((p) => p.id === parsed.activePostId);
      const customCharacters = Array.isArray(parsed.customCharacters)
        ? parsed.customCharacters.map(sanitizeCustomCharacter).filter(Boolean)
        : [];
      const qrFallback = getDefaultQuickReplyChar();
      const qr =
        parsed.quickReply && typeof parsed.quickReply === 'object'
          ? {
              charId: String(parsed.quickReply.charId || qrFallback.charId),
              authorId: String(parsed.quickReply.authorId || qrFallback.authorId),
              avatar: String(parsed.quickReply.avatar || qrFallback.avatar),
              isCommander: Boolean(parsed.quickReply.isCommander)
            }
          : qrFallback;

      return {
        version: STORAGE_VERSION,
        posts,
        activePostId: activeExists ? parsed.activePostId : posts[0].id,
        viewMode: ['ingame', 'card', 'clean'].includes(parsed.viewMode) ? parsed.viewMode : 'ingame',
        feedTab: ['all', 'liked'].includes(parsed.feedTab) ? parsed.feedTab : 'all',
        feedOpen: false,
        studioCollapsed: Boolean(parsed.studioCollapsed),
        pickerIdMode: parsed.pickerIdMode === 'handle' ? 'handle' : 'en',
        replyingToCommentId: null,
        quickReply: qr,
        customCharacters
      };
    } catch (err) {
      console.warn('[Juustagram] Failed to restore state from localStorage:', err);
      return createDefaultState();
    }
  }

  let state = loadState();
  const listeners = new Set();
  let saveTimer = null;
  let warnedQuota = false;

  function persistNow() {
    try {
      const toStore = {
        ...state,
        feedOpen: false,
        replyingToCommentId: null
      };
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(toStore));
      warnedQuota = false;
    } catch (err) {
      console.warn('[Juustagram] localStorage quota exceeded or blocked:', err);
      if (!warnedQuota) {
        warnedQuota = true;
        emitToast('本地存储空间不足，图片过大时请及时「导出工程」备份。', 'warning');
      }
    }
  }

  function schedulePersist() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveTimer = null;
      persistNow();
    }, 220);
  }

  function notify(reason = 'update') {
    schedulePersist();
    for (const fn of listeners) {
      try {
        fn(state, reason);
      } catch (err) {
        console.error('[Juustagram] Subscriber error:', err);
      }
    }
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function getState() {
    return state;
  }

  function getAllCharacters() {
    return [...state.customCharacters, ...getSafeCharacters()];
  }

  function findCharacterById(charId) {
    if (!charId) return null;
    const target = String(charId).toLowerCase();
    return getAllCharacters().find((c) => String(c.id).toLowerCase() === target) || null;
  }

  function getActivePost() {
    return state.posts.find((p) => p.id === state.activePostId) || state.posts[0] || null;
  }

  function getFilteredPosts() {
    if (state.feedTab === 'liked') {
      return state.posts.filter((p) => p.liked);
    }
    return state.posts;
  }

  function setActivePost(postId) {
    if (!state.posts.some((p) => p.id === postId)) return;
    state.activePostId = postId;
    state.replyingToCommentId = null;
    notify('active-post');
  }

  function setViewMode(mode) {
    if (!['ingame', 'card', 'clean'].includes(mode)) return;
    state.viewMode = mode;
    if (mode === 'clean') {
      state.studioCollapsed = true;
      state.feedOpen = false;
    } else if (state.studioCollapsed && mode === 'ingame') {
      state.studioCollapsed = false;
    }
    notify('view-mode');
  }

  function toggleStudio(forceValue) {
    if (typeof forceValue === 'boolean') {
      state.studioCollapsed = forceValue;
    } else {
      state.studioCollapsed = !state.studioCollapsed;
    }
    notify('studio-toggle');
  }

  function toggleFeedDrawer(forceValue) {
    if (typeof forceValue === 'boolean') {
      state.feedOpen = forceValue;
    } else {
      state.feedOpen = !state.feedOpen;
    }
    notify('feed-drawer');
  }

  function setFeedTab(tab) {
    if (!['all', 'liked'].includes(tab)) return;
    state.feedTab = tab;
    notify('feed-tab');
  }

  function setPickerIdMode(mode) {
    if (mode !== 'en' && mode !== 'handle') return;
    state.pickerIdMode = mode;
    notify('picker-mode');
  }

  function setReplyingTo(commentId) {
    state.replyingToCommentId = commentId || null;
    notify('reply-target');
  }

  function setQuickReplyCharacter({ charId, authorId, avatar, isCommander }) {
    state.quickReply = {
      charId: charId || 'commander',
      authorId: authorId || 'Commander',
      avatar: avatar || FALLBACK_AVATAR_SVG,
      isCommander: Boolean(isCommander)
    };
    notify('quick-reply');
  }

  function createNewPost() {
    const chars = getSafeCharacters();
    const pickIdx = state.posts.length % Math.max(1, chars.length);
    const chosen = pickCharacterByIds([], pickIdx);
    const newPost = {
      id: nextUid('post'),
      authorCharId: chosen.id,
      authorId: chosen.enName,
      authorAvatar: chosen.avatar || FALLBACK_AVATAR_SVG,
      authorCnName: chosen.cnName || '',
      authorFaction: chosen.faction || 'special',
      following: true,
      image: {
        src: pickSampleImage(state.posts.length),
        aspect: '1:1',
        zoom: 1,
        offsetX: 0,
        offsetY: 0,
        filter: 'none'
      },
      caption: '今天的港区也是和平的一天呢~ #港区日常 #啾啾动态',
      timestamp: '刚刚',
      likes: Math.floor(200 + Math.random() * 900),
      liked: false,
      comments: []
    };

    state.posts.unshift(newPost);
    state.activePostId = newPost.id;
    state.replyingToCommentId = null;
    if (state.feedTab === 'liked') {
      state.feedTab = 'all';
    }
    notify('post-created');
    emitToast('已新建一条啾啾动态', 'success');
    return newPost;
  }

  function duplicatePost(postId) {
    const idx = state.posts.findIndex((p) => p.id === postId);
    if (idx === -1) return null;
    const orig = state.posts[idx];
    const copy = JSON.parse(JSON.stringify(orig));
    copy.id = nextUid('post');
    copy.timestamp = '刚刚';
    copy.comments = copy.comments.map((c) => ({
      ...c,
      id: nextUid('c'),
      replies: (c.replies || []).map((r) => ({ ...r, id: nextUid('r') }))
    }));
    state.posts.splice(idx + 1, 0, copy);
    state.activePostId = copy.id;
    state.replyingToCommentId = null;
    notify('post-duplicated');
    emitToast('已复制该条动态', 'success');
    return copy;
  }

  function deletePost(postId) {
    if (state.posts.length <= 1) {
      emitToast('至少保留一条动态，无法删除最后一条。', 'warning');
      return false;
    }
    const idx = state.posts.findIndex((p) => p.id === postId);
    if (idx === -1) return false;
    state.posts.splice(idx, 1);
    if (state.activePostId === postId) {
      const nextIdx = Math.min(idx, state.posts.length - 1);
      state.activePostId = state.posts[nextIdx].id;
      state.replyingToCommentId = null;
    }
    notify('post-deleted');
    emitToast('已删除该条动态', 'info');
    return true;
  }

  function updateActivePost(patch, reason = 'post-updated') {
    const post = getActivePost();
    if (!post) return;
    Object.assign(post, patch);
    notify(reason);
  }

  function updateActivePostImage(imgPatch) {
    const post = getActivePost();
    if (!post) return;
    post.image = { ...post.image, ...imgPatch };
    notify('post-image-updated');
  }

  function togglePostLike(postId) {
    const post = postId ? state.posts.find((p) => p.id === postId) : getActivePost();
    if (!post) return;
    post.liked = !post.liked;
    post.likes = Math.max(0, (Number(post.likes) || 0) + (post.liked ? 1 : -1));
    notify('post-liked');
  }

  function toggleFollowing(postId) {
    const post = postId ? state.posts.find((p) => p.id === postId) : getActivePost();
    if (!post) return;
    post.following = !post.following;
    notify('post-following');
  }

  function addCommentToActivePost(commentData = {}) {
    const post = getActivePost();
    if (!post) return null;

    let chosenChar = null;
    if (!commentData.authorId) {
      const chars = getSafeCharacters();
      const others = chars.filter((c) => c.id !== post.authorCharId);
      const pool = others.length ? others : chars;
      chosenChar = pool[post.comments.length % Math.max(1, pool.length)] || pickCharacterByIds([], 0);
    }

    const comment = {
      id: nextUid('c'),
      charId: commentData.charId || chosenChar?.id || 'custom',
      authorId: commentData.authorId || chosenChar?.enName || 'Shipgirl',
      avatar: commentData.avatar || chosenChar?.avatar || FALLBACK_AVATAR_SVG,
      replyTo: commentData.replyTo || '',
      time: commentData.time || '刚刚',
      text: commentData.text ?? '看起来真不错呢！',
      isCommander: Boolean(commentData.isCommander),
      replies: Array.isArray(commentData.replies) ? commentData.replies : []
    };
    post.comments.push(comment);
    notify('comment-added');
    return comment;
  }

  function addCommanderReplyToActivePost(text = '收到！一会儿见~') {
    const qr = getDefaultQuickReplyChar();
    return addCommentToActivePost({
      charId: qr.charId,
      authorId: qr.authorId,
      avatar: qr.avatar,
      replyTo: '',
      time: '刚刚',
      text,
      isCommander: true,
      replies: []
    });
  }

  function updateComment(commentId, patch) {
    const post = getActivePost();
    if (!post) return;
    const comment = post.comments.find((c) => c.id === commentId);
    if (!comment) return;
    Object.assign(comment, patch);
    notify('comment-updated');
  }

  function deleteComment(commentId) {
    const post = getActivePost();
    if (!post) return;
    const idx = post.comments.findIndex((c) => c.id === commentId);
    if (idx === -1) return;
    post.comments.splice(idx, 1);
    if (state.replyingToCommentId === commentId) {
      state.replyingToCommentId = null;
    }
    notify('comment-deleted');
  }

  function moveComment(commentId, direction) {
    const post = getActivePost();
    if (!post) return;
    const idx = post.comments.findIndex((c) => c.id === commentId);
    if (idx === -1) return;
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= post.comments.length) return;
    const [item] = post.comments.splice(idx, 1);
    post.comments.splice(targetIdx, 0, item);
    notify('comment-moved');
  }

  function addReplyToComment(commentId, replyData = {}) {
    const post = getActivePost();
    if (!post) return null;
    const parent = post.comments.find((c) => c.id === commentId);
    if (!parent) return null;
    if (!Array.isArray(parent.replies)) parent.replies = [];

    // Default nested reply author = post author (classic Juustagram author reply!)
    const reply = {
      id: nextUid('r'),
      charId: replyData.charId || post.authorCharId || 'custom',
      authorId: replyData.authorId || post.authorId || 'Shipgirl',
      avatar: replyData.avatar || post.authorAvatar || FALLBACK_AVATAR_SVG,
      text: replyData.text ?? '没错！谢谢夸奖~',
      isCommander: Boolean(replyData.isCommander)
    };
    parent.replies.push(reply);
    notify('reply-added');
    return reply;
  }

  function updateReply(commentId, replyId, patch) {
    const post = getActivePost();
    if (!post) return;
    const parent = post.comments.find((c) => c.id === commentId);
    if (!parent || !Array.isArray(parent.replies)) return;
    const reply = parent.replies.find((r) => r.id === replyId);
    if (!reply) return;
    Object.assign(reply, patch);
    notify('reply-updated');
  }

  function deleteReply(commentId, replyId) {
    const post = getActivePost();
    if (!post) return;
    const parent = post.comments.find((c) => c.id === commentId);
    if (!parent || !Array.isArray(parent.replies)) return;
    const idx = parent.replies.findIndex((r) => r.id === replyId);
    if (idx === -1) return;
    parent.replies.splice(idx, 1);
    notify('reply-deleted');
  }

  function generateInitialAvatar(name = 'AL') {
    const clean = String(name).trim() || 'AL';
    const initials = clean.slice(0, 2).toUpperCase();
    const hue = [...clean].reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) % 360, 200);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
    <rect width="128" height="128" rx="64" fill="hsl(${hue}, 68%, 86%)"/>
    <circle cx="64" cy="64" r="56" fill="hsl(${hue}, 62%, 58%)"/>
    <text x="64" y="76" text-anchor="middle" fill="#FFFFFF" font-family="system-ui, sans-serif" font-size="44" font-weight="700">${initials.replace(/[<>&"]/g, '')}</text>
  </svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function addCustomCharacter({ enName, avatar, cnName = '自定义角色' }) {
    const cleanName = String(enName || '').trim();
    if (!cleanName) return null;
    const customChar = {
      id: nextUid('custom'),
      enName: cleanName,
      officialHandle: cleanName,
      cnName: String(cnName || '自定义角色').trim() || '自定义角色',
      faction: 'custom',
      factionName: '自定义',
      avatar: avatar || generateInitialAvatar(cleanName),
      isCustom: true
    };
    state.customCharacters.unshift(customChar);
    notify('custom-char-added');
    emitToast(`已创建自定义角色「${cleanName}」`, 'success');
    return customChar;
  }

  function exportProjectJson() {
    const payload = {
      app: 'azur-lane-juustagram-maker',
      version: STORAGE_VERSION,
      exportedAt: new Date().toISOString(),
      posts: state.posts,
      activePostId: state.activePostId,
      customCharacters: state.customCharacters
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `juustagram-project-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    emitToast('工程 JSON 已导出', 'success');
  }

  function importProjectJson(jsonText) {
    try {
      const parsed = JSON.parse(jsonText);
      if (!parsed || !Array.isArray(parsed.posts) || parsed.posts.length === 0) {
        throw new Error('无效的工程文件：缺少 posts 数据');
      }
      const posts = parsed.posts.map((p, i) => sanitizePost(p, i));
      const customCharacters = Array.isArray(parsed.customCharacters)
        ? parsed.customCharacters.map(sanitizeCustomCharacter).filter(Boolean)
        : [];

      state.posts = posts;
      state.activePostId = posts.some((p) => p.id === parsed.activePostId) ? parsed.activePostId : posts[0].id;
      state.customCharacters = customCharacters;
      state.feedTab = 'all';
      state.replyingToCommentId = null;
      notify('project-imported');
      emitToast(`成功导入 ${posts.length} 条动态！`, 'success');
      return true;
    } catch (err) {
      console.error('[Juustagram] Import JSON failed:', err);
      emitToast(`导入失败：${err.message || 'JSON 格式错误'}`, 'error');
      return false;
    }
  }

  function resizeImageFileToDataUrl(file, maxDim = 1280, quality = 0.88) {
    return new Promise((resolve, reject) => {
      if (!file) return reject(new Error('未选择文件'));
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('读取图片失败'));
      reader.onload = () => {
        const rawDataUrl = reader.result;
        const img = new Image();
        img.onerror = () => resolve(rawDataUrl);
        img.onload = () => {
          const w = img.naturalWidth || img.width;
          const h = img.naturalHeight || img.height;
          if (!w || !h || (w <= maxDim && h <= maxDim && file.size < 450 * 1024)) {
            resolve(rawDataUrl);
            return;
          }
          const scale = Math.min(1, maxDim / Math.max(w, h));
          const outW = Math.max(1, Math.round(w * scale));
          const outH = Math.max(1, Math.round(h * scale));
          const canvas = document.createElement('canvas');
          canvas.width = outW;
          canvas.height = outH;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, outW, outH);
          const isPng = file.type === 'image/png' || file.type === 'image/webp';
          try {
            const out = isPng ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', quality);
            resolve(out);
          } catch {
            resolve(rawDataUrl);
          }
        };
        img.src = rawDataUrl;
      };
      reader.readAsDataURL(file);
    });
  }

  Juus.state = {
    nextUid,
    emitToast,
    getFactionInfo,
    createSeedPosts,
    subscribe,
    getState,
    getAllCharacters,
    findCharacterById,
    getActivePost,
    getFilteredPosts,
    setActivePost,
    setViewMode,
    toggleStudio,
    toggleFeedDrawer,
    setFeedTab,
    setPickerIdMode,
    setReplyingTo,
    setQuickReplyCharacter,
    createNewPost,
    duplicatePost,
    deletePost,
    updateActivePost,
    updateActivePostImage,
    togglePostLike,
    toggleFollowing,
    addCommentToActivePost,
    addCommanderReplyToActivePost,
    updateComment,
    deleteComment,
    moveComment,
    addReplyToComment,
    updateReply,
    deleteReply,
    addCustomCharacter,
    generateInitialAvatar,
    exportProjectJson,
    importProjectJson,
    resizeImageFileToDataUrl,
    FALLBACK_AVATAR_SVG,
    FALLBACK_PHOTO_SVG
  };
})(window);
