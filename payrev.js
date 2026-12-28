/* ===== مراجعة الرواتب: مقارنة كشف الرواتب بملف البنك =====
   المعالجة كلها على جهازه: الملفان يتقروا في المتصفح ومش بيترفعوا على أي سيرفر،
   ومش بيتحفظوا في أي مكان — بيفضلوا في الذاكرة لحد ما يقفل الصفحة أو يختار ملف تاني. */
var PR = { A: null, B: null, busy: false, lib: 0 };

function prLib(cb){
  if (window.XLSX) { cb(''); return; }
  if (PR.lib === 2) { cb('تعذّر تحميل أداة قراءة الملفات — تحقق من الاتصال وأعد المحاولة.'); return; }
  var s = document.createElement('script');
  s.src = 'xlsx.full.min.js?v=1';
  s.onload = function(){ cb(''); };
  s.onerror = function(){ PR.lib = 2; cb('تعذّر تحميل أداة قراءة الملفات — تحقق من الاتصال وأعد المحاولة.'); };
  document.head.appendChild(s);
}

function panePayrev(){
  var h = '';
  h += '<div class="card"><div class="fh">مراجعة الرواتب</div>';
  h += '<div class="mt" style="font-size:11.5px;line-height:1.8;margin:0 2px 10px">'
     + 'ارفع كشف الرواتب وملف البنك، وتظهر الفروق: الأرقام والإجماليات، ثم فروق الأسماء العربية، ثم الترتيب، ثم ملاحظات ملف البنك. '
     + 'الملفان يُقرآن داخل المتصفح فقط ولا يُرفعان إلى أي مكان ولا يُحفظان بعد المقارنة.'
     + '</div>';
  h += '<div style="display:flex;gap:10px;flex-wrap:wrap">';
  h += prPick_('A', 'كشف الرواتب (الأرام)', PR.A);
  h += prPick_('B', 'ملف البنك (الأسماء والآيبان)', PR.B);
  h += '</div>';
  h += '<div style="margin-top:10px;display:flex;gap:8px;align-items:center;flex-wrap:wrap">'
     + '<button class="btn2" onclick="prRun()">قارن الملفين</button>'
     + '<button class="btn2" onclick="prFixRun()">تنزيل الملفين بالأسماء الصحيحة</button>'
     + '<button class="btn2" onclick="prClear()">مسح الملفين</button>'
     + '<span id="prMsg" style="font-size:12.5px"></span></div>';
  h += '<div id="prOut" style="margin-top:12px">' + (PR.out || '') + '</div>';
  h += '<div id="prFixOut" style="margin-top:12px"></div>';
  h += '</div>';
  return h;
}

function prPick_(k, label, st){
  var h = '<div style="flex:1;min-width:240px;border:1px dashed #2a3342;border-radius:10px;padding:10px">';
  h += '<div style="font-size:12.5px;font-weight:800;margin-bottom:6px">' + esc(label) + '</div>';
  h += '<input type="file" id="prFile' + k + '" accept=".xls,.xlsx" onchange="prChoose(\'' + k + '\', this)" style="font-size:12px;max-width:100%">';
  if (st){
    h += '<div class="mt" style="font-size:11.5px;margin-top:6px">' + esc(st.file) + ' · ' + st.rows.length + ' صف · الورقة: ' + esc(st.sheet) + '</div>';
    h += '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">';
    h += '<label style="font-size:11.5px">عمود الاسم: <select id="prName' + k + '" class="inp" onchange="prRemap(\'' + k + '\')">' + prOpts_(st, st.nameCol) + '</select></label>';
    h += '<label style="font-size:11.5px">عمود المبلغ: <select id="prAmt' + k + '" class="inp" onchange="prRemap(\'' + k + '\')">' + prOpts_(st, st.amtCol) + '</select></label>';
    h += '</div>';
  }
  h += '</div>';
  return h;
}

function prOpts_(st, cur){
  var h = '';
  for (var i = 0; i < st.head.length; i++){
    var t = String(st.head[i] || '').trim();
    if (!t) continue;
    h += '<option value="' + i + '"' + (Number(cur) === i ? ' selected' : '') + '>' + esc(t.slice(0, 28)) + '</option>';
  }
  h += '<option value="-1"' + (Number(cur) < 0 ? ' selected' : '') + '>— بدون —</option>';
  return h;
}

function prMsg_(t){ var e = document.getElementById('prMsg'); if (e) e.textContent = t || ''; }

function prClear(){
  PR.A = null; PR.B = null; PR.out = '';
  renderPane();
}

