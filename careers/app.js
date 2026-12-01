// وظائف صيت — فورم التقديم العام + لوحة الطلبات للفريق
import { CONFIG } from './config.js?v=1';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null) n.append(kid.nodeType ? kid : document.createTextNode(kid));
  return n;
};

const LABELS = {
  exp: { '0-1': 'أقل من سنة', '1-3': '1 إلى 3 سنوات', '3-5': '3 إلى 5 سنوات', '5+': 'أكثر من 5 سنوات' },
  avail: { now: 'فوراً', '2w': 'خلال أسبوعين', '1m': 'خلال شهر', '1m+': 'أكثر من شهر' },
  status: { new: 'جديد', shortlist: 'مرشّح', interview: 'مقابلة', hired: 'تم التوظيف', rejected: 'مرفوض' },
};
const STATUSES = ['new', 'shortlist', 'interview', 'hired', 'rejected'];

let sb = null;
async function client() {
  if (sb) return sb;
  const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.117.0/+esm');
  sb = createClient(CONFIG.supabaseUrl, CONFIG.supabaseAnonKey);
  return sb;
}

const fmtDate = new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Riyadh' });
const fmtNum = new Intl.NumberFormat('en-US');
const toLatinDigits = (s) => String(s)
  .replace(/[٠-٩]/g, (c) => '٠١٢٣٤٥٦٧٨٩'.indexOf(c))
  .replace(/[۰-۹]/g, (c) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(c));

let toastTimer;
function toast(text) {
  const t = $('#toast');
  t.textContent = text; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 3200);
}

/* ============================ التوجيه ============================ */
function route() {
  const admin = location.hash === '#admin';
  $('#public').hidden = admin;
  $('#admin').hidden = !admin;
  document.body.classList.toggle('is-admin', admin);
  document.title = admin ? 'لوحة طلبات التوظيف — صيت' : 'وظيفة: أخصائي إدارة وسائل التواصل والمجتمعات — صيت';
  if (admin) initAdmin();
}
addEventListener('hashchange', route);

/* ============================ الفورم العام ============================ */
const form = $('#form');
const openedAt = Date.now();
let opening = null;
let busy = false;

