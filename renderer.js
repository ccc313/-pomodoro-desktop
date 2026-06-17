/**
 * 番茄钟 - 渲染进程
 * 负责：计时逻辑、圆环动画、统计数据管理、设置管理、音频播放、托盘图标绘制
 */

const C = 2 * Math.PI * 100; // SVG 圆环周长（r=100）

// ========== 设置管理 ==========
const DEFAULTS = {
  focus: 25,
  short: 5,
  long: 15,
  longEvery: 4,
  sound: true,
  auto: false,
};

function loadSettings() {
  try {
    const raw = localStorage.getItem('pomodoro-settings');
    if (raw) return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch (_) {}
  return { ...DEFAULTS };
}

function saveSettings(cfg) {
  localStorage.setItem('pomodoro-settings', JSON.stringify(cfg));
}

let cfg = loadSettings();

// ========== 统计数据管理 ==========
function loadStats() {
  try {
    const raw = localStorage.getItem('pomodoro-stats');
    if (raw) return JSON.parse(raw);
  } catch (_) {}
  return { total: 0, records: [] };
}

function saveStats(stats) {
  localStorage.setItem('pomodoro-stats', JSON.stringify(stats));
}

let stats = loadStats();

// ========== 计时状态 ==========
let mode = 'focus';          // 当前模式：focus / short / long
let timeLeft = cfg.focus * 60;
let totalTime = timeLeft;
let running = false;
let timerId = null;
let round = 1;              // 当前轮次

// ========== DOM 引用 ==========
const $time = document.getElementById('time');
const $roundInfo = document.getElementById('round-info');
const $ringFg = document.querySelector('.ring-fg');
const $btnStart = document.getElementById('btn-start');
const $btnReset = document.getElementById('btn-reset');
const $btnSkip = document.getElementById('btn-skip');
const $todayCount = document.getElementById('today-count');
const $modePills = document.querySelectorAll('.pill');
const $tabs = document.querySelectorAll('.tab');
const $panels = document.querySelectorAll('.panel');

// settings inputs
const $cfgFocus = document.getElementById('cfg-focus');
const $cfgShort = document.getElementById('cfg-short');
const $cfgLong = document.getElementById('cfg-long');
const $cfgLongEvery = document.getElementById('cfg-long-every');
const $cfgSound = document.getElementById('cfg-sound');
const $cfgAuto = document.getElementById('cfg-auto');

// stats
const $statToday = document.getElementById('stat-today');
const $statWeek = document.getElementById('stat-week');
const $statTotal = document.getElementById('stat-total');
const $bars = document.getElementById('bars');
const $history = document.getElementById('history');

// ========== SVG 圆环进度条 ==========
// 利用 stroke-dashoffset 实现倒计时环效果
$ringFg.style.strokeDasharray = C;
$ringFg.style.strokeDashoffset = 0;

function updateRing() {
  const fraction = timeLeft / totalTime;
  $ringFg.style.strokeDashoffset = C * (1 - fraction);
}

function setRingColor(color) {
  $ringFg.style.stroke = color;
}

// ========== 托盘图标（Canvas 绘制进度弧） ==========
// 注意：通过 IPC 将 Canvas 生成的 dataURL 传给主进程更新托盘图标
function updateTrayIcon() {
  if (!window.api) return;
  const size = 32;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - 2;
  const fraction = timeLeft / totalTime;

  // 背景圆
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, 2 * Math.PI);
  ctx.fillStyle = '#f0f2f5';
  ctx.fill();

  // 进度弧
  ctx.beginPath();
  ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + fraction * 2 * Math.PI);
  ctx.lineTo(cx, cy);
  ctx.fillStyle = modeColor(mode);
  ctx.fill();

  window.api.setTrayIcon(canvas.toDataURL());
}