function prChoose(k, input){
  var f = input && input.files && input.files[0];
  if (!f) return;
  var nm = String(f.name || '');
  if (!/\.(xls|xlsx)$/i.test(nm)){ prMsg_('الملف «' + nm + '» ليس ملف إكسل (.xls أو .xlsx).'); input.value = ''; return; }
  prMsg_('جارٍ قراءة «' + nm + '»…');
  prLib(function(err){
    if (err){ prMsg_(err); return; }
    var rd = new FileReader();
    rd.onerror = function(){ prMsg_('تعذّرت قراءة الملف — جرّب ملفًا آخر.'); };
    rd.onload = function(){
      setTimeout(function(){
        var st = null, why = '';
        try { st = prParse(rd.result, nm); } catch (e) { why = String(e && e.message ? e.message : e); }
        if (!st){ prMsg_('تعذّر قراءة «' + nm + '»' + (why ? ': ' + why : '') + ' — تأكد أنه ملف إكسل سليم.'); return; }
        st.file = nm;
        if (k === 'A') PR.A = st; else PR.B = st;
        PR.out = '';
        prMsg_('تمت قراءة «' + nm + '».');
        renderPane();
      }, 30);
    };
    rd.readAsArrayBuffer(f);
  });
}

/* قراءة الملف: كل الأوراق، ونختار الورقة اللي فيها أكبر جدول */
function prParse(buf, nm){
  var wb = XLSX.read(new Uint8Array(buf), { type: 'array', cellDates: false });
  var best = null, bestScore = -1;
  for (var i = 0; i < wb.SheetNames.length; i++){
    var name = wb.SheetNames[i];
    var ws = wb.Sheets[name];
    if (!ws) continue;
    var rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '', blankrows: false });
    var score = rows.length;
    if (score > bestScore){ bestScore = score; best = { sheet: name, rows: rows }; }
  }
  if (!best || !best.rows.length) return null;
  var st = { sheet: best.sheet, rows: best.rows, head: [], nameCol: -1, amtCol: -1, serialCol: -1, ibanCol: -1, bankCol: -1, headRow: -1 };
  prDetect(st);
  return st;
}

/* نلاقي صف العناوين وأعمدة الاسم والمبلغ بالكلمات المفتاحية */
/* تنظيف نص العنوان قبل قراءة الكلمات المفتاحية: التطويل والتشكيل بيلغوا المطابقة
   («الأســــــــم» مش هيتقري «الاسم» من غيره) */
function prHeadTxt(v){
  return String(v == null ? '' : v)
    .replace(/[\u0640\u064B-\u0652]/g, '')
    .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ').trim();
}

function prDetect(st){
  var rows = st.rows, hr = -1, bestN = -1;
  for (var r = 0; r < Math.min(rows.length, 20); r++){
    var row = rows[r] || [], filled = 0, hits = 0;
    for (var c = 0; c < row.length; c++){
      var t = prHeadTxt(row[c]);
      if (!t) continue;
      filled++;
      if (/اسم|الاسم|الموظف|name/i.test(t)) hits += 2;
      if (/صافي|الراتب|راتب|المبلغ|الاجمالي|الإجمالي|amount|net|salary/i.test(t)) hits += 2;
      if (/iban|ايبان|آيبان|الحساب/i.test(t)) hits++;
    }
    var sc = hits * 10 + filled;
    if (filled >= 2 && sc > bestN){ bestN = sc; hr = r; }
  }
  if (hr < 0) hr = 0;
  st.headRow = hr;
  var head = rows[hr] || [];
  st.head = head.map(function(x){ return String(x == null ? '' : x).trim(); });
  st.headTxt = head.map(prHeadTxt);
  var nA = -1, nE = -1, a = -1, s = -1, ib = -1, bk = -1, aNet = -1;
  for (var i = 0; i < st.head.length; i++){
    var t = st.headTxt[i];
    if (!t) continue;
    if (nA < 0 && /اسم|الموظف/.test(t)) nA = i;
    else if (nE < 0 && /name/i.test(t)) nE = i;
    /* «الصافي» هو المبلغ اللي بيتقارن؛ «الراتب» بديل بس لو مفيش صافي */
    if (aNet < 0 && /صافي|net/i.test(t)) aNet = i;
    if (a < 0 && /الراتب|راتب|المبلغ|الاجمالي|amount|salary/i.test(t)) a = i;
    if (s < 0 && /تسلسل|مسلسل/.test(t)) s = i;
    if (ib < 0 && /iban|ايبان|آيبان|الحساب/i.test(t)) ib = i;
    if (bk < 0 && /بنك|bank/i.test(t)) bk = i;
  }
  st.nameCol = nA >= 0 ? nA : (nE >= 0 ? nE : 0);
  st.amtCol = aNet >= 0 ? aNet : a;
  st.serialCol = s;
  st.ibanCol = ib;
  st.bankCol = bk;
}

