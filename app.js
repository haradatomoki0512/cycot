const state = {
  level: 'easy', posts: [], foundIds: new Set(),
  timeLeft: 300, hintsLeft: 3, cooldownSec: 5,
  largeFont: false,
  inCooldown: false, soundOn: true, timerId: null, coolId: null
};

const $ = id => document.getElementById(id);
const showScreen = name => {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  $(`screen-${name}`).classList.add('active');
  window.scrollTo(0, 0);
};

// シンプルなSNSアクション用SVGアイコン
const ICONS = {
  reply: `<svg viewBox="0 0 24 24"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>`,
  repost: `<svg viewBox="0 0 24 24"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>`,
  like: `<svg viewBox="0 0 24 24"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`
};

function beep(type) {
  if (!state.soundOn) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.frequency.value = type === 'ok' ? 880 : type === 'safe' ? 520 : 280;
    gain.gain.setValueAtTime(0.14, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    osc.start(); osc.stop(ctx.currentTime + 0.22);
  } catch (e) {}
}

function applyFontSize(isLarge) {
  state.largeFont = Boolean(isLarge);
  $('app').classList.toggle('large-font', state.largeFont);
  const sel = $('set-font-size');
  if (sel) {
    sel.value = state.largeFont ? 'large' : 'normal';
  }
}

function showGuide(level) {
  state.level = level;
  const conf = GAME_DATA[level];
  $('guide-title').textContent = `${conf.label}：パトロールの やりかた`;
  const isHard = level === 'hard';
  $('guide-list').innerHTML = isHard ? `
    <li>📱 タイムラインを <strong>スクロール</strong> して投稿を確認しよう。</li>
    <li>⚠️ 個人情報や危険につながる <strong>写真の場所</strong> や <strong>文章</strong> をタップして通報しよう。</li>
    <li>✅ 安全な投稿も混ざっているよ。見極めよう！</li>
    <li>⏱️ 制限時間は <strong>5分</strong>。管理設定から待機時間や文字サイズも変えられるよ。</li>
  ` : `
    <li>📱 タイムラインを <strong>スライド</strong> して とうこうを みていこう。</li>
    <li>⚠️ ひみつが バレちゃう <strong>しゃしんのばしょ</strong> や <strong>あぶないことば</strong> を タップしよう。</li>
    <li>✅ だいじょうぶな とうこうも まざっているよ！</li>
    <li>⏱️ じかんは <strong>5ふん</strong>。まちじかんや もじの おおきさも かえられるよ。</li>
  `;
  showScreen('guide');
}

function startLevel(level) {
  state.level = level;
  const conf = GAME_DATA[level];
  state.posts = [...conf.posts].sort(() => Math.random() - 0.5);
  state.foundIds = new Set();
  state.timeLeft = 300;
  state.hintsLeft = 3;
  state.inCooldown = false;
  $('btn-hint').disabled = false;
  $('btn-hint').textContent = `💡 ヒント(${state.hintsLeft})`;
  $('cooldown-bar').classList.add('hidden');
  updateHud();
  renderTimeline();
  showScreen('play');

  clearInterval(state.timerId);
  state.timerId = setInterval(() => {
    state.timeLeft--;
    updateHud();
    if (state.timeLeft <= 0) finishGame();
  }, 1000);
}

function updateHud() {
  const m = String(Math.floor(state.timeLeft / 60)).padStart(2, '0');
  const s = String(state.timeLeft % 60).padStart(2, '0');
  $('hud-timer').textContent = `${m}:${s}`;
  $('hud-found').textContent = `はっけん ${state.foundIds.size}/${GAME_DATA[state.level].dangerCount}`;
}

function renderTimeline() {
  const tl = $('timeline');
  tl.innerHTML = '';
  const times = ['2分前','5分前','8分前','12分前','19分前','24分前','31分前','42分前','55分前','1時間前'];
  state.posts.forEach((p, idx) => {
    const card = document.createElement('article');
    card.className = 'post-card';
    card.dataset.id = p.id;
    const textHtml = p.text.replace(/\[\[(.*?)\]\]/g, `<span class="danger-phrase" data-target="phrase">$1</span>`);
    const imgHtml = p.img ? `
      <div class="img-wrap" data-target="img">
        <img src="images/${p.img}" alt="" loading="lazy" decoding="async" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';">
        <div class="img-placeholder" style="display:none;">📷 画像準備中（images/${p.img}）<br><small>${p.alt || ''}</small></div>
        ${p.hotspot ? `<div class="hotspot" data-target="hotspot" style="left:${p.hotspot.x}%;top:${p.hotspot.y}%;width:${p.hotspot.w}%;height:${p.hotspot.h}%;"></div>` : ''}
      </div>` : '';

    const tLabel = times[idx % times.length];
    const cNum = p.c || ((idx * 3) % 7 + 1);
    const rNum = p.r || ((idx * 2) % 5);
    const lNum = p.l || ((idx * 7) % 28 + 4);

    card.innerHTML = `
      <div class="post-head">
        <div class="user-info">
          <div class="avatar">${p.avatar}</div>
          <div class="user-meta">
            <span class="user-name">${p.user}</span>
            <span class="user-id">${p.uid}</span>
            <span class="post-time">・${tLabel}</span>
          </div>
        </div>
        <span class="status-badge safe">確認ずみ</span>
        <span class="status-badge danger">通報ずみ</span>
      </div>
      <div class="post-body">
        <p class="post-text">${textHtml}</p>
        ${imgHtml}
        <div class="post-foot">
          <span>${ICONS.reply} ${cNum}</span>
          <span>${ICONS.repost} ${rNum}</span>
          <span>${ICONS.like} ${lNum}</span>
        </div>
      </div>
    `;
    card.addEventListener('click', e => handleTap(e, p, card));
    tl.appendChild(card);
  });
}