function normalizePhone(raw) {
  let d = toLatinDigits(raw).replace(/[\s\-().]/g, '');
  if (d.startsWith('00')) d = '+' + d.slice(2);
  if (/^05\d{8}$/.test(d)) return '+966' + d.slice(1);
  if (/^5\d{8}$/.test(d)) return '+966' + d;
  if (/^\+?9665\d{8}$/.test(d)) return '+' + d.replace(/^\+/, '');
  if (/^\+\d{8,15}$/.test(d)) return d;
  return null;
}
function cleanUrl(s) {
  if (!s) return null;
  let u = s.trim();
  if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
  try {
    const x = new URL(u);
    if (!/^https?:$/.test(x.protocol) || !x.hostname.includes('.')) return null;
    return x.href.slice(0, 300);
  } catch { return null; }
}
const isPdf = (file) => file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
function makeRef() {
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const b = crypto.getRandomValues(new Uint8Array(6));
  return 'ST-' + Array.from(b, (x) => a[x % 32]).join('');
}
const setMsg = (t) => { $('#msg').textContent = t || ''; };
function setErr(name, msg) {
  const f = form.elements[name];
  const wrap = f && f.closest('.field');
  if (!wrap) return;
  wrap.classList.add('is-invalid');
  const e = wrap.querySelector('.err');
  if (e && !e.textContent) e.textContent = msg;
}
function clearErrs() {
  $$('.field.is-invalid', form).forEach((w) => { w.classList.remove('is-invalid'); const e = w.querySelector('.err'); if (e) e.textContent = ''; });
  setMsg('');
}
function collect() {
  const f = form.elements;
  const errs = [];
  const val = (n) => (f[n].value || '').trim();

  const full_name = val('full_name');
  if (full_name.length < 2) errs.push(['full_name', 'اكتب اسمك الكامل']);

  const phone = normalizePhone(val('phone'));
  if (!phone) errs.push(['phone', 'اكتب رقم جوال صحيح، مثل 05xxxxxxxx']);

  const email = val('email').toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) errs.push(['email', 'اكتب إيميل صحيح']);

  let city = val('city');
  if (city === 'other') city = val('city_other');
  if (city.length < 2) errs.push(['city', 'اختر مدينتك']);

  const years_experience = val('years_experience');
  if (!years_experience) errs.push(['years_experience', 'اختر سنوات خبرتك']);

  const salaryRaw = toLatinDigits(val('expected_salary')).replace(/[^\d]/g, '');
  const expected_salary = salaryRaw ? Number(salaryRaw) : null;
  if (expected_salary == null || expected_salary < 1000 || expected_salary > 100000) errs.push(['expected_salary', 'اكتب الراتب المتوقع بالريال شهرياً']);

  const available_from = val('available_from');
  if (!available_from) errs.push(['available_from', 'متى تقدر تبدأ؟']);

  const linkedin_url = cleanUrl(val('linkedin_url'));
  const portfolio_url = cleanUrl(val('portfolio_url'));
  if (val('linkedin_url') && !linkedin_url) errs.push(['linkedin_url', 'الرابط غير صحيح']);
  if (val('portfolio_url') && !portfolio_url) errs.push(['portfolio_url', 'الرابط غير صحيح']);
  if (!linkedin_url && !portfolio_url) errs.push(['portfolio_url', 'نحتاج رابط LinkedIn أو رابط أعمال، واحد منهم على الأقل']);

  const file = f.cv.files[0];
  if (!file) errs.push(['cv', 'أرفق سيرتك الذاتية بصيغة PDF']);
  else if (!isPdf(file)) errs.push(['cv', 'الملف لازم يكون PDF']);
  else if (file.size > CONFIG.maxCvMb * 1024 * 1024) errs.push(['cv', `حجم الملف أكبر من ${CONFIG.maxCvMb} ميقا`]);

  const note = val('note').slice(0, 800) || null;
  if (!f.consent.checked) errs.push(['consent', 'نحتاج موافقتك على حفظ بياناتك لغرض التوظيف']);

  const source = (new URLSearchParams(location.search).get('src') || '').trim().slice(0, 40) || null;

  return { errs, file, row: { full_name, phone, email, city, years_experience, expected_salary, available_from, linkedin_url, portfolio_url, note, source } };
}
function friendly(err) {
  const m = String(err?.message || '');
  if (err?.code === '23505') return 'سبق وقدّمت على هذه الوظيفة بنفس الإيميل. لو تبي تعدّل طلبك تواصل معنا على واتساب.';
  if (/Bucket not found|does not exist|schema cache/i.test(m)) return 'خدمة التقديم غير مفعّلة حالياً. حاول بعد شوي، أو أرسل سيرتك على واتساب.';
  if (/exceeded the maximum allowed size|too large|413/i.test(m)) return `حجم الملف أكبر من ${CONFIG.maxCvMb} ميقا.`;
  if (/mime type/i.test(m)) return 'الملف لازم يكون PDF.';
  if (err?.code === '42501' || /row-level security/i.test(m)) return 'التقديم مغلق حالياً أو البيانات غير مكتملة.';
  if (err?.code === '23514') return 'في حقل بقيمة غير مقبولة. راجع البيانات وحاول مرة ثانية.';
  if (/Failed to fetch|NetworkError|Load failed|network/i.test(m)) return 'تعذّر الاتصال. تأكد من الإنترنت وحاول مرة ثانية.';
  return 'صار خطأ غير متوقع. حاول مرة ثانية، أو أرسل سيرتك على واتساب.';
}
function setBusy(on, label) {
  const b = $('#submitBtn');
  b.disabled = on;
  b.textContent = on ? (label || 'جارٍ الإرسال…') : 'أرسل طلبي';
}
function showClosed() {
  form.hidden = true;
  $('#done').hidden = true;
  $('#closed').hidden = false;
  $('#metaOpen').textContent = 'مغلق';
  $('.hd__cta').hidden = true;
}
function showDone(ref) {
  form.hidden = true;
  $('#doneRef').textContent = ref;
  $('#done').hidden = false;
  $('#apply').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
async function loadOpening() {
  try {
    const db = await client();
    const { data, error } = await db.from('job_openings').select('slug,title_ar,open').eq('slug', CONFIG.jobSlug).maybeSingle();
    if (error) throw error;
    opening = data;
    if (data && !data.open) showClosed();
  } catch (e) {
    console.warn('تعذّر قراءة حالة الوظيفة', e);
  }
}

function wirePublicForm() {
  if (!form) return;
  const citySel = form.elements.city;
  const cityOther = form.elements.city_other;
  citySel.addEventListener('change', () => {
    const other = citySel.value === 'other';
    cityOther.hidden = !other;
    if (other) cityOther.focus();
  });

  const drop = $('#drop');
  const cvInput = form.elements.cv;
  const showFile = (file) => {
    if (!file) { drop.classList.remove('has-file'); $('#fileName').textContent = ''; return; }
    drop.classList.add('has-file');
    $('#fileName').textContent = `${file.name} · ${(file.size / 1024 / 1024).toFixed(1)} MB`;
  };
  cvInput.addEventListener('change', () => showFile(cvInput.files[0]));
  ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('is-over'); }));
  ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('is-over'); }));
  drop.addEventListener('drop', (e) => {
    const f = e.dataTransfer.files[0];
    if (!f) return;
    const dt = new DataTransfer(); dt.items.add(f); cvInput.files = dt.files; showFile(f);
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;
    clearErrs();
    const { errs, file, row } = collect();
    if (errs.length) {
      errs.forEach(([n, m]) => setErr(n, m));
      const first = $('.field.is-invalid .ctl, .field.is-invalid input', form);
      if (first) first.focus({ preventScroll: false });
      setMsg('راجع الحقول المعلّمة بالأحمر.');
      return;
    }
    if (form.elements.website.value) { showDone(makeRef()); return; } // بوت
    if (Date.now() - openedAt < 2500) { setMsg('خذ وقتك وراجع البيانات، ثم أرسل مرة ثانية.'); return; }

    busy = true;
    setBusy(true, 'نرفع السيرة الذاتية…');
    try {
      const db = await client();
      const ref = makeRef();
      const path = `applications/${CONFIG.jobSlug}/${crypto.randomUUID()}.pdf`;
      const up = await db.storage.from(CONFIG.cvBucket).upload(path, file, { contentType: 'application/pdf', upsert: false, cacheControl: '3600' });
      if (up.error) throw up.error;
      setBusy(true, 'نسجّل طلبك…');
      const ins = await db.from('job_applications').insert({ ...row, ref, job_slug: CONFIG.jobSlug, cv_path: path });
      if (ins.error) throw ins.error;
      showDone(ref);
    } catch (err) {
      console.error(err);
      setMsg(friendly(err));
    } finally {
      busy = false;
      setBusy(false);
    }
  });
}