// ========== 时间显示 & 格式化 ==========
function formatTime(s) {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

function updateDisplay() {
  $time.textContent = formatTime(timeLeft);
  updateRing();
  document.title = `${formatTime(timeLeft)} - 番茄钟`;
  // 同步更新托盘提示文字和图标
  if (window.api) {
    window.api.setTrayTitle(`${formatTime(timeLeft)} - ${modeLabel(mode)}`);
    updateTrayIcon();
  }
}

// 模式中文标签映射
function modeLabel(m) {
  return m === 'focus' ? '专注' : m === 'short' ? '短休息' : '长休息';
}

// 模式对应的主题色
function modeColor(m) {
  return m === 'focus' ? '#ff6b6b' : m === 'short' ? '#51cf66' : '#339af0';
}

// ========== 提示音（Web Audio API 合成） ==========
// 使用三个正弦波叠加生成 C-E-G 和弦音，无需外部音频文件
function playDing() {
  if (!cfg.sound) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.3, now + i * 0.15);
      gain.gain.exponentialRampToValueAtTime(0.01, now + i * 0.15 + 0.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.15);
      osc.stop(now + i * 0.15 + 0.4);
    });
  } catch (_) {}
}

// ========== 桌面通知（通过 IPC → 主进程） ==========
async function notify(title, body) {
  if (window.api) {
    await window.api.notify(title, body);
  }
}

// ========== 计时器核心逻辑 ==========
function startTimer() {
  if (running) return;
  running = true;
  $btnStart.textContent = '暂停';
  timerId = setInterval(tick, 1000);
}

function pauseTimer() {
  running = false;
  $btnStart.textContent = '开始';
  if (timerId) { clearInterval(timerId); timerId = null; }
}

function resetTimer() {
  pauseTimer();
  timeLeft = cfg[mode] * 60;
  totalTime = timeLeft;
  updateDisplay();
}

function skipTimer() {
  timeLeft = 0;
  tick();
}

// 每秒执行一次，倒计时结束自动切换模式
function tick() {
  if (timeLeft > 0) {
    timeLeft--;
    updateDisplay();
    return;
  }

  // 当前阶段结束
  pauseTimer();
  playDing();

  if (mode === 'focus') {
    // 专注结束 → 记录一个番茄，进入休息
    recordPomodoro();
    const nextMode = round % cfg.longEvery === 0 ? 'long' : 'short';
    notify('番茄完成！', `第 ${round} 轮专注结束，开始${modeLabel(nextMode)}吧`);
    switchMode(nextMode);
  } else {
    // 休息结束 → 轮次+1，进入下一轮专注
    round++;
    notify('休息结束！', `开始第 ${round} 轮专注`);
    switchMode('focus');
  }

  updateStatsUI();
  updateHistoryUI();

  // 如果开启了自动模式，自动开始下一轮
  if (cfg.auto) startTimer();
}

// 切换模式并重置计时器
function switchMode(newMode) {
  mode = newMode;
  timeLeft = cfg[mode] * 60;
  totalTime = timeLeft;
  setRingColor(modeColor(mode));
  updateDisplay();

  // update pill UI
  $modePills.forEach(p => {
    p.classList.toggle('active', p.dataset.mode === mode);
  });

  $roundInfo.textContent = mode === 'focus' ? `第 ${round} 轮` : modeLabel(mode);

  if (!running) {
    $btnStart.textContent = '开始';
  }
}

// ========== 统计数据处理 ==========
// 记录结构：{ total: number, records: [{ date: 'YYYY-MM-DD', count: number }] }
function recordPomodoro() {
  const today = new Date().toISOString().slice(0, 10);
  stats.total++;
  const entry = stats.records.find(r => r.date === today);
  if (entry) {
    entry.count++;
  } else {
    stats.records.push({ date: today, count: 1 });
  }
  // keep last 365 days
  if (stats.records.length > 365) stats.records = stats.records.slice(-365);
  // 保留最近 365 天记录
  saveStats(stats);
}

// 计算今日番茄数
function countToday() {
  const today = new Date().toISOString().slice(0, 10);
  const entry = stats.records.find(r => r.date === today);
  return entry ? entry.count : 0;
}

// 计算本周番茄总数（含今天往回7天）
function countWeek() {
  let count = 0;
  const now = new Date();
  for (let i = 0; i < 7; i++) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const entry = stats.records.find(r => r.date === key);
    if (entry) count += entry.count;
  }
  return count;
}

