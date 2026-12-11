// ====== AYARLAR: Supabase > Project Settings > API ======
const CONFIG = {
  URL: 'https://kstltvbafrphqpqicjdu.supabase.co/rest/v1/',
  KEY: 'sb_publishable_CSKRBfFr_45t4wQp9FM0Sg_SjiIM9ZZ'   
};
// ========================================================

const sb = supabase.createClient(CONFIG.URL, CONFIG.KEY);
const S = { members: [], hatims: [], as: [] };
let tab = 'active';
const $ = s => document.querySelector(s);
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const act = () => S.members.filter(m => m.active);
const mem = id => S.members.find(m => m.id === id);
const nameOf = id => (mem(id) || {}).name || '';
const hat = st => S.hatims.find(h => h.status === st);
const hOf = a => S.hatims.find(h => h.id === a.hatim_id);

const ERR = {
  WRONG_PASSWORD: 'Şifre yanlış.', TAKEN: 'Bu cüzü az önce başkası aldı.',
  LIMIT: 'Gelecek hatim için hakkın dolu. (2 cüz için profilinden işaretle.)',
  HAS_TWO: 'Gelecek hatimde 2 cüzün var, önce birini bırakmalısın.',
  HAS_JUZ: 'Bu kişinin hâlâ cüzü var.'
};
function toast(t) {
  const d = document.createElement('div'); d.className = 'toast'; d.textContent = t;
  document.body.append(d); setTimeout(() => d.remove(), 3000);
}

// ---------- Veri ----------
async function load() {
  const [m, h, a] = await Promise.all([
    sb.from('members').select('*').order('name'),
    sb.from('hatims').select('*').order('no'),
    sb.from('assignments').select('*')
  ]);
  if (m.error || h.error || a.error) { toast('Veritabanına bağlanılamadı.'); return; }
  S.members = m.data; S.hatims = h.data; S.as = a.data;
  render();
}
async function rpc(fn, args) {
  const { error } = await sb.rpc(fn, args);
  if (error) {
    const k = Object.keys(ERR).find(k => error.message.includes(k));
    toast(k ? ERR[k] : 'Bir hata oluştu.'); return false;
  }
  await load(); return true;
}

// ---------- Pop-up ----------
function modal(title, body, okText, onOk) {
  const o = document.createElement('div'); o.className = 'ov';
  o.innerHTML = `<div class="md" role="dialog"><h3>${title}</h3><div>${body}</div>
    <div class="bt"><button class="btn ghost" id="mc">${okText ? 'Hayır' : 'Kapat'}</button>
    ${okText ? `<button class="btn" id="mo">${okText}</button>` : ''}</div></div>`;
  document.body.append(o);
  const close = () => o.remove();
  o.querySelector('#mc').onclick = close;
  if (okText) o.querySelector('#mo').onclick = async () => { if (await onOk(o) !== false) close(); };
  return o;
}
const confirmBox = (text, yes) => modal('Onay', `<p>${text}</p>`, 'Evet', async () => { await yes(); });

// Admin gerektiren işlemler: herkes tıklayabilir, şifre olmadan işlem yapılmaz
function admin(title, body, run) {
  modal(title, body + `<div class="lock">🔒 Admin yetkisi gerekli, lütfen şifreyi girin.</div>
    <input type="password" id="pw" placeholder="Admin şifresi" autocomplete="off">`, 'Onayla', async o => {
    const pw = o.querySelector('#pw').value;
    if (!pw) { toast('Lütfen şifreyi girin.'); return false; }
    return (await run(pw, o)) ? true : false;
  });
}
const memOpts = (ex, sel) => act().filter(m => m.id !== ex)
  .map(m => `<option value="${m.id}" ${m.id === sel ? 'selected' : ''}>${esc(m.name)}</option>`).join('');

// ---------- Görünüm ----------
function render() {
  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  const bar = $('#bar');
  bar.innerHTML = `
    <button class="btn" data-a="dist">Cüzleri dağıt</button>
    <button class="btn" data-a="swap">Cüz değiştir</button>
    <button class="btn" data-a="add">Kişi ekle</button>
    <button class="btn ghost" data-a="next">Yeni hatime geç</button>`;
  $('#view').innerHTML = tab === 'members' ? membersView() : tableView(hat(tab === 'active' ? 'active' : 'upcoming'));
}