/* ============================ لوحة الطلبات ============================ */
let adminInit = false;
let me = null;
let rows = [];
let filter = 'all';
let query = '';
let current = null;

const loginMsg = (t) => { $('#loginMsg').textContent = t || ''; };
function showLogin() {
  $('#login').hidden = false;
  $('#dash').hidden = true;
  closeDrawer();
}
async function initAdmin() {
  if (adminInit) return;
  adminInit = true;
  const db = await client();
  db.auth.onAuthStateChange((event) => { if (event === 'SIGNED_OUT') showLogin(); });
  const { data: { session } } = await db.auth.getSession();

  $('#loginForm').addEventListener('submit', onLogin);
  $('#logoutBtn').addEventListener('click', async () => { await db.auth.signOut(); showLogin(); });
  $('#refreshBtn').addEventListener('click', () => refresh(true));
  $('#exportBtn').addEventListener('click', exportCsv);
  $('#toggleOpenBtn').addEventListener('click', toggleOpen);
  $('#search').addEventListener('input', (e) => { query = e.target.value.trim().toLowerCase(); renderTable(); });
  $('#drawerBk').addEventListener('click', closeDrawer);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDrawer(); });

  if (session) await enter(); else showLogin();
}
async function onLogin(e) {
  e.preventDefault();
  const db = await client();
  const email = $('#loginEmail').value.trim();
  const password = $('#loginPassword').value;
  if (!email || !password) { loginMsg('اكتب الإيميل وكلمة المرور'); return; }
  const btn = $('#loginBtn');
  btn.disabled = true; loginMsg('');
  const { error } = await db.auth.signInWithPassword({ email, password });
  btn.disabled = false;
  if (error) {
    const m = error.message || '';
    loginMsg(/Invalid login/i.test(m) ? 'الإيميل أو كلمة المرور غير صحيحة' : /not confirmed/i.test(m) ? 'أكّد إيميلك أولاً من رسالة التفعيل' : 'تعذّر الدخول: ' + m);
    return;
  }
  await enter();
}
async function enter() {
  const db = await client();
  const { data: profile, error } = await db.rpc('claim_access');
  if (error || !profile || !['admin', 'leader'].includes(profile.role)) {
    await db.auth.signOut();
    loginMsg('حسابك ما عنده صلاحية الاطلاع على الطلبات. يحتاج رتبة قائد أو مدير في نظام أداء صيت.');
    showLogin();
    return;
  }
  me = profile;
  $('#who').textContent = profile.full_name || profile.email || '';
  $('#login').hidden = true;
  $('#dash').hidden = false;
  await refresh();
}
async function refresh(manual) {
  const db = await client();
  const [a, o] = await Promise.all([
    db.from('job_applications').select('*').eq('job_slug', CONFIG.jobSlug).order('created_at', { ascending: false }),
    db.from('job_openings').select('*').eq('slug', CONFIG.jobSlug).maybeSingle(),
  ]);
  if (a.error) { toast('تعذّر تحميل الطلبات: ' + a.error.message); return; }
  rows = a.data || [];
  opening = o.data || opening;
  renderDash();
  if (manual) toast('تم التحديث');
}
function renderDash() {
  $('#jobTitle').textContent = opening?.title_ar || CONFIG.jobSlug;
  const btn = $('#toggleOpenBtn');
  btn.textContent = opening?.open === false ? 'فتح التقديم' : 'إغلاق التقديم';
  btn.classList.toggle('btn--sand', opening?.open === false);

  const counts = { all: rows.length };
  STATUSES.forEach((s) => { counts[s] = rows.filter((r) => r.status === s).length; });
  const tiles = $('#tiles');
  tiles.replaceChildren(
    ...['all', ...STATUSES].map((k) => el('button', {
      type: 'button', class: 'tile' + (filter === k ? ' is-on' : ''),
      onclick: () => { filter = k; renderDash(); },
    }, el('b', { text: fmtNum.format(counts[k]) }), el('span', { text: k === 'all' ? 'كل الطلبات' : LABELS.status[k] })))
  );
  renderTable();
}
function visibleRows() {
  return rows.filter((r) => (filter === 'all' || r.status === filter) &&
    (!query || [r.full_name, r.email, r.phone, r.city, r.ref].some((v) => String(v || '').toLowerCase().includes(query))));
}
function renderTable() {
  const list = visibleRows();
  $('#count').textContent = `${fmtNum.format(list.length)} من ${fmtNum.format(rows.length)}`;
  $('#empty').hidden = list.length > 0;
  $('#tbody').replaceChildren(...list.map((r) => el('tr', { onclick: () => openDrawer(r) },
    el('td', { class: 'name' }, el('b', { text: r.full_name }), el('small', { text: r.email })),
    el('td', { text: r.city }),
    el('td', { text: LABELS.exp[r.years_experience] || r.years_experience }),
    el('td', { class: 'num', text: r.expected_salary != null ? fmtNum.format(r.expected_salary) + ' ر.س' : '—' }),
    el('td', { text: LABELS.avail[r.available_from] || r.available_from }),
    el('td', { text: r.source || '—' }),
    el('td', { class: 'num', text: fmtDate.format(new Date(r.created_at)) }),
    el('td', {}, pill(r.status)),
  )));
}
const pill = (s) => el('span', { class: 'pill pill--' + s, text: LABELS.status[s] || s });

