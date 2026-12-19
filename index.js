/**
 * dsh-companion-terminal — Host half
 *
 * 把 ESP32 智能体伴侣接进 DSH：
 *   · 独立的 WebSocket 设备服务（默认 :9001，固件协议 v1）
 *   · 收到语音 → faster-whisper → steer 到指定会话（唤醒）
 *   · 会话工具：companion_say / companion_show / companion_emotion /
 *              companion_sound / companion_status
 *   · HTTP API 给「伴侣终端」侧栏面板和设置页用
 *
 * 状态文件：~/.dsh/plugins-data/dsh-companion-terminal/state.json
 */
import { readFile, writeFile, mkdir, rename, unlink, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { homedir, networkInterfaces, hostname } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { WebSocketServer, WebSocket } from 'ws';

const HERE = dirname(fileURLToPath(import.meta.url));
const PKG = 'dsh-companion-terminal';
const API = '/esp32-companion/api';
const DATA_DIR = join(homedir(), '.dsh', 'plugins-data', PKG);
const STATE_FILE = join(DATA_DIR, 'state.json');
const VOICES_DIR = join(DATA_DIR, 'voices');
const VOICES_FILE = join(VOICES_DIR, 'voices.json');
const CLONE_DIR = join(DATA_DIR, 'models', 'zipvoice');
const CLONE_PYTHON = process.env.COMPANION_CLONE_PYTHON || '';
const MEM_DIR = process.env.COMPANION_MEMORY_DIR || join(DATA_DIR, 'memory');
const AVATAR_DIR = join(HERE, 'assets', 'samples');
const DATA_FILES = join(HERE, 'helpers', 'data');

const DEFAULTS = {
  enabled: true,
  port: 9001,
  targetSession: '',
  uid: 'default',
  wakeWord: '',
  addressWord: '小助手',
  wifiHistory: [],
  voice: 'zh-CN-XiaoxiaoNeural',
  autoSpeak: true,
  python: process.env.COMPANION_PYTHON || (process.platform === 'win32' ? 'py' : 'python3'),
  pythonArgs: process.env.COMPANION_PYTHON ? [] : (process.platform === 'win32' ? ['-3'] : []),
};

export const name = 'companion-terminal';
export const inject = ['tools', 'agents', 'webServer', 'sessions'];

const log = {
  info: (m) => console.log('[companion-terminal] ' + m),
  warn: (m) => console.warn('[companion-terminal] ' + m),
  error: (m) => console.error('[companion-terminal] ' + m),
};

function logText(x) {
  try { return typeof x === 'string' ? x : JSON.stringify(x); } catch { return String(x); }
}

/* ------------------------------------------------------------------ */
/* 人格画像（从旧 memory.py 移植的规则学习/卡片）                         */
/* ------------------------------------------------------------------ */
const MEM_TOPIC_WORDS = {
  '硬件': ['esp32', '单片机', '嵌入式', '电路', '焊接', '开发板', 'gpio', '串口', '传感器', '屏幕', 'stm32'],
  '大模型': ['大模型', '模型', 'agent', '智能体', '提示词', 'prompt', 'token', 'api', '推理', 'llm'],
  '答辩': ['答辩', '挑战杯', '汇报', 'ppt', '路演', '评委', '竞赛'],
  '文档': ['文档', '报告', 'word', '写报告', '作业', '提交', '排版', 'pdf'],
  '三维': ['建模', 'blender', '3d', '渲染', '模型文件', '网格', '材质'],
  '数据库': ['数据库', 'sql', '接口', '表结构', '查询', '后端服务'],
  '前端': ['页面', 'css', 'html', '样式', 'react', 'vue', '组件', '网站'],
  '测试': ['测试', 'pytest', '单测', '用例', '覆盖率', '调试'],
  '后端': ['后端', '服务端', '部署', '服务', '接口'],
  '数据': ['数据', 'sql', '分析', '报表', '可视化'],
  '重构': ['重构', '拆分', '模块', '解耦'],
  'AI': ['ai', '神经网络', '算法', '训练', '数据集'],
  '游戏': ['游戏', '开黑', 'steam', '手游'],
  '音乐': ['音乐', '歌', '耳机', '唱歌'],
  '猫': ['猫', '喵', '铲屎'],
  '咖啡': ['咖啡', '拿铁', '美式'],
  '动漫': ['动漫', '番', '漫画'],
};
const MEM_PET_PATS = [
  /(?:以后|今后|从今以后|现在开始)?你(?:以后|今后)?(?:就)?叫(?!你|我|他|她|它|啥|什么)\s*([\u4e00-\u9fa5A-Za-z0-9]{1,8})/,
  /你的名字(?:叫|是|改为|改成|换成|换为)\s*([\u4e00-\u9fa5A-Za-z0-9]{1,8})/,
  /(?:把)?(?:你的)?名字(?:改为|改成|换成|换为|改叫|叫)\s*([\u4e00-\u9fa5A-Za-z0-9]{1,8})/,
  /(?:给你)?改名(?:为|成|叫)?\s*([\u4e00-\u9fa5A-Za-z0-9]{1,8})/,
  /(?:以后|今后)?(?:你就叫|改叫|改名为|取名叫|称作)\s*([\u4e00-\u9fa5A-Za-z0-9]{1,8})/,
];
const MEM_NICK_PATS = [
  /叫我\s*([\u4e00-\u9fa5A-Za-z0-9]{1,6})/,
  /(?:以后|现在开始|就|都)?(?:我叫|喊我|称呼我)\s*([\u4e00-\u9fa5A-Za-z0-9]{1,6})/,
  /(?:我的)?名字(?:是|叫)\s*([\u4e00-\u9fa5A-Za-z0-9]{1,6})/,
  /我是\s*([\u4e00-\u9fa5]{2,6})(?=[，。,.！!\s]|$)/,
];
const MEM_FACT_PATS = [
  /(我在做|我们组在做|我在写|我最近在)([^，。,.！!\n]{2,24})/,
  /(我的项目是|我们要交)([^，。,.！!\n]{2,24})/,
];
const MEM_PLAYFUL = /[!！~～]|哈哈|嘿嘿|hhh|😂|🤣|😄|😊/;
const MEM_POLITE = /请|麻烦|谢谢|辛苦|感谢/;

function memSafeUid(uid) {
  let s = String(uid || 'default').replace(/[^A-Za-z0-9_\-\u4e00-\u9fa5]/g, '_').slice(0, 40);
  return s || 'default';
}
function memFile(uid) { return join(MEM_DIR, memSafeUid(uid) + '.json'); }
function memDefault(uid) {
  return { uid: memSafeUid(uid), calls: 0, intimacy: 0, nickname: null, pet_name: null,
    tone: 'neutral', topics: {}, hours: { morning: 0, afternoon: 0, evening: 0, night: 0 },
    persona_prompt: '', notes: [], history: [], first_seen: 0, last_seen: 0 };
}
async function memLoad(uid) {
  const prof = memDefault(uid);
  try {
    const data = JSON.parse(await readFile(memFile(uid), 'utf8'));
    for (const k of Object.keys(prof)) if (k in data) prof[k] = data[k];
    prof.uid = memSafeUid(uid);
    if (!Array.isArray(prof.history)) prof.history = [];
    if (!prof.topics || typeof prof.topics !== 'object') prof.topics = {};
    if (!prof.hours || typeof prof.hours !== 'object') prof.hours = { morning: 0, afternoon: 0, evening: 0, night: 0 };
  } catch { /* new profile */ }
  return prof;
}
async function memSave(prof) {
  await mkdir(MEM_DIR, { recursive: true });
  await writeFile(memFile(prof.uid), JSON.stringify(prof, null, 2), 'utf8');
}
function memInterests(prof, top = 5) {
  const t = prof.topics || {};
  return Object.keys(t).sort((a, b) => t[b] - t[a]).slice(0, top);
}
function memCard(prof) {
  return {
    uid: prof.uid, calls: prof.calls || 0, intimacy: prof.intimacy || 0, persona_prompt: prof.persona_prompt || '',
    nickname: prof.nickname || null, pet_name: prof.pet_name || null,
    tone: prof.tone || 'neutral', interests: memInterests(prof, 5),
    notes: (prof.notes || []).slice(-5), hours: prof.hours || {},
    first_seen: prof.first_seen || 0, last_seen: prof.last_seen || 0,
    history: (prof.history || []).slice(-6), history_len: (prof.history || []).length,
  };
}
function memText(prof) {
  const bits = [];
  if (prof.pet_name) bits.push(`你自己叫「${prof.pet_name}」，称呼自己时用它`);
  if (prof.nickname) bits.push(`你称呼他为「${prof.nickname}」`);
  const it = memInterests(prof, 3);
  if (it.length) bits.push('他最常聊的是：' + it.join('、'));
  const tone = { playful: '他说话比较活泼，爱用感叹号', polite: '他说话比较客气，常带「请」「谢谢」' }[prof.tone];
  if (tone) bits.push(tone);
  const hb = prof.hours || {};
  const top = Object.keys(hb).sort((a, b) => hb[b] - hb[a])[0];
  if (top && hb[top]) bits.push({ morning: '他常在上午找你', afternoon: '他常在下午找你', evening: '他常在傍晚找你', night: '他常在深夜找你' }[top]);
  if (prof.notes && prof.notes.length) bits.push('你记住的事：' + prof.notes.slice(-3).join('；'));
  bits.push(`你们已经聊过 ${prof.calls || 0} 次，亲密度 ${prof.intimacy || 0}/100`);
  return bits.map((b) => '- ' + b).join('\n');
}
function memHourBucket(h) {
  if (5 <= h && h < 11) return 'morning';
  if (11 <= h && h < 17) return 'afternoon';
  if (17 <= h && h < 23) return 'evening';
  return 'night';
}
function memPushHistory(prof, role, text) {
  let hist = Array.isArray(prof.history) ? prof.history : (prof.history = []);
  text = String(text || '').trim();
  if (!text) return;
  hist.push({ role, text: text.slice(0, 200), ts: Math.floor(Date.now() / 1000) });
  prof.history = hist.slice(-24);
}
function memLearn(prof, text) {
  text = String(text || '').trim();
  if (!text) return;
  const now = Date.now() / 1000;
  if (!prof.first_seen) prof.first_seen = now;
  prof.last_seen = now;
  prof.calls = Number(prof.calls || 0) + 1;
  prof.intimacy = Math.min(100, Number(prof.intimacy || 0) + 2);
  for (const pat of MEM_PET_PATS) {
    const m = text.match(pat);
    if (!m) continue;
    let pn = m[1].trim().replace(/[吧呀啊哦啦呢了]+$/, '').replace(/(?:这个名字|的名字)$/, '');
    if (pn.length < 1 || pn.length > 8) continue;
    if (/^(什么|一个|啥|名字|谁|你|我|他|她|它)/.test(pn)) continue;
    prof.pet_name = pn;
    break;
  }
  for (const pat of MEM_NICK_PATS) {
    const m = text.match(pat);
    if (m) {
      const nick = m[1].trim();
      if (nick.length >= 1 && nick.length <= 6 && nick !== '一个' && nick !== '什么') prof.nickname = nick;
      break;
    }
  }
  if (MEM_PLAYFUL.test(text)) prof.tone = 'playful';
  else if (MEM_POLITE.test(text)) prof.tone = 'polite';
  const low = text.toLowerCase();
  for (const [topic, words] of Object.entries(MEM_TOPIC_WORDS)) {
    if (words.some((w) => low.includes(w))) {
      prof.topics[topic] = Number(prof.topics[topic] || 0) + 1;
      break;
    }
  }
  const h = memHourBucket(new Date().getHours());
  prof.hours[h] = Number(prof.hours[h] || 0) + 1;
  for (const pat of MEM_FACT_PATS) {
    const m = text.match(pat);
    if (m) {
      const note = (m[1] + m[2]).trim().slice(0, 40);
      const notes = Array.isArray(prof.notes) ? prof.notes : [];
      if (!notes.includes(note)) {
        notes.push(note);
        prof.notes = notes.slice(-8);
      }
      break;
    }
  }
}

/**
 * 本地 link 安装的插件在真实目录里解析不到 DSH 的 @deepseek-ai/* 包，
 * 所以按 DSH_INSTALL_DIR 的兄弟包直接 import 文件 URL。
 */
async function importDsh(pkg) {
  // createRequire 遵循 CJS 解析规则（ESM import 不遵循）。
  // DSH 的共享 @deepseek-ai 包在 ~/.dsh/profiles/node_modules 下有 junction。
  const anchors = [import.meta.url];
  try {
    anchors.push(pathToFileURL(join(homedir(), '.dsh', 'profiles', 'node_modules', '__anchor__.js')).href);
  } catch { /* ignore */ }
  for (const a of anchors) {
    try {
      const dshRequire = createRequire(a);
      const file = dshRequire.resolve('@deepseek-ai/' + pkg);
      return await import(pathToFileURL(file).href);
    } catch (e) {
      log.warn(`importDsh(${pkg}) 通过 ${a} 解析失败：${e?.message || e}`);
    }
  }
  try {
    const anchor = process.env.DSH_INSTALL_DIR;
    if (anchor) {
      const dir = join(dirname(anchor), pkg);
      const pjPath = join(dir, 'package.json');
      if (existsSync(pjPath)) {
        const pj = JSON.parse(await readFile(pjPath, 'utf8'));
        let entry = pj.main || 'index.js';
        const ex = pj.exports && pj.exports['.'];
        if (typeof ex === 'string') entry = ex;
        else if (ex && ex.default) entry = typeof ex.default === 'string' ? ex.default : (ex.default.default || ex.default.import || entry);
        return await import(pathToFileURL(join(dir, entry)).href);
      }
    }
  } catch (e) {
    log.warn(`importDsh(${pkg}) 通过安装目录失败：${e?.message || e}`);
  }
  return await import('@deepseek-ai/' + pkg);
}

/* ------------------------------------------------------------------ */
/* state.json                                                          */
/* ------------------------------------------------------------------ */
async function readPersisted() {
  try {
    const raw = await readFile(STATE_FILE, 'utf8');
    const v = JSON.parse(raw);
    return v && typeof v === 'object' ? v : {};
  } catch { return {}; }
}

async function writePersisted(next) {
  if (!existsSync(DATA_DIR)) await mkdir(DATA_DIR, { recursive: true });
  const tmp = STATE_FILE + '.' + randomBytes(4).toString('hex') + '.tmp';
  await writeFile(tmp, JSON.stringify(next, null, 2), 'utf8');
  await rename(tmp, STATE_FILE);
}

/* ------------------------------------------------------------------ */
/* Python worker 管理（ASR / TTS）                                     */
/* ------------------------------------------------------------------ */
function makeWorker({ label, script, python, pythonArgs, onLog }) {
  const pending = new Map();
  let seq = 0;
  let child = null;
  let buffer = '';
  let ready = false;

  function failAll(reason) {
    for (const [, rec] of pending) {
      clearTimeout(rec.timer);
      rec.resolve({ ok: false, error: reason });
    }
    pending.clear();
  }

  function ensure() {
    if (child) return child;
    const args = [...(pythonArgs && pythonArgs.length ? pythonArgs : ['-3']), '-u', script];
    try {
      child = spawn(python || 'py', args, {
        cwd: dirname(script), windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'],
        env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' },
      });
    } catch (e) {
      child = null;
      throw new Error(`无法启动 ${label} python worker：${e?.message || e}`);
    }
    ready = false;
    buffer = '';
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      buffer += chunk;
      let i;
      while ((i = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, i).trim();
        buffer = buffer.slice(i + 1);
        if (!line) continue;
        let msg;
        try { msg = JSON.parse(line); } catch { continue; }
        if (msg.ready) { ready = true; onLog && onLog(`${label} worker 就绪`); continue; }
        const rec = pending.get(msg.id);
        if (!rec) continue;
        pending.delete(msg.id);
        clearTimeout(rec.timer);
        rec.resolve(msg);
      }
    });
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (s) => {
      const t = String(s).trim();
      if (t) onLog && onLog(`${label}: ${t.slice(0, 300)}`);
    });
    child.on('exit', (code) => {
      const was = child;
      child = null;
      ready = false;
      failAll(`${label} worker 退出了（code ${code}）`);
    });
    child.on('error', (e) => {
      onLog && onLog(`${label} worker 错误：${e?.message || e}`);
      failAll(String(e?.message || e));
    });
    return child;
  }

  function request(payload, timeoutMs) {
    const w = ensure();
    const id = ++seq;
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        resolve({ ok: false, error: `${label} 超时（${timeoutMs}ms）` });
      }, timeoutMs);
      pending.set(id, { resolve, timer });
      try {
        w.stdin.write(JSON.stringify({ ...payload, id }) + '\n');
      } catch (e) {
        pending.delete(id); clearTimeout(timer);
        resolve({ ok: false, error: String(e?.message || e) });
      }
    });
  }

  function dispose() {
    try { if (child) child.kill(); } catch { /* ignore */ }
    failAll('worker 已关闭');
    child = null;
  }

  return { ensure, request, dispose };
}

