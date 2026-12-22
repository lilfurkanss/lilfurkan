const sb = supabase.createClient(CONFIG.url, CONFIG.key);
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const safe = u => /^(https?:|mailto:)/i.test(u || '') ? u : '#';
const DEF = { name:'kullanıcı', bio:'Merhaba!', loc:'', enter:'Girmek için tıkla', avatar:'', frame:'glow', nameFx:'glow',
  bg:'', dim:.5, bgBlur:0, color:'#a855f7', alpha:.45, blur:14, font:'Outfit', typing:true, snow:false, rain:false,
  cursor:false, trail:false, tilt:true, music:'', song:'', volume:.4, badges:[], links:[] };
let d;

async function start() {
  const { data, error } = await sb.from('profile').select('data').eq('id', 1).single();
  if (error) return document.body.append(el('p', { textContent: 'Veritabanına bağlanılamadı. Kurulumu kontrol et.' }));
  d = { ...DEF, ...data.data };
  const hash = location.hash.slice(1);
  const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(hash)))].map(b => b.toString(16).padStart(2, '0')).join('');
  h === CONFIG.panelHash ? login() : show();
}
addEventListener('hashchange', () => location.reload());

/* ---------- Ziyaretçi ---------- */
function theme() {
  const s = document.documentElement.style;
  s.setProperty('--c', d.color); s.setProperty('--a', d.alpha); s.setProperty('--b', d.blur + 'px'); s.setProperty('--f', `"${d.font}"`);
  $('font').href = `https://fonts.googleapis.com/css2?family=${d.font.replace(/ /g, '+')}&display=swap`;
}
function icon(v) {
  if (/^https:/.test(v)) return el('img', { src: v, className: 'ic', alt: '' });
  const i = el('span', { className: 'ic mask' });
  i.style.setProperty('--i', `url("https://cdn.jsdelivr.net/npm/simple-icons@13.21.0/icons/${encodeURIComponent(v || 'linktree')}.svg")`);
  return i;
}
function show() {
  theme(); document.title = d.name;
  if (d.bg) {
    const video = /\.(mp4|webm)(\?|$)/i.test(d.bg);
    const bg = el(video ? 'video' : 'img', { id: 'bg', src: d.bg });
    if (video) Object.assign(bg, { muted: true, loop: true, autoplay: true, playsInline: true });
    bg.style.filter = `blur(${d.bgBlur}px)`; document.body.prepend(bg);
  }
  $('dim').style.opacity = d.dim;
  $('av').hidden = !d.avatar; $('av').src = d.avatar; $('av').className = d.frame;
  $('name').textContent = d.name; $('name').className = 'n-' + d.nameFx;
  $('loc').textContent = d.loc;
  d.badges.forEach(b => $('badges').append(el('span', { className: 'badge', textContent: `${b.icon || ''} ${b.title || ''}` })));
  d.links.forEach(l => $('links').append(el('a', { className: 'link', href: safe(l.url), target: '_blank', rel: 'noopener' }, icon(l.icon), l.title || '')));
  const a = $('audio'), sync = () => { $('play').textContent = a.paused ? 'Oynat' : 'Durdur'; $('mute').textContent = a.muted ? 'Sesi aç' : 'Sesi kapat'; };
  $('player').hidden = !d.music; if (d.music) a.src = d.music;
  a.volume = d.volume; $('song').textContent = d.song;
  a.onplay = a.onpause = a.onvolumechange = sync;
  $('play').onclick = () => a.paused ? a.play() : a.pause();
  $('mute').onclick = () => a.muted = !a.muted;
  $('enter').textContent = d.enter; $('enter').hidden = false;
  $('enter').onclick = () => {
    $('enter').hidden = true; $('card').hidden = false;
    if (d.music) a.play().catch(sync);
    if (d.typing) { const t = [...d.bio]; let i = 0; const type = () => { $('bio').textContent = t.slice(0, ++i).join(''); if (i < t.length) setTimeout(type, 45); }; type(); }
    else $('bio').textContent = d.bio;
    effects();
  };
}
function effects() {
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  if (d.cursor) document.body.classList.add('cursor');
  if (still) return;
  if (d.tilt && matchMedia('(pointer:fine)').matches) {
    addEventListener('pointermove', e => $('card').style.transform = `perspective(900px) rotateY(${(e.clientX / innerWidth - .5) * 10}deg) rotateX(${(.5 - e.clientY / innerHeight) * 10}deg)`);
  }
  const c = $('fx'), x = c.getContext('2d'), trail = [];
  const size = () => { c.width = innerWidth; c.height = innerHeight; }; size(); addEventListener('resize', size);
  if (d.trail) addEventListener('pointermove', e => trail.push({ x: e.clientX, y: e.clientY, l: 1 }));
  const drops = Array.from({ length: (d.snow ? 90 : 0) + (d.rain ? 110 : 0) }, (_, i) => ({ x: Math.random(), y: Math.random(), snow: d.snow && i < 90, s: Math.random() + .5 }));
  (function draw() {
    x.clearRect(0, 0, c.width, c.height);
    for (const p of drops) {
      p.y = (p.y + (p.snow ? .0015 : .015) * p.s) % 1;
      x.fillStyle = p.snow ? '#ffffffcc' : '#b9a7ff88';
      x.fillRect(p.x * c.width, p.y * c.height, p.snow ? p.s * 3 : 1, p.snow ? p.s * 3 : p.s * 14);
    }
    x.fillStyle = d.color;
    for (const p of trail) { x.globalAlpha = Math.max(p.l, 0); x.beginPath(); x.arc(p.x, p.y, 4 * x.globalAlpha, 0, 7); x.fill(); p.l -= .05; }
    x.globalAlpha = 1; while (trail[0]?.l <= 0) trail.shift();
    requestAnimationFrame(draw);
  })();
}