function tableView(h) {
  if (!h) return '<div class="card">Hatim bulunamadı.</div>';
  const up = h.status === 'upcoming';
  const rows = S.as.filter(a => a.hatim_id === h.id).sort((a, b) => a.juz - b.juz).map(a => {
    const who = a.member_id
      ? `<button class="name" data-prof="${a.member_id}">${esc(nameOf(a.member_id))}</button>`
      : '<span class="free">henüz verilmedi</span>';
    let last = '';
    if (!up && a.member_id) last = `<input type="checkbox" data-done="${a.id}" ${a.done ? 'checked' : ''} aria-label="${a.juz}. cüz okundu">`;
    if (up) last = a.member_id ? `<button class="small x" data-rel="${a.id}">Bırak</button>` : `<button class="small" data-claim="${a.id}">Seç</button>`;
    return `<tr class="${a.changed ? 'changed' : ''}"><td>${a.juz}. cüz</td><td>${who}</td><td>${last}</td></tr>`;
  }).join('');
  const read = S.as.filter(a => a.hatim_id === h.id && a.done).length;
  return `<div class="card"><div class="sub"><h2>${h.no}. Hatim${up ? ' (gelecek)' : ''}</h2>
    <span class="legend">${up ? 'Sadece bu hatim için cüz seçebilirsin' : read + ' / 30 cüz okundu'} · <i></i>admin değiştirdi</span></div>
    <table>${rows}</table></div>`;
}

function membersView() {
  const a = hat('active');
  return `<div class="card"><div class="sub"><h2>Kişiler (${act().length})</h2></div><div class="chips">` +
    act().map(m => {
      const j = S.as.filter(x => a && x.hatim_id === a.id && x.member_id === m.id).map(x => x.juz).sort((p, q) => p - q);
      return `<div class="chip"><div><button class="name" data-prof="${m.id}">${esc(m.name)}</button>
        <small>${j.length ? j.join(', ') + '. cüz' : 'cüz yok'}${m.wants_two ? ' · 2 cüz istiyor' : ''}</small></div>
        <button class="x" data-del="${m.id}" aria-label="Sil">×</button></div>`;
    }).join('') + '</div></div>';
}

// ---------- Profil ----------
function profile(id) {
  const m = mem(id); if (!m) return;
  const list = st => { const h = hat(st); return h ? S.as.filter(a => a.hatim_id === h.id && a.member_id === id).map(a => a.juz).sort((x, y) => x - y) : []; };
  const fmt = j => j.length ? j.join(', ') + '. cüz' : 'henüz yok';
  const past = S.hatims.filter(h => h.status === 'done').map(h => {
    const mine = S.as.filter(a => a.hatim_id === h.id && a.member_id === id).sort((x, y) => x.juz - y.juz);
    return mine.length ? `<li><b>${h.no}. Hatim:</b> ${mine.map(a => a.juz + (a.done ? '' : ' <span class="no">(işaretlenmedi)</span>')).join(', ')}. cüz</li>` : '';
  }).join('');
  const o = modal(esc(m.name), `
    <p>Bu hatim: <b>${fmt(list('active'))}</b><br>Gelecek hatim: <b>${fmt(list('upcoming'))}</b></p>
    <div class="toggle"><input type="checkbox" id="w2" ${m.wants_two ? 'checked' : ''}>
      <label for="w2" style="color:inherit">Gelecek hatimde 2 cüz alabilirim</label></div>
    <h3 style="font-size:1.05rem">Okuduğum cüzler</h3>
    <ul class="hist">${past || '<li class="no">Henüz tamamlanan hatim yok.</li>'}</ul>`);
  o.querySelector('#w2').onclick = e => {
    e.preventDefault();
    const v = !m.wants_two;
    o.remove();
    confirmBox(`${esc(m.name)}, gelecek hatimde ${v ? '2 cüz almak istiyorsun' : 'sadece 1 cüz almak istiyorsun'}, doğru mu?`, () => rpc('set_wants_two', { p_member: id, p_val: v }));
  };
}