function prRemap(k){
  var st = (k === 'A') ? PR.A : PR.B;
  if (!st) return;
  var n = document.getElementById('prName' + k), a = document.getElementById('prAmt' + k);
  st.nameCol = n ? Number(n.value) : st.nameCol;
  st.amtCol = a ? Number(a.value) : st.amtCol;
  PR.out = '';
}

/* نطلّع صفوف نظيفة: اسم، مبلغ، تسلسل، آيبان، بنك */
function prRows(st){
  var out = [], rows = st.rows, hr = st.headRow;
  for (var r = hr + 1; r < rows.length; r++){
    var row = rows[r] || [];
    var nm = st.nameCol >= 0 ? String(row[st.nameCol] == null ? '' : row[st.nameCol]).trim() : '';
    var amt = st.amtCol >= 0 ? prNum(row[st.amtCol]) : null;
    var ser = st.serialCol >= 0 ? String(row[st.serialCol] == null ? '' : row[st.serialCol]).trim() : '';
    if (!nm) continue;                                   /* سطر إجمالي أو فاضي */
    if (/^(الإجمالي|الاجمالي|total|المجموع|جملة|الجملة)/i.test(nm)) continue;
    if (!ser && amt === null) continue;                   /* سطر ملاحظات، مش موظف */
    out.push({
      row: r + 1,
      name: nm,
      key: prNorm(nm),
      amt: amt,
      serial: st.serialCol >= 0 ? String(row[st.serialCol] == null ? '' : row[st.serialCol]).trim() : '',
      iban: st.ibanCol >= 0 ? String(row[st.ibanCol] == null ? '' : row[st.ibanCol]).trim() : '',
      bank: st.bankCol >= 0 ? String(row[st.bankCol] == null ? '' : row[st.bankCol]).trim() : ''
    });
  }
  return out;
}

function prNum(v){
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return isFinite(v) ? Math.round(v * 100) / 100 : null;
  var t = String(v).replace(/[٠-٩]/g, function(c){ return String(c.charCodeAt(0) - 0x0660); })
                   .replace(/[،,\s]/g, '').replace(/[^0-9.\-]/g, '');
  if (!t || t === '-' || t === '.') return null;
  var n = Number(t);
  return isFinite(n) ? Math.round(n * 100) / 100 : null;
}