/* ---------- Giriş + 2 adımlı doğrulama ---------- */
const panel = (...kids) => { $('admin').hidden = false; $('admin').className = 'card'; $('admin').replaceChildren(...kids); };
const input = (placeholder, type = 'text') => el('input', { placeholder, type });

async function login() {
  const { data: { session } } = await sb.auth.getSession();
  if (session) return mfa();
  const u = input('Kullanıcı adı'), p = input('Şifre', 'password'), msg = el('p');
  const go = async () => {
    const { error } = await sb.auth.signInWithPassword({ email: u.value.trim().toLowerCase() + '@panel.local', password: p.value });
    error ? msg.textContent = error.message + ' | ' + u.value.trim().toLowerCase() + '@panel.local' : mfa();
  };
  p.onkeydown = e => { if (e.key === 'Enter') go(); };
  panel(el('h2', { textContent: 'Giriş' }), el('label', {}, u), el('label', {}, p), el('button', { textContent: 'Giriş yap', onclick: go }), msg);
}
async function mfa() {
  const { data: level } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
  if (level.currentLevel === 'aal2') return editor();
  const { data: f, error } = await sb.auth.mfa.listFactors();
  if (error) return panel(el('p', { textContent: error.message }));
  let id = f.totp[0]?.id; const kids = [el('h2', { textContent: 'Doğrulama kodu' })];
  if (!id) {
    for (const old of f.all) await sb.auth.mfa.unenroll({ factorId: old.id });
    const r = await sb.auth.mfa.enroll({ factorType: 'totp' });
    if (r.error) return panel(el('p', { textContent: r.error.message }));
    id = r.data.id;
    kids.push(el('p', { textContent: 'QR kodu uygulamadan okut veya bu anahtarı elle gir:' }), el('img', { src: r.data.totp.qr_code, width: 220, alt: 'QR kod', style: 'background:#fff;padding:16px' }), el('p', { textContent: r.data.totp.secret, style: 'word-break:break-all;user-select:all' }));
  }
  const code = input('6 haneli kod'), msg = el('p'); code.inputMode = 'numeric';
  kids.push(el('label', {}, code), el('button', { textContent: 'Doğrula', onclick: async () => {
    const r = await sb.auth.mfa.challengeAndVerify({ factorId: id, code: code.value.trim() });
    r.error ? msg.textContent = 'Kod hatalı, yeni kodu dene.' : editor();
  } }), msg);
  panel(...kids);
}