// ---------- Tıklamalar ----------
document.addEventListener('click', e => {
  const t = e.target.closest('[data-tab],[data-a],[data-prof],[data-done],[data-claim],[data-rel],[data-del]');
  if (!t) return;
  const d = t.dataset;
  if (d.tab) { tab = d.tab; return render(); }
  if (d.prof) return profile(+d.prof);
  if (d.done) {
    e.preventDefault();
    const a = S.as.find(x => x.id === +d.done), n = nameOf(a.member_id), v = !a.done;
    return confirmBox(v ? `${esc(n)}, ${a.juz}. cüzü okudun mu?` : `${esc(n)}, ${a.juz}. cüzün okundu işaretini kaldırmak istiyor musun?`,
      () => rpc('set_done', { p_assignment: a.id, p_val: v }));
  }
  if (d.claim) return claim(S.as.find(x => x.id === +d.claim));
  if (d.rel) {
    const a = S.as.find(x => x.id === +d.rel);
    return confirmBox(`${esc(nameOf(a.member_id))}, ${a.juz}. cüzü bırakmak istiyor musun?`, () => rpc('release_juz', { p_member: a.member_id, p_juz: a.juz }));
  }
  if (d.del) return removeMember(mem(+d.del));
  if (d.a === 'dist') return admin('Cüzleri dağıt', '<p>Gelecek hatimde seçilmemiş cüzler herkese 1 (isteyenlere 2) olacak şekilde dağıtılır. Seçtiklerin korunur.</p>', pw => rpc('admin_distribute', { p: pw }));
  if (d.a === 'add') return admin('Kişi ekle', '<label>Ad soyad</label><input type="text" id="nm">', (pw, o) => {
    const n = o.querySelector('#nm').value.trim(); if (!n) { toast('İsim yazın.'); return false; }
    return rpc('admin_add_member', { p: pw, p_name: n });
  });
  if (d.a === 'next') return admin('Yeni hatime geç', '<p>Bu hatim kapanır, gelecek hatim aktif olur ve yeni bir gelecek hatim açılır.</p>', pw => rpc('admin_next_hatim', { p: pw }));
  if (d.a === 'swap') return swap();
});

function claim(a) {
  const ok = act().filter(m => S.as.filter(x => x.hatim_id === a.hatim_id && x.member_id === m.id).length < (m.wants_two ? 2 : 1));
  if (!ok.length) return toast('Seçim hakkı kalan kişi yok.');
  modal(`${a.juz}. cüzü kim alıyor?`, `<select id="who">${ok.map(m => `<option value="${m.id}">${esc(m.name)}</option>`).join('')}</select>`, 'Devam', o => {
    const id = +o.querySelector('#who').value;
    confirmBox(`${esc(nameOf(id))}, ${a.juz}. cüzü almak istediğine emin misin?`, () => rpc('claim_juz', { p_member: id, p_juz: a.juz }));
  });
}

function removeMember(m) {
  const mine = S.as.filter(a => a.member_id === m.id && ['active', 'upcoming'].includes(hOf(a).status));
  const body = `<p><b>${esc(m.name)}</b> silinsin mi?</p>` + (mine.length
    ? '<p>Cüzleri kime verilsin?</p>' + mine.map(a => `<label>${hOf(a).no}. hatim, ${a.juz}. cüz</label><select data-as="${a.id}">${memOpts(m.id)}</select>`).join('') : '');
  admin('Kişiyi sil', body, (pw, o) => rpc('admin_remove_member', {
    p: pw, p_member: m.id,
    p_moves: [...o.querySelectorAll('[data-as]')].map(s => ({ assignment_id: +s.dataset.as, to_member: +s.value }))
  }));
}

function swap() {
  const hs = S.hatims.filter(h => h.status !== 'done');
  const jo = [...Array(30)].map((_, i) => `<option>${i + 1}</option>`).join('');
  admin('Cüz değiştir', `<label>Hatim</label><select id="sh">${hs.map(h => `<option value="${h.id}">${h.no}. hatim</option>`).join('')}</select>
    <div class="row2"><div style="flex:1"><label>1. cüz</label><select id="ja">${jo}</select></div>
    <div style="flex:1"><label>2. cüz</label><select id="jb">${jo}</select></div></div><p id="pv" class="legend"></p>`,
    (pw, o) => {
      const h = +o.querySelector('#sh').value, a = +o.querySelector('#ja').value, b = +o.querySelector('#jb').value;
      if (a === b) { toast('İki farklı cüz seçin.'); return false; }
      return rpc('admin_swap', { p: pw, p_hatim: h, p_a: a, p_b: b });
    });
  const o = document.querySelector('.ov:last-child'), pv = o.querySelector('#pv');
  const upd = () => {
    const h = +o.querySelector('#sh').value, g = n => nameOf((S.as.find(x => x.hatim_id === h && x.juz === +n) || {}).member_id) || 'boş';
    const a = o.querySelector('#ja').value, b = o.querySelector('#jb').value;
    pv.textContent = `${a}. cüz (${g(a)}) ⇄ ${b}. cüz (${g(b)})`;
  };
  o.querySelectorAll('select').forEach(s => s.onchange = upd);
  o.querySelector('#jb').value = 2; upd();
}

load();
setInterval(() => { if (!document.querySelector('.ov')) load(); }, 30000);