function handleTap(e, post, card) {
  if (state.inCooldown || card.classList.contains('checked-danger')) return;
  const target = e.target.dataset.target;

  if (post.danger && ((post.hotspot && target === 'hotspot') || (!post.hotspot && target === 'phrase'))) {
    card.classList.remove('hint-card');
    card.classList.add('checked-danger');
    state.foundIds.add(post.id);
    beep('ok');
    updateHud();
    showModal('🚨', 'あぶない とうこうを はっけん！', post.reason, () => {
      if (state.foundIds.size >= GAME_DATA[state.level].dangerCount) finishGame();
    });
    return;
  }

  startCooldown();
  if (!post.danger) {
    card.classList.add('checked-safe');
    beep('safe');
    showModal('✅', 'ここは だいじょうぶ！', post.reason || 'ひみつは かくれていないよ！');
  } else {
    beep('miss');
    showModal('🔍', 'おしい！', 'このとうこうの中に あぶないところがあるよ！もう少しよく見てタップしてね。');
  }
}

function startCooldown() {
  if (state.cooldownSec <= 0) return;
  state.inCooldown = true;
  let left = state.cooldownSec;
  $('cooldown-sec').textContent = left;
  $('cooldown-bar').classList.remove('hidden');
  clearInterval(state.coolId);
  state.coolId = setInterval(() => {
    left--;
    if (left <= 0) {
      clearInterval(state.coolId);
      state.inCooldown = false;
      $('cooldown-bar').classList.add('hidden');
    } else {
      $('cooldown-sec').textContent = left;
    }
  }, 1000);
}

// 答えを丸出しにせず「気づき」を与えるヒント
function useHint() {
  if (state.hintsLeft <= 0) return;
  const remain = state.posts.find(p => p.danger && !state.foundIds.has(p.id));
  if (!remain) return;
  state.hintsLeft--;
  $('btn-hint').textContent = `💡 ヒント(${state.hintsLeft})`;
  if (state.hintsLeft <= 0) $('btn-hint').disabled = true;

  document.querySelectorAll('.post-card.hint-card').forEach(el => el.classList.remove('hint-card'));
  const card = document.querySelector(`.post-card[data-id="${remain.id}"]`);
  if (card) {
    card.classList.add('hint-card');
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  const clue = remain.hint || (remain.hotspot
    ? '「' + remain.user + '」さんの しゃしんの なかに、まわりの じょうほうや ものが うつりこんでいないか さがしてみよう！'
    : '「' + remain.user + '」さんの とうこうぶんの なかに、じぶんの じょうほうや 予定を かきすぎていないか さがしてみよう！');

  beep('safe');
  showModal('💡', 'パトロールの ヒント！', clue);
}

function showModal(icon, title, body, onClose) {
  $('modal-icon').textContent = icon;
  $('modal-title').textContent = title;
  $('modal-body').textContent = body;
  $('modal').classList.remove('hidden');
  $('btn-modal-close').onclick = () => {
    $('modal').classList.add('hidden');
    if (onClose) onClose();
  };
}

function finishGame() {
  clearInterval(state.timerId);
  clearInterval(state.coolId);
  const total = GAME_DATA[state.level].dangerCount;
  const found = state.foundIds.size;
  const ratio = found / total;
  const score = Math.round(ratio * 100);
  const rank = ratio === 1 ? ['S', 'サイバーポリス隊長'] : ratio >= 0.6 ? ['A', 'ジュニア隊員'] : ['B', 'みならい隊員'];

  $('res-rank-badge').textContent = rank[0];
  $('res-rank-title').textContent = rank[1];
  $('res-found').textContent = `${found} / ${total}`;
  $('res-time').textContent = $('hud-timer').textContent;
  $('res-score').textContent = `${score}点`;
  showScreen('result');
}

document.querySelectorAll('.btn-level').forEach(btn => {
  btn.onclick = () => showGuide(btn.dataset.level);
});
$('btn-start').onclick = () => startLevel(state.level);
$('btn-back-title').onclick = () => showScreen('title');
$('btn-retry').onclick = () => showScreen('title');
$('btn-hint').onclick = useHint;
$('btn-quit').onclick = () => $('modal-quit').classList.remove('hidden');
$('btn-quit-cancel').onclick = () => $('modal-quit').classList.add('hidden');
$('btn-quit-ok').onclick = () => {
  $('modal-quit').classList.add('hidden');
  clearInterval(state.timerId);
  clearInterval(state.coolId);
  showScreen('title');
};
$('btn-settings').onclick = () => {
  $('set-cooldown').value = String(state.cooldownSec);
  $('set-font-size').value = state.largeFont ? 'large' : 'normal';
  $('set-sound').checked = state.soundOn;
  $('modal-settings').classList.remove('hidden');
};
$('btn-settings-close').onclick = () => {
  state.cooldownSec = Number($('set-cooldown').value);
  applyFontSize($('set-font-size').value === 'large');
  state.soundOn = $('set-sound').checked;
  $('modal-settings').classList.add('hidden');
};

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