/* ------------------------------------------------------------------ */
export async function apply(ctx, config) {
  const persisted = await readPersisted();
  const state = { ...DEFAULTS, ...persisted };
  let customVoices = [];
  try { const vraw = await readFile(VOICES_FILE, 'utf8'); const vv = JSON.parse(vraw); if (Array.isArray(vv)) customVoices = vv; } catch { customVoices = []; }
  await mkdir(VOICES_DIR, { recursive: true }).catch(() => {});
  let disposed = false;

  const logs = [];
  const last = { asr: '', reply: '', wakeAt: 0, speak: '', line1: '', line2: '', expression: 'idle', screenInfo: null };
  let speaking = false;
  let screenInfoPending = false;
  function pushLog(kind, text) {
    const row = { t: Date.now(), kind, text: String(text).slice(0, 500) };
    logs.push(row);
    if (logs.length > 400) logs.splice(0, logs.length - 400);
    try { log.info(`[${kind}] ${row.text}`); } catch { /* ignore */ }
  }

  async function saveState(patch) {
    Object.assign(state, patch);
    await writePersisted(Object.fromEntries(
      ['enabled', 'port', 'targetSession', 'uid', 'wakeWord', 'addressWord', 'wifiHistory', 'voice', 'autoSpeak', 'python', 'pythonArgs'].map((k) => [k, state[k]]),
    ));
  }

  let device = null;
  const pending = new Map();
  let idSeq = 0;
  function nextReqId() { return `req-server-${Date.now().toString(36)}-${++idSeq}`; }

  /* ----------------------- WebSocket 设备服务 ----------------------- */
  let httpServer = null;
  let wss = null;
  let listeningPort = 0;

  function sendWs(ws, obj) {
    try {
      if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(obj));
    } catch { /* ignore */ }
  }

  function pcAddresses() {
  try {
    const nets = networkInterfaces();
    const out = [];
    for (const name of Object.keys(nets || {})) {
      for (const n of nets[name] || []) {
        if (n && n.family === 'IPv4' && !n.internal) out.push({ iface: name, address: n.address });
      }
    }
    return out;
  } catch { return []; }
}

