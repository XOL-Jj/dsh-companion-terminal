window.__ModuleLoader__.load({
  id: 'dsh-companion-terminal',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useState, useEffect, useCallback, useMemo, useRef } = React;

    const API = '/esp32-companion/api';
    const PANEL = 'companion-terminal';
    const PKG = 'dsh-companion-terminal';

    const CSS = `
.dct-page{box-sizing:border-box;height:100%;overflow:auto;padding:22px 28px 48px;color:var(--dsw-alias-label-primary);font-size:13px;line-height:1.55}
.dct-inner{max-width:1120px;margin:0 auto;display:flex;flex-direction:column;gap:14px}
.dct-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.dct-title{font-size:20px;font-weight:650;margin:0;letter-spacing:.2px}
.dct-sub{font-size:12px;color:var(--dsw-alias-label-secondary)}
.dct-spacer{flex:1 1 auto}
.dct-chip{display:inline-flex;align-items:center;gap:5px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);border-radius:999px;padding:2px 10px;font-size:12px;white-space:nowrap}
.dct-chip .dot{width:7px;height:7px;border-radius:50%;background:var(--dsw-alias-state-idle-primary)}
.dct-chip.on .dot{background:var(--dsw-alias-state-success-primary)}
.dct-tabs{display:flex;gap:2px;border-bottom:1px solid var(--dsw-alias-border-l1);flex-wrap:wrap}
.dct-tab{appearance:none;background:none;border:0;border-bottom:2px solid transparent;color:var(--dsw-alias-label-secondary);padding:8px 12px;font:inherit;font-size:13px;cursor:pointer;border-radius:7px 7px 0 0}
.dct-tab:hover{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-2)}
.dct-tab.on{color:var(--dsw-alias-label-primary);border-bottom-color:var(--dsw-alias-brand-primary);font-weight:600}
.dct-card{border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-layer-1);padding:15px 18px}
.dct-card h2{font-size:14px;font-weight:650;margin:0 0 10px}
.dct-card h3{font-size:12px;font-weight:600;margin:0 0 6px;color:var(--dsw-alias-label-secondary)}
.dct-note{font-size:12px;color:var(--dsw-alias-label-secondary);margin:4px 0 0}
.dct-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px}
.dct-k{font-size:11px;color:var(--dsw-alias-label-secondary);margin-bottom:3px}
.dct-v{font-size:14px;font-weight:600;word-break:break-word}
.dct-screen{background:#0d1220;color:#e9f7f2;border-radius:14px;padding:20px 22px;min-height:168px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;text-align:center}
.dct-face{width:76px;height:76px}
.dct-line1{font-size:19px;font-weight:600;color:#f2fbf8}
.dct-line2{font-size:12px;color:#8fb3a9}
.dct-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.dct-btn{appearance:none;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;border-radius:8px;padding:6px 12px;cursor:pointer}
.dct-btn:hover{border-color:var(--dsw-alias-brand-primary)}
.dct-btn.primary{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary);font-weight:600}
.dct-btn:disabled{opacity:.5;cursor:default}
.dct-input,.dct-select,.dct-area{border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;border-radius:8px;padding:7px 9px;box-sizing:border-box}
.dct-input{min-width:120px;flex:1 1 220px}
.dct-area{width:100%;min-height:70px;resize:vertical}
.dct-select{min-width:200px}
.dct-log{display:flex;flex-direction:column;gap:1px;max-height:380px;overflow:auto;font:11.5px/1.7 ui-monospace,Consolas,monospace}
.dct-logrow{display:flex;gap:8px;padding:2px 4px;border-radius:4px}
.dct-logtime{flex:0 0 auto;color:var(--dsw-alias-label-secondary);opacity:.8}
.dct-logkind{flex:0 0 46px;color:var(--dsw-alias-state-success-primary)}
.dct-logtext{flex:1 1 auto;word-break:break-word;white-space:pre-wrap}
.dct-toast{position:sticky;top:0;z-index:5;align-self:center;background:var(--dsw-alias-bg-overlay);border:1px solid var(--dsw-alias-border-l2);border-radius:10px;padding:7px 14px;font-size:12px;box-shadow:0 4px 16px rgba(0,0,0,.12)}
.dct-empty{padding:18px 4px;color:var(--dsw-alias-label-secondary);font-size:12.5px}
.dct-tag{display:inline-block;border:1px solid var(--dsw-alias-border-l1);border-radius:5px;padding:0 6px;font-size:11px;color:var(--dsw-alias-label-secondary);margin-right:4px}
.dct-ev{display:flex;gap:8px;font-size:12px;padding:4px 0;border-bottom:1px dashed var(--dsw-alias-border-l1)}
.dct-ev:last-child{border-bottom:0}
.dct-progress{height:6px;border-radius:3px;background:var(--dsw-alias-bg-layer-2);overflow:hidden;margin-top:6px}
.dct-progress > i{display:block;height:100%;background:var(--dsw-alias-brand-primary);border-radius:3px}
.dct-settings{display:flex;flex-direction:column;gap:14px;max-width:800px}
.dct-avgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:10px;margin-top:12px}
.dct-avitem{position:relative;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;padding:8px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;cursor:pointer;background:var(--dsw-alias-bg-layer-2);min-height:104px}
.dct-avitem.on{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 1px var(--dsw-alias-brand-primary)}
.dct-avitem img{max-width:86px;max-height:86px;object-fit:contain;display:block}
.dct-avname{font-size:11px;text-align:center;word-break:break-all;max-width:100%}
.dct-avdel{position:absolute;right:4px;top:2px;border:0;background:transparent;color:var(--dsw-alias-state-error-primary);font-size:16px;line-height:1;cursor:pointer;padding:2px 4px}
.dct-modal-mask{position:fixed;inset:0;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;z-index:9999;padding:20px}
.dct-modal{width:min(680px,100%);max-height:86vh;overflow:auto;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:12px;padding:18px;display:flex;flex-direction:column;gap:10px;box-shadow:0 18px 50px rgba(0,0,0,.5)}
@media (max-width:720px){.dct-page{padding:14px 12px 36px}}
`;

    function fmtTime(t) {
      try {
        const d = new Date(t);
        const p = (n) => String(n).padStart(2, '0');
        return p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
      } catch (e) { return ''; }
    }
    function shortId(s) {
      s = String(s || '');
      return s.length > 14 ? s.slice(0, 6) + '…' + s.slice(-6) : s;
    }

    function Icon(props) {
      const size = props && props.size ? props.size : 18;
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': true,
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' },
        h('rect', { x: 3, y: 6, width: 18, height: 13, rx: 4 }),
        h('path', { d: 'M8 2.8v3.2M16 2.8v3.2' }),
        h('circle', { cx: 8.6, cy: 12.2, r: 1.15, fill: 'currentColor', stroke: 'none' }),
        h('circle', { cx: 15.4, cy: 12.2, r: 1.15, fill: 'currentColor', stroke: 'none' }),
        h('path', { d: 'M9.2 15.8q2.8 1.8 5.6 0' }));
    }

    function Face(props) {
      const mood = props.mood || 'idle';
      const mouth = mood === 'happy' ? 'M22 40q14 12 28 0' : mood === 'sad' ? 'M22 44q14 -10 28 0' : 'M24 41h24';
      return h('svg', { className: 'dct-face', viewBox: '0 0 72 72' },
        h('rect', { x: 6, y: 10, width: 60, height: 48, rx: 16, fill: '#173a3c' }),
        h('circle', { cx: 26, cy: 32, r: 4.3, fill: '#8df0cc' }),
        h('circle', { cx: 46, cy: 32, r: 4.3, fill: '#8df0cc' }),
        h('path', { d: mouth, stroke: '#8df0cc', strokeWidth: 3, fill: 'none', strokeLinecap: 'round' }));
    }

    function Btn(props) {
      return h('button', {
        type: 'button', className: 'dct-btn' + (props.variant ? ' ' + props.variant : ''),
        disabled: props.disabled, onClick: props.onClick, title: props.title || undefined,
      }, props.children);
    }

    class PageBoundary extends React.Component {
      constructor(props) { super(props); this.state = { err: null }; }
      static getDerivedStateFromError(err) { return { err }; }
      componentDidCatch(err, info) { try { console.error('[companion-terminal] UI error', err, info); } catch (e) {} }
      render() {
        if (this.state.err) {
          return h('div', { className: 'dct-page' },
            h('style', null, CSS),
            h('div', { className: 'dct-card' },
              h('h2', null, '伴侣终端页面出错'),
              h('pre', { style: { whiteSpace: 'pre-wrap', fontSize: 12, margin: 0 } },
                String(this.state.err && (this.state.err.stack || this.state.err.message) || this.state.err).slice(0, 4000))));
        }
        return this.props.children;
      }
    }
    function SafePage(props) {
      return h(PageBoundary, null, h(CompanionPage, props));
    }

    function useApi() {
      const [data, setData] = useState(null);
      const [error, setError] = useState('');
      const load = useCallback(() => {
        return fetch(API + '/state', { cache: 'no-store' })
          .then((r) => r.json())
          .then((d) => { if (d && d.ok) { setData(d); setError(''); } else setError((d && d.message) || '状态读取失败'); })
          .catch((e) => setError(String((e && e.message) || e)));
      }, []);
      useEffect(() => {
        load();
        const t = setInterval(load, 2500);
        return () => clearInterval(t);
      }, [load]);
      const post = useCallback((path, body) => {
        return fetch(API + path, {
          method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body || {}),
        }).then((r) => r.json()).catch((e) => ({ ok: false, message: String((e && e.message) || e) }));
      }, []);
      return { data, error, load, post, setData };
    }

    function sessionRows(ssnap) {
      if (!ssnap || !ssnap.ids || !ssnap.byId) return [];
      const rows = [];
      for (const id of ssnap.ids) {
        const row = ssnap.byId[id];
        if (!row) continue;
        const title = row.displayTitle || row.title || String(id);
        rows.push({ id: String(id), title, running: row.running === true });
      }
      return rows;
    }

    function SessionSelect(props) {
      const rows = props.rows || [];
      return h('select', { className: 'dct-select', value: props.value || '',
        onChange: (e) => props.onChange(e.target.value) },
        h('option', { value: '' }, props.emptyLabel || '（未选择）'),
        rows.map((r) => h('option', { key: r.id, value: r.id },
          (r.running ? '● ' : '') + r.title + ' · ' + shortId(r.id))));
    }

    const EV_LABEL = {
      'turn/start': '轮次开始', 'turn/end': '轮次结束',
      'step/start': '步骤开始', 'step/end': '步骤结束',
      'assistant/message': '助手消息', 'user/message': '用户消息',
      'tool/call': '工具调用', 'tool/result': '工具结果',
      'session-log-deepseek/delivery-accepted': '消息已投递',
      'request/header': '请求头', 'request/context': '请求上下文',
    };
    function evLabel(t) {
      const k = String(t || '?');
      return EV_LABEL[k] || k.split('/').join(' / ');
    }

    /* 提示词自动补全：聊天输入框输入到提示词关键词时上方弹出建议，Tab 采用 */
    const AC_CSS = `
.dct-ac-panel{position:fixed;z-index:100000;box-sizing:border-box;border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-layer-1);box-shadow:0 16px 40px rgba(0,0,0,.45);padding:6px;color:var(--dsw-alias-label-primary);font-size:12px;line-height:1.45;max-height:300px;overflow:auto}
.dct-ac-head{padding:4px 8px;color:var(--dsw-alias-label-secondary);font-size:11px}
.dct-ac-item{display:flex;flex-direction:column;gap:2px;padding:6px 8px;border-radius:8px;cursor:pointer}
.dct-ac-item.on{background:var(--dsw-alias-bg-layer-2)}
.dct-ac-name{font-weight:600}
.dct-ac-meta{color:var(--dsw-alias-label-secondary);font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
`;

    function PromptAutocomplete() {
      useEffect(() => {
        let items = [];
        let categories = {};
        let matches = [];
        let idx = 0;
        let root = null;
        let boundRoot = null;
        const panel = document.createElement('div');
        panel.className = 'dct-ac-panel';
        panel.setAttribute('role', 'listbox');
        panel.style.display = 'none';
        const style = document.createElement('style');
        style.textContent = AC_CSS;
        document.head.appendChild(style);
        document.body.appendChild(panel);

        function catName(c) { return categories[c] || c || ''; }

        function loadImports() {
          try {
            const arr = JSON.parse(localStorage.getItem('petPromptImports') || '[]');
            if (Array.isArray(arr)) for (const x of arr) {
              if (x && x.name) items.push({ name: x.name, cat: 'my', text: String(x.text || ''), terms: [String(x.name).toLowerCase()] });
            }
          } catch (e) { /* ignore */ }
        }

        function loadLibrary() {
          fetch(API + '/library', { cache: 'no-store' }).then((r) => r.json()).then((d) => {
            if (!d || !d.ok) return;
            categories = {};
            for (const c of (d.categories || [])) categories[c.id] = c.name;
            const add = (name, cat, text, terms) => items.push({ name, cat, text: String(text || ''), terms: terms.filter(Boolean).map((x) => String(x).toLowerCase()) });
            for (const t of (d.tasks || [])) add(t.name, t.category || '', t.template, [t.name].concat(t.keywords || []));
            for (const x of (d.extras || [])) add(x.name, x.category || '', x.prompt, [x.name].concat(x.tags || []));
            loadImports();
          }).catch(() => {});
        }

        function hide() { matches = []; idx = 0; panel.style.display = 'none'; }

        function accept(i) {
          const m = matches[i];
          if (!m) return;
          const sel = window.getSelection();
          if (!sel || !sel.rangeCount) { hide(); return; }
          try {
            for (let k = 0; k < m.term.length; k++) sel.modify('move', 'backward', 'character');
            for (let k = 0; k < m.term.length; k++) sel.modify('extend', 'forward', 'character');
            const clipText = m.item.text;
            // 延迟一点，让 Lexical 先同步选区；再派发 paste，由编辑器自己的粘贴逻辑替换选中的词
            setTimeout(() => {
              try {
                const dt = new DataTransfer();
                dt.setData('text/plain', clipText);
                root.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
              } catch (e2) { /* ignore */ }
            }, 60);
          } catch (e) { /* ignore */ }
          hide();
        }

        function render() {
          if (!matches.length) { panel.style.display = 'none'; return; }
          panel.innerHTML = '';
          const head = document.createElement('div');
          head.className = 'dct-ac-head';
          head.textContent = '提示词补全 · ↑↓ 选择 · Tab 采用 · Esc 关闭';
          panel.appendChild(head);
          matches.forEach((m, i) => {
            const row = document.createElement('div');
            row.className = 'dct-ac-item' + (i === idx ? ' on' : '');
            row.setAttribute('role', 'option');
            const nm = document.createElement('div');
            nm.className = 'dct-ac-name';
            nm.textContent = m.item.name + (m.item.cat && m.item.cat !== 'my' && catName(m.item.cat) ? '  · ' + catName(m.item.cat) : '');
            const meta = document.createElement('div');
            meta.className = 'dct-ac-meta';
            meta.textContent = m.item.text.replace(/\s+/g, ' ').slice(0, 110);
            row.appendChild(nm); row.appendChild(meta);
            row.addEventListener('mousedown', (e) => { e.preventDefault(); accept(i); });
            panel.appendChild(row);
          });
          if (root && root.getBoundingClientRect) {
            const r = root.getBoundingClientRect();
            const width = Math.min(Math.max(r.width, 320), window.innerWidth - 24);
            panel.style.width = width + 'px';
            panel.style.left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8)) + 'px';
            panel.style.bottom = Math.max(8, window.innerHeight - r.top + 8) + 'px';
          }
          panel.style.display = 'block';
        }

        function findMatches() {
          const sel = window.getSelection();
          if (!sel || !sel.rangeCount) { hide(); return; }
          const range = sel.getRangeAt(0);
          if (!range.collapsed) { hide(); return; }
          let node = range.startContainer;
          if (node && node.nodeType === 3) node = node.parentElement;
          const r = node && node.closest ? node.closest('[data-composer-input]') : null;
          if (!r) { hide(); return; }
          root = r;
          if (r !== boundRoot) {
            try { if (boundRoot) boundRoot.removeEventListener('keydown', onKeyDown, true); } catch (e) {}
            boundRoot = r;
            try { r.addEventListener('keydown', onKeyDown, true); } catch (e) {}
          }
          const pre = document.createRange();
          pre.selectNodeContents(root);
          try { pre.setEnd(range.startContainer, range.startOffset); } catch (e) { hide(); return; }
          const before = pre.toString().slice(-60).toLowerCase();
          if (!before) { hide(); return; }
          const found = [];
          for (const item of items) {
            let hit = '';
            for (const term of item.terms) {
              if (term && before.endsWith(term) && term.length > hit.length) hit = term;
            }
            if (hit) found.push({ item, term: hit });
          }
          found.sort((a, b) => b.term.length - a.term.length || a.item.name.localeCompare(b.item.name));
          matches = found.slice(0, 6);
          idx = 0;
          if (!matches.length) hide(); else render();
        }

        function onInput() { setTimeout(findMatches, 0); }
        function onKeyDown(e) {
          if (!matches.length) return;
          if (e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey) {
            e.preventDefault(); e.stopPropagation();
            accept(idx);
            return;
          }
          if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); idx = (idx + 1) % matches.length; render(); return; }
          if (e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); idx = (idx - 1 + matches.length) % matches.length; render(); return; }
          if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); hide(); return; }
          if (e.key === 'Enter') hide();
        }
        function onSel() { if (matches.length) setTimeout(findMatches, 30); }
        function onMouseDown(e) { if (!panel.contains(e.target)) setTimeout(findMatches, 0); }

        loadLibrary();
        document.addEventListener('input', onInput, true);
        document.addEventListener('keydown', onKeyDown, true);
        window.addEventListener('keydown', onKeyDown, true);
        document.addEventListener('selectionchange', onSel);
        document.addEventListener('mousedown', onMouseDown, true);

        return () => {
          document.removeEventListener('input', onInput, true);
          document.removeEventListener('keydown', onKeyDown, true);
          window.removeEventListener('keydown', onKeyDown, true);
          document.removeEventListener('selectionchange', onSel);
          document.removeEventListener('mousedown', onMouseDown, true);
          try { if (boundRoot) boundRoot.removeEventListener('keydown', onKeyDown, true); } catch (e) {}
          try { panel.remove(); style.remove(); } catch (e) { /* ignore */ }
        };
      }, []);
      return null;
    }

    /* ------------------------------------------------------------------ */
    /* 主面板                                                              */
    /* ------------------------------------------------------------------ */
    function CompanionPage(props) {
      const { data, error, post, load } = useApi();
      const [tab, setTab] = useState('overview');
      const [toast, setToast] = useState('');
      const [busy, setBusy] = useState('');
      const [wSsid, setWSsid] = useState('');
      const [wPass, setWPass] = useState('');
      const [wHost, setWHost] = useState('');
      const [wTouched, setWTouched] = useState(false);
      const [monSid, setMonSid] = useState('');
      const [mon, setMon] = useState(null);
      const [monErr, setMonErr] = useState('');
      const [sayText, setSayText] = useState('你好，我是你的智能体伴侣。');
      const [line1, setLine1] = useState('你好呀');
      const [line2, setLine2] = useState('今天也要好好生活');
      const [voice, setVoice] = useState('');
      const [autoSpeak, setAutoSpeak] = useState(true);
      const [voiceTouched, setVoiceTouched] = useState(false);
      const [clName, setClName] = useState('');
      const [clText, setClText] = useState('');
      const [clBusy, setClBusy] = useState(false);
      const clFileRef = useRef(null);
      const [uid, setUid] = useState(() => { try { return localStorage.getItem('petUid') || 'default'; } catch (e) { return 'default'; } });
      const [uidInput, setUidInput] = useState('');
      const [persona, setPersona] = useState(null);
      const [personaErr, setPersonaErr] = useState('');
      const [pets, setPets] = useState([]);
      const [personaPrompt, setPersonaPrompt] = useState('');
      const [personaDraft, setPersonaDraft] = useState('');
      const [petNameDraft, setPetNameDraft] = useState('');
      const [personaModalOpen, setPersonaModalOpen] = useState(false);
      const [newPetName, setNewPetName] = useState('');
      const [newPetPrompt, setNewPetPrompt] = useState('');
      const [newPetOpen, setNewPetOpen] = useState(false);
      const [lib, setLib] = useState(null);
      const [libErr, setLibErr] = useState('');
      const [libQuery, setLibQuery] = useState('');
      const [libCat, setLibCat] = useState('all');
      const [libImported, setLibImported] = useState(() => { try { return JSON.parse(localStorage.getItem('petPromptImports') || '[]'); } catch (e) { return []; } });
      const [impOpen, setImpOpen] = useState(false);
      const [impName, setImpName] = useState('');
      const [impText, setImpText] = useState('');
      const [samples, setSamples] = useState(null);
      const [avUser, setAvUser] = useState(() => { try { return JSON.parse(localStorage.getItem('petAvatars') || '[]'); } catch (e) { return []; } });
      const [avHidden, setAvHidden] = useState(() => { try { return JSON.parse(localStorage.getItem('petHiddenAvatars') || '[]'); } catch (e) { return []; } });
      const [avSel, setAvSel] = useState(() => { try { return localStorage.getItem('petAvatarSel') || 'b:default'; } catch (e) { return 'b:default'; } });
      const avFileRef = useRef(null);

      const ssnap = (typeof props.useSessions === 'function') ? props.useSessions((s) => s) : null;
      const rows = useMemo(() => sessionRows(ssnap), [ssnap]);

      useEffect(() => { setUidInput(uid); }, [uid]);

      useEffect(() => {
        if (tab !== 'persona') return undefined;
        let live = true;
        fetch(API + '/persona?uid=' + encodeURIComponent(uid), { cache: 'no-store' })
          .then((r) => r.json())
          .then((d) => { if (!live) return; if (d && d.ok) { setPersona(d); setPersonaErr(''); setPersonaPrompt((d.card && d.card.persona_prompt) || ''); setPersonaDraft((d.card && d.card.persona_prompt) || ''); setPetNameDraft((d.card && d.card.pet_name) || ''); } else setPersonaErr((d && d.message) || '读取失败'); })
          .catch((e) => { if (live) setPersonaErr(String((e && e.message) || e)); });
        return () => { live = false; };
      }, [tab, uid]);
      useEffect(() => {
        if (tab !== 'persona' || personaModalOpen) return undefined;
        const t = setInterval(() => {
          fetch(API + '/persona?uid=' + encodeURIComponent(uid), { cache: 'no-store' })
            .then((r) => r.json())
            .then((d) => {
              if (d && d.ok) {
                setPersona(d);
                setPersonaPrompt((d.card && d.card.persona_prompt) || '');
                setPersonaDraft((d.card && d.card.persona_prompt) || '');
                setPetNameDraft((d.card && d.card.pet_name) || '');
              }
            }).catch(() => {});
          fetch(API + '/pets', { cache: 'no-store' }).then((r) => r.json())
            .then((d) => { if (d && d.ok) setPets(d.pets || []); }).catch(() => {});
        }, 3000);
        return () => clearInterval(t);
      }, [tab, uid, personaModalOpen]);

      useEffect(() => {
        if (tab !== 'persona') return undefined;
        let live = true;
        fetch(API + '/pets', { cache: 'no-store' }).then((r) => r.json())
          .then((d) => { if (live && d && d.ok) setPets(d.pets || []); }).catch(() => {});
        return () => { live = false; };
      }, [tab, uid]);

      useEffect(() => {
        if (tab !== 'library' || lib) return undefined;
        fetch(API + '/library', { cache: 'no-store' })
          .then((r) => r.json())
          .then((d) => { if (d && d.ok) { setLib(d); setLibErr(''); } else setLibErr((d && d.message) || '读取失败'); })
          .catch((e) => setLibErr(String((e && e.message) || e)));
        return undefined;
      }, [tab, lib]);

      useEffect(() => {
        if (samples) return undefined;
        fetch(API + '/samples.json', { cache: 'no-store' })
          .then((r) => r.json())
          .then((d) => { if (d && d.ok) setSamples((d.items || []).map((a) => Object.assign({}, a, { builtin: true }))); })
          .catch(() => {});
        return undefined;
      }, [samples]);

      const copyText = async (txt) => {
        try { await navigator.clipboard.writeText(String(txt || '')); setToast('已复制到剪贴板'); }
        catch (e) { setToast('复制失败：' + ((e && e.message) || e)); }
      };
      const refreshPets = async () => {
        try { const r = await fetch(API + '/pets', { cache: 'no-store' }).then((x) => x.json()); if (r && r.ok) setPets(r.pets || []); } catch (e) {}
      };
      const switchPet = async (target) => {
        const v = String(target || uidInput || '').trim();
        if (!v) { setToast('请先选择或输入一只桌宠'); return; }
        try { localStorage.setItem('petUid', v); } catch (e) {}
        setUid(v); setUidInput(v);
        const r = await post('/config', { uid: v });
        setToast((r && r.ok) ? ('已切换到桌宠：' + v) : ((r && r.message) || '切换失败'));
      };
      const createPet = async () => {
        const name = newPetName.trim();
        if (!name) { setToast('请先给新桌宠起个名字'); return; }
        const r = await post('/pets/create', { name, persona_prompt: newPetPrompt.trim() });
        if (r && r.ok) {
          try { localStorage.setItem('petUid', r.uid); } catch (e) {}
          setUid(r.uid); setUidInput(r.uid);
          setPersona({ ok: true, card: r.card, text: r.text });
          setPersonaPrompt((r.card && r.card.persona_prompt) || '');
          setNewPetName(''); setNewPetPrompt(''); setNewPetOpen(false);
          setToast('已创建桌宠「' + name + '」并切换');
          load(); refreshPets();
        } else setToast((r && r.message) || '创建失败');
      };
      const savePersonaPrompt = async () => {
        const nm = petNameDraft.trim();
        if (!nm) { setToast('桌宠名字不能为空'); return; }
        const r = await post('/persona/set', { uid, pet_name: nm, persona_prompt: personaDraft });
        if (r && r.ok) {
          setPersona({ ok: true, card: r.card, text: r.text });
          setPersonaPrompt(personaDraft);
          setPetNameDraft((r.card && r.card.pet_name) || nm);
          setPersonaModalOpen(false);
          setToast('桌宠名字和人格设定已保存');
          refreshPets();
        } else setToast((r && r.message) || '保存失败');
      };
      const deletePet = async (p) => {
        const nm = p.pet_name || p.uid;
        if (typeof window !== 'undefined' && !window.confirm('确定删除桌宠「' + nm + '」？它的记忆和人格设定会一起删掉。')) return;
        const r = await post('/pets/delete', { uid: p.uid });
        if (r && r.ok) {
          setToast('已删除桌宠：' + nm);
          if (r.uid) {
            try { localStorage.setItem('petUid', r.uid); } catch (e) {}
            setUid(r.uid); setUidInput(r.uid);
          }
          load(); refreshPets();
        } else setToast((r && r.message) || '删除失败');
      };
      const clearPersona = async () => {
        const r = await post('/persona/clear', { uid });
        if (r && r.ok) { setPersona({ ok: true, card: r.card, text: r.text }); setToast('已清空当前用户记忆'); }
        else setToast((r && r.message) || '清空失败');
      };
      const saveImported = (list) => {
        setLibImported(list);
        try { localStorage.setItem('petPromptImports', JSON.stringify(list)); } catch (e) {}
      };
      const addImport = () => {
        const name = impName.trim(); const text = impText.trim();
        if (!name || !text) { setToast('请填写标题和内容'); return; }
        saveImported([{ id: 'imp:' + Date.now().toString(36), name, text }].concat(libImported));
        setImpName(''); setImpText(''); setImpOpen(false); setToast('已导入提示词');
      };
      const allAvatars = (samples || []).concat(avUser);
      const visibleAvatars = allAvatars.filter((a) => a.id === 'b:default' || !avHidden.includes(a.id));
      const curAvatar = visibleAvatars.find((a) => a.id === avSel) || visibleAvatars[0] || null;
      const avatarSrc = (a) => !a || !a.url ? null : ((a.url.indexOf('data:') === 0 || a.url.indexOf('http') === 0) ? a.url : (API + '/samples/' + a.url.replace(/^samples\//, '')));
      const selectAvatar = (a) => {
        if (!a) return;
        setAvSel(a.id);
        try { localStorage.setItem('petAvatarSel', a.id); } catch (e) {}
        post('/device-exec', { action: 'avatar.set', args: { url: a.url || '', name: a.name || '', mode: a.mode || 'raw' } });
        setToast('切换形象：' + a.name);
      };
      const removeAvatar = (id) => {
        const item = visibleAvatars.find((x) => x.id === id);
        if (!item || id === 'b:default') return;
        const nextHidden = item.builtin ? avHidden.concat([id]) : avHidden;
        const nextUser = item.builtin ? avUser : avUser.filter((x) => x.id !== id);
        if (item.builtin) { setAvHidden(nextHidden); try { localStorage.setItem('petHiddenAvatars', JSON.stringify(nextHidden)); } catch (e) {} }
        else { setAvUser(nextUser); try { localStorage.setItem('petAvatars', JSON.stringify(nextUser)); } catch (e) {} }
        if (avSel === id) {
          const remain = (samples || []).filter((a) => !nextHidden.includes(a.id)).concat(nextUser);
          if (remain.length) selectAvatar(remain[0]);
        }
        setToast((item.builtin ? '已隐藏形象：' : '已删除形象：') + item.name);
      };
      const restoreHidden = () => {
        if (!avHidden.length) { setToast('没有已隐藏的内置形象'); return; }
        setAvHidden([]);
        try { localStorage.setItem('petHiddenAvatars', '[]'); } catch (e) {}
        setToast('已恢复内置形象');
      };
      const onUploadAvatar = (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        if (f.type !== 'image/png') { setToast('形象上传只支持 PNG 格式'); e.target.value = ''; return; }
        const reader = new FileReader();
        reader.onload = () => {
          const url = String(reader.result || '');
          if (!url) return;
          if (avUser.some((x) => x.url === url)) { setToast('这张图已经在形象库里'); return; }
          const item = { id: 'u:' + Date.now().toString(36), name: f.name.replace(/\.[^.]+$/, ''), url, mode: 'raw', builtin: false };
          const next = [item].concat(avUser).slice(0, 12);
          setAvUser(next);
          try { localStorage.setItem('petAvatars', JSON.stringify(next)); } catch (err) { setToast('形象库存不下（浏览器空间满）'); setAvUser(avUser); return; }
          selectAvatar(item);
        };
        reader.readAsDataURL(f);
        e.target.value = '';
      };

      useEffect(() => { if (!toast) return undefined; const t = setTimeout(() => setToast(''), 3200); return () => clearTimeout(t); }, [toast]);

      useEffect(() => {
        if (data && !monSid) {
          const target = (data.state && data.state.targetSession) || '';
          const pick = target || (rows.find((r) => r.running) || rows[0] || {}).id || '';
          if (pick) setMonSid(pick);
        }
      }, [data, rows, monSid]);
      useEffect(() => {
        if (data && !voiceTouched) {
          setVoice((data.state && data.state.voice) || 'zh-CN-XiaoxiaoNeural');
          setAutoSpeak(!data.state || data.state.autoSpeak !== false);
        }
      }, [data, voiceTouched]);

      useEffect(() => {
        if (!monSid) { setMon(null); setMonErr(''); return undefined; }
        let live = true;
        const pull = () => fetch(API + '/session?sessionId=' + encodeURIComponent(monSid), { cache: 'no-store' })
          .then((r) => r.json()).then((d) => { if (live) { setMon(d); setMonErr(''); } })
          .catch((e) => { if (live) setMonErr(String((e && e.message) || e)); });
        pull();
        const t = setInterval(pull, 2500);
        return () => { live = false; clearInterval(t); };
      }, [monSid]);

      useEffect(() => {
        if (!data || wTouched) return;
        if (!wSsid && data.device && data.device.wifi && data.device.wifi.ssid) setWSsid(data.device.wifi.ssid);
        if (!wHost) {
          const addrs = (data.pc && data.pc.addresses) || [];
          const pick = addrs.find((a) => /WLAN|Wi-Fi|WiFi/i.test(a.iface || '')) || addrs.find((a) => a.address.indexOf('192.168.') === 0) || addrs.find((a) => a.address.indexOf('10.') === 0) || addrs.find((a) => a.address.indexOf('172.') === 0) || addrs[0];
          if (pick) setWHost(pick.address);
        }
      }, [data, wTouched, wSsid, wHost]);

      const createClone = async () => {
        const f = clFileRef.current && clFileRef.current.files && clFileRef.current.files[0];
        if (!f) { setToast('请先选择一段参考音频'); return; }
        if (!clName.trim() || !clText.trim()) { setToast('请填写声音名称和参考音频里说的准确文字'); return; }
        if (f.size > 20 * 1024 * 1024) { setToast('音频文件太大，请控制在 15MB 内'); return; }
        setClBusy(true);
        let dataUrl = '';
        try {
          dataUrl = await new Promise((resolve, reject) => {
            const rd = new FileReader();
            rd.onload = () => resolve(String(rd.result || ''));
            rd.onerror = () => reject(rd.error || new Error('读取文件失败'));
            rd.readAsDataURL(f);
          });
        } catch (e) { setClBusy(false); setToast('读取音频失败：' + String((e && e.message) || e)); return; }
        const r = await post('/voices', { name: clName.trim(), text: clText.trim(), audioData: dataUrl });
        setClBusy(false);
        if (r && r.ok) {
          setToast('已添加自定义声音：' + clName.trim());
          setClName(''); setClText('');
          if (clFileRef.current) clFileRef.current.value = '';
          load();
        } else setToast((r && r.message) || '添加声音失败');
      };

      const act = useCallback(async (path, body, okMsg) => {
        setBusy(path);
        const r = await post(path, body);
        setBusy('');
        if (r && r.ok) { setToast(okMsg || '完成'); load(); }
        else setToast((r && (r.message || r.detail || r.error)) || '操作失败');
        return r;
      }, [post, load]);

      if (!data) {
        return h('div', { className: 'dct-page' }, h('style', null, CSS),
          h('div', { className: 'dct-empty' }, error ? ('读取失败：' + error) : '加载伴侣终端…'));
      }

      const dev = data.device || {};
      const st = data.state || {};
      const online = !!dev.connected;
      const targetRow = rows.find((r) => r.id === st.targetSession);
      const tabs = [
        ['overview', '概览'], ['monitor', '运行监控'], ['voice', '声音'],
        ['persona', '人格'], ['library', '提示词库'], ['avatar', '形象库'],
        ['wifi', 'WiFi'], ['log', '日志'], ['control', '演示控制'],
      ];

      /* -------- 概览 -------- */
      const overview = [
        h('div', { className: 'dct-card' },
          h('h2', null, '设备预览'),
          h('div', { className: 'dct-screen' },
            avatarSrc(curAvatar) ? h('img', { src: avatarSrc(curAvatar), alt: (curAvatar && curAvatar.name) || 'avatar', style: { maxWidth: '96px', maxHeight: '96px', objectFit: 'contain' } }) : h(Face, { mood: online ? ((data.last && data.last.expression) || 'idle') : 'sad' }),
            h('div', { className: 'dct-line1' }, (data.last && (data.last.reply || data.last.line1 || data.last.speak)) || (online ? '等待唤醒…' : '设备离线')),
            h('div', { className: 'dct-line2' }, online ? (dev.dev + ' · 固件 ' + (dev.fw || '—')) : '请在「插件」页面 → 伴侣终端详情里配置连接和特殊会话')),
          h('p', { className: 'dct-note' }, '这是真实 ESP32 的状态预览。屏幕当前内容由 companion 工具与语音链路写入。')),
        h('div', { className: 'dct-card' },
          h('h2', null, '链路概览'),
          h('div', { className: 'dct-grid' },
            [['ESP32', online ? (dev.dev + ' · 已连接') : '离线'],
            ['WiFi', dev.wifi ? (dev.wifi.ssid + ' · ' + dev.wifi.ip + ' · RSSI ' + dev.wifi.rssi) : '—'],
             ['绑定会话', targetRow ? targetRow.title : (st.targetSession ? shortId(st.targetSession) : '未设置')],
             ['最近识别', (data.last && data.last.asr) || '—'],
             ['最近播报', (data.last && data.last.speak) || '—'],
             ['设备抓包', 'ws :' + (data.ws && data.ws.port || st.port)],
             ['工具', 'companion_say / show / emotion / sound / status']].map((kv) =>
              h('div', { key: kv[0] },
                h('div', { className: 'dct-k' }, kv[0]),
                h('div', { className: 'dct-v' }, String(kv[1]))))),
          h('p', { className: 'dct-note' }, '流程：ESP32 麦克风录音 → DSH 插件转写 → steer 绑定的特殊会话 → 会话用 companion_say 回话 → ESP32 显示 + 喇叭。当前唤醒词：' + (st.wakeWord || '（无）'))),
        h('div', { className: 'dct-card' },
          h('div', { className: 'dct-row' },
            h('h2', { style: { margin: 0, flex: '1 1 auto' } }, '设备服务'),
            h('span', { className: 'dct-note', style: { margin: 0 } },
              data.ws && data.ws.listening ? ('WebSocket 监听中 · :' + data.ws.port) : 'WebSocket 未监听'),
            h(Btn, { onClick: load }, '刷新')))];
      if (error) overview.splice(1, 0, h('div', { className: 'dct-card' }, '状态读取失败：' + error));

      /* -------- 运行监控：选中会话的监控 -------- */
      const monitor = [
        h('div', { className: 'dct-card' },
          h('h2', null, '运行监控'),
          h('div', { className: 'dct-row' },
            h('span', { className: 'dct-note', style: { margin: 0 } }, '选择要监控的会话（默认是绑定的特殊会话）：'),
            h(SessionSelect, { rows, value: monSid, onChange: setMonSid, emptyLabel: '（选择一个会话）' }),
            h(Btn, { onClick: () => {
              fetch(API + '/session?sessionId=' + encodeURIComponent(monSid), { cache: 'no-store' })
                .then((r) => r.json()).then(setMon).catch(() => {});
            } }, '刷新')),
          h('p', { className: 'dct-note' }, '数据来自 DSH 当前会话的实时状态（会话树 / token 压力 / 最近事件），对应已安装挂件里的用量监控。')),
        monErr ? h('div', { className: 'dct-card dct-empty' }, '监控读取失败：' + monErr) : null,
        mon ? h('div', { className: 'dct-card' },
          h('div', { className: 'dct-grid' },
            [['会话标题', mon.title || (rows.find((r) => r.id === monSid) || {}).title || (mon.sessionId && shortId(mon.sessionId)) || '—'],
             ['会话 ID', mon.sessionId || '—'],
             ['状态', mon.running ? '运行中' : (mon.live ? '待命' : (mon.found ? '已加载' : '未加载'))],
             ['agent 状态', mon.agentStatus || '—'],
             ['事件数', String(mon.events || 0)],
             ['上下文', mon.context ? String(mon.context.pressureTokens || 0) + ' / ' + String(mon.context.contextWindow || '?') + ' tokens' : '—']].map((kv) =>
              h('div', { key: kv[0] },
                h('div', { className: 'dct-k' }, kv[0]),
                h('div', { className: 'dct-v' }, kv[1]))))) :
          h('div', { className: 'dct-card dct-empty' }, monErr ? '读取失败，保留上次数据。' : '未选择会话，或所选会话尚未加载进 DSH。'),
        mon && mon.context && mon.context.contextWindow ? h('div', { className: 'dct-card' },
          h('h3', null, '上下文占用'),
          h('div', { className: 'dct-v' }, Math.round((mon.context.pressureTokens || 0) / mon.context.contextWindow * 100) + '%'),
          h('div', { className: 'dct-progress' }, h('i', { style: { width: Math.min(100, Math.round((mon.context.pressureTokens || 0) / mon.context.contextWindow * 100)) + '%' } }))) : null,
        h('div', { className: 'dct-card' },
          h('h2', null, '最近事件'),
          mon && mon.lastEvents && mon.lastEvents.length
            ? h('div', null, mon.lastEvents.map((ev, i) =>
              h('div', { key: i, className: 'dct-ev' },
                h('span', { className: 'dct-tag' }, evLabel(ev.type)),
                h('span', { className: 'dct-note', style: { margin: 0 } }, ev.seq !== null ? '#' + ev.seq : ''),
                h('span', { className: 'dct-spacer' }),
                h('span', { className: 'dct-note', style: { margin: 0 } }, ev.ts ? fmtTime(ev.ts) : ''))))
            : h('div', { className: 'dct-empty' }, '还没有事件。'))];

      /* -------- 声音 -------- */
      const VOICES = [
        ['zh-CN-XiaoxiaoNeural', '晓晓 · 女声（默认）'],
        ['zh-CN-XiaoyiNeural', '晓伊 · 女声'],
        ['zh-CN-YunxiNeural', '云希 · 男声'],
        ['zh-CN-YunyangNeural', '云扬 · 男声（播报）'],
      ];
      const voiceOptions = VOICES.map((x) => x).concat((data.customVoices || []).map((v) => ['clone:' + v.id, '自定义 · ' + v.name]));
      const speechCard = h('div', { className: 'dct-card' },
        h('h2', null, '语音识别 · DSH 语音输入'),
        h('p', { className: 'dct-note', style: { marginTop: 0 } },
          'ESP32 的录音会以 16 kHz WAV 交给 DSH 的 speechToText（与 @deepseek-ai/dsh-experimental-voice-input-bundle 共用 provider 选择和准备流程）。'),
        data.speech
          ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: 4 } },
            h('div', { className: 'dct-note' },
              '当前选择：' + ((data.speech.selection && data.speech.selection.providerId) || 'auto')),
            (data.speech.providers || []).map((p) => h('div', { key: p.id, className: 'dct-row' },
              h('span', { className: 'dct-tag' }, p.location || ''),
              h('span', null, p.name || p.id),
              h('span', { className: 'dct-note', style: { margin: 0 } }, '· ' + (p.preparation || '?')))))
          : h('p', { className: 'dct-note' }, '未检测到 speechToText 服务（voice-input-bundle 未启用？）'));

      const voiceTab = [
        h('div', { className: 'dct-card' },
          h('h2', null, '声音'),
          h('p', { className: 'dct-note', style: { marginTop: 0 } }, '这里设置 ESP32 喇叭语音播报用的 edge-tts 音色和自动朗读。'),
          h('div', { className: 'dct-row' },
            h('span', null, '音色'),
            h('select', { className: 'dct-select', value: voice || 'zh-CN-XiaoxiaoNeural',
              onChange: (e) => { setVoice(e.target.value); setVoiceTouched(true); } },
              voiceOptions.map(([id, label]) => h('option', { key: id, value: id }, id + ' · ' + label)))),
          h('p', { className: 'dct-note', style: { marginTop: 0 } }, '切换音色后直接点「试听」就会用当前选中的音色（无需先保存）；点「保存」后，后续所有播报和唤醒回复都会使用这个音色。'),
          h('div', { className: 'dct-row', style: { marginTop: 10 } },
            h('span', null, '自动播报'),
            h('input', { type: 'checkbox', checked: !!autoSpeak,
              onChange: (e) => { setAutoSpeak(e.target.checked); setVoiceTouched(true); } }),
            h('span', { className: 'dct-note', style: { margin: 0 } }, '会话调用 companion_say 时默认朗读')),
          h('div', { className: 'dct-row', style: { marginTop: 10 } },
            h(Btn, { variant: 'primary', disabled: busy === '/config', onClick: async () => {
              await act('/config', { voice, autoSpeak }, '声音设置已保存');
              setVoiceTouched(false);
            } }, busy === '/config' ? '保存中…' : '保存'),
            h(Btn, { disabled: busy === '/say', onClick: () => act('/say', { text: '声音测试，一二三四五。', voice }, '已发送试听：' + (voice || '')) }, busy === '/say' ? '合成中…' : '试听'))),
        h('div', { className: 'dct-card' },
          h('h2', null, '自定义声音（声音克隆）'),
          h('p', { className: 'dct-note', style: { marginTop: 0 } }, '只需上传 1 段参考音频 + 这一段里说的准确文字。建议 6~15 秒（10 秒左右最稳）、单人、无背景音乐/噪声的清晰朗读；不需要传好几段素材——这是零样本克隆，一段就够了。'),
          h('div', { className: 'dct-row' },
            h('input', { className: 'dct-input', value: clName, placeholder: '声音名称，例如 我的声音', onChange: (e) => setClName(e.target.value) }),
            h('input', { ref: clFileRef, type: 'file', accept: 'audio/*,.wav,.mp3,.m4a,.ogg', style: { maxWidth: 280 },
              onChange: (e) => { const f = e.target.files && e.target.files[0]; if (f) setClName((prev) => prev || f.name.replace(/\.[^.]+$/, '')); } })),
          h('div', { className: 'dct-row' },
            h('input', { className: 'dct-input', value: clText, placeholder: '参考音频里念的准确文字（原话）', onChange: (e) => setClText(e.target.value) }),
            h(Btn, { variant: 'primary', disabled: clBusy || !data.cloneReady, onClick: createClone }, clBusy ? '上传处理中…' : '上传并创建声音')),
          !data.cloneReady ? h('p', { className: 'dct-note' }, '克隆模型未就绪（模型目录缺失）。') : null,
          (data.customVoices || []).length
            ? h('div', null, (data.customVoices || []).map((v) => h('div', { key: v.id, className: 'dct-row', style: { justifyContent: 'space-between', padding: '5px 0', borderBottom: '1px dashed var(--dsw-alias-border-l1)' } },
                h('span', null, v.name + (voice === 'clone:' + v.id ? ' · 当前' : '')),
                h('span', { className: 'dct-row' },
                  h(Btn, { onClick: () => act('/config', { voice: 'clone:' + v.id }, '已切换到自定义声音：' + v.name) }, '使用'),
                  h(Btn, { onClick: async () => {
                    const r = await post('/voices/delete', { id: v.id });
                    if (r && r.ok) { setToast('已删除：' + v.name); load(); } else setToast('删除失败');
                  } }, '删除')))))
            : h('div', { className: 'dct-empty' }, '还没有自定义声音。上传一段音频就能创建。')),
        speechCard ];

      /* -------- 日志 -------- */
      const logTab = [h('div', { className: 'dct-card' },
        h('div', { className: 'dct-row' },
          h('h2', { style: { margin: 0, flex: '1 1 auto' } }, '日志'),
          h(Btn, { onClick: load }, '刷新')),
        h('p', { className: 'dct-note' }, '设备事件、语音识别、播报与系统记录（最近 160 条）。'),
        h('div', { className: 'dct-log' },
          (data.logs || []).slice().reverse().map((l, i) =>
            h('div', { key: i, className: 'dct-logrow' },
              h('span', { className: 'dct-logtime' }, fmtTime(l.t)),
              h('span', { className: 'dct-logkind' }, '[' + l.kind + ']'),
              h('span', { className: 'dct-logtext' }, l.text)))))];

      /* -------- 演示控制 -------- */
      const controlTab = [
        h('div', { className: 'dct-card' },
          h('h2', null, '演示控制'),
          h('h3', null, '提示音'),
          h('div', { className: 'dct-row' },
            ['notify', 'done', 'fail', 'click'].map((n) =>
              h(Btn, { key: n, disabled: busy === '/device-exec', onClick: () => act('/device-exec', { action: 'sound.play', args: { name: n } }, '已播放提示音：' + n) }, n))),
          h('h3', { style: { marginTop: 12 } }, '表情'),
          h('div', { className: 'dct-row' },
            ['idle', 'thinking', 'working', 'waiting', 'happy', 'sad', 'alert', 'sleep', 'listening', 'speaking'].map((n) =>
              h(Btn, { key: n, onClick: () => act('/device-exec', { action: 'expression.set', args: { name: n } }, '已切表情：' + n) }, n)))),
        h('div', { className: 'dct-card' },
          h('h2', null, '屏幕文字'),
          h('div', { className: 'dct-row' },
            h('input', { className: 'dct-input', value: line1, onChange: (e) => setLine1(e.target.value), placeholder: 'line1' }),
            h('input', { className: 'dct-input', value: line2, onChange: (e) => setLine2(e.target.value), placeholder: 'line2（可选）' })),
          h('div', { className: 'dct-row', style: { marginTop: 8 } },
            h(Btn, { onClick: () => act('/device-exec', { action: 'text.show', args: { line1, line2 } }, '已显示文字') }, '显示'))),
        h('div', { className: 'dct-card' },
          h('h2', null, '让喇叭说话（测试）'),
          h('textarea', { className: 'dct-area', value: sayText, onChange: (e) => setSayText(e.target.value) }),
          h('div', { className: 'dct-row', style: { marginTop: 8 } },
            h('input', { className: 'dct-input', value: sayText, onChange: (e) => setSayText(e.target.value), placeholder: '要说的话' }),
            h(Btn, { variant: 'primary', disabled: busy === '/say', onClick: () => act('/say', { text: sayText }, '已向 ESP32 发送播报') }, busy === '/say' ? '发送中…' : '显示并朗读'))),
        h('div', { className: 'dct-card' },
          h('h2', null, '模拟 ESP32 语音唤醒'),
          h('p', { className: 'dct-note', style: { marginTop: 0 } }, '不经过麦克风，直接给特殊会话投递一段“识别文本”，验证 agents.steer 唤醒链路。'),
          h('div', { className: 'dct-row' },
            h(Btn, { onClick: () => act('/transcript', { text: '你好，你们现在在做什么？' }, '已投递语音文本，等待会话用 companion_say 回复') }, '投递测试语音'))) ];

      const PERSONA_TONE = { neutral: '中性', playful: '活泼', polite: '客气' };
      const PERSONA_HOUR = { morning: '上午', afternoon: '下午', evening: '傍晚', night: '深夜' };
      const petManagerCard = h('div', { className: 'dct-card' },
        h('h2', null, '我的桌宠'),
        h('p', { className: 'dct-note', style: { marginTop: 0 } }, '每只桌宠有独立的记忆与人格设定。点「切换」把它设为当前对话的桌宠；创建新桌宠会立即切换过去。'),
        (pets || []).length
          ? h('div', null, (pets || []).map((p) => h('div', { key: p.uid, className: 'dct-row', style: { justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px dashed var(--dsw-alias-border-l1)' } },
              h('span', null, (p.pet_name || '（未命名）') + (p.uid === uid ? ' · 当前' : '') + ' · ' + p.uid + ' · ' + (p.calls || 0) + ' 次'),
              h('span', { className: 'dct-row' },
                p.uid === uid ? null : h(Btn, { onClick: () => switchPet(p.uid) }, '切换'),
                h(Btn, { onClick: () => deletePet(p) }, '删除')))))
          : h('div', { className: 'dct-empty' }, '还没有桌宠记录。点下面「创建新桌宠」。'),
        h('div', { className: 'dct-row', style: { marginTop: 8 } },
          h(Btn, { variant: 'primary', onClick: () => setNewPetOpen(!newPetOpen) }, newPetOpen ? '收起创建表单' : '＋ 创建新桌宠')),
        newPetOpen ? h('div', null,
          h('div', { className: 'dct-row' },
            h('input', { className: 'dct-input', value: newPetName, placeholder: '新桌宠的名字，例如 小黑', onChange: (e) => setNewPetName(e.target.value) }),
            h('input', { className: 'dct-input', value: newPetPrompt, placeholder: '可选：一句话人格设定，例如 傲娇、说话简短', onChange: (e) => setNewPetPrompt(e.target.value) })),
          h('div', { className: 'dct-row', style: { marginTop: 6 } },
            h(Btn, { variant: 'primary', onClick: createPet }, '创建并切换'),
            h(Btn, { onClick: () => setNewPetOpen(false) }, '取消'))) : null,
        h('div', { className: 'dct-row', style: { marginTop: 10 } },
          h('input', { className: 'dct-input', value: uidInput, placeholder: '已有桌宠 ID（如 default）', onChange: (e) => setUidInput(e.target.value) }),
          h(Btn, { onClick: () => switchPet() }, '按 ID 切换')));

      const personaModal = personaModalOpen
        ? h('div', { className: 'dct-modal-mask', onClick: (e) => { if (e.target === e.currentTarget) setPersonaModalOpen(false); } },
            h('div', { className: 'dct-modal' },
              h('h2', { style: { margin: 0 } }, '编辑人格设定'),
              h('p', { className: 'dct-note', style: { margin: 0 } }, '这里可以改桌宠的名字，以及写给模型看的身份、性格、说话风格。保存后名字会同步到桌宠列表，设定会随每条语音消息注入。'),
              h('label', { className: 'dct-note', style: { margin: 0 } }, '桌宠名字'),
              h('input', { className: 'dct-input', value: petNameDraft, maxLength: 20, placeholder: '例如：小助手', onChange: (e) => setPetNameDraft(e.target.value), style: { height: 36, flex: '0 0 auto', width: '100%' } }),
              h('label', { className: 'dct-note', style: { margin: 0 } }, '人格设定（可留空）'),
              h('textarea', { className: 'dct-area', autoFocus: true, value: personaDraft, placeholder: '例如：你叫塔菲，是主播的桌面宠物。性格活泼又有点嘴硬，说话简短，喜欢用「喵」结尾。不要自称 AI。', onChange: (e) => setPersonaDraft(e.target.value), style: { minHeight: 200, width: '100%', resize: 'vertical' } }),
              h('div', { className: 'dct-row', style: { justifyContent: 'flex-end' } },
                h(Btn, { onClick: () => setPersonaModalOpen(false) }, '取消'),
                h(Btn, { variant: 'primary', onClick: savePersonaPrompt }, '保存人格设定'))))
        : null;

      const personaTab = [
        petManagerCard,
        h('div', { className: 'dct-card' },
          h('div', { className: 'dct-row', style: { justifyContent: 'space-between' } },
            h('h2', null, '桌宠画像 ', persona ? h('span', { className: 'dct-note', style: { fontWeight: 400 } }, ((persona.card.pet_name || '未命名') + ' · ' + (persona.card.uid || uid))) : null),
            h(Btn, { onClick: () => { setPersonaDraft(personaPrompt); setPetNameDraft((persona && persona.card && persona.card.pet_name) || ''); setPersonaModalOpen(true); } }, '改名 / 人格设定')),
          !persona
            ? h('div', { className: 'dct-empty' }, personaErr ? ('读取失败：' + personaErr) : '加载中…')
            : (() => {
              const c = persona.card || {};
              const hb = c.hours || {};
              const topHour = Object.keys(hb).sort((a, b) => hb[b] - hb[a])[0];
              const card = h('div', null,
                [['桌宠名字', c.pet_name || '（还没起名字）'], ['它对你的称呼', c.nickname || '—'],
                 ['语气（自动推断）', PERSONA_TONE[c.tone] || c.tone || '中性'],
                 ['常聊的话题', (c.interests || []).join('、') || '—'],
                 ['活跃时段', (topHour && hb[topHour]) ? (PERSONA_HOUR[topHour] || topHour) : '—'],
                 ['对话次数', String(c.calls || 0)],
                 ['亲密度', (c.intimacy || 0) + ' / 100']].map((kv) =>
                  h('div', { key: kv[0], className: 'dct-row', style: { justifyContent: 'space-between', padding: '5px 0', borderBottom: '1px dashed var(--dsw-alias-border-l1)' } },
                    h('span', { className: 'dct-note', style: { margin: 0 } }, kv[0]),
                    h('b', { style: { fontWeight: 600 } }, kv[1]))),
                h('div', { className: 'dct-progress', style: { marginTop: 8 } }, h('i', { style: { width: Math.min(100, c.intimacy || 0) + '%' } })),
                h('h3', { style: { marginTop: 14 } }, '最近聊过 ' + (c.history_len || 0) + ' 条'),
                (c.history || []).length
                  ? h('div', null, c.history.map((x, i) => h('div', { key: i, className: 'dct-ev' },
                    h('span', { className: 'dct-tag' }, x.role === 'user' ? '你' : '它'),
                    h('span', { style: { fontSize: 12, whiteSpace: 'pre-wrap', wordBreak: 'break-word' } }, String(x.text || '')))))
                  : h('div', { className: 'dct-empty' }, '还没聊过。'),
                h('h3', { style: { marginTop: 14 } }, '记住的事'),
                (c.notes || []).length
                  ? h('div', null, (c.notes || []).map((n, i) => h('div', { key: i, className: 'dct-note' }, '· ' + n)))
                  : h('div', { className: 'dct-note' }, '还没有记住什么。多聊几句，它会自己抓重点。'),
                h('div', { className: 'dct-row', style: { marginTop: 14 } },
                                                      h(Btn, { onClick: clearPersona }, '清空这只桌宠的记忆')),
                h('p', { className: 'dct-note' }, '每只桌宠的画像独立存盘（memory/<uid>.json）。自动画像只是启发式统计，仅供参考。'));
              return card;
            })()),
        personaModal,
      ];

      const libTab = [];
      if (!lib) {
        libTab.push(h('div', { className: 'dct-card dct-empty' }, libErr ? ('读取失败：' + libErr) : '加载提示词库…'));
      } else {
        const q = libQuery.trim().toLowerCase();
          const cats = lib.categories || [];
          const activeCat = libCat || 'all';
          const tasks = (lib.tasks || []).filter((t) => (activeCat === 'all' || t.category === activeCat) && (!q || ((t.name || '') + ' ' + (t.keywords || []).join(' ') + ' ' + t.template + ' ' + t.example_good).toLowerCase().includes(q)));
          const extras = (lib.extras || []).filter((x) => (activeCat === 'all' || x.category === activeCat) && (!q || ((x.name || '') + ' ' + (x.tags || []).join(' ') + ' ' + (x.prompt || '')).toLowerCase().includes(q)));
          const catRow = h('div', { className: 'dct-tabs', style: { marginBottom: 6, flexWrap: 'wrap' } },
            [{ id: 'all', name: '全部' }].concat(cats).map((c) => h('button', {
              key: c.id, type: 'button', className: 'dct-tab' + (activeCat === c.id ? ' on' : ''),
              onClick: () => setLibCat(c.id),
            }, c.name || c.id)));
          const libHead = h('div', { className: 'dct-card' },
          h('h2', null, '标准提示词库 ', h('span', { className: 'dct-note', style: { fontWeight: 400 } }, lib.version || '')),
          h('p', { className: 'dct-note', style: { marginTop: 0 } }, '按类别归档的常用提示词（标准模板 + 扩展模板）。点标签切换类别；可复制，也会在聊天输入框里自动补全。'),
            catRow,
          h('div', { className: 'dct-row' },
            h('input', { className: 'dct-input', type: 'search', value: libQuery, placeholder: '搜任务名、关键词或模板内容，例如「重构」「pytest」', onChange: (e) => setLibQuery(e.target.value) }),
            h('span', { className: 'dct-note', style: { margin: 0 } }, '当前 ' + tasks.length + ' 个标准模板 · 扩展 ' + extras.length + ' 个'),
            h(Btn, { onClick: () => setImpOpen(!impOpen) }, '＋ 导入提示词')),
          impOpen ? h('div', { className: 'dct-card', style: { marginTop: 8 } },
            h('div', { className: 'dct-row' },
              h('input', { className: 'dct-input', value: impName, placeholder: '标题', onChange: (e) => setImpName(e.target.value) }),
              h('input', { className: 'dct-input', value: impText, placeholder: '提示词内容', onChange: (e) => setImpText(e.target.value) })),
            h('div', { className: 'dct-row', style: { marginTop: 6 } },
              h(Btn, { variant: 'primary', onClick: addImport }, '保存导入'),
              h(Btn, { onClick: () => setImpOpen(false) }, '取消'))) : null,
          libImported.length ? h('div', { style: { marginTop: 10 } },
            h('h3', null, '我导入的提示词'),
            libImported.map((x) => h('div', { key: x.id, className: 'dct-row', style: { justifyContent: 'space-between', padding: '5px 0' } },
              h('span', null, x.name),
              h('span', { className: 'dct-row' },
                h(Btn, { onClick: () => copyText(x.text) }, '复制'),
                h(Btn, { onClick: () => saveImported(libImported.filter((y) => y.id !== x.id)) }, '删除'))))) : null);
        const taskCards = tasks.map((t) => h('div', { key: t.key, className: 'dct-card', style: { marginTop: 10 } },
          h('div', { className: 'dct-row' },
            h('b', null, t.name),
            (t.keywords || []).slice(0, 5).map((k, i) => h('span', { key: i, className: 'dct-tag' }, k)),
            h('span', { className: 'dct-spacer' }),
            h(Btn, { onClick: () => copyText(t.template) }, '复制模板'),
            h(Btn, { onClick: () => copyText(t.example_good) }, '复制好例子')),
          h('div', { className: 'dct-note', style: { whiteSpace: 'pre-wrap', marginTop: 6 } }, t.template),
          h('div', { className: 'dct-note', style: { whiteSpace: 'pre-wrap' } }, '【好例子】' + t.example_good),
          h('div', { className: 'dct-note' }, '【常见坑】' + (t.pitfalls || []).join('；'))));
        const extraCards = extras.length ? h('div', { className: 'dct-card', style: { marginTop: 10 } },
          h('h3', null, '扩展模板 · 可直接复制'),
          extras.map((x) => h('div', { key: x.id, className: 'dct-row', style: { justifyContent: 'space-between', padding: '4px 0' } },
            h('span', null, (x.name || x.id) + (x.tags ? ' · ' + x.tags.join(' / ') : '')),
            h(Btn, { onClick: () => copyText(x.prompt) }, '复制')))) : null;
        libTab.push(libHead, taskCards, extraCards);
      }

      const avGrid = h('div', { className: 'dct-avgrid' },
        visibleAvatars.map((a) => h('div', {
          key: a.id, className: 'dct-avitem' + (a.id === avSel ? ' on' : ''), title: a.name, role: 'button', tabIndex: 0,
          onClick: () => selectAvatar(a),
        },
          avatarSrc(a) ? h('img', { src: avatarSrc(a), alt: a.name || '' }) : h(Face, { mood: 'idle' }),
          h('div', { className: 'dct-avname' }, a.name || a.id),
          a.id === 'b:default' ? null : h('button', {
            className: 'dct-avdel', title: '删除这个形象', 'aria-label': '删除',
            onClick: (ev) => { ev.stopPropagation(); removeAvatar(a.id); },
          }, '×'))));
      const avatarTab = [
        h('div', { className: 'dct-card' },
          h('h2', null, '形象库 ', h('span', { className: 'dct-note', style: { fontWeight: 400 } }, '共 ' + visibleAvatars.length + ' 个' + (avHidden.length ? '（已隐藏 ' + avHidden.length + ' 个）' : ''))),
          h('p', { className: 'dct-note', style: { marginTop: 0 } }, '形象上传只支持 PNG，按原样显示不做抠图。推荐透明背景 PNG。点击缩略图切换；× 删除/隐藏。图片存在浏览器本地，最多 12 个。'),
          h('div', { className: 'dct-row' },
            h(Btn, { onClick: () => { if (avFileRef.current) avFileRef.current.click(); } }, '+ 上传 PNG 形象'),
            h(Btn, { onClick: () => { if (samples && samples[0]) selectAvatar(samples[0]); } }, '用回内置表情'),
            h(Btn, { onClick: restoreHidden }, '恢复内置形象')),
          h('input', { type: 'file', accept: '.png,image/png', ref: avFileRef, style: { display: 'none' }, onChange: onUploadAvatar }),
          avGrid),
      ];



      const wifiHistoryRows = (data.wifiHistory || []).map((x) => {
        const row = h('div', { key: x.ssid, className: 'dct-row', style: { justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px dashed var(--dsw-alias-border-l1)' } },
          h('span', null, x.ssid + (dev.wifi && dev.wifi.ssid === x.ssid ? ' · 当前' : '') + (x.host ? ' · ' + x.host : '') + (x.at ? ' · ' + fmtTime(x.at) : '')),
          h('span', { className: 'dct-row' },
            h(Btn, { disabled: busy === '/wifi/switch', onClick: () => act('/wifi/switch', { ssid: x.ssid }, '已下发切换 WiFi：' + x.ssid) }, '切换'),
            h(Btn, { onClick: async () => {
              const r = await post('/wifi/forget', { ssid: x.ssid });
              if (r && r.ok) { setToast('已忘记：' + x.ssid); load(); } else setToast('删除失败');
            } }, '忘记')));
        return row;
      });
      const wifiHistoryCard = h('div', { className: 'dct-card' },
        h('h3', null, '已保存的 WiFi（快速切换）'),
        wifiHistoryRows.length
          ? h('div', null, wifiHistoryRows)
          : h('div', { className: 'dct-empty' }, '还没有保存过 WiFi。在上面输入并「下发并切换 WiFi」后会自动记住。'));

      const wifiTab = [
        h('div', { className: 'dct-card' },
          h('h2', null, 'ESP32 WiFi 设置'),
          (() => {
            const w = dev.wifi;
            return w
              ? h('p', { className: 'dct-note', style: { marginTop: 0 } }, '当前连接：' + w.ssid + ' · ' + w.ip + ' · RSSI ' + w.rssi + 'dBm' + (w.at ? '（' + fmtTime(w.at) + ' 上报）' : ''))
              : h('p', { className: 'dct-note', style: { marginTop: 0 } }, '设备还没上报 WiFi 状态（离线，或固件还是旧版）。');
          })(),
          h('div', { className: 'dct-row' },
            h('input', { className: 'dct-input', value: wSsid, placeholder: 'WiFi 名称（SSID）', onChange: (e) => { setWSsid(e.target.value); setWTouched(true); } }),
            h('input', { className: 'dct-input', type: 'password', value: wPass, placeholder: 'WiFi 密码', onChange: (e) => { setWPass(e.target.value); setWTouched(true); } })),
          h('div', { className: 'dct-row' },
            h('span', { className: 'dct-note', style: { margin: 0 } }, '服务器地址（这台电脑的 IP）'),
            h('select', { className: 'dct-select', value: wHost, onChange: (e) => { setWHost(e.target.value); setWTouched(true); } },
              ((data.pc && data.pc.addresses) || []).map((a) => h('option', { key: a.address, value: a.address }, (a.iface || '') + ' · ' + a.address)),
              wHost && !(((data.pc && data.pc.addresses) || []).some((a) => a.address === wHost)) ? h('option', { value: wHost }, wHost) : null),
            h(Btn, { variant: 'primary', disabled: busy === '/device-exec', onClick: async () => {
              if (!String(wSsid || '').trim()) { setToast('请先输入 WiFi 名称'); return; }
              const args = { ssid: String(wSsid).trim(), password: String(wPass || '') };
              if (String(wHost || '').trim()) args.host = String(wHost).trim();
              const r = await act('/device-exec', { action: 'wifi.set', args }, '已下发，ESP32 正在切换 WiFi 并重启连接…');
              if (r && r.ok) setWPass('');
            } }, busy === '/device-exec' ? '下发中…' : '下发并切换 WiFi')),
          h('p', { className: 'dct-note' }, '确认后 ESP32 保存新 SSID / 密码 / 服务器地址并重启连接（NVS，掉电不丢）。新 WiFi 连不上会自动回退固件默认热点。切换后这台电脑也要连在同一个 WiFi 上，并选择电脑在该 WiFi 下的 IP。')),
        wifiHistoryCard,
        h('div', { className: 'dct-card' },
          h('h3', null, '提示'),
          h('p', { className: 'dct-note' }, '此页面上的「绑定会话 / 唤醒词 / 称呼 / 语音音色」等设置也在 插件 → 伴侣终端 的插件详情页「配置区」里；这里放 WiFi 是为了方便不用离开伴侣终端。')),
      ];

      let body;
      if (tab === 'overview') body = overview;
      else if (tab === 'monitor') body = monitor;
      else if (tab === 'voice') body = voiceTab;
      else if (tab === 'log') body = logTab;
      else if (tab === 'wifi') body = wifiTab;
      else if (tab === 'control') body = controlTab;
      else if (tab === 'persona') body = personaTab;
      else if (tab === 'library') body = libTab;
      else body = avatarTab;

      return h('div', { className: 'dct-page' },
        h('style', null, CSS),
        h('div', { className: 'dct-inner' },
          h('div', { className: 'dct-head' },
            h('h1', { className: 'dct-title' }, '伴侣终端'),
            h('span', { className: 'dct-sub' }, 'ESP32 · 屏幕 / 语音 / 会话'),
            h('span', { className: 'dct-spacer' }),
            h('span', { className: 'dct-chip' + (online ? ' on' : '') },
              h('i', { className: 'dot' }), online ? ('在线 · ' + (dev.dev || 'SP-01')) : '离线'),
            targetRow ? h('span', { className: 'dct-chip' }, '绑定 · ' + targetRow.title) : null,
            h(Btn, { onClick: load }, '刷新')),
          h('div', { className: 'dct-tabs' },
            tabs.map(([key, label]) => h('button', {
              key, type: 'button', className: 'dct-tab' + (tab === key ? ' on' : ''),
              onClick: () => setTab(key),
            }, label))),
          toast ? h('div', { className: 'dct-toast' }, toast) : null,
          body));
    }

    /* ------------------------------------------------------------------ */
    /* 插件设置页：连接 ESP32 + 选特殊会话                                 */
    /* ------------------------------------------------------------------ */
    function SettingsCard(props) {
      const { data, error, post, load } = useApi();
      const [port, setPort] = useState('');
      const [target, setTarget] = useState('');
      const [wake, setWake] = useState('');
      const [addr, setAddr] = useState('');
      const [touched, setTouched] = useState(false);
      const [toast, setToast] = useState('');
      const [busy, setBusy] = useState('');
      const [wSsid, setWSsid] = useState('');
      const [wPass, setWPass] = useState('');
      const [wHost, setWHost] = useState('');
      const [wTouched, setWTouched] = useState(false);
      const ssnap = (typeof props.useSessions === 'function') ? props.useSessions((s) => s) : null;
      const rows = useMemo(() => sessionRows(ssnap), [ssnap]);
      useEffect(() => {
        if (data && !touched) {
          setPort(String((data.state && data.state.port) || 9001));
          setTarget((data.state && data.state.targetSession) || '');
          setWake((data.state && data.state.wakeWord) || '');
          setAddr((data.state && data.state.addressWord) || '小助手');
        }
      }, [data, touched]);
      useEffect(() => { if (!toast) return undefined; const t = setTimeout(() => setToast(''), 3000); return () => clearTimeout(t); }, [toast]);
      useEffect(() => {
        if (wTouched || !data) return;
        if (!wSsid && data.device && data.device.wifi && data.device.wifi.ssid) setWSsid(data.device.wifi.ssid);
        if (!wHost) {
          const addrs = (data.pc && data.pc.addresses) || [];
          const pick = addrs.find((a) => /WLAN|Wi-Fi|WiFi/i.test(a.iface || '')) || addrs.find((a) => a.address.indexOf('192.168.') === 0) || addrs.find((a) => a.address.indexOf('10.') === 0) || addrs.find((a) => a.address.indexOf('172.') === 0) || addrs[0];
          if (pick) setWHost(pick.address);
        }
      }, [data, wTouched, wSsid, wHost]);

      const save = async (patch, msg) => {
        setBusy('save');
        const r = await post('/config', patch);
        setBusy('');
        if (r && r.ok) { setTouched(false); setToast(msg || '已保存'); load(); }
        else setToast((r && r.message) || '保存失败');
      };

      const applyWifi = async () => {
        const ssid = String(wSsid || '').trim();
        if (!ssid) { setToast('请先输入 WiFi 名称'); return; }
        setBusy('wifi');
        const args = { ssid, password: String(wPass || '') };
        if (String(wHost || '').trim()) args.host = String(wHost).trim();
        const r = await post('/device-exec', { action: 'wifi.set', args });
        setBusy('');
        if (r && r.ok) { setToast('已下发，ESP32 正在切换 WiFi 并重启连接…'); setWPass(''); }
        else setToast('下发失败：' + ((r && (r.detail || r.message || r.code)) || '设备不在线？'));
      };

      if (props && props.view && props.view !== 'page') return null;
      if (!data) return h('div', { className: 'dct-empty' }, error ? ('读取失败：' + error) : '加载中…');
      const dev = data.device || {};
      const online = !!dev.connected;
      const listening = !!(data.ws && data.ws.listening);
      return h('div', { className: 'dct-settings' },
        h('style', null, CSS),
        h('div', { className: 'dct-head' },
          h('h2', { className: 'dct-title', style: { fontSize: 17 } }, '伴侣终端 · 连接设置'),
          h('span', { className: 'dct-spacer' }),
          h('span', { className: 'dct-chip' + (online ? ' on' : '') }, h('i', { className: 'dot' }),
            online ? ('ESP32 在线 · ' + (dev.dev || 'SP-01')) : (listening ? ('监听中 · :' + (data.ws.port || 9001) + ' · 等待设备') : '未监听'))),
        toast ? h('div', { className: 'dct-toast' }, toast) : null,
        h('div', { className: 'dct-card' },
          h('h3', null, 'ESP32 连接'),
          h('p', { className: 'dct-note', style: { marginTop: 0 } }, '固件把 WebSocket 连到 ws://<这台电脑的 IP>:' + (data.state.port || 9001) + '/ws?dev=SP-01。与 DSH 生命周期绑定：启用即监听。'),
          h('div', { className: 'dct-row' },
            h('span', { className: 'dct-k', style: { margin: 0 } }, 'WS 端口'),
            h('input', { className: 'dct-input', style: { flex: '0 0 120px', minWidth: 90 }, type: 'number', value: port,
              onChange: (e) => { setPort(e.target.value); setTouched(true); } }),
            h(Btn, { variant: 'primary', disabled: busy === 'save', onClick: () => {
              const p = Number(port);
              if (!Number.isFinite(p) || p < 1 || p > 65535) { setToast('端口无效'); return; }
              save({ port: p }, '已保存连接端口：' + p);
            } }, busy === 'save' ? '保存中…' : '保存'),
            listening ? h(Btn, { onClick: async () => {
                const r = await post('/disconnect', {}); load();
                setToast((r && r.ok) ? '已停止监听' : ((r && r.message) || '停止失败'));
              } }, '停止监听')
              : h(Btn, { onClick: async () => {
                const r = await post('/connect', {}); load();
                setToast((r && r.ok) ? '已启动监听' : ((r && r.message) || '启动失败'));
              } }, '启动监听')),
          online ? h('p', { className: 'dct-note' }, '固件 ' + (dev.fw || '—') + ' · caps: ' + ((dev.caps || []).join(', ') || '—')) : null,
          h('p', { className: 'dct-note' }, 'ESP32 固件需与本页的服务器地址和端口一致；可在下面「ESP32 WiFi」卡片里修改 SSID / 密码 / 服务器地址并下发（需设备在线）。')),
        h('div', { className: 'dct-card' },
          h('h3', null, 'ESP32 WiFi'),
          (() => {
            const w = dev.wifi;
            return w
              ? h('p', { className: 'dct-note', style: { marginTop: 0 } }, '当前：' + w.ssid + ' · ' + w.ip + ' · RSSI ' + w.rssi + 'dBm' + (w.at ? '（' + fmtTime(w.at) + ' 上报）' : ''))
              : h('p', { className: 'dct-note', style: { marginTop: 0 } }, '设备还没上报 WiFi 状态（离线，或固件还是旧版）。');
          })(),
          h('div', { className: 'dct-row' },
            h('input', { className: 'dct-input', value: wSsid, placeholder: 'WiFi 名称（SSID）', onChange: (e) => { setWSsid(e.target.value); setWTouched(true); } }),
            h('input', { className: 'dct-input', type: 'password', value: wPass, placeholder: 'WiFi 密码', onChange: (e) => { setWPass(e.target.value); setWTouched(true); } })),
          h('div', { className: 'dct-row' },
            h('span', { className: 'dct-k', style: { margin: 0 } }, '服务器地址'),
            h('select', { className: 'dct-select', value: wHost, onChange: (e) => { setWHost(e.target.value); setWTouched(true); } },
              ((data.pc && data.pc.addresses) || []).map((a) => h('option', { key: a.address, value: a.address }, (a.iface || '') + ' · ' + a.address)),
              wHost && !(((data.pc && data.pc.addresses) || []).some((a) => a.address === wHost)) ? h('option', { value: wHost }, wHost) : null),
            h(Btn, { variant: 'primary', disabled: busy === 'wifi', onClick: applyWifi }, busy === 'wifi' ? '下发中…' : '下发并切换 WiFi')),
          h('p', { className: 'dct-note' }, '确认后 ESP32 保存新 SSID / 密码 / 服务器地址并重启连接（NVS，掉电不丢）。新 WiFi 连不上会自动回退固件默认热点。切换后这台电脑也要连在同一个 WiFi 上，并选择电脑在该 WiFi 下的 IP。'),
        ),
        h('div', { className: 'dct-card' },
          h('h3', null, '唤醒词与称呼'),
          h('p', { className: 'dct-note', style: { marginTop: 0 } }, '休眠时说「称呼」（默认「小助手」）会唤醒并回「在！」；唤醒后 10 秒内可直接说问题，不用重复称呼。安静 10 秒后自动休眠并说「有事再叫我哦」。「唤醒词」是额外的叫醒词（可留空，例如 hey, siri）。'),
          h('div', { className: 'dct-row' },
            h('input', { className: 'dct-input', value: wake, placeholder: '例如 hey, siri', onChange: (e) => { setWake(e.target.value); setTouched(true); } }),
            h(Btn, { variant: 'primary', disabled: busy === 'save', onClick: () => save({ wakeWord: wake }, '唤醒词已保存：' + (wake || '（无唤醒词）')) }, busy === 'save' ? '保存中…' : '保存唤醒词')),
          h('p', { className: 'dct-note' }, '「称呼」用于在休眠中唤醒桌宠（默认「小助手」）。唤醒后 10 秒内无需重复称呼，直接说话会转给模型；录音期间不会休眠。'),
          h('div', { className: 'dct-row' },
            h('input', { className: 'dct-input', value: addr, placeholder: '例如 小助手', onChange: (e) => { setAddr(e.target.value); setTouched(true); } }),
            h(Btn, { variant: 'primary', disabled: busy === 'save', onClick: () => save({ addressWord: addr }, '称呼已保存：' + (addr || '（无称呼）')) }, busy === 'save' ? '保存中…' : '保存称呼')),
        ),
        h('div', { className: 'dct-card' },
          h('h3', null, '特殊会话'),
          h('p', { className: 'dct-note', style: { marginTop: 0 } }, 'ESP32 的语音会作为一条用户消息投递给这个会话，并立刻唤醒它（agents.steer）。同时，这个会话可以通过 companion_say 等工具主动对 ESP32 说话。'),
          h('div', { className: 'dct-row' },
            h(SessionSelect, { rows, value: target, onChange: (v) => { setTarget(v); setTouched(true); }, emptyLabel: '（不绑定）' }),
            h(Btn, { variant: 'primary', disabled: busy === 'save', onClick: () => save({ targetSession: target }, '已绑定会话') }, busy === 'save' ? '保存中…' : '绑定该会话')),
          target && rows.find((r) => r.id === target)
            ? h('p', { className: 'dct-note' }, '当前选中：' + rows.find((r) => r.id === target).title + ' · ' + target)
            : null,
          target && !rows.find((r) => r.id === target)
            ? h('p', { className: 'dct-note' }, '已保存的会话不在当前列表（' + shortId(target) + '），可能尚未加载。') : null,
        ),
        h('div', { className: 'dct-card' },
          h('h3', null, '使用方式'),
          h('p', { className: 'dct-note', style: { marginTop: 0 } }, '① 这里的特殊会话里，对助手说：用 companion_say 跟我说句话 → 屏幕显示 + 喇叭发声。'),
          h('p', { className: 'dct-note' }, '② 对 ESP32 说话（或按唤醒键）→ 插件转写 → steer 到该会话 → 会话执行并调工具回话。'),
          h('p', { className: 'dct-note' }, '③ 侧栏「伴侣终端」可查看设备状态、监控所选会话、查看日志、演示控制。')));
    }

    /* ------------------------------------------------------------------ */
    /* apply                                                              */
    /* ------------------------------------------------------------------ */
    function apply(ctx) {
      ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist', id: PANEL, order: 20,
        label: () => '伴侣终端',
      }, Icon));
      ctx.slots.inject('main', () => ctx.slots.register({
        name: 'main', key: PANEL,
      }, SafePage));
      ctx.slots.inject('conversation.input.overlay', () => ctx.slots.register({
        name: 'conversation.input.overlay', id: 'prompt-autocomplete', order: 20, label: () => '提示词补全',
      }, PromptAutocomplete));
      ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
        name: 'plugins.bundle.config', key: PKG,
      }, SettingsCard));
    }

    return { inject: ['slots'], apply };
  },
});