async function openDrawer(r) {
  current = r;
  const d = $('#drawer');
  const link = (href, text) => href ? el('a', { href, target: '_blank', rel: 'noopener', text: text || href }) : '—';
  const waDigits = String(r.phone || '').replace(/\D/g, '');
  const cvBtn = el('a', { class: 'btn btn--sand btn--sm', href: '#', target: '_blank', rel: 'noopener', text: 'جارٍ تجهيز السيرة الذاتية…', 'aria-disabled': 'true' });
  cvBtn.addEventListener('click', (e) => { if (cvBtn.getAttribute('aria-disabled') === 'true') e.preventDefault(); });

  const statusSel = el('select', { class: 'ctl', id: 'statusSel' }, ...STATUSES.map((s) => el('option', { value: s, text: LABELS.status[s], selected: s === r.status })));
  const notes = el('textarea', { class: 'ctl', id: 'notesTa', placeholder: 'ملاحظات الفريق (ما يشوفها المتقدم)' });
  notes.value = r.admin_notes || '';
  const saveBtn = el('button', { type: 'button', class: 'btn btn--sand', text: 'حفظ' });
  saveBtn.addEventListener('click', async () => {
    saveBtn.disabled = true;
    const patch = { status: statusSel.value, admin_notes: notes.value.trim() };
    const db = await client();
    const { error } = await db.from('job_applications').update(patch).eq('id', r.id);
    saveBtn.disabled = false;
    if (error) { toast('ما انحفظ: ' + error.message); return; }
    Object.assign(r, patch);
    renderDash();
    toast('تم الحفظ');
  });

  d.replaceChildren(
    el('div', { class: 'drawer__head' },
      el('div', {}, el('h3', { text: r.full_name }), el('div', { class: 'ref', text: r.ref })),
      el('button', { type: 'button', class: 'x', 'aria-label': 'إغلاق', text: '✕', onclick: closeDrawer })),
    el('div', {}, pill(r.status)),
    el('dl', { class: 'kv' },
      el('dt', { text: 'الجوال' }), el('dd', { class: 'ltr' }, link('tel:' + r.phone, r.phone), ' · ', link('https://wa.me/' + waDigits, 'واتساب')),
      el('dt', { text: 'الإيميل' }), el('dd', { class: 'ltr' }, link('mailto:' + r.email, r.email)),
      el('dt', { text: 'المدينة' }), el('dd', { text: r.city }),
      el('dt', { text: 'الخبرة' }), el('dd', { text: LABELS.exp[r.years_experience] || r.years_experience }),
      el('dt', { text: 'الراتب المتوقع' }), el('dd', { text: r.expected_salary != null ? fmtNum.format(r.expected_salary) + ' ريال / شهر' : '—' }),
      el('dt', { text: 'التوفر' }), el('dd', { text: LABELS.avail[r.available_from] || r.available_from }),
      el('dt', { text: 'LinkedIn' }), el('dd', { class: 'ltr' }, link(r.linkedin_url)),
      el('dt', { text: 'الأعمال' }), el('dd', { class: 'ltr' }, link(r.portfolio_url)),
      el('dt', { text: 'المصدر' }), el('dd', { text: r.source || '—' }),
      el('dt', { text: 'التاريخ' }), el('dd', { class: 'ltr', text: fmtDate.format(new Date(r.created_at)) }),
    ),
    el('div', { class: 'actions' }, cvBtn),
    r.note ? el('div', {}, el('p', { class: 'hint', text: 'ليش هو المناسب؟' }), el('div', { class: 'note', text: r.note })) : null,
    el('hr'),
    el('div', { class: 'field' }, el('label', { for: 'statusSel', text: 'الحالة' }), statusSel),
    el('div', { class: 'field' }, el('label', { for: 'notesTa', text: 'ملاحظات الفريق' }), notes),
    el('div', { class: 'actions' }, saveBtn),
  );
  $('#drawerBk').hidden = false;
  d.hidden = false;
  d.scrollTop = 0;

  try {
    const db = await client();
    const { data, error } = await db.storage.from(CONFIG.cvBucket).createSignedUrl(r.cv_path, 60 * 15);
    if (error) throw error;
    if (current !== r) return;
    cvBtn.href = data.signedUrl;
    cvBtn.textContent = 'فتح السيرة الذاتية (PDF)';
    cvBtn.removeAttribute('aria-disabled');
  } catch (e) {
    cvBtn.textContent = 'تعذّر فتح السيرة الذاتية';
    console.warn(e);
  }
}
function closeDrawer() {
  current = null;
  const d = $('#drawer');
  if (d) { d.hidden = true; $('#drawerBk').hidden = true; }
}
async function toggleOpen() {
  if (!opening) return;
  const next = !opening.open;
  const db = await client();
  const { error } = await db.from('job_openings').update({ open: next }).eq('slug', CONFIG.jobSlug);
  if (error) { toast('ما تغيّرت الحالة: ' + error.message); return; }
  opening.open = next;
  renderDash();
  toast(next ? 'التقديم مفتوح الآن' : 'تم إغلاق التقديم');
}
function exportCsv() {
  const head = ['رقم الطلب', 'الاسم', 'الجوال', 'الإيميل', 'المدينة', 'الخبرة', 'الراتب المتوقع', 'التوفر', 'LinkedIn', 'الأعمال', 'المصدر', 'الحالة', 'ملاحظات', 'التاريخ', 'نبذة'];
  const esc = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const lines = visibleRows().map((r) => [
    r.ref, r.full_name, r.phone, r.email, r.city, LABELS.exp[r.years_experience] || r.years_experience, r.expected_salary ?? '',
    LABELS.avail[r.available_from] || r.available_from, r.linkedin_url || '', r.portfolio_url || '', r.source || '',
    LABELS.status[r.status] || r.status, r.admin_notes || '', fmtDate.format(new Date(r.created_at)), r.note || '',
  ].map(esc).join(','));
  const csv = '﻿' + [head.map(esc).join(','), ...lines].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `seet-applications-${CONFIG.jobSlug}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* ============================ تشغيل ============================ */
wirePublicForm();
route();
loadOpening();