/* توحيد الاسم العربي: تشكيل، أ/إ/آ، ى/ي، ة/ه، تطويل، مسافات */
function prNorm(s){
  return String(s == null ? '' : s)
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/[^\u0621-\u064Aa-zA-Z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ').trim().toLowerCase();
}

function prLev(a, b){
  a = String(a || ''); b = String(b || '');
  var m = a.length, n = b.length;
  if (!m) return n; if (!n) return m;
  var prev = [], cur = [], i, j;
  for (j = 0; j <= n; j++) prev[j] = j;
  for (i = 1; i <= m; i++){
    cur[0] = i;
    for (j = 1; j <= n; j++){
      var cost = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
    }
    prev = cur.slice(0);
  }
  return prev[n];
}
function prSim(a, b){
  var L = Math.max(String(a || '').length, String(b || '').length);
  if (!L) return 1;
  return 1 - prLev(a, b) / L;
}

function prKv_(k, v){
  return '<div class="num"><div class="k">' + esc(k) + '</div><div class="v">' + esc(String(v)) + '</div></div>';
}
function prMoney(n){
  if (n === null || n === undefined) return '—';
  var v = Math.round(Number(n) * 100) / 100;
  var s = String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (v < 0 ? '-' : '') + s;
}

function prRun(){
  if (!PR.A || !PR.B){ prMsg_('اختر الملفين أولًا.'); return; }
  prMsg_('جارٍ المطابقة…');
  setTimeout(prCompare, 30);
}

function prCompare(){
  var A = prRows(PR.A), B = prRows(PR.B);
  if (!A.length || !B.length){
    document.getElementById('prOut').innerHTML = '<div class="card"><div class="err">لم أجد صفوفًا فيها اسم في أحد الملفين — تأكد من عمود الاسم.</div></div>';
    prMsg_(''); return;
  }
  var i, j, usedB = {}, pairs = [], onlyA = [], onlyB = [];
  var byKeyB = {};
  for (j = 0; j < B.length; j++){ if (!byKeyB[B[j].key]) byKeyB[B[j].key] = B[j]; }

  /* 1) تطابق تام بعد التوحيد */
  for (i = 0; i < A.length; i++){
    var hit = byKeyB[A[i].key];
    if (hit && !usedB[hit.row]){ usedB[hit.row] = 1; pairs.push({ a: A[i], b: hit, exact: true }); A[i].m = 1; }
  }
  /* 2) الأقرب بالتشابه للأسماء اللي مالقيتش تطابق تام */
  for (i = 0; i < A.length; i++){
    if (A[i].m) continue;
    var best = null, bs = 0;
    for (j = 0; j < B.length; j++){
      if (usedB[B[j].row]) continue;
      var s = prSim(A[i].key, B[j].key);
      if (s > bs){ bs = s; best = B[j]; }
    }
    if (best && bs >= 0.8){ usedB[best.row] = 1; pairs.push({ a: A[i], b: best, exact: false, sim: bs }); A[i].m = 1; }
    else onlyA.push(A[i]);
  }
  for (j = 0; j < B.length; j++) if (!usedB[B[j].row]) onlyB.push(B[j]);

  /* 3) الأرقام */
  var sumA = 0, sumB = 0, nA = 0, nB = 0;
  A.forEach(function(x){ if (x.amt !== null){ sumA += x.amt; nA++; } });
  B.forEach(function(x){ if (x.amt !== null){ sumB += x.amt; nB++; } });
  var diffs = [];
  pairs.forEach(function(p){
    if (p.a.amt === null && p.b.amt === null) return;
    var d = (Number(p.a.amt) || 0) - (Number(p.b.amt) || 0);
    if (Math.abs(d) > 0.004) diffs.push({ p: p, d: d });
  });
  diffs.sort(function(x, y){ return Math.abs(y.d) - Math.abs(x.d); });

  /* 4) الترتيب: ترتيب الصفوف، والتسلسل منفصل */
  var moved = [];
  pairs.forEach(function(p, idx){
    if (p.a.row && p.b.row){
      var posA = A.findIndex(function(x){ return x.row === p.a.row; });
      var posB = B.findIndex(function(x){ return x.row === p.b.row; });
      if (posA !== posB) moved.push({ p: p, posA: posA + 1, posB: posB + 1 });
    }
  });
  var serialDiff = [];
  pairs.forEach(function(p){
    if (p.a.serial && p.b.serial && String(p.a.serial) !== String(p.b.serial)) serialDiff.push(p);
  });

  /* 5) ملاحظات ملف البنك */
  var ibans = {}, dupIban = [], noIban = [], noBank = [];
  B.forEach(function(x){
    var k = String(x.iban || '').replace(/\s/g, '');
    if (!k) { noIban.push(x); return; }
    if (ibans[k]) dupIban.push({ iban: k, one: ibans[k], two: x }); else ibans[k] = x;
    if (!x.bank) noBank.push(x);
  });

  var h = '';
  h += '<div class="card"><div class="fh">1) الأرقام والإجماليات</div>';
  var exactN = pairs.filter(function(p){ return p.exact; }).length;
  var nearN = pairs.filter(function(p){ return !p.exact; }).length;
  h += '<div class="nums" style="flex-wrap:wrap;margin:0 0 8px">'
     + prKv_('صفوف كشف الرواتب', A.length)
     + prKv_('صفوف ملف البنك', B.length)
     + prKv_('أسماء متطابقة', exactN)
     + prKv_('أسماء متقاربة (تحتاج مراجعة)', nearN)
     + prKv_('فروق في المبالغ', diffs.length)
     + '</div>';
  h += '<table style="width:100%;border-collapse:collapse;font-size:12px"><tr style="opacity:.75"><td>البند</td><td>كشف الرواتب</td><td>ملف البنك</td><td>الفرق</td></tr>'
     + '<tr><td>الإجمالي</td><td class="money">' + prMoney(sumA) + '</td><td class="money">' + prMoney(sumB) + '</td><td class="money" style="color:' + (Math.abs(sumA - sumB) > 0.004 ? 'var(--red)' : 'var(--green)') + '">' + prMoney(sumA - sumB) + '</td></tr>'
     + '<tr><td>عدد الصفوف بمبلغ</td><td>' + nA + '</td><td>' + nB + '</td><td>' + (nA - nB) + '</td></tr>'
     + '</table>';
  if (diffs.length){
    h += '<div style="margin-top:10px;font-weight:800;font-size:12.5px">فروق المبالغ (' + diffs.length + ')</div>';
    diffs.forEach(function(x){
      h += '<div class="res" style="cursor:default"><div style="flex:1;min-width:0"><div class="nm">' + esc(x.p.a.name) + '</div>'
         + '<div class="mt">صف ' + x.p.a.row + ' في كشف الرواتب · صف ' + x.p.b.row + ' في ملف البنك</div></div>'
         + '<div class="amt money" style="color:var(--red)">' + prMoney(x.d) + '<div class="mt" style="font-size:10.5px">' + prMoney(x.p.a.amt) + ' ← ' + prMoney(x.p.b.amt) + '</div></div></div>';
    });
  } else {
    h += '<div class="mt" style="margin-top:8px;color:var(--green)">لا فروق في مبالغ الأسماء المتطابقة.</div>';
  }
  h += '</div>';

  /* 2) فروق الأسماء */
  h += '<div class="card"><div class="fh">2) فروق الأسماء العربية</div>';
  var nameDiffs = pairs.filter(function(p){ return !p.exact; });
  if (!nameDiffs.length && !onlyA.length && !onlyB.length){
    h += '<div class="mt" style="color:var(--green)">كل الأسماء متطابقة حرفيًا بعد توحيد الهمزات والتاء المربوطة.</div>';
  } else {
    nameDiffs.forEach(function(p){
      h += '<div class="res" style="cursor:default"><div style="flex:1;min-width:0">'
         + '<div class="nm">صف ' + p.a.row + ' (كشف) / صف ' + p.b.row + ' (بنك) · تشابه ' + Math.round(p.sim * 100) + '%</div>'
         + '<div class="mt">كشف الرواتب: ' + esc(p.a.name) + '</div>'
         + '<div class="mt">ملف البنك: ' + esc(p.b.name) + '</div></div></div>';
    });
    onlyA.forEach(function(x){
      h += '<div class="res" style="cursor:default"><div style="flex:1;min-width:0"><div class="nm">' + esc(x.name) + '</div>'
         + '<div class="mt">صف ' + x.row + ' · موجود في كشف الرواتب فقط</div></div></div>';
    });
    onlyB.forEach(function(x){
      h += '<div class="res" style="cursor:default"><div style="flex:1;min-width:0"><div class="nm">' + esc(x.name) + '</div>'
         + '<div class="mt">صف ' + x.row + ' · موجود في ملف البنك فقط</div></div></div>';
    });
  }
  h += '</div>';

  /* 3) الترتيب */
  h += '<div class="card"><div class="fh">3) الترتيب</div>';
  h += '<div class="mt" style="font-size:11.5px;margin-bottom:6px">ترتيب الصفوف (مين قبل مين) منفصل عن أرقام التسلسل — كل واحد في بنده.</div>';
  if (!moved.length){
    h += '<div class="mt" style="color:var(--green)">ترتيب الأسماء واحد في الملفين.</div>';
  } else {
    h += '<div style="font-weight:800;font-size:12.5px;margin:6px 0">أسماء مكانها اتغيّر (' + moved.length + ')</div>';
    moved.forEach(function(x){
      h += '<div class="res" style="cursor:default"><div style="flex:1;min-width:0"><div class="nm">' + esc(x.p.a.name) + '</div>'
         + '<div class="mt">في كشف الرواتب رقم ' + x.posA + ' · في ملف البنك رقم ' + x.posB + '</div></div></div>';
    });
  }
  if (serialDiff.length){
    h += '<div style="font-weight:800;font-size:12.5px;margin:10px 0 6px">أرقام التسلسل مختلفة (' + serialDiff.length + ')</div>';
    serialDiff.forEach(function(p){
      h += '<div class="res" style="cursor:default"><div style="flex:1;min-width:0"><div class="nm">' + esc(p.a.name) + '</div>'
         + '<div class="mt">التسلسل في كشف الرواتب: ' + esc(p.a.serial) + ' · في ملف البنك: ' + esc(p.b.serial) + '</div></div></div>';
    });
  } else {
    h += '<div class="mt" style="margin-top:8px;color:var(--green)">لا فرق في أرقام التسلسل.</div>';
  }
  h += '</div>';

  /* 4) ملاحظات ملف البنك */
  h += '<div class="card"><div class="fh">4) ملاحظات على ملف البنك</div>';
  if (!PR.B.ibanCol) h += '<div class="mt" style="color:#fde68a">لم أجد عمود آيبان في ملف البنك.</div>';
  if (noIban.length){
    h += '<div style="font-weight:800;font-size:12.5px;margin:6px 0">بدون آيبان (' + noIban.length + ')</div>';
    noIban.slice(0, 40).forEach(function(x){
      h += '<div class="res" style="cursor:default"><div style="flex:1;min-width:0"><div class="nm">' + esc(x.name) + '</div><div class="mt">صف ' + x.row + '</div></div></div>';
    });
  }
  if (dupIban.length){
    h += '<div style="font-weight:800;font-size:12.5px;margin:10px 0 6px">آيبان مكرر (' + dupIban.length + ')</div>';
    dupIban.slice(0, 20).forEach(function(x){
      h += '<div class="res" style="cursor:default"><div style="flex:1;min-width:0"><div class="nm">' + esc(x.iban) + '</div>'
         + '<div class="mt">' + esc(x.one.name) + ' (صف ' + x.one.row + ') و' + esc(x.two.name) + ' (صف ' + x.two.row + ')</div></div></div>';
    });
  }
  if (noBank.length){
    h += '<div class="mt" style="margin-top:8px;color:#fde68a">صفوف بدون اسم بنك: ' + noBank.length + '</div>';
  }
  if (!noIban.length && !dupIban.length && PR.B.ibanCol) h += '<div class="mt" style="color:var(--green)">كل صف فيه آيبان، ولا يوجد آيبان مكرر.</div>';
  h += '</div>';

  PR.out = h;
  document.getElementById('prOut').innerHTML = h;
  prMsg_('تمت المقارنة.');
}

/* ===== تصحيح أسماء الموظفين من قاعدة البيانات =====
   يطلّع ملفين بنفس أعمدة وترتيب الملف الأصلي. الاسم يتغيّر بس لو انطابق مع موظف
   في قاعدة البوابة. اللي ما انطابقش يفضل زي ما هو بالحرف ويظهر في قائمة تحته،
   ومعه أقرب الأسماء من القاعدة عشان يراجعها بنفسه. */
var PR_FIX = { min: 0.88, margin: 0.04, dice: 0.6 };

function prEmpIndex(){
  var out = [], seen = {};
  ((M && M.employees) || []).forEach(function(e){
    var nm = String(e.name || '').trim();
    if (!nm) return;
    var k = prNorm(nm);
    if (!k || seen[k]) return;
    seen[k] = 1;
    out.push({ name: nm, key: k, code: e.code || '' });
  });
  return out;
}

function prTokens(k){ return String(k || '').split(' ').filter(function(x){ return !!x; }); }

function prDice(a, b){
  var A = prTokens(a), B = prTokens(b), used = {}, common = 0, i, j;
  for (i = 0; i < A.length; i++){
    for (j = 0; j < B.length; j++){
      if (used[j]) continue;
      if (A[i] === B[j]) { used[j] = 1; common++; break; }
    }
  }
  var tot = A.length + B.length;
  return tot ? (2 * common) / tot : 0;
}

function prScore(a, b){
  return 0.6 * prDice(a, b) + 0.4 * prSim(a, b);
}

function prBestMatch(key, emp){
  var best = null, second = null;
  for (var i = 0; i < emp.length; i++){
    var s = prScore(key, emp[i].key);
    if (!best || s > best.s){ second = best; best = { s: s, e: emp[i], dice: prDice(key, emp[i].key) }; }
    else if (!second || s > second.s) second = { s: s, e: emp[i], dice: prDice(key, emp[i].key) };
  }
  return { best: best, second: second };
}

/* القرار: نغيّر الاسم بس لو المطابقة واضحة ووحيدة؛ وإلا نسيبه زي ما هو.
   الترتيب: تطابق تام ← نفس الاسم بدون مسافات (عبدالله = عبد الله) ← كلمة ناقصة أو زايدة
   بشرط إن أول كلمة (الاسم الأول) وآخر كلمة (اسم العائلة) متطابقين ← كلمة واحدة مختلفة
   بحرفين أو أقل ← تشابه عالٍ بفارق واضح. وأي حالة فيها أكثر من مرشح = ما نغيّرش. */
function prCompact(k){ return String(k || '').replace(/ /g, ''); }

function prSubseq(short, long_){
  var j = 0;
  for (var i = 0; i < short.length; i++){
    while (j < long_.length && long_[j] !== short[i]) j++;
    if (j >= long_.length) return false;
    j++;
  }
  return true;
}

function prOneDiff(A, B){
  if (A.length !== B.length) return false;
  var diff = [];
  for (var i = 0; i < A.length; i++) if (A[i] !== B[i]) diff.push([A[i], B[i]]);
  return diff.length === 1 && prLev(diff[0][0], diff[0][1]) <= 2;
}

function prDecide(name, emp){
  var key = prNorm(name);
  if (!key) return { ok: false, cands: [] };
  var A = prTokens(key), i;
  var first = A.length ? A[0] : '', last = A.length ? A[A.length - 1] : '';
  for (i = 0; i < emp.length; i++) if (emp[i].key === key) return { ok: true, emp: emp[i], score: 1, gap: 1, cands: [] };
  var ck = prCompact(key);
  for (i = 0; i < emp.length; i++) if (prCompact(emp[i].key) === ck) return { ok: true, emp: emp[i], score: 1, gap: 1, cands: [] };

  var subs = [], sups = [];
  for (i = 0; i < emp.length; i++){
    var B = prTokens(emp[i].key);
    if (!B.length || B[0] !== first || B[B.length - 1] !== last) continue;
    if (A.length >= 2 && B.length > A.length && (B.length - A.length) <= 2 && prSubseq(A, B)) subs.push(emp[i]);
    if (A.length >= 3 && B.length < A.length && (A.length - B.length) <= 2 && prSubseq(B, A)) sups.push(emp[i]);
  }
  if (subs.length === 1 && !sups.length) return { ok: true, emp: subs[0], score: 0.95, gap: 1, cands: [] };
  if (sups.length === 1 && !subs.length) return { ok: true, emp: sups[0], score: 0.95, gap: 1, cands: [] };
  if (!subs.length && !sups.length){
    var uniq = [];
    for (i = 0; i < emp.length; i++){
      var B2 = prTokens(emp[i].key);
      if (B2.length && B2[0] === first && prOneDiff(A, B2)) uniq.push(emp[i]);
    }
    if (uniq.length === 1) return { ok: true, emp: uniq[0], score: 0.9, gap: 1, cands: [] };
  }

  var m = prBestMatch(key, emp);
  var b = m.best, sc = m.second;
  var gap = sc ? (b.s - sc.s) : 1;
  var ok = !!b && b.s >= PR_FIX.min && b.dice >= PR_FIX.dice && gap >= PR_FIX.margin && !subs.length && !sups.length
           && prTokens(b.e.key)[0] === first;
  if (ok) return { ok: true, emp: b.e, score: b.s, gap: gap, cands: [] };

  var cands = [];
  (subs.length > 1 ? subs : (sups.length > 1 ? sups : [])).slice(0, 3).forEach(function(x){
    cands.push({ name: x.name, pct: Math.round(prScore(key, x.key) * 100) });
  });
  if (!cands.length){
    [b, sc].filter(Boolean).forEach(function(x){ cands.push({ name: x.e.name, pct: Math.round(x.s * 100) }); });
  }
  return { ok: false, cands: cands };
}

function prOutName(fname){
  var base = String(fname || 'ملف').replace(/\.(xls|xlsx)$/i, '').trim() || 'ملف';
  return base + ' - أسماء مصححة.xlsx';
}

function prSaveFile(st, rows){
  var wb = XLSX.utils.book_new();
  var ws = XLSX.utils.aoa_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, String(st.sheet || 'Sheet1').slice(0, 31));
  var buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  var blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = prOutName(st.file);
  document.body.appendChild(a);
  a.click();
  setTimeout(function(){ URL.revokeObjectURL(a.href); if (a.parentNode) a.parentNode.removeChild(a); }, 5000);
}