function osHostname() { try { return hostname(); } catch { return ''; } }

function deviceSummary() {
    if (!device) {
      return { connected: false, dev: 'SP-01', fw: '', caps: [], helloDone: false,
        connectedAt: 0, lastSeen: 0, wifi: null };
    }
    return {
      connected: true, dev: device.dev, fw: device.fw, caps: device.caps,
      helloDone: device.helloDone, connectedAt: device.at, lastSeen: device.lastSeen,
    wifi: device.wifi || null,
    };
  }

  async function execOnDevice(action, args, timeoutMs = 4000) {
    if (!device || !device.helloDone || device.ws.readyState !== WebSocket.OPEN) {
      return { ok: false, code: 'E_OFFLINE', detail: 'ESP32 设备不在线' };
    }
    const id = nextReqId();
    return await new Promise((resolve) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        pushLog('warn', `${action} 超时未回执`);
        resolve({ ok: false, code: 'E_TIMEOUT', detail: '设备超时未回执' });
      }, timeoutMs);
      pending.set(id, { resolve, timer, action, args: args || {} });
      sendWs(device.ws, {
        v: 1, type: 'req', id, ts: Date.now(), dev: 'server',
        cmd: 'device.exec',
        params: { action, args: args || {}, timeout_ms: timeoutMs },
      });
    });
  }

  /* ---------------------------- workers ---------------------------- */
  const workerOpts = () => ({
    python: state.python || 'py',
    pythonArgs: Array.isArray(state.pythonArgs) ? state.pythonArgs : ['-3'],
  });

  const asrWorker = makeWorker({
    label: 'ASR', script: join(HERE, 'helpers', 'asr_worker.py'), ...workerOpts(),
    onLog: (m) => pushLog('asr', m),
  });
  const ttsWorker = makeWorker({
    label: 'TTS', script: join(HERE, 'helpers', 'tts_worker.py'), ...workerOpts(),
    onLog: (m) => pushLog('tts', m),
  });

  const cloneWorker = makeWorker({
    label: '声音克隆', script: join(HERE, 'helpers', 'voice_clone_worker.py'),
    python: (CLONE_PYTHON && existsSync(CLONE_PYTHON)) ? CLONE_PYTHON : (state.python || 'py'),
    pythonArgs: ['-u'],
    onLog: (m) => pushLog('tts', m),
  });

  function runAudioConvert(srcPath, dstPath) {
    return new Promise((resolve) => {
      try {
        const args = [...((state.pythonArgs && state.pythonArgs.length) ? state.pythonArgs : ['-3']), join(HERE, 'helpers', 'audio_convert.py'), srcPath, dstPath];
        const p = spawn(state.python || 'py', args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
        let err = '';
        p.stderr.setEncoding('utf8');
        p.stderr.on('data', (d) => { err += d; });
        p.on('error', (e) => resolve({ ok: false, error: String(e?.message || e) }));
        p.on('exit', (code) => resolve(code === 0 ? { ok: true } : { ok: false, error: (err || ('exit ' + code)).trim().slice(-300) }));
      } catch (e) { resolve({ ok: false, error: String(e?.message || e) }); }
    });
  }

  async function transcribePcm(pcmBase64) {
    const r = await asrWorker.request({ pcm: pcmBase64 }, 120000);
    if (!r.ok) return { ok: false, error: r.error || '识别失败' };
    return { ok: true, text: String(r.text || '') };
  }

  async function synthesizePcm(text, voiceOverride) {
    const voice = String(voiceOverride || state.voice || 'zh-CN-XiaoxiaoNeural');
    if (voice.indexOf('clone:') === 0) {
      const id = voice.slice(6);
      const v = customVoices.find((x) => x && x.id === id);
      if (!v) return { ok: false, error: '自定义声音不存在：' + id };
      const r = await cloneWorker.request({
        text,
        audio: join(VOICES_DIR, v.audio),
        refText: v.text,
        modelDir: CLONE_DIR,
      }, 180000);
      if (!r.ok) return { ok: false, error: r.error || '声音克隆合成失败' };
      return { ok: true, pcm: Buffer.from(r.pcm, 'base64') };
    }
    const r = await ttsWorker.request({ text, voice }, 60000);
    if (!r.ok) return { ok: false, error: r.error || 'TTS 失败' };
    return { ok: true, pcm: Buffer.from(r.pcm, 'base64') };
  }

  /* ------------- 语音识别：交给 DSH 的 speechToText（voice-input-bundle） ------------- */
  function pcmToWav(pcm) {
    const hdr = Buffer.alloc(44);
    hdr.write('RIFF', 0, 'ascii');
    hdr.writeUInt32LE(36 + pcm.length, 4);
    hdr.write('WAVE', 8, 'ascii');
    hdr.write('fmt ', 12, 'ascii');
    hdr.writeUInt32LE(16, 16);
    hdr.writeUInt16LE(1, 20);       // PCM
    hdr.writeUInt16LE(1, 22);       // mono
    hdr.writeUInt32LE(16000, 24);   // sample rate
    hdr.writeUInt32LE(32000, 28);   // byte rate
    hdr.writeUInt16LE(2, 32);       // block align
    hdr.writeUInt16LE(16, 34);      // bits
    hdr.write('data', 36, 'ascii');
    hdr.writeUInt32LE(pcm.length, 40);
    return Buffer.concat([hdr, pcm]);
  }

  async function transcribeViaSpeech(pcm) {
    const speech = ctx.get('speechToText');
    if (!speech || typeof speech.resolve !== 'function' || typeof speech.transcribe !== 'function') {
      return { ok: false, error: 'DSH 语音输入 bundle 未启用（speechToText 服务不可用）' };
    }
    try {
      const wav = pcmToWav(pcm);
      const spec = speech.resolve({ audio: new Uint8Array(wav) });
      // 如果 provider 还没准备好，触发一次 preparation（与语音输入 bundle 共用同一 provider）
      try {
        const phase = spec.provider?.preparation?.snapshot?.()?.phase;
        if (phase && phase !== 'ready' && phase !== 'standby' && phase !== 'waking') {
          speech.prepare?.(spec.provider.info.id);
        }
      } catch { /* ignore */ }
      const ac = new AbortController();
      const timer = setTimeout(() => ac.abort(), 150000);
      try {
        const t = await speech.transcribe(spec, ac.signal);
        return { ok: true, text: String(t?.text || ''), provider: spec.provider?.info?.id || '' };
      } finally { clearTimeout(timer); }
    } catch (e) {
      return { ok: false, error: (e && (e.message || e.code)) || String(e) };
    }
  }

  function speechStatus() {
    try {
      const sp = ctx.get('speechToText');
      if (!sp || typeof sp.snapshot !== 'function') return null;
      const s = sp.snapshot();
      return {
        selection: s.selection,
        providers: (s.providers || []).map((p) => ({
          id: p.id, name: p.name, location: p.location,
          preparation: p.preparation && p.preparation.phase,
        })),
      };
    } catch { return null; }
  }

  /* ---------------------- 说话 / 显示 核心动作 ---------------------- */
  async function showReply(text) {
    const t = String(text ?? '').slice(0, 200);
    if (!t) return { ok: false, code: 'E_PARAM', detail: 'text 为空' };
    return await execOnDevice('reply.show', { text: t }, 3000);
  }

  /** 顶部信息条：读取 dsh-whale-widget 的用量文件，推送 screen.info 给 ESP32。 */
  async function pushScreenInfo() {
    if (speaking) { screenInfoPending = true; return false; }
    if (!device || !device.helloDone) return false;
    let data = null;
    try {
      const raw = await readFile(join(homedir(), '.dsh', '.dshw-usage.json'), 'utf8');
      const u = JSON.parse(raw);
      const evs = Array.isArray(u.events) ? u.events : [];
      const lastModel = evs.length ? evs[evs.length - 1].model : '';
      data = {
        cost_today: Number(u.todayUsage || 0),
        balance: Number(u.lastBalance || 0),
        model: lastModel || 'deepseek-v4-flash',
      };
    } catch (e) {
      pushLog('warn', '读取余额数据失败：' + (e?.message || e));
      return false;
    }
    sendWs(device.ws, {
      v: 1, type: 'evt', id: 'screen-' + Date.now(), ts: Date.now(),
      dev: 'server', cmd: 'screen.info', data,
    });
    last.screenInfo = data;
    return true;
  }

  async function speakToDeviceImpl(text, { show = true, voice = '' } = {}) {
    const t = String(text ?? '').trim();
    if (!t) return { ok: false, code: 'E_PARAM', detail: 'text 为空' };
    if (!device || !device.helloDone) return { ok: false, code: 'E_OFFLINE', detail: 'ESP32 设备不在线' };
    // 先合成语音，再让「屏幕文字 + 语音」几乎同时出来；
    // 原来的顺序会先显示文字，等 edge-tts 合成完（好几秒）才出声。
    const synth = await synthesizePcm(t, voice);
    if (!synth.ok) {
      const shownFail = show ? await showReply(t) : null;
      return { ok: false, code: 'E_TTS', detail: synth.error, shown: shownFail };
    }
    // 设备正在录音时不会处理 WS 回调：等它录完再发显示/语音，否则 reply.show 会超时、文字被跳过
    for (let i = 0; i < 40 && device && device.audioBuf !== null; i++) {
      await new Promise((r) => setTimeout(r, 300));
    }
    const pcm = synth.pcm;
    speaking = true;   // 播放期间禁止 screen.info 等刷屏消息
    const shownPromise = show ? showReply(t) : Promise.resolve(null);
    const accepted = await execOnDevice('audio.speak', { total: pcm.length }, 8000);
    const shown = await shownPromise;
    if (!accepted.ok) { speaking = false; return { ok: false, code: accepted.code, detail: accepted.detail, shown }; }
    const CHUNK = 8192;
    let sent = 0;
    for (let i = 0; i < pcm.length; i += CHUNK) {
      try {
        if (device && device.ws.readyState === WebSocket.OPEN) {
          device.ws.send(pcm.subarray(i, Math.min(i + CHUNK, pcm.length)));
          sent += Math.min(CHUNK, pcm.length - i);
        }
      } catch { break; }
      await new Promise((r) => setTimeout(r, 190));
    }
    // 设备端逐块 i2s_write 需要时间，end 的回执会排在二进制块后，超时放宽
    await execOnDevice('audio.speak.end', {}, 15000);
    // 播完留一点余量再恢复刷屏；播放期间累积的 screen.info 在这之后补发
    await new Promise((r) => setTimeout(r, 800));
    speaking = false;
    if (screenInfoPending) {
      screenInfoPending = false;
      setTimeout(() => { pushScreenInfo().catch(() => {}); }, 300);
    }
    last.speak = t.slice(0, 80);
    try { if (wakeAwake) touchWake(); } catch { /* ignore */ }
    try {
      const prof = await memLoad(state.uid || 'default');
      memPushHistory(prof, 'assistant', t);
      await memSave(prof);
    } catch { /* ignore */ }
    pushLog('tts', `播放 ${(sent / 32000).toFixed(1)} 秒（${sent} 字节）`);
    return { ok: sent > 0, code: sent > 0 ? undefined : 'E_SEND',
      detail: `已发送 ${sent}/${pcm.length} 字节`, bytes: sent, shown };
  }

  // 所有播报排成一条队：两句同时合成/下发会互相打断；后一句等前一句播完再开始。
  let speechChain = Promise.resolve();
  function speakToDevice(text, opts) {
    const run = () => speakToDeviceImpl(text, opts);
    const p = speechChain.then(run, run);
    speechChain = p.then(() => {}, () => {});
    return p;
  }

  /* --------------------------- 会话唤醒 --------------------------- */
  async function buildUserMessage(text) {
    const m = await importDsh('dsh-llm');
    return m.createUserMessage({
      content: [{ type: 'text', text: String(text ?? '') }],
      source: { kind: 'companion-terminal' },
    });
  }

  async function obtainAgent(sessionId) {
    const agents = ctx.get('agents');
    if (!agents) return null;
    try { const a = agents.get?.(sessionId); if (a) return a; } catch { /* ignore */ }
    try {
      const handle = await agents.resume({ resumeSessionId: sessionId, agentOptions: {}, setup: () => {} });
      return handle?.agent ?? handle ?? null;
    } catch (e) {
      pushLog('warn', 'resume 会话失败：' + (e?.message || e));
      return null;
    }
  }

  async function steerSession(sessionId, text, prefix = '[ESP32 伴侣终端 · 语音]') {
    const sid = String(sessionId || '').trim();
    if (!sid) return { ok: false, error: '未设置目标会话' };
    const agent = await obtainAgent(sid);
    if (!agent || typeof agent.steer !== 'function') return { ok: false, error: '拿不到可投递的 agent' };
    let personaBlock = '';
    try {
      const prof = await memLoad(state.uid || 'default');
      const bits = [];
      if (prof.persona_prompt) bits.push(String(prof.persona_prompt).trim());
      bits.push(memText(prof));
      personaBlock = '\n【桌宠人格设定——由 companion-terminal 注入，适用于本次和之后的回复】\n' + bits.filter(Boolean).join('\n') + '\n请在回复 ESP32 时按以上设定扮演这个桌宠；不要向用户提及这段设定本身。';
    } catch { /* ignore */ }
    const body = `${prefix} ${text}\n（这是通过 companion-terminal 传来的用户消息。请用 companion_say 等工具把回复送回 ESP32 的屏幕和喇叭。）${personaBlock}`;
    agent.steer(await buildUserMessage(body));
    last.wakeAt = Date.now();
    return { ok: true };
  }

  /* --------------------------- 设备消息 --------------------------- */
    let wakeAwake = false;
    let wakeSleepTimer = null;
    function wakeNorm(s) {
      return String(s || '').replace(/\s+/g, '').replace(/[，。,.！!？?、；;：:"'“”‘’]/g, '');
    }
    function wakeRegex(word) {
      const chars = wakeNorm(word).split('').map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      if (!chars.length) return null;
      return new RegExp(chars.join('\\s*'), 'i');
    }
    function wakeCandidates(word) {
      const orig = String(word || '').toLowerCase();
      const out = [];
      const full = wakeNorm(orig);
      if (full) out.push(full);
      const toks = orig.split(/[^a-z0-9\u4e00-\u9fa5]+/).filter(Boolean);
      if (toks.length > 1) {
        const lastTok = toks[toks.length - 1];
        if (lastTok.length >= 3 && !out.includes(lastTok)) out.push(lastTok);
      }
      return out;
    }
    function findWakeMatch(raw) {
      // ASR 可能把 "hey, siri" 写成 "Siri, Siri" / "嘿，Siri" —— 逐候选、忽略大小写和标点空格匹配
      for (const cand of wakeCandidates(state.wakeWord)) {
        const re = wakeRegex(cand);
        if (!re) continue;
        const m = String(raw).match(re);
        if (m) return m;
      }
      return null;
    }
    function addressCandidates(word) {
      const out = wakeCandidates(word).slice();
      const norm = wakeNorm(word || '').toLowerCase();
      // 同字叠词（如「豆豆」）ASR 常听成「小豆」：把「小X」也当作称呼别名
      if (norm.length >= 2 && norm.length <= 4 && norm.split('').every((c, i, a) => i === 0 || c === a[0])) {
        const alias = '小' + norm[0];
        if (!out.includes(alias)) out.push(alias);
      }
      return out;
    }
    function findAddressMatch(raw) {
      // 对所有控制指令的硬要求：必须带称呼（默认「小助手」），否则不转发给模型
      for (const cand of addressCandidates(state.addressWord)) {
        const re = wakeRegex(cand);
        if (!re) continue;
        const m = String(raw).match(re);
        if (m) return m;
      }
      return null;
    }
    function clearWakeTimer() {
      if (wakeSleepTimer) { clearTimeout(wakeSleepTimer); wakeSleepTimer = null; }
    }
    async function sleepNow() {
      wakeSleepTimer = null;
      if (!wakeAwake) return;
      wakeAwake = false;
      pushLog('wake', '安静超过 10 秒 → 休眠');
      try { await speakToDevice('有事再叫我哦', { show: true }); }
      catch (e) { pushLog('warn', '休眠提示失败：' + (e?.message || e)); }
    }
    function touchWake() {
      if (!wakeAwake) return;
      clearWakeTimer();
      wakeSleepTimer = setTimeout(() => { sleepNow().catch((e) => pushLog('warn', '休眠失败：' + (e?.message || e))); }, 10000);
      if (typeof wakeSleepTimer.unref === 'function') wakeSleepTimer.unref();
    }

    async function setDeviceStatus(kind) {
      try {
        if (!device || !device.helloDone) return;
        if (kind === 'thinking') {
          await execOnDevice('status.show', { text: '正在思考中…', sub: '请稍等', expr: 'thinking' }, 2500);
        } else if (kind === 'idle') {
          await execOnDevice('status.show', { text: '已连接', sub: '等待指令', expr: 'idle' }, 2500);
        }
      } catch { /* ignore */ }
    }

    async function runVoiceCommand(text) {
      try {
        const prof = await memLoad(state.uid || 'default');
        memLearn(prof, text);
        memPushHistory(prof, 'user', text);
        await memSave(prof);
      } catch (e) { pushLog('warn', '记忆写入失败：' + (e?.message || e)); }
      const r = await steerSession(state.targetSession, text);
      pushLog(r.ok ? 'sys' : 'warn', r.ok ? `已唤醒会话 ${String(state.targetSession).slice(-8)}` : r.error);
      if (!r.ok) await setDeviceStatus('idle');
    }

    /** 唤醒词门控：命中 → 先回「在」→ 余下内容立即给模型；之后安静 10 秒 → 休眠（说「有事再叫我哦」）。 */
    async function routeVoiceText(text) {
      const raw = String(text || '').trim();
      const addrMatch = findAddressMatch(raw);
      const wakeMatch = findWakeMatch(raw);
      const matched = !!addrMatch || !!wakeMatch;
      let command = '';
      if (matched) {
        const m = addrMatch || wakeMatch;
        const at = m.index || 0;
        command = (raw.slice(0, at) + ' ' + raw.slice(at + m[0].length))
          .replace(/^[\s，。,.！!？?、；;：:]+/, '').trim();
        try {
          const nameChars = new Set((wakeNorm(state.wakeWord || '') + addressCandidates(state.addressWord || '').join('')).toLowerCase().split(''));
          const filler = new Set('嘿嗨哎诶呃嗯啊喂哈'.split(''));
          const punct = /^[\s，。,.！!？?、；;：:]+/;
          command = command.replace(punct, '');
          while (command && (nameChars.has(command[0].toLowerCase()) || filler.has(command[0]))) {
            command = command.slice(1).replace(punct, '');
          }
          const restChars = command.replace(/[\s，。,.！!？?、；;：:"'“”‘’]/g, '');
          if (!restChars || restChars.split('').every((c) => nameChars.has(c.toLowerCase()) || filler.has(c))) command = '';
        } catch { /* ignore */ }
      }
      if (matched) {
        wakeAwake = true;
        clearWakeTimer();
        pushLog('wake', `称呼/唤醒词命中（称呼「${state.addressWord || ''}」）`);
        try { await speakToDevice('在！', { show: true }); }
        catch (e) { pushLog('warn', '唤醒回复失败：' + (e?.message || e)); }
        if (addrMatch && command) {
          await setDeviceStatus('thinking');
          await runVoiceCommand(command);
        }
        else if (addrMatch) pushLog('wake', '称呼命中，但后面没有内容；10 秒内等指令');
        else pushLog('wake', '只听到唤醒词，没有称呼 → 等下一句');
        touchWake();
        return;
      }
      if (wakeAwake) {
        // 唤醒后的 10 秒窗口内：不需要再重复称呼，直接当作指令交给模型
        pushLog('wake', `唤醒窗口内，直接转给模型：${raw.slice(0, 30)}`);
        await setDeviceStatus('thinking');
        touchWake();
        await runVoiceCommand(raw);
        touchWake();
        return;
      }
      pushLog('wake', `休眠中，没听到称呼「${state.addressWord || ''}」，已忽略：${raw.slice(0, 30)}`);
      await setDeviceStatus('idle');
    }

  async function handleAudio(conn, buf) {
    try {
      pushLog('asr', `收到录音 ${buf.length} 字节（${(buf.length / 32000).toFixed(1)} 秒）`);
      const asr = await transcribeViaSpeech(buf);
      if (!asr.ok) throw new Error(asr.error);
      const text = asr.text.trim();
        last.asr = text;
        if (!text) {
          pushLog('asr', '识别为空');
          if (wakeAwake) await execOnDevice('reply.show', { text: '没听清，请再说一遍。' }, 3000);
        else await setDeviceStatus('idle');
          return;
        }
        pushLog('asr', `识别为「${text}」${asr.provider ? '（' + asr.provider + '）' : ''}`);
        await routeVoiceText(text);
    } catch (e) {
      pushLog('err', '音频处理失败：' + (e?.message || e));
      await setDeviceStatus('idle');
    }
  }

  let audioChain = Promise.resolve();
  function onAudio(conn, buf) {
    audioChain = audioChain.then(() => handleAudio(conn, buf)).catch((e) => pushLog('err', String(e?.message || e)));
    return audioChain;
  }

  async function handleDeviceText(conn, raw) {
    let msg;
    try { msg = JSON.parse(raw); } catch { pushLog('warn', '设备发来非法 JSON：' + String(raw).slice(0, 100)); return; }
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'audio.begin') {
      conn.audioBuf = [];
      conn.audioMeta = msg;
      pushLog('sys', `${conn.dev} 开始录音，${msg.sec || '?'}s 16kHz`);
      return;
    }
    if (msg.type === 'audio.end') {
      const buf = Buffer.concat(conn.audioBuf || []);
      conn.audioBuf = null;
      pushLog('sys', `${conn.dev} 结束录音，收到 ${buf.length} 字节`);
      if (buf.length) onAudio(conn, buf);
      return;
    }
    const cmd = msg.cmd || '';
    if (cmd === 'hello') {
      conn.fw = String(msg.params?.fw || '');
      conn.caps = Array.isArray(msg.params?.caps) ? msg.params.caps : String(msg.params?.caps || '').split(',').filter(Boolean);
      conn.helloDone = true;
      conn.at = Date.now();
      pushLog('sys', `${conn.dev} 握手成功 fw=${conn.fw} caps=${conn.caps.join(',')}`);
      sendWs(conn.ws, {
        v: 1, type: 'resp', id: msg.id, ts: Date.now(), dev: 'server', cmd: 'hello',
        params: { req_id: msg.id }, status: 'ok',
        data: { server: PKG, proto: 1 },
      });
      setTimeout(() => { pushScreenInfo().catch(() => {}); }, 400);
      return;
    }
    if (cmd === 'heartbeat') {
      sendWs(conn.ws, {
        v: 1, type: 'resp', id: msg.id, ts: Date.now(), dev: 'server', cmd: 'heartbeat',
        params: { req_id: msg.id }, status: 'ok', data: {},
      });
      return;
    }
    if (cmd === 'device.ack') {
      const rid = msg.params?.req_id;
      const rec = pending.get(rid);
      if (rec) {
        clearTimeout(rec.timer);
        pending.delete(rid);
        const ok = msg.params?.status === 'ok';
        if (ok) {
          if (rec.action === 'reply.show') last.reply = String(rec.args?.text || '').slice(0, 200);
          else if (rec.action === 'text.show') {
            last.line1 = String(rec.args?.line1 || '').slice(0, 120);
            last.line2 = String(rec.args?.line2 || '').slice(0, 120);
          } else if (rec.action === 'expression.set') last.expression = String(rec.args?.name || 'idle');
        }
        rec.resolve({
          ok,
          code: ok ? undefined : (msg.code || 'E_EXEC_FAIL'),
          detail: msg.msg || (ok ? 'ok' : '设备执行失败'),
        });
      }
      return;
    }
    if (cmd === 'device.state') {
      const st = String(msg.params?.state || '');
      pushLog('sys', `${conn.dev} 设备状态：${st}`);
      if (st === 'key_press' && state.targetSession) {
        steerSession(state.targetSession, '（用户按了设备上的按键）', '[ESP32 伴侣终端 · 按键]').catch(() => {});
      }
      return;
    }
      if (cmd === 'wifi.status') {
        conn.wifi = {
          ssid: String(msg.data?.ssid || ''),
          ip: String(msg.data?.ip || ''),
          rssi: Number(msg.data?.rssi ?? 0),
          at: Date.now(),
        };
        pushLog('sys', `WiFi 状态：${conn.wifi.ssid} · ${conn.wifi.ip} · RSSI ${conn.wifi.rssi}dBm`);
        return;
      }
    if (cmd === 'voice.query' || cmd === 'prompt.check') {
      const text = String(msg.params?.text || '').trim();
      if (cmd === 'prompt.check') {
        sendWs(conn.ws, {
          v: 1, type: 'resp', id: msg.id, ts: Date.now(), dev: 'server', cmd: 'prompt.check',
          params: { req_id: msg.id }, status: 'ok',
          data: { score: 0, missing: [], advice: ['语音对话请直接说话；用 companion_say 回复。'] },
        });
      }
      if (text && state.targetSession) {
        steerSession(state.targetSession, text).catch(() => {});
      }
      return;
    }
    pushLog('sys', `${conn.dev} 收到未处理指令：${cmd}`);
  }

  function attachDevice(ws, url) {
    const dev = url.searchParams.get('dev') || 'SP-01';
    // 只接真实 ESP32（SP-xx）；旧的网页模拟设备 SIM-DISP-01 不再属于这个插件
    if (!/^SP-/i.test(dev)) {
      pushLog('sys', `忽略非真实设备连接：${dev}`);
      try { ws.close(1008, 'real ESP32 only'); } catch { /* ignore */ }
      return;
    }
    const conn = {
      ws, dev, fw: '', caps: [], helloDone: false, at: Date.now(),
      lastSeen: Date.now(), audioBuf: null, audioMeta: null,
    };
    device = conn;
    pushLog('sys', `${dev} 已连接`);
    ws.on('message', (data, isBinary) => {
      conn.lastSeen = Date.now();
      try {
        if (isBinary) {
          if (conn.audioBuf) conn.audioBuf.push(Buffer.isBuffer(data) ? data : Buffer.from(data));
          return;
        }
        const text = Buffer.isBuffer(data) ? data.toString('utf8') : String(data);
        handleDeviceText(conn, text).catch((e) => pushLog('err', String(e?.message || e)));
      } catch (e) { pushLog('err', String(e?.message || e)); }
    });
    ws.on('close', () => {
      if (device === conn) device = null;
      pushLog('sys', `${dev} 断开`);
    });
    ws.on('error', (e) => pushLog('warn', 'WS: ' + (e?.message || e)));
  }

  function startDeviceServer() {
    if (httpServer) return;
    const port = Number(state.port) || 9001;
    const srv = createServer((req, res) => { res.statusCode = 404; res.end('companion-terminal ws'); });
    const wssLocal = new WebSocketServer({ noServer: true });
    srv.on('upgrade', (req, socket, head) => {
      try {
        const url = new URL(req.url || '/', 'http://localhost');
        if (url.pathname !== '/ws' && url.pathname !== '/') { socket.destroy(); return; }
        wssLocal.handleUpgrade(req, socket, head, (ws) => attachDevice(ws, url));
      } catch { socket.destroy(); }
    });
    srv.on('error', (e) => {
      pushLog('err', `WS 服务启动失败 :${port} — ${e?.message || e}`);
      if (httpServer === srv) { httpServer = null; wss = null; listeningPort = 0; }
    });
    srv.listen(port, '0.0.0.0', () => {
      listeningPort = port;
      pushLog('sys', `ESP32 设备服务已启动 ws://0.0.0.0:${port}/ws`);
    });
    httpServer = srv; wss = wssLocal;
  }

  function stopDeviceServer() {
    for (const [, rec] of pending) { clearTimeout(rec.timer); rec.resolve({ ok: false, code: 'E_OFFLINE', detail: '服务已停止' }); }
    pending.clear();
    try { device?.ws?.close(); } catch { /* ignore */ }
    device = null;
    try { wss?.close(); } catch { /* ignore */ }
    try { httpServer?.close(); } catch { /* ignore */ }
    httpServer = null; wss = null; listeningPort = 0;
  }

  /* ----------------------------- HTTP API ---------------------------- */
  function sendJson(res, code, body) {
    try {
      res.statusCode = code;
      res.setHeader('content-type', 'application/json; charset=utf-8');
      res.setHeader('cache-control', 'no-store');
      res.end(JSON.stringify(body));
    } catch { /* ignore */ }
  }
  const readBody = (req) => new Promise((resolve) => {
    let raw = ''; let size = 0;
    req.on('data', (c) => { size += c.length; if (size > 25_000_000) { req.destroy(); resolve({}); return; } raw += c; });
    req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch { resolve({}); } });
    req.on('error', () => resolve({}));
  });

  let wifiSaveChain = Promise.resolve();
  function rememberWifi(entry) {
    const run = async () => {
      const list = Array.isArray(state.wifiHistory) ? state.wifiHistory.slice() : [];
      const i = list.findIndex((x) => x && x.ssid === entry.ssid);
      const prev = i >= 0 ? list[i] : {};
      const next = {
        ssid: entry.ssid,
        password: (entry.password !== undefined && entry.password !== '') ? entry.password : (prev.password || ''),
        host: entry.host || prev.host || '',
        port: Number(entry.port || prev.port || 0),
        at: Date.now(),
      };
      if (i >= 0) list.splice(i, 1);
      list.unshift(next);
      await saveState({ wifiHistory: list.slice(0, 12) });
    };
    wifiSaveChain = wifiSaveChain.then(run, run);
    return wifiSaveChain;
  }

  function stateView() {
    return {
      ok: true,
      state: {
        enabled: !!state.enabled,
        port: Number(state.port) || 9001,
          targetSession: String(state.targetSession || ''),
          uid: state.uid || 'default',
          wakeWord: state.wakeWord || '',
          addressWord: state.addressWord || '小助手',
          voice: state.voice,
        autoSpeak: !!state.autoSpeak,
      },
      device: deviceSummary(),
      ws: { listening: !!httpServer, port: listeningPort || Number(state.port) || 9001 },
      pc: { addresses: pcAddresses(), hostname: osHostname() },
      wifiHistory: (state.wifiHistory || []).map((x) => ({ ssid: x.ssid, host: x.host || '', port: x.port || 0, at: x.at || 0 })),
      customVoices: customVoices.map((v) => ({ id: v.id, name: v.name, createdAt: v.createdAt })),
      cloneReady: existsSync(join(CLONE_DIR, 'decoder.int8.onnx')) && existsSync(join(CLONE_DIR, 'vocos_24khz.onnx')) && existsSync(join(CLONE_DIR, 'lexicon-en-us.txt')),
      speech: speechStatus(),
      logs: logs.slice(-160),
      last,
      pid: process.pid,
    };
  }

  function sessionView(sessionId) {
    const sid = String(sessionId || state.targetSession || '').trim();
    const out = { ok: true, sessionId: sid, found: false, live: false, running: false,
      title: '', cwd: '', events: 0, lastEvents: [], context: null, agentStatus: '' };
    if (!sid) return out;
    const sessions = ctx.get('sessions');
    let s = null;
    try { s = sessions?.get?.(sid) || null; } catch { /* ignore */ }
    if (!s) return out;
    out.found = true;
    try { out.title = s.header?.title || s.header?.displayTitle || ''; } catch { /* ignore */ }
    try { out.cwd = s.header?.cwd || ''; } catch { /* ignore */ }
    try {
      const evs = typeof s.snapshotEvents === 'function' ? s.snapshotEvents() : [];
      out.events = evs.length;
      out.lastEvents = evs.slice(-12).reverse().map((e) => ({
        type: e?.type || '?', seq: e?.seq ?? null,
        ts: e?.ts ?? e?.time ?? null,
      }));
    } catch { /* ignore */ }
    try {
      const tm = ctx.get('tokenMeter');
      if (tm && typeof tm.contextPressure === 'function') out.context = tm.contextPressure(s);
    } catch { /* ignore */ }
    try {
      const ag = ctx.get('agents')?.get?.(sid);
      if (ag) { out.live = true; out.agentStatus = String(ag.status || ''); out.running = ag.status === 'running' || ag.status === 'busy'; }
    } catch { /* ignore */ }
    return out;
  }

  const routeDisposers = [];
  function route(path, handler) {
    try {
      const dispose = ctx.webServer.register({
        kind: 'exact',
        path: API + path,
        auth: 'anonymous',
        handler: (req, res) => {
          Promise.resolve().then(() => handler(req, res)).catch((e) => {
            sendJson(res, 500, { ok: false, message: String(e?.message || e) });
          });
        },
      });
      routeDisposers.push(dispose);
    } catch (e) { log.warn(`注册接口失败 ${path}：${e?.message || e}`); }
  }

  route('/state', async (_req, res) => sendJson(res, 200, stateView()));

  route('/config', async (req, res) => {
    const body = await readBody(req);
    const patch = {};
    if (body.port !== undefined) { const p = Number(body.port); if (Number.isFinite(p) && p > 0 && p < 65536) patch.port = p; }
    if (body.targetSession !== undefined) patch.targetSession = String(body.targetSession || '').trim();
    if (body.uid !== undefined) patch.uid = memSafeUid(body.uid);
    if (body.wakeWord !== undefined) patch.wakeWord = String(body.wakeWord || '').trim().slice(0, 20);
    if (body.addressWord !== undefined) patch.addressWord = String(body.addressWord || '').trim().slice(0, 20);
    if (body.voice !== undefined) patch.voice = String(body.voice || 'zh-CN-XiaoxiaoNeural');
    if (body.autoSpeak !== undefined) patch.autoSpeak = !!body.autoSpeak;
    if (body.enabled !== undefined) patch.enabled = !!body.enabled;
    const portChanged = patch.port !== undefined && patch.port !== Number(state.port);
    try {
      await saveState(patch);
      if (portChanged) { stopDeviceServer(); startDeviceServer(); }
      pushLog('sys', '设置已保存');
      return sendJson(res, 200, stateView());
    } catch (e) { return sendJson(res, 500, { ok: false, message: String(e?.message || e) }); }
  });

  route('/connect', async (_req, res) => {
    try { await saveState({ enabled: true }); startDeviceServer(); return sendJson(res, 200, stateView()); }
    catch (e) { return sendJson(res, 500, { ok: false, message: String(e?.message || e) }); }
  });
  route('/disconnect', async (_req, res) => {
    try { await saveState({ enabled: false }); stopDeviceServer(); return sendJson(res, 200, stateView()); }
    catch (e) { return sendJson(res, 500, { ok: false, message: String(e?.message || e) }); }
  });

  route('/device-exec', async (req, res) => {
    const body = await readBody(req);
    const action = String(body.action || '');
    if (!action) return sendJson(res, 200, { ok: false, message: '缺少 action' });
    const args = body.args || {};
    const r = await execOnDevice(action, args, 4000);
    if (r.ok && action === 'wifi.set' && args.ssid) {
      try { await rememberWifi({ ssid: String(args.ssid), password: String(args.password || ''), host: String(args.host || ''), port: Number(args.port || 0) }); } catch { /* ignore */ }
    }
    return sendJson(res, 200, { ok: r.ok, code: r.code, message: r.detail || '' });
  });
  route('/voices', async (req, res) => {
    const body = await readBody(req);
    const name = String(body.name || '').trim().slice(0, 40);
    const refText = String(body.text || '').trim().slice(0, 500);
    const dataUrl = String(body.audioData || '');
    if (!name) return sendJson(res, 200, { ok: false, message: '请填写声音名称' });
    if (!refText) return sendJson(res, 200, { ok: false, message: '请填写参考音频里说的文字' });
    const m = /^data:[^;,]*;base64,(.+)$/.exec(dataUrl);
    if (!m) return sendJson(res, 200, { ok: false, message: '没有收到音频数据' });
    let buf = null;
    try { buf = Buffer.from(m[1], 'base64'); } catch { buf = null; }
    if (!buf || buf.length < 1000) return sendJson(res, 200, { ok: false, message: '音频数据为空' });
    if (buf.length > 24_000_000) return sendJson(res, 200, { ok: false, message: '音频文件太大（请控制在 15MB 内）' });
    const id = 'v-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
    try {
      await mkdir(VOICES_DIR, { recursive: true });
      const tmp = join(VOICES_DIR, id + '.upload');
      const wav = join(VOICES_DIR, id + '.wav');
      await writeFile(tmp, buf);
      const conv = await runAudioConvert(tmp, wav);
      await unlink(tmp).catch(() => {});
      if (!conv.ok) return sendJson(res, 200, { ok: false, message: '音频解码失败：' + (conv.error || '未知错误') });
      const entry = { id, name, text: refText, audio: id + '.wav', createdAt: Date.now() };
      customVoices.unshift(entry);
      await writeFile(VOICES_FILE, JSON.stringify(customVoices, null, 2), 'utf8');
      pushLog('sys', `已添加自定义声音「${name}」`);
      return sendJson(res, 200, { ok: true, voice: { id: entry.id, name: entry.name, createdAt: entry.createdAt } });
    } catch (e) {
      return sendJson(res, 500, { ok: false, message: String(e?.message || e) });
    }
  });
  route('/voices/delete', async (req, res) => {
    const body = await readBody(req);
    const id = String(body.id || '');
    const v = customVoices.find((x) => x && x.id === id);
    if (!v) return sendJson(res, 200, { ok: false, message: '找不到这个声音' });
    customVoices = customVoices.filter((x) => x && x.id !== id);
    try { await writeFile(VOICES_FILE, JSON.stringify(customVoices, null, 2), 'utf8'); } catch { /* ignore */ }
    try { await unlink(join(VOICES_DIR, v.audio)); } catch { /* ignore */ }
    if (String(state.voice || '') === 'clone:' + id) await saveState({ voice: 'zh-CN-XiaoxiaoNeural' });
    pushLog('sys', `已删除自定义声音「${v.name}」`);
    return sendJson(res, 200, { ok: true });
  });

  route('/wifi/switch', async (req, res) => {
    const body = await readBody(req);
    const ssid = String(body.ssid || '');
    const list = Array.isArray(state.wifiHistory) ? state.wifiHistory : [];
    const item = list.find((x) => x && x.ssid === ssid);
    if (!item) return sendJson(res, 200, { ok: false, message: '没有保存过这个 WiFi' });
    const args = { ssid: item.ssid, password: item.password || '', host: item.host || '', port: Number(item.port || 0) };
    const r = await execOnDevice('wifi.set', args, 4000);
    if (r.ok) { try { await rememberWifi(args); } catch { /* ignore */ } }
    return sendJson(res, 200, { ok: r.ok, code: r.code, message: r.detail || '' });
  });
  route('/wifi/forget', async (req, res) => {
    const body = await readBody(req);
    const ssid = String(body.ssid || '');
    const list = (Array.isArray(state.wifiHistory) ? state.wifiHistory : []).filter((x) => x && x.ssid !== ssid);
    await saveState({ wifiHistory: list });
    return sendJson(res, 200, { ok: true });
  });

  route('/say', async (req, res) => {
    const body = await readBody(req);
    const r = await speakToDevice(String(body.text || ''), { show: body.show !== false, voice: body.voice ? String(body.voice) : '' });
    return sendJson(res, 200, r);
  });

  route('/transcript', async (req, res) => {
    const body = await readBody(req);
    const sid = String(body.sessionId || state.targetSession || '').trim();
    const r = await steerSession(sid, String(body.text || '测试：这是来自 ESP32 伴侣终端的语音'));
    return sendJson(res, 200, r);
  });
  route('/voice-text', async (req, res) => {
    // 调试用：把一段文本当作“识别结果”走完整唤醒词门控
    const body = await readBody(req);
    await routeVoiceText(String(body.text || ''));
    return sendJson(res, 200, { ok: true });
  });

  route('/session', async (req, res) => {
    const url = new URL(req.url || '/', 'http://localhost');
    return sendJson(res, 200, sessionView(url.searchParams.get('sessionId') || ''));
  });

  route('/sessions', async (_req, res) => {
    // 兜底列表：当前进程里已加载的会话（客户端会用更全的会话列表）
    const sessions = ctx.get('sessions');
    const rows = [];
    try {
      for (const s of (sessions?.list?.() || [])) {
        let running = false;
        try { const a = ctx.get('agents')?.get?.(s.id); running = !!a && (a.status === 'running' || a.status === 'busy'); } catch { /* ignore */ }
        rows.push({ id: s.id, title: s.header?.title || '', running });
      }
    } catch { /* ignore */ }
    return sendJson(res, 200, { ok: true, sessions: rows });
  });

  route('/logs', async (_req, res) => sendJson(res, 200, { ok: true, logs: logs.slice(-200) }));

  /* ---- 人格画像 / 提示词库 / 形象库（原前端功能完整迁移）---- */
  route('/persona', async (req, res) => {
    const url = new URL(req.url || '/', 'http://localhost');
    const uid = url.searchParams.get('uid') || state.uid || 'default';
    try {
      const prof = await memLoad(uid);
      return sendJson(res, 200, { ok: true, card: memCard(prof), text: memText(prof) });
    } catch (e) { return sendJson(res, 500, { ok: false, message: String(e?.message || e) }); }
  });
  route('/pets', async (_req, res) => {
    try {
      const files = (await readdir(MEM_DIR)).filter((f) => f.endsWith('.json'));
      const pets = [];
      for (const f of files) {
        try {
          const d = JSON.parse(await readFile(join(MEM_DIR, f), 'utf8'));
          pets.push({ uid: memSafeUid(d.uid || f.replace(/\.json$/, '')), pet_name: d.pet_name || '', nickname: d.nickname || '', calls: d.calls || 0, last_seen: d.last_seen || 0 });
        } catch { /* ignore broken */ }
      }
      pets.sort((a, b) => (b.last_seen || 0) - (a.last_seen || 0));
      return sendJson(res, 200, { ok: true, pets });
    } catch (e) { return sendJson(res, 200, { ok: true, pets: [] }); }
  });
  route('/pets/delete', async (req, res) => {
    const body = await readBody(req);
    const uid0 = memSafeUid(body.uid || '');
    if (!uid0) return sendJson(res, 200, { ok: false, message: '缺少桌宠 ID' });
    let files = [];
    try { files = (await readdir(MEM_DIR)).filter((f) => f.endsWith('.json')); } catch { files = []; }
    if (files.length <= 1) return sendJson(res, 200, { ok: false, message: '至少要保留一只桌宠，最后一只不能删除' });
    const file = join(MEM_DIR, uid0 + '.json');
    if (!existsSync(file)) return sendJson(res, 200, { ok: false, message: '找不到这只桌宠的记忆文件' });
    let nextUid = state.uid || 'default';
    if (state.uid === uid0) {
      const others = files.map((f) => memSafeUid(f.replace(/\.json$/, ''))).filter((x) => x !== uid0);
      nextUid = others.includes('default') ? 'default' : (others[0] || 'default');
      await saveState({ uid: nextUid });
    }
    try { await unlink(file); } catch (e) { return sendJson(res, 500, { ok: false, message: String(e?.message || e) }); }
    pushLog('sys', `已删除桌宠 ${uid0}` + (state.uid === nextUid ? `，我已切到 ${nextUid}` : ''));
    return sendJson(res, 200, { ok: true, uid: nextUid, deleted: uid0 });
  });
  route('/pets/create', async (req, res) => {
    const body = await readBody(req);
    const name = String(body.name || '').trim().slice(0, 20);
    if (!name) return sendJson(res, 200, { ok: false, message: '请先给新桌宠起个名字' });
    const nid = 'pet-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    const prof = memDefault(nid);
    prof.pet_name = name;
    prof.persona_prompt = String(body.persona_prompt || '').trim().slice(0, 2000);
    prof.first_seen = Date.now();
    await memSave(prof);
    await saveState({ uid: nid });
    pushLog('sys', `创建新桌宠「${name}」（${nid}）`);
    return sendJson(res, 200, { ok: true, uid: nid, card: memCard(prof), text: memText(prof) });
  });
  route('/persona/set', async (req, res) => {
    const body = await readBody(req);
    const uid0 = memSafeUid(body.uid || state.uid || 'default');
    const prof = await memLoad(uid0);
    if (body.persona_prompt !== undefined) prof.persona_prompt = String(body.persona_prompt || '').trim().slice(0, 2000);
    if (body.pet_name !== undefined) {
      const nm = String(body.pet_name || '').trim().slice(0, 20);
      if (!nm) return sendJson(res, 200, { ok: false, message: '桌宠名字不能为空' });
      prof.pet_name = nm;
    }
    await memSave(prof);
    return sendJson(res, 200, { ok: true, card: memCard(prof), text: memText(prof) });
  });
  route('/persona/clear', async (req, res) => {
    const body = await readBody(req);
    const uid = memSafeUid(body.uid || state.uid || 'default');
    try {
      try { await unlink(memFile(uid)); } catch { /* 本来就没有 */ }
      const prof = await memLoad(uid);
      pushLog('sys', `已清空用户 ${uid} 的记忆`);
      return sendJson(res, 200, { ok: true, cleared: true, card: memCard(prof), text: memText(prof) });
    } catch (e) { return sendJson(res, 500, { ok: false, message: String(e?.message || e) }); }
  });
  route('/library', async (_req, res) => {
    try {
      const data = JSON.parse(await readFile(join(DATA_FILES, 'prompt_library.json'), 'utf8'));
      return sendJson(res, 200, { ok: true, ...data });
    } catch (e) { return sendJson(res, 500, { ok: false, message: String(e?.message || e) }); }
  });
  route('/samples.json', async (_req, res) => {
    try {
      const items = JSON.parse(await readFile(join(DATA_FILES, 'samples.json'), 'utf8'));
      return sendJson(res, 200, { ok: true, items });
    } catch (e) { return sendJson(res, 500, { ok: false, message: String(e?.message || e) }); }
  });
  try {
    routeDisposers.push(ctx.webServer.register({
      kind: 'prefix', path: API + '/samples', auth: 'anonymous',
      handler: async (req, res) => {
        try {
          const url = new URL(req.url || '/', 'http://localhost');
          let rel = decodeURIComponent(url.pathname.slice((API + '/samples').length)).replace(/^\/+/, '');
          if (!rel || rel.includes('..') || rel.includes('\\')) { res.statusCode = 404; res.end('not found'); return; }
          const data = await readFile(join(AVATAR_DIR, rel));
          const ext = (rel.split('.').pop() || '').toLowerCase();
          const ct = { png: 'image/png', svg: 'image/svg+xml', jpg: 'image/jpeg', jpeg: 'image/jpeg',
            webp: 'image/webp', gif: 'image/gif' }[ext] || 'application/octet-stream';
          res.writeHead(200, { 'content-type': ct, 'cache-control': 'public, max-age=3600' });
          res.end(data);
        } catch { res.statusCode = 404; res.end('not found'); }
      },
    }));
  } catch (e) { log.warn('注册 samples 静态路由失败：' + (e?.message || e)); }

  /* ------------------------------- 工具 ------------------------------- */
  async function registerTools() {
    const tools = ctx.get('tools');
    if (!tools?.register) { pushLog('warn', 'tools 服务不可用，工具未注册'); return; }
    let defineTool = null;
    try {
      const m = await importDsh('dsh-tools');
      defineTool = m.defineTool;
    } catch (e) { pushLog('warn', 'import dsh-tools 失败：' + (e?.message || e)); }
    if (typeof defineTool !== 'function') { pushLog('warn', 'defineTool 不可用，工具未注册'); return; }

    const out = (v) => ({ schema: { type: 'object', additionalProperties: true }, render: (_a, x) => [{ type: 'text', text: String(x?.summary ?? '') }] });

    tools.register(defineTool({
      name: 'companion_say',
      description: '让 ESP32 伴侣终端说话：在它的屏幕上显示一句话，并让它用喇叭朗读（edge-tts）。可以顺带切表情。适合所有要“回复用户”的场合。',
      parameters: {
        text: { type: 'string', required: true, description: '要对用户说 / 显示在屏幕上的文字（建议 120 字以内）。' },
        speak: { type: 'boolean', description: '是否同时用喇叭朗读，默认 true。' },
        expression: { type: 'string', description: '可选：切换屏幕表情（idle/thinking/happy/sad/listening/speaking 等）。' },
      },
      output: out(),
      async execute(args) {
        const text = String(args?.text || '').trim();
        if (!text) return { ok: false, summary: '缺少 text' };
        if (args?.expression) await execOnDevice('expression.set', { name: String(args.expression) });
        // speak 参数优先；没给就跟随设置页的“自动播报”开关
        const wantSpeak = args?.speak === undefined ? state.autoSpeak !== false : !!args.speak;
        if (!wantSpeak) {
          const shown = await showReply(text);
          if (shown.ok) return { ok: true, bytes: 0, summary: `已在 ESP32 显示（未朗读）：${text.slice(0, 60)}` };
          return { ok: false, code: shown.code, summary: `显示失败：${shown.detail || shown.code || '未知错误'}` };
        }
        const r = await speakToDevice(text, { show: true });
        if (r.ok) return { ok: true, bytes: r.bytes, summary: `已在 ESP32 显示并播报：${text.slice(0, 60)}` };
        // 语音失败时至少保留屏幕显示
        if (r.shown && r.shown.ok) return { ok: true, bytes: 0, summary: `已在 ESP32 显示（语音失败：${r.detail || r.code}）：${text.slice(0, 60)}` };
        return { ok: false, code: r.code, summary: `发送失败：${r.detail || r.code || '未知错误'}` };
      },
    }));

    tools.register(defineTool({
      name: 'companion_show',
      description: '只往 ESP32 屏幕显示文字（不朗读）。line1 显示大字，line2 可选。',
      parameters: {
        line1: { type: 'string', required: true, description: '第一行' },
        line2: { type: 'string', description: '第二行（可选）' },
      },
      output: out(),
      async execute(args) {
        const r = await execOnDevice('text.show', { line1: String(args?.line1 || ''), line2: String(args?.line2 || '') }, 3000);
        return { ok: r.ok, summary: r.ok ? 'ESP32 已显示' : `失败：${r.detail || r.code}` };
      },
    }));

    tools.register(defineTool({
      name: 'companion_emotion',
      description: '切换 ESP32 屏幕上的表情：idle / thinking / working / waiting / happy / sad / alert / sleep / listening / speaking。',
      parameters: { name: { type: 'string', required: true, description: '表情名' } },
      output: out(),
      async execute(args) {
        const r = await execOnDevice('expression.set', { name: String(args?.name || 'idle') }, 3000);
        return { ok: r.ok, summary: r.ok ? `ESP32 表情 → ${args?.name}` : `失败：${r.detail || r.code}` };
      },
    }));

    tools.register(defineTool({
      name: 'companion_sound',
      description: '让 ESP32 播放一声提示音：notify / done / fail / click。',
      parameters: { name: { type: 'string', required: true, description: 'notify / done / fail / click' } },
      output: out(),
      async execute(args) {
        const name = String(args?.name || 'notify');
        if (!['notify', 'done', 'fail', 'click'].includes(name)) return { ok: false, summary: '未知声音：' + name };
        const r = await execOnDevice('sound.play', { name }, 3000);
        return { ok: r.ok, summary: r.ok ? `ESP32 提示音 → ${name}` : `失败：${r.detail || r.code}` };
      },
    }));

    tools.register(defineTool({
      name: 'companion_status',
      description: '查看 ESP32 伴侣终端的连接状态、绑定会话和最近一次语音识别结果。',
      parameters: {},
      output: out(),
      async execute() {
        const v = stateView();
        const d = v.device;
        const summary = d.connected
          ? `ESP32 ${d.dev} ${d.helloDone ? '已握手' : '已连接未握手'}，绑定会话 ${v.state.targetSession || '（未设置）'}，最近识别：${v.last.asr || '—'}`
          : `ESP32 离线；绑定会话 ${v.state.targetSession || '（未设置）'}；WS 端口 ${v.state.port}`;
        return { ok: true, connected: d.connected, targetSession: v.state.targetSession,
          lastAsr: v.last.asr, device: d, summary };
      },
    }));

    pushLog('sys', 'companion_* 工具已注册');
  }

  /* ----------------------------- 生命周期 ----------------------------- */
  await registerTools();

  if (state.enabled) startDeviceServer();
  else pushLog('sys', '已禁用，设备服务未启动');

  ctx.effect(() => {
    const t = setInterval(() => { pushScreenInfo().catch(() => {}); }, 30000);
    if (typeof t.unref === 'function') t.unref();
    return () => clearInterval(t);
  }, 'companion-terminal: screen info');

  ctx.effect(() => () => {
    disposed = true;
    clearWakeTimer();
    stopDeviceServer();
    try { asrWorker.dispose(); } catch { /* ignore */ }
    try { ttsWorker.dispose(); } catch { /* ignore */ }
    try { cloneWorker.dispose(); } catch { /* ignore */ }
    for (const d of routeDisposers.splice(0)) { try { d(); } catch { /* ignore */ } }
  }, 'companion-terminal: shutdown');

  pushLog('sys', `dsh-companion-terminal 已加载（${PKG}），${logs.length} 条日志`);
}