/* ---------- Panel ---------- */
async function upload(file) {
  const path = `${Date.now()}.${file.name.split('.').pop().toLowerCase()}`;
  const { error } = await sb.storage.from('media').upload(path, file);
  if (error) { alert('Yüklenemedi: ' + error.message); return null; }
  return sb.storage.from('media').getPublicUrl(path).data.publicUrl;
}
function field(obj, [key, label, type = 'text', a, b, step]) {
  let i;
  if (type === 'select') { i = el('select', {}, ...a.map(v => el('option', { value: v[0], textContent: v[1] }))); }
  else if (type === 'area') i = el('textarea', { rows: 3 });
  else i = el('input', { type: type === 'file' ? 'text' : type });
  if (type === 'range') Object.assign(i, { min: a, max: b, step });
  if (type === 'checkbox') i.checked = obj[key]; else i.value = obj[key] ?? '';
  i.oninput = () => obj[key] = type === 'checkbox' ? i.checked : type === 'range' ? +i.value : i.value;
  const box = el('label', {}, label + ' ', i);
  if (type === 'file') {
    i.placeholder = 'Adres yapıştır veya dosya seç';
    box.append(el('input', { type: 'file', accept: a, onchange: async e => {
      const file = e.target.files[0]; if (!file) return;
      i.value = 'Yükleniyor…'; const url = await upload(file);
      if (url) obj[key] = url; i.value = obj[key] || '';
    } }));
  }
  return box;
}
const names = list => list.map(([v, t]) => [v, t]);
const SECTIONS = {
  'Profil': [['avatar','Profil fotoğrafı','file','image/*'], ['frame','Fotoğraf çerçevesi','select',names([['glow','Parlama'],['ring','Çerçeve'],['','Yok']])],
    ['name','Kullanıcı adı'], ['nameFx','İsim efekti','select',names([['glow','Parlama'],['sparkle','Işıltı'],['rainbow','Renk değişimi'],['none','Yok']])],
    ['bio','Biyografi','area'], ['loc','Konum / durum'], ['enter','Giriş ekranı yazısı']],
  'Görünüm': [['bg','Arka plan (resim, GIF, MP4, WebM)','file','image/*,video/mp4,video/webm'], ['dim','Karartma','range',0,.95,.05], ['bgBlur','Arka plan bulanıklığı','range',0,20,1],
    ['color','Tema ve glow rengi','color'], ['alpha','Kart matlığı','range',0,1,.05], ['blur','Kart bulanıklığı','range',0,30,1],
    ['font','Yazı tipi','select',['Outfit','Poppins','Space Grotesk','Rubik','Orbitron','Pixelify Sans'].map(f => [f, f])]],
  'Efektler': [['typing','Daktilo','checkbox'], ['snow','Kar','checkbox'], ['rain','Yağmur','checkbox'], ['cursor','Özel imleç','checkbox'], ['trail','İmleç izi','checkbox'], ['tilt','3D eğilme','checkbox']],
  'Müzik': [['music','MP3','file','audio/mpeg'], ['song','Şarkı adı'], ['volume','Ses seviyesi','range',0,1,.05]]
};
function list(title, key, fields) {
  const box = el('fieldset');
  const render = () => {
    const items = d[key];
    const move = (i, to) => { if (to < 0 || to >= items.length) return; [items[i], items[to]] = [items[to], items[i]]; render(); };
    box.replaceChildren(el('legend', { textContent: title }), ...items.map((item, i) => el('fieldset', {}, ...fields.map(f => field(item, f)),
      el('button', { textContent: 'Yukarı', onclick: () => move(i, i - 1) }), el('button', { textContent: 'Aşağı', onclick: () => move(i, i + 1) }),
      el('button', { textContent: 'Sil', onclick: () => { items.splice(i, 1); render(); } }))),
      el('button', { textContent: 'Yeni ekle', onclick: () => { items.push({}); render(); } }));
  };
  render(); return box;
}
function editor() {
  theme();
  const save = el('button', { id: 'save', textContent: 'Kaydet', onclick: async () => {
    const { data, error } = await sb.from('profile').update({ data: d }).eq('id', 1).select();
    save.textContent = error || !data.length ? 'Kaydedilemedi, tekrar giriş yap' : 'Kaydedildi';
    setTimeout(() => save.textContent = 'Kaydet', 2500);
  } });
  panel(el('h2', { textContent: 'Yönetici paneli' }),
    ...Object.entries(SECTIONS).map(([t, fs]) => el('fieldset', {}, el('legend', { textContent: t }), ...fs.map(f => field(d, f)))),
    list('Linkler', 'links', [['title','Başlık'], ['url','Adres (https://…)'], ['icon','İkon: instagram, github, discord, youtube, x… veya kendi ikonun','file','image/*']]),
    list('Rozetler', 'badges', [['icon','Emoji'], ['title','Rozet yazısı']]),
    el('button', { textContent: 'Çıkış yap', onclick: async () => { await sb.auth.signOut(); location.reload(); } }), save);
}
start();