function prFixRun(){
  if (!PR.A || !PR.B){ prMsg_('اختر الملفين أولًا.'); return; }
  prLib(function(err){
    if (err){ prMsg_(err); return; }
    try { prFixGo(); } catch (e) { prMsg_('تعذّر التصحيح: ' + String(e && e.message ? e.message : e)); }
  });
}

function prFixGo(){
  var emp = prEmpIndex();
  if (!emp.length){ prMsg_('قائمة الموظفين في القاعدة فارغة — لا يمكن التصحيح.'); return; }
  var files = [{ st: PR.A, label: 'كشف الرواتب' }, { st: PR.B, label: 'ملف البنك' }];
  var report = [], unmatched = [], saved = 0;

  files.forEach(function(f){
    var st = f.st;
    var rows = st.rows.map(function(r){ return (r || []).slice(); });
    var width = 0;
    rows.forEach(function(r){
      for (var c = r.length - 1; c >= 0; c--){
        if (r[c] !== '' && r[c] !== null && r[c] !== undefined){ if (c + 1 > width) width = c + 1; break; }
      }
    });
    if (!width) width = 1;
    rows.forEach(function(r){ while (r.length < width) r.push(''); });

    var dataRows = 0, changed = 0, already = 0, blank = 0, bad = 0;
    for (var r = (st.headRow + 1); r < rows.length; r++){
      var row = rows[r];
      var nm = st.nameCol >= 0 ? String(row[st.nameCol] == null ? '' : row[st.nameCol]).trim() : '';
      if (!nm){ blank++; continue; }
      if (/^(الإجمالي|الاجمالي|total|المجموع|جملة|الجملة)/i.test(nm)) continue;
      if (!String(row[st.serialCol] == null ? '' : row[st.serialCol]).trim() && st.amtCol >= 0 && prNum(row[st.amtCol]) === null){ blank++; continue; }
      dataRows++;
      var d = prDecide(nm, emp);
      if (d.ok){
        if (d.emp.name !== nm){ row[st.nameCol] = d.emp.name; changed++; }
        else already++;
      } else {
        bad++;
        unmatched.push({ file: f.label, row: r + 1, name: nm, cands: d.cands || [] });
      }
    }
    prSaveFile(st, rows);
    saved++;
    report.push({ label: f.label, file: st.file, rowsIn: st.rows.length, rowsOut: rows.length, cols: width,
                  dataRows: dataRows, changed: changed, already: already, unmatched: bad, blank: blank });
  });

  var h = '';
  h += '<div class="card"><div class="fh">الملفان بالأسماء الصحيحة</div>';
  h += '<div class="mt" style="font-size:11.5px;line-height:1.8;margin:0 2px 8px">'
     + 'نزل ملفان جديدان: نفس الأعمدة ونفس الترتيب ونفس عدد الصفوف، والاسم اتغيّر بس في الصفوف اللي انطابقت مع موظف في قاعدة البوابة. '
     + 'الأسماء اللي ما انطابقتش فضلت زي ما هي بالحرف.</div>';
  report.forEach(function(x){
    h += '<div class="res" style="cursor:default"><div style="flex:1;min-width:0">'
       + '<div class="nm">' + esc(x.label) + '</div>'
       + '<div class="mt">' + esc(x.file) + ' · صفوف الملف ' + x.rowsIn + ' → ' + x.rowsOut + ' · أعمدة ' + x.cols + '</div>'
       + '<div class="mt">صفوف فيها أسماء ' + x.dataRows + ' · أسماء صُححت ' + x.changed + ' · أسماء مطابقة أصلًا ' + x.already
       + ' · بدون اسم ' + x.blank + ' · ما انطابقتش ' + x.unmatched + '</div>'
       + '</div></div>';
  });
  h += '<div class="mt" style="margin-top:8px">كل صف في الملفين خرج زي ما دخل: نفس العدد ونفس الأعمدة، والمبلغ والآيبان والبنك ما اتغيّرش فيهم حاجة.</div>';

  if (unmatched.length){
    h += '<div style="font-weight:800;font-size:12.5px;margin:12px 0 6px">أسماء ما انطابقتش (' + unmatched.length + ') — فضلت زي ما هي</div>';
    unmatched.slice(0, 60).forEach(function(x){
      var cands = (x.cands || []).map(function(c){ return esc(c.name) + ' ' + c.pct + '%'; }).join(' · ');
      h += '<div class="res" style="cursor:default"><div style="flex:1;min-width:0">'
         + '<div class="nm">' + esc(x.name) + '</div>'
         + '<div class="mt">' + esc(x.file) + ' · صف ' + x.row + (cands ? ' · الأقرب: ' + cands : ' · لا يوجد اسم قريب في القاعدة') + '</div>'
         + '</div></div>';
    });
    if (unmatched.length > 60) h += '<div class="mt">و' + (unmatched.length - 60) + ' اسمًا آخر.</div>';
  } else {
    h += '<div class="mt" style="color:var(--green);margin-top:8px">كل الأسماء انطابقت مع موظفين في القاعدة.</div>';
  }
  h += '</div>';

  var box = document.getElementById('prFixOut');
  if (box) box.innerHTML = h;
  prMsg_(saved === 2 ? 'تم تنزيل الملفين.' : 'تم تنزيل ' + saved + ' ملف.');
}
