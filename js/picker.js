(function (global) {
  'use strict';

  const Juus = (global.Juus = global.Juus || {});
  const {
    getState,
    getAllCharacters,
    getFactionInfo,
    setPickerIdMode,
    addCustomCharacter,
    resizeImageFileToDataUrl,
    emitToast,
    FALLBACK_AVATAR_SVG
  } = Juus.state;
  const { escapeHtml } = Juus.render;

  let activeCallback = null;
  let currentSelectedCharId = null;
  let selectedFaction = 'all';
  let searchQuery = '';
  let pendingCustomAvatarDataUrl = '';
  let initialized = false;

  // Cached lookup & search haystack for fast 820+ character filtering
  let cachedCharCount = -1;
  let cachedCharMap = new Map();
  let cachedHaystack = new Map();
  let cachedFactionCounts = new Map();

  function getDisplayId(char, mode) {
    if (mode === 'handle' && char.officialHandle) {
      return String(char.officialHandle).trim();
    }
    return String(char.enName || char.id || 'Shipgirl').trim();
  }

  function isCommanderChar(char) {
    const idLower = String(char?.id || '').toLowerCase();
    const enLower = String(char?.enName || '').trim().toLowerCase();
    return idLower === 'commander' || enLower === 'commander' || char?.cnName === '指挥官';
  }

  function ensureCharacterCache(allChars) {
    if (cachedCharCount === allChars.length && cachedCharMap.size === allChars.length) {
      return;
    }
    cachedCharCount = allChars.length;
    cachedCharMap = new Map();
    cachedHaystack = new Map();
    cachedFactionCounts = new Map();

    for (const c of allChars) {
      cachedCharMap.set(c.id, c);
      const hay = [c.enName, c.cnName, c.officialHandle, c.factionName, c.id]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      cachedHaystack.set(c.id, hay);

      const fKey = c.isCustom || c.faction === 'custom' ? 'custom' : c.faction || 'special';
      cachedFactionCounts.set(fKey, (cachedFactionCounts.get(fKey) || 0) + 1);
    }
  }

  function renderFactionPills() {
    const container = document.getElementById('picker-factions');
    if (!container) return;

    const state = getState();
    const allChars = getAllCharacters();
    ensureCharacterCache(allChars);

    const rawFactions = Juus.characters?.FACTIONS;
    const baseFactions =
      Array.isArray(rawFactions) && rawFactions.length
        ? rawFactions
        : [{ id: 'all', labelCn: '全部', labelEn: 'All', color: '#3A82F6' }];

    const pills = [...baseFactions];
    if (!pills.some((f) => f.id === 'all')) {
      pills.unshift({ id: 'all', labelCn: '全部', labelEn: 'All', color: '#3A82F6' });
    }
    if (state.customCharacters.length > 0 && !pills.some((f) => f.id === 'custom')) {
      pills.push({ id: 'custom', labelCn: '自定义', labelEn: 'Custom', color: '#FF5C8A' });
    }

    const frag = document.createDocumentFragment();
    for (const faction of pills) {
      const count =
        faction.id === 'all' ? allChars.length : cachedFactionCounts.get(faction.id) || 0;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `picker-faction-pill faction-pill${selectedFaction === faction.id ? ' active' : ''}`;
      btn.dataset.faction = faction.id;

      const dot =
        faction.id !== 'all'
          ? `<span class="faction-dot" style="background:${escapeHtml(faction.color || '#4A8FE7')}"></span>`
          : '';
      const label = escapeHtml(faction.labelCn || faction.labelEn || faction.id);
      btn.innerHTML = `${dot}<span>${label} (${count})</span>`;

      btn.addEventListener('click', () => {
        selectedFaction = faction.id;
        renderFactionPills();
        renderCharacterGrid();
      });
      frag.appendChild(btn);
    }

    container.replaceChildren(frag);
  }

  function renderIdModeButtons() {
    const mode = getState().pickerIdMode || 'en';
    document.querySelectorAll('#picker-id-mode [data-id-mode]').forEach((btn) => {
      const isActive = btn.dataset.idMode === mode;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
    });
  }

  function updatePickerSubtitle(matchedCount, totalCount) {
    const subtitleEl = document.querySelector('#character-picker-modal .picker-subtitle');
    if (!subtitleEl) return;
    const isFiltered = selectedFaction !== 'all' || searchQuery.trim().length > 0;
    if (isFiltered) {
      subtitleEl.textContent = `匹配 ${matchedCount} / ${totalCount} 位角色 · 点击 Q 版大头卡片即可选中`;
    } else {
      subtitleEl.textContent = `共 ${totalCount} 位角色 · 点击 Q 版大头卡片即可选中 · 默认英文名 ID`;
    }
  }

  function renderCharacterGrid() {
    const grid = document.getElementById('picker-grid');
    if (!grid) return;

    const mode = getState().pickerIdMode || 'en';
    const rawQ = searchQuery.trim().toLowerCase();
    const tokens = rawQ ? rawQ.split(/\s+/).filter(Boolean) : [];
    const allChars = getAllCharacters();
    ensureCharacterCache(allChars);

    const filtered = allChars.filter((c) => {
      if (selectedFaction !== 'all') {
        if (selectedFaction === 'custom') {
          if (!c.isCustom && c.faction !== 'custom') return false;
        } else if (c.faction !== selectedFaction) {
          return false;
        }
      }
      if (!tokens.length) return true;
      const hay = cachedHaystack.get(c.id) || '';
      for (let i = 0; i < tokens.length; i += 1) {
        if (!hay.includes(tokens[i])) return false;
      }
      return true;
    });

    updatePickerSubtitle(filtered.length, allChars.length);

    if (!filtered.length) {
      grid.innerHTML =
        '<div class="picker-empty">没有找到匹配的舰船角色，试试其他关键词或点击下方「自定义人物」吧~</div>';
      return;
    }

    const htmlParts = new Array(filtered.length);
    for (let i = 0; i < filtered.length; i += 1) {
      const char = filtered[i];
      const isSelected = currentSelectedCharId && char.id === currentSelectedCharId;
      const factionInfo = getFactionInfo(char.faction);
      const displayId = getDisplayId(char, mode);
      const tintColor = factionInfo?.color || '#4A8FE7';
      const cleanEn = String(char.enName || '').trim();
      const cleanHandle = String(char.officialHandle || '').trim();
      const titleText = `${cleanEn} (${char.cnName || ''})${
        cleanHandle && cleanHandle !== cleanEn ? ' · 原版ID: ' + cleanHandle : ''
      }`;

      htmlParts[i] = `<button type="button" class="picker-card${
        isSelected ? ' selected' : ''
      }" data-char-id="${escapeHtml(char.id)}" title="${escapeHtml(titleText)}">${
        char.isCustom ? '<span class="picker-card-custom-badge">自定义</span>' : ''
      }<div class="picker-card-avatar-wrap"><img class="picker-card-avatar" src="${escapeHtml(
        char.avatar || FALLBACK_AVATAR_SVG
      )}" alt="${escapeHtml(
        displayId
      )}" loading="lazy" decoding="async" /></div><div class="picker-card-id">${escapeHtml(
        displayId
      )}</div><div class="picker-card-cn"><span class="faction-dot" style="background:${escapeHtml(
        tintColor
      )}"></span><span>${escapeHtml(char.cnName || char.factionName || '')}</span></div></button>`;
    }

    grid.innerHTML = htmlParts.join('');
    const pickerBody = grid.parentElement;
    if (pickerBody) {
      pickerBody.scrollTop = 0;
    }
  }

  function resetCustomForm() {
    pendingCustomAvatarDataUrl = '';
    const form = document.getElementById('picker-custom-form');
    const idInput = document.getElementById('picker-custom-id-input');
    const fileInput = document.getElementById('picker-custom-avatar-input');
    const preview = document.getElementById('picker-custom-avatar-preview');
    if (idInput) idInput.value = '';
    if (fileInput) fileInput.value = '';
    if (preview) preview.src = FALLBACK_AVATAR_SVG;
    if (form) {
      form.hidden = true;
      form.classList.remove('open');
    }
  }

  function openCharacterPicker({ title = '选择角色', currentCharId = null, onSelect } = {}) {
    initCharacterPicker();

    activeCallback = onSelect || null;
    currentSelectedCharId = currentCharId;
    searchQuery = '';
    selectedFaction = 'all';

    const modal = document.getElementById('character-picker-modal');
    const titleEl = document.getElementById('picker-title');
    const searchEl = document.getElementById('picker-search');

    if (titleEl) titleEl.textContent = title;
    if (searchEl) searchEl.value = '';
    resetCustomForm();
    renderIdModeButtons();
    renderFactionPills();
    renderCharacterGrid();

    if (modal) {
      modal.hidden = false;
      modal.classList.add('open');
      modal.setAttribute('aria-hidden', 'false');
    }

    global.setTimeout(() => {
      if (searchEl) searchEl.focus();
    }, 40);
  }

  function closeCharacterPicker() {
    const modal = document.getElementById('character-picker-modal');
    if (modal) {
      modal.classList.remove('open');
      modal.hidden = true;
      modal.setAttribute('aria-hidden', 'true');
    }
    activeCallback = null;
  }

  function initCharacterPicker() {
    if (initialized) return;
    initialized = true;

    const modal = document.getElementById('character-picker-modal');
    const grid = document.getElementById('picker-grid');
    const closeBtn = document.getElementById('btn-close-picker');
    const searchEl = document.getElementById('picker-search');
    const customToggleBtn = document.getElementById('btn-picker-custom');
    const customForm = document.getElementById('picker-custom-form');
    const customAvatarInput = document.getElementById('picker-custom-avatar-input');
    const customAvatarPreview = document.getElementById('picker-custom-avatar-preview');
    const customIdInput = document.getElementById('picker-custom-id-input');
    const customConfirmBtn = document.getElementById('btn-picker-custom-confirm');

    // Delegated click handler on #picker-grid (zero per-card closures for 820+ cards)
    if (grid) {
      grid.addEventListener('click', (e) => {
        const card = e.target.closest('.picker-card');
        if (!card) return;
        const charId = card.dataset.charId;
        const allChars = getAllCharacters();
        ensureCharacterCache(allChars);
        const char = cachedCharMap.get(charId);
        if (!char) return;

        const selectedId = getDisplayId(char, getState().pickerIdMode || 'en');
        const cb = activeCallback;
        closeCharacterPicker();
        if (typeof cb === 'function') {
          cb({
            char,
            charId: char.id,
            authorId: selectedId,
            avatar: char.avatar || FALLBACK_AVATAR_SVG,
            cnName: char.cnName || '',
            faction: char.faction || 'special',
            isCommander: isCommanderChar(char)
          });
        }
      });

      // Delegated capture-phase fallback for any broken image
      grid.addEventListener(
        'error',
        (e) => {
          const img = e.target;
          if (!img || img.tagName !== 'IMG' || !img.classList.contains('picker-card-avatar')) return;
          if (img.dataset.fallbackApplied === '1') return;
          img.dataset.fallbackApplied = '1';
          img.src = FALLBACK_AVATAR_SVG;
        },
        true
      );
    }

    if (closeBtn) {
      closeBtn.addEventListener('click', closeCharacterPicker);
    }

    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal || e.target.classList.contains('picker-backdrop')) {
          closeCharacterPicker();
        }
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modal && !modal.hidden) {
        closeCharacterPicker();
      }
    });

    if (searchEl) {
      let searchRaf = null;
      searchEl.addEventListener('input', (e) => {
        searchQuery = e.target.value || '';
        if (searchRaf) global.cancelAnimationFrame(searchRaf);
        searchRaf = global.requestAnimationFrame(() => {
          searchRaf = null;
          renderCharacterGrid();
        });
      });
    }

    document.querySelectorAll('#picker-id-mode [data-id-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.idMode;
        setPickerIdMode(mode);
        renderIdModeButtons();
        renderCharacterGrid();
      });
    });

    if (customToggleBtn && customForm) {
      customToggleBtn.addEventListener('click', () => {
        const willOpen = customForm.hidden;
        customForm.hidden = !willOpen;
        customForm.classList.toggle('open', willOpen);
        if (willOpen && customIdInput) {
          customIdInput.focus();
        }
      });
    }

    if (customAvatarInput) {
      customAvatarInput.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const dataUrl = await resizeImageFileToDataUrl(file, 256, 0.9);
          pendingCustomAvatarDataUrl = dataUrl;
          if (customAvatarPreview) {
            customAvatarPreview.src = dataUrl;
          }
        } catch {
          emitToast('读取自定义头像失败', 'error');
        }
      });
    }

    const submitCustomCharacter = () => {
      const customId = String(customIdInput?.value || '').trim();
      if (!customId) {
        emitToast('请输入自定义角色 ID', 'warning');
        if (customIdInput) customIdInput.focus();
        return;
      }
      const created = addCustomCharacter({
        enName: customId,
        avatar: pendingCustomAvatarDataUrl || undefined
      });
      if (!created) return;

      cachedCharCount = -1; // invalidate cache for new custom char
      const cb = activeCallback;
      closeCharacterPicker();
      if (typeof cb === 'function') {
        cb({
          char: created,
          charId: created.id,
          authorId: created.enName,
          avatar: created.avatar,
          cnName: created.cnName,
          faction: created.faction,
          isCommander: false
        });
      }
    };

    if (customConfirmBtn) {
      customConfirmBtn.addEventListener('click', submitCustomCharacter);
    }

    if (customIdInput) {
      customIdInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          submitCustomCharacter();
        }
      });
    }
  }

  Juus.picker = {
    initCharacterPicker,
    openCharacterPicker,
    closeCharacterPicker
  };
})(window);
