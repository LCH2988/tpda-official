/**
 * 台灣帕金森病友權益促進會 (TPDA) — 首頁互動邏輯模組
 */
(function () {
  const cfg = window.TPDA_CONFIG;
  const UI = window.TPDA_UI;
  const API = window.TPDA_API;
  const DATA = window.TPDA_DATA;

  let activeInfoTab = 'announcements';
  let activeForumCat = '全部';
  let forumPosts = UI.loadJson('tpda_forum_posts_v2', DATA.forumPosts);
  let huiziArticles = UI.loadJson('tpda_huizi_v2', DATA.huiziArticles);

  // Audio / Tool handles
  let audioCtx = null;
  let voiceStream = null;
  let voiceRaf = null;
  let voiceDemoTimer = null;
  let voiceHits = 0;
  let stepTimer = null;
  let stepIsLeft = true;
  let fingerTimer = null;
  let fingerActiveSide = null;
  let fingerScore = 0;
  let fingerLeftSec = 30;
  let sosTimer = null;

  function ensureAudioCtx() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq = 660, durationMs = 90, gainVal = 0.22) {
    const ctx = ensureAudioCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationMs / 1000);
  }

  // ---------------------------------------------------------------------------
  // 1. News / Education / Specialist Columns
  // ---------------------------------------------------------------------------
  function renderInfoCards() {
    const grid = document.getElementById('info-cards-grid');
    if (!grid) return;

    const list = DATA[activeInfoTab] || [];
    grid.innerHTML = list
      .map((item, idx) => {
        const meta = item.date || item.author || '';
        const badge = item.category || '協會資訊';
        const excerpt = item.summary || item.content.slice(0, 62) + '…';
        return `
          <article class="card card-interactive stack-sm" style="display:flex; flex-direction:column;">
            <div class="row-between">
              <span class="tag">${UI.escapeHtml(badge)}</span>
              <span class="muted" style="font-size:0.84rem;">${UI.escapeHtml(meta)}</span>
            </div>
            <h3 style="margin:0; font-family:var(--font-serif); font-size:1.15rem; color:var(--forest-900); line-height:1.4;">
              ${UI.escapeHtml(item.title)}
            </h3>
            <p class="muted" style="margin:0; font-size:0.94rem; flex:1;">${UI.escapeHtml(excerpt)}</p>
            <div style="padding-top:0.4rem;">
              <button type="button" class="btn btn-soft btn-sm" data-read-info="${idx}">放大閱讀全文</button>
            </div>
          </article>
        `;
      })
      .join('');

    grid.querySelectorAll('[data-read-info]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-read-info'));
        const item = list[idx];
        if (!item) return;
        UI.openModal({
          title: item.title,
          bodyHtml: `
            <div class="stack-sm">
              <div class="row-wrap">
                <span class="tag">${UI.escapeHtml(item.category || '資訊')}</span>
                ${item.author ? `<span class="muted">撰文：${UI.escapeHtml(item.author)}</span>` : ''}
                ${item.date ? `<span class="muted">日期：${UI.escapeHtml(item.date)}</span>` : ''}
              </div>
              <p style="font-size:1.06rem; line-height:1.85; white-space:pre-line; margin:0.75rem 0 0;">
                ${UI.escapeHtml(item.content)}
              </p>
            </div>
          `,
        });
      });
    });
  }

  // ---------------------------------------------------------------------------
  // 2. Daily Check-in & Regional Accessible Walks
  // ---------------------------------------------------------------------------
  function renderCheckinUI() {
    const meta = UI.loadJson(cfg.storageKeys.checkin, {
      totalCount: 128,
      personalDays: 0,
      lastDate: '',
    });
    const today = new Date().toISOString().slice(0, 10);
    const totalEl = document.getElementById('checkin-total-count');
    const streakEl = document.getElementById('checkin-personal-streak');
    const btn = document.getElementById('btn-do-checkin');

    if (totalEl) totalEl.textContent = `${meta.totalCount} 人次`;
    if (streakEl) {
      streakEl.textContent =
        meta.lastDate === today
          ? `您今天已完成打卡！本機累積 ${meta.personalDays} 天，繼續保持！`
          : `您本機已累積打卡 ${meta.personalDays} 天・今天就開始第一步！`;
    }
    if (btn && meta.lastDate === today) {
      btn.textContent = '今日已完成打卡 ✓';
    }
  }

  async function handleCheckin() {
    const nameInput = document.getElementById('checkin-name');
    const sportSelect = document.getElementById('checkin-sport');
    const name = (nameInput?.value || '').trim() || API.state.userProfile?.displayName || '陽光帕友';
    const sport = sportSelect?.value || '公園健走';
    const today = new Date().toISOString().slice(0, 10);

    const meta = UI.loadJson(cfg.storageKeys.checkin, {
      totalCount: 128,
      personalDays: 0,
      lastDate: '',
    });

    if (meta.lastDate !== today) {
      meta.totalCount += 1;
      meta.personalDays += 1;
      meta.lastDate = today;
      UI.saveJson(cfg.storageKeys.checkin, meta);
    }
    renderCheckinUI();
    playTone(587, 100);
    setTimeout(() => playTone(880, 140), 110);
    UI.toast(`太棒了！${name} 已完成「${sport}」今日活力打卡！`);

    API.gasPost({ action: 'checkin', name, sport, note: '今日已運動！' }).then((res) => {
      if (res?.ok) {
        UI.toast(`${name} 的今日打卡已同步至協會雲端！`);
      }
    });
  }

  function renderWalks() {
    const grid = document.getElementById('walks-grid');
    if (!grid) return;

    grid.innerHTML = DATA.walks
      .map(
        (w) => `
        <article class="card stack-sm" style="display:flex; flex-direction:column;">
          <div class="row-between">
            <span class="tag">${UI.escapeHtml(w.region)}</span>
            <span style="font-size:0.84rem; font-weight:700; color:var(--sun-600);">${UI.escapeHtml(w.schedule)}</span>
          </div>
          <h4 style="margin:0; font-family:var(--font-serif); font-size:1.12rem; color:var(--forest-900);">${UI.escapeHtml(w.title)}</h4>
          <p class="muted" style="margin:0; font-size:0.9rem; flex:1;">${UI.escapeHtml(w.desc)}</p>
          <ul style="margin:0; padding-left:1.1rem; font-size:0.85rem; color:var(--ink-700);">
            <li>無障礙廁所：${UI.escapeHtml(w.toilet)}</li>
            <li>路面平整度：${UI.escapeHtml(w.surface)}</li>
            <li>休息座椅：${UI.escapeHtml(w.benches)}</li>
          </ul>
          <button type="button" class="btn btn-primary btn-sm btn-block" data-join-walk="${UI.escapeHtml(w.id)}" data-walk-title="${UI.escapeHtml(w.title)}">
            我要報名參加
          </button>
        </article>
      `
      )
      .join('');

    grid.querySelectorAll('[data-join-walk]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const eventId = btn.getAttribute('data-join-walk');
        const walkTitle = btn.getAttribute('data-walk-title');
        const name = (document.getElementById('checkin-name')?.value || '').trim() || '帕友夥伴';
        btn.disabled = true;
        btn.textContent = '已送出報名 ✓';
        await API.gasPost({ action: 'submitEventReg', eventId, eventTitle: walkTitle, regName: name });
        UI.toast(`已為您登記「${walkTitle}」！也可以到活動中心填寫詳細聯絡資料。`);
      });
    });
  }

  // ---------------------------------------------------------------------------
  // 3. Home Rehab Toolkit (Voice, Step Metronome, Finger Tap, Health Log)
  // ---------------------------------------------------------------------------
  function setVoiceLevel(percent) {
    const fill = document.getElementById('voice-meter-fill');
    const txt = document.getElementById('voice-level-text');
    const hitsEl = document.getElementById('voice-hits-text');
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    if (fill) fill.style.width = `${clamped}%`;
    if (txt) txt.textContent = `${clamped}%`;
    if (clamped >= 70 && hitsEl) {
      voiceHits += 1;
      hitsEl.textContent = `${voiceHits} 次`;
    }
  }

  function stopVoiceTool() {
    if (voiceRaf) cancelAnimationFrame(voiceRaf);
    voiceRaf = null;
    if (voiceDemoTimer) clearInterval(voiceDemoTimer);
    voiceDemoTimer = null;
    if (voiceStream) {
      voiceStream.getTracks().forEach((t) => t.stop());
      voiceStream = null;
    }
    const btn = document.getElementById('btn-voice-toggle');
    const status = document.getElementById('voice-status');
    if (btn) btn.textContent = '啟動麥克風偵測';
    if (status) status.textContent = '待機中';
    setVoiceLevel(0);
  }

  async function toggleVoiceTool() {
    if (voiceStream || voiceDemoTimer) {
      stopVoiceTool();
      return;
    }
    const btn = document.getElementById('btn-voice-toggle');
    const status = document.getElementById('voice-status');
    if (!navigator.mediaDevices?.getUserMedia) {
      UI.toast('此裝置不支援麥克風存取，已自動切換為模擬示範模式。');
      startVoiceDemo();
      return;
    }
    try {
      voiceStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ctx = ensureAudioCtx();
      const src = ctx.createMediaStreamSource(voiceStream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      if (btn) btn.textContent = '停止偵測';
      if (status) status.textContent = '偵測中（請大聲唸「啊——」）';

      const loop = () => {
        if (!voiceStream) return;
        analyser.getByteFrequencyData(data);
        const avg = data.reduce((a, b) => a + b, 0) / data.length;
        setVoiceLevel((avg / 95) * 100);
        voiceRaf = requestAnimationFrame(loop);
      };
      loop();
    } catch {
      UI.toast('未取得麥克風權限，您可改點「無麥克風模擬示範」體驗發聲節奏。');
    }
  }

  function startVoiceDemo() {
    stopVoiceTool();
    const status = document.getElementById('voice-status');
    const btn = document.getElementById('btn-voice-toggle');
    if (status) status.textContent = '模擬示範中';
    if (btn) btn.textContent = '停止示範';
    let step = 0;
    voiceDemoTimer = setInterval(() => {
      step += 1;
      const wave = 35 + Math.sin(step * 0.6) * 45 + Math.random() * 10;
      setVoiceLevel(wave);
    }, 260);
  }

  function stopStepTool() {
    if (stepTimer) clearInterval(stepTimer);
    stepTimer = null;
    document.getElementById('step-left')?.classList.remove('is-active');
    document.getElementById('step-right')?.classList.remove('is-active');
    const btn = document.getElementById('btn-step-toggle');
    if (btn) btn.textContent = '開始節拍引導';
  }

  function startStepTool() {
    const bpm = Number(document.getElementById('bpm-slider')?.value || 90);
    const intervalMs = Math.round(60000 / bpm);
    const leftEl = document.getElementById('step-left');
    const rightEl = document.getElementById('step-right');
    const btn = document.getElementById('btn-step-toggle');
    if (btn) btn.textContent = '停止節拍器';

    const tick = () => {
      leftEl?.classList.toggle('is-active', stepIsLeft);
      rightEl?.classList.toggle('is-active', !stepIsLeft);
      playTone(stepIsLeft ? 620 : 480, 80, 0.25);
      stepIsLeft = !stepIsLeft;
    };
    tick();
    stepTimer = setInterval(tick, intervalMs);
  }

  function toggleStepTool() {
    if (stepTimer) {
      stopStepTool();
    } else {
      startStepTool();
    }
  }

  function stopFingerTool() {
    if (fingerTimer) clearInterval(fingerTimer);
    fingerTimer = null;
    fingerActiveSide = null;
    const leftBtn = document.getElementById('btn-finger-left');
    const rightBtn = document.getElementById('btn-finger-right');
    if (leftBtn) {
      leftBtn.disabled = true;
      leftBtn.classList.remove('is-target');
    }
    if (rightBtn) {
      rightBtn.disabled = true;
      rightBtn.classList.remove('is-target');
    }
    const startBtn = document.getElementById('btn-finger-start');
    if (startBtn) startBtn.textContent = '開始 30 秒挑戰';
  }

  function setFingerTarget(side) {
    fingerActiveSide = side;
    document.getElementById('btn-finger-left')?.classList.toggle('is-target', side === 'left');
    document.getElementById('btn-finger-right')?.classList.toggle('is-target', side === 'right');
  }

  function startFingerTool() {
    stopFingerTool();
    fingerScore = 0;
    fingerLeftSec = 30;
    document.getElementById('finger-score').textContent = '0';
    document.getElementById('finger-timer').textContent = '30 秒';
    document.getElementById('btn-finger-left').disabled = false;
    document.getElementById('btn-finger-right').disabled = false;
    document.getElementById('btn-finger-start').textContent = '重新開始';
    setFingerTarget('left');

    fingerTimer = setInterval(() => {
      fingerLeftSec -= 1;
      document.getElementById('finger-timer').textContent = `${fingerLeftSec} 秒`;
      if (fingerLeftSec <= 0) {
        stopFingerTool();
        UI.toast(`時間到！本次交替協調共完成 ${fingerScore} 下，表現很棒！`);
      }
    }, 1000);
  }

  function handleFingerTap(side) {
    if (!fingerTimer || fingerActiveSide !== side) return;
    fingerScore += 1;
    document.getElementById('finger-score').textContent = String(fingerScore);
    playTone(side === 'left' ? 523 : 659, 60, 0.16);
    setFingerTarget(side === 'left' ? 'right' : 'left');
  }

  function renderHealthLogs() {
    const listEl = document.getElementById('health-logs-list');
    if (!listEl) return;
    const logs = UI.loadJson(cfg.storageKeys.healthLogs, []);
    if (!logs.length) {
      listEl.innerHTML = '<p class="muted" style="margin:0; font-size:0.88rem;">尚無紀錄，新增後將自動保存在本裝置，方便回診給醫師參考。</p>';
      return;
    }
    listEl.innerHTML = logs
      .slice(0, 8)
      .map(
        (item) => `
        <div style="padding:0.55rem 0.75rem; background:var(--bg-canvas); border-radius:var(--radius-sm); font-size:0.88rem; display:flex; justify-content:space-between; gap:0.5rem;">
          <span><strong>${UI.escapeHtml(item.date)} ${UI.escapeHtml(item.time)}</strong>｜${UI.escapeHtml(item.state)}${item.note ? ' — ' + UI.escapeHtml(item.note) : ''}</span>
        </div>
      `
      )
      .join('');
  }

  // ---------------------------------------------------------------------------
  // 4. Huizi Column & Community Forum
  // ---------------------------------------------------------------------------
  function renderHuizi() {
    const grid = document.getElementById('huizi-grid');
    if (!grid) return;
    grid.innerHTML = huiziArticles
      .map(
        (art, idx) => `
        <article class="card card-interactive stack-sm" style="display:flex; flex-direction:column;">
          <div class="row-between">
            <span class="tag tag-warm">${UI.escapeHtml(art.author || '惠子')}</span>
            <span class="muted" style="font-size:0.84rem;">${UI.escapeHtml(art.date || '')}</span>
          </div>
          <h3 style="margin:0; font-family:var(--font-serif); font-size:1.15rem; color:var(--forest-900);">${UI.escapeHtml(art.title)}</h3>
          <p class="muted" style="margin:0; font-size:0.93rem; flex:1;">${UI.escapeHtml(art.summary || art.content.slice(0, 70))}</p>
          <button type="button" class="btn btn-outline btn-sm" data-read-huizi="${idx}">閱讀故事</button>
        </article>
      `
      )
      .join('');

    grid.querySelectorAll('[data-read-huizi]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const art = huiziArticles[Number(btn.getAttribute('data-read-huizi'))];
        if (!art) return;
        UI.openModal({
          title: art.title,
          bodyHtml: `
            <div class="stack-sm">
              <div class="muted">作者：${UI.escapeHtml(art.author || '惠子')}｜日期：${UI.escapeHtml(art.date || '')}</div>
              <p style="font-size:1.06rem; line-height:1.9; white-space:pre-line; margin:0.75rem 0 0;">${UI.escapeHtml(art.content)}</p>
            </div>
          `,
        });
      });
    });
  }

  function openHuiziEditor() {
    UI.openModal({
      title: '投稿【惠子的慢活微光】生命故事',
      bodyHtml: `
        <form id="huizi-submit-form" class="stack-sm">
          <div class="field">
            <label for="hz-title">文章標題 *</label>
            <input id="hz-title" type="text" class="input" required placeholder="例如：今天走完公園一整圈的小心得">
          </div>
          <div class="field">
            <label for="hz-author">作者稱呼 *</label>
            <input id="hz-author" type="text" class="input" required value="帕友夥伴">
          </div>
          <div class="field">
            <label for="hz-content">故事內容 *</label>
            <textarea id="hz-content" class="textarea" rows="5" required placeholder="寫下想與帕友分享的溫暖點滴..."></textarea>
          </div>
          <button type="submit" class="btn btn-primary btn-block">發布文章</button>
        </form>
      `,
    });

    document.getElementById('huizi-submit-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const title = document.getElementById('hz-title').value.trim();
      const author = document.getElementById('hz-author').value.trim();
      const content = document.getElementById('hz-content').value.trim();
      const date = new Date().toISOString().slice(0, 10);
      const summary = content.slice(0, 70) + (content.length > 70 ? '…' : '');
      const article = { id: 'HZ_' + Date.now(), date, author, title, summary, content };
      huiziArticles.unshift(article);
      UI.saveJson('tpda_huizi_v2', huiziArticles);
      renderHuizi();
      UI.closeModal();
      await API.gasPost({ action: 'addHuiziArticle', title, date, author, summary, content });
      UI.toast('感謝您的溫暖分享！文章已新增至專欄。');
    });
  }

  function renderForum() {
    const listEl = document.getElementById('forum-list');
    if (!listEl) return;
    const filtered =
      activeForumCat === '全部'
        ? forumPosts
        : forumPosts.filter((p) => p.category === activeForumCat);

    if (!filtered.length) {
      listEl.innerHTML = '<div class="card muted">此分類尚無貼文，歡迎在右側發表第一篇分享！</div>';
      return;
    }

    listEl.innerHTML = filtered
      .map(
        (post) => `
        <article class="card stack-sm">
          <div class="row-between">
            <span class="tag">${UI.escapeHtml(post.category)}</span>
            <span class="muted" style="font-size:0.84rem;">${UI.escapeHtml(post.author)}・${UI.escapeHtml(post.date)}</span>
          </div>
          <h4 style="margin:0; font-family:var(--font-serif); font-size:1.12rem; color:var(--forest-900);">${UI.escapeHtml(post.title)}</h4>
          <p style="margin:0; font-size:0.95rem; color:var(--ink-700);">${UI.escapeHtml(post.content)}</p>
          <div>
            <button type="button" class="btn btn-soft btn-sm" data-like-post="${UI.escapeHtml(post.id)}">
              加油打氣（${Number(post.likes) || 0}）
            </button>
          </div>
        </article>
      `
      )
      .join('');

    listEl.querySelectorAll('[data-like-post]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-like-post');
        const target = forumPosts.find((p) => p.id === id);
        if (!target) return;
        target.likes = (Number(target.likes) || 0) + 1;
        UI.saveJson('tpda_forum_posts_v2', forumPosts);
        renderForum();
        UI.toast('已送出溫暖的加油鼓勵！');
      });
    });
  }

  // ---------------------------------------------------------------------------
  // 5. Welfare Checker & SOS Card
  // ---------------------------------------------------------------------------
  function handleWelfareCheck(e) {
    e.preventDefault();
    const checked = Array.from(document.querySelectorAll('input[name="wf"]:checked')).map(
      (el) => el.value
    );
    const box = document.getElementById('welfare-result');
    if (!box) return;

    const tips = [];
    if (checked.includes('ltc')) {
      tips.push('長照專線 1966：可申請居家復能（治療師到宅訓練）、喘息服務與長照交通接送補助。');
    }
    if (checked.includes('assistive')) {
      tips.push('身障／長照輔具補助：電動輪椅、防滑扶手與移位機皆有補助，請務必「先評估核定再購買」。');
    }
    if (checked.includes('dbs')) {
      tips.push('深腦刺激術 (DBS) 健保給付：符合動作障礙科評估條件可申請健保給付，歡迎洽本會病友經驗諮詢。');
    }
    if (checked.includes('emergency')) {
      tips.push('TPDA 急難救助與交通補助：弱勢帕友家庭可透過協會信箱 tpda20190121@gmail.com 聯繫社工評估協助。');
    }
    if (!tips.length) {
      tips.push('建議先諮詢主治醫師評估身心障礙鑑定資格，並持續參與協會免費健走與衛教講座守護健康。');
    }

    box.innerHTML = `
      <strong style="color:var(--forest-900);">為您整理可申請與留意的資源：</strong>
      <ul style="margin:0.4rem 0 0; padding-left:1.2rem; font-size:0.93rem;">
        ${tips.map((t) => `<li>${UI.escapeHtml(t)}</li>`).join('')}
      </ul>
    `;
    box.classList.remove('hidden');
  }

  function stopSosAlarm() {
    if (sosTimer) clearInterval(sosTimer);
    sosTimer = null;
    const btn = document.getElementById('btn-sos-alarm');
    if (btn) btn.textContent = '發出柔和求助提示音';
  }

  function toggleSosAlarm() {
    if (sosTimer) {
      stopSosAlarm();
      return;
    }
    const btn = document.getElementById('btn-sos-alarm');
    if (btn) btn.textContent = '停止提示音';
    const beep = () => {
      playTone(784, 180, 0.3);
      setTimeout(() => playTone(988, 220, 0.3), 220);
    };
    beep();
    sosTimer = setInterval(beep, 1600);
  }

  function renderSosContact() {
    const saved = localStorage.getItem('tpda_sos_contact_v2') || '';
    const input = document.getElementById('sos-contact-input');
    const disp = document.getElementById('sos-contact-display');
    if (input && !input.value) input.value = saved;
    if (disp) {
      disp.textContent = saved ? `緊急聯絡人：${saved}` : '尚未設定緊急聯絡人（建議填寫家屬電話方便外出求助）';
    }
  }

  function stopAllTools() {
    stopVoiceTool();
    stopStepTool();
    stopFingerTool();
    stopSosAlarm();
    UI.toast('已停止所有互動工具聲音與計時器');
  }

  // ---------------------------------------------------------------------------
  // Init & Cloud Sync
  // ---------------------------------------------------------------------------
  async function syncCloud() {
    const pub = await API.gasGet({ action: 'getPublicData' });
    if (pub?.ok && typeof pub.checkinCount === 'number') {
      const meta = UI.loadJson(cfg.storageKeys.checkin, { totalCount: 128, personalDays: 0, lastDate: '' });
      meta.totalCount = Math.max(meta.totalCount, pub.checkinCount);
      UI.saveJson(cfg.storageKeys.checkin, meta);
      renderCheckinUI();
    }
    const hz = await API.gasGet({ action: 'getHuiziArticles' });
    if (hz?.ok && Array.isArray(hz.articles) && hz.articles.length) {
      huiziArticles = hz.articles;
      UI.saveJson('tpda_huizi_v2', huiziArticles);
      renderHuizi();
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    UI.renderHeader('home');
    UI.renderFooter();

    // Info tabs
    document.querySelectorAll('[data-info-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeInfoTab = btn.getAttribute('data-info-tab');
        document.querySelectorAll('[data-info-tab]').forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-selected', String(active));
        });
        renderInfoCards();
      });
    });

    // Forum tabs
    document.querySelectorAll('[data-forum-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeForumCat = btn.getAttribute('data-forum-cat');
        document.querySelectorAll('[data-forum-cat]').forEach((b) =>
          b.classList.toggle('is-active', b === btn)
        );
        renderForum();
      });
    });

    // Check-in
    document.getElementById('btn-do-checkin')?.addEventListener('click', handleCheckin);

    // Rehab tools
    document.getElementById('btn-voice-toggle')?.addEventListener('click', toggleVoiceTool);
    document.getElementById('btn-voice-demo')?.addEventListener('click', startVoiceDemo);
    document.getElementById('btn-step-toggle')?.addEventListener('click', toggleStepTool);
    document.getElementById('bpm-slider')?.addEventListener('input', (e) => {
      document.getElementById('bpm-display').textContent = e.target.value;
      if (stepTimer) {
        stopStepTool();
        startStepTool();
      }
    });
    document.getElementById('btn-finger-start')?.addEventListener('click', startFingerTool);
    document.getElementById('btn-finger-left')?.addEventListener('click', () => handleFingerTap('left'));
    document.getElementById('btn-finger-right')?.addEventListener('click', () => handleFingerTap('right'));
    document.getElementById('btn-stop-all-tools')?.addEventListener('click', stopAllTools);

    // Health log
    const timeInput = document.getElementById('hl-time');
    if (timeInput) {
      const now = new Date();
      timeInput.value = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    }
    document.getElementById('health-log-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const state = document.getElementById('hl-state').value;
      const time = document.getElementById('hl-time').value;
      const note = document.getElementById('hl-note').value.trim();
      const logs = UI.loadJson(cfg.storageKeys.healthLogs, []);
      logs.unshift({ date: new Date().toISOString().slice(0, 10), time, state, note });
      UI.saveJson(cfg.storageKeys.healthLogs, logs.slice(0, 30));
      document.getElementById('hl-note').value = '';
      renderHealthLogs();
      UI.toast('已儲存健康順暢紀錄');
    });
    document.getElementById('btn-copy-health')?.addEventListener('click', () => {
      const logs = UI.loadJson(cfg.storageKeys.healthLogs, []);
      if (!logs.length) {
        UI.toast('目前尚未有紀錄可複製');
        return;
      }
      const text =
        '【帕金森用藥與健康順暢日誌】\n' +
        logs.map((l) => `${l.date} ${l.time}｜${l.state}${l.note ? '（' + l.note + '）' : ''}`).join('\n');
      UI.copyText(text, '回診日誌摘要');
    });

    // Huizi & Forum
    document.getElementById('btn-open-huizi-editor')?.addEventListener('click', openHuiziEditor);
    document.getElementById('forum-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const author = document.getElementById('frm-author').value.trim();
      const category = document.getElementById('frm-cat').value;
      const title = document.getElementById('frm-title').value.trim();
      const content = document.getElementById('frm-content').value.trim();
      const post = {
        id: 'FRM_' + Date.now(),
        category,
        author,
        date: new Date().toISOString().slice(0, 10),
        title,
        content,
        likes: 1,
      };
      forumPosts.unshift(post);
      UI.saveJson('tpda_forum_posts_v2', forumPosts);
      e.target.reset();
      renderForum();
      await API.gasPost({ action: 'postForum', author, category, content: `【${title}】${content}` });
      UI.toast('貼文已送出，謝謝您的分享！');
    });

    // Welfare & SOS
    document.getElementById('welfare-form')?.addEventListener('submit', handleWelfareCheck);
    document.getElementById('btn-save-sos')?.addEventListener('click', () => {
      const val = document.getElementById('sos-contact-input').value.trim();
      localStorage.setItem('tpda_sos_contact_v2', val);
      renderSosContact();
      UI.toast('已儲存緊急聯絡人資訊');
    });
    document.getElementById('btn-sos-alarm')?.addEventListener('click', toggleSosAlarm);
    document.getElementById('btn-sos-fullscreen')?.addEventListener('click', () => {
      const saved = localStorage.getItem('tpda_sos_contact_v2') || '請協助撥打 119 或聯繫我的家人';
      UI.openModal({
        title: 'SOS 外出友善協助卡',
        bodyHtml: `
          <div style="text-align:center; padding:1rem 0;">
            <p style="font-family:var(--font-serif); font-size:1.65rem; font-weight:700; line-height:1.6; color:var(--ink-900); margin:0 0 1.25rem;">
              「我有帕金森氏症，現在步態較僵硬或需要稍作休息，請給我一點時間，不要用力拉扯我，謝謝您的體諒！」
            </p>
            <div style="padding:1rem; background:var(--sun-100); border-radius:var(--radius-md); font-size:1.25rem; font-weight:700; color:var(--sun-700);">
              緊急聯絡：${UI.escapeHtml(saved)}
            </div>
          </div>
        `,
      });
    });

    // Donation copy buttons
    document.getElementById('btn-copy-bank')?.addEventListener('click', () =>
      UI.copyText(cfg.org.bank.account, '第一銀行匯款帳號')
    );
    document.getElementById('btn-copy-lovecode')?.addEventListener('click', () =>
      UI.copyText(cfg.org.loveCode, '電子發票愛心碼')
    );

    renderInfoCards();
    renderCheckinUI();
    renderWalks();
    renderHealthLogs();
    renderHuizi();
    renderForum();
    renderSosContact();

    API.initLineLiff();
    syncCloud();
  });
})();