// 更新统计面板的数字
function updateStatsUI() {
  const today = countToday();
  $todayCount.textContent = today;
  $statToday.textContent = today;
  $statWeek.textContent = countWeek();
  $statTotal.textContent = stats.total;
}

// 渲染最近7天柱状图
function updateBarChart() {
  const days = [];
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const entry = stats.records.find(r => r.date === key);
    const dayNames = ['日', '一', '二', '三', '四', '五', '六'];
    days.push({
      label: dayNames[d.getDay()],
      count: entry ? entry.count : 0,
    });
  }
  const max = Math.max(...days.map(d => d.count), 1);
  $bars.innerHTML = days.map(d => {
    const h = Math.max((d.count / max) * 100, 2);
    return `<div class="bar-col">
      <span class="bar" style="height:${h}%"></span>
      <span class="bar-label">${d.label}</span>
    </div>`;
  }).join('');
}

// 渲染历史记录列表
function updateHistoryUI() {
  const recent = [...stats.records].reverse().slice(0, 20);
  $history.innerHTML = recent.map(r => {
    const d = new Date(r.date);
    const label = `${d.getMonth() + 1}/${d.getDate()}`;
    return `<li><span>${label} — ${r.count} 个番茄</span><time>${r.date}</time></li>`;
  }).join('');
}

// ========== 设置面板逻辑 ==========
// 将当前配置回填到表单
function populateSettings() {
  $cfgFocus.value = cfg.focus;
  $cfgShort.value = cfg.short;
  $cfgLong.value = cfg.long;
  $cfgLongEvery.value = cfg.longEvery;
  $cfgSound.checked = cfg.sound;
  $cfgAuto.checked = cfg.auto;
}

// 保存设置并重置当前计时
function applyAndSaveSettings() {
  cfg.focus = Math.max(1, parseInt($cfgFocus.value) || 25);
  cfg.short = Math.max(1, parseInt($cfgShort.value) || 5);
  cfg.long = Math.max(1, parseInt($cfgLong.value) || 15);
  cfg.longEvery = Math.max(2, parseInt($cfgLongEvery.value) || 4);
  cfg.sound = $cfgSound.checked;
  cfg.auto = $cfgAuto.checked;
  saveSettings(cfg);
  resetTimer();
  updateDisplay();
}

// 恢复默认设置
function resetDefaults() {
  Object.assign(cfg, DEFAULTS);
  saveSettings(cfg);
  populateSettings();
  resetTimer();
  updateDisplay();
}

// ========== 标签页切换 ==========
$tabs.forEach(tab => {
  tab.addEventListener('click', () => {
    const name = tab.dataset.tab;
    $tabs.forEach(t => t.classList.toggle('active', t.dataset.tab === name));
    $panels.forEach(p => p.classList.toggle('active', p.id === `panel-${name}`));
    if (name === 'stats') {
      updateStatsUI();
      updateBarChart();
      updateHistoryUI();
    }
    if (name === 'settings') {
      populateSettings();
    }
  });
});

// ========== 模式切换按钮 ==========
$modePills.forEach(pill => {
  pill.addEventListener('click', () => {
    const newMode = pill.dataset.mode;
    if (newMode === mode) return;
    pauseTimer();
    switchMode(newMode);
  });
});

// ========== 控制按钮（开始/暂停/重置/跳过） ==========
$btnStart.addEventListener('click', () => {
  if (running) {
    pauseTimer();
  } else {
    startTimer();
  }
});

$btnReset.addEventListener('click', resetTimer);
$btnSkip.addEventListener('click', skipTimer);

// ========== 设置按钮 ==========
document.getElementById('btn-save').addEventListener('click', applyAndSaveSettings);
document.getElementById('btn-defaults').addEventListener('click', resetDefaults);

// ========== 清空历史记录 ==========
document.getElementById('btn-clear-history').addEventListener('click', () => {
  stats = { total: 0, records: [] };
  saveStats(stats);
  updateStatsUI();
  updateBarChart();
  updateHistoryUI();
});

// ========== 应用初始化 ==========
function init() {
  setRingColor(modeColor(mode));
  updateDisplay();
  updateStatsUI();
  populateSettings();
  $roundInfo.textContent = `第 ${round} 轮`;
}

init();
