var ICO_BACK = (typeof window !== 'undefined' && window.ICO_BACK) ? window.ICO_BACK : '<svg class="ic ic-xs" viewBox="0 0 24 24"><path d="M15 5.5 8.5 12l6.5 6.5"/></svg>';
/* قرار المستخدم 31/12/2026: أزرار التصدير في الأكاديمية تتبع صلاحية «الطباعة والتصدير» زي باقي الموقع */
function aCanPrint(){ try { return (typeof hasPerm === 'function') ? hasPerm('print') : true; } catch (e) { return true; } }
/* ===== أكاديمية أجيال القيم للتدريب — تاب داخل بوابة الحسابات =====
   البيانات بتيجي من نفس الرفعة: جداول ac_* (ac_student, ac_payment, …)
   المتغيرات العامة المستخدمة من صفحة بوابة الحسابات: RAW, money(), reader(), mapOf(), str(), num() */
var A_TAB = 'summary', A_STF = 'all', A_Q = { all: '', in: '', out: '' }, A_M = null, A_SRC = null, A_TR = '';
var A_MON = null; /* الشهر والاشتراك المفتوحين في تاب الشهور */
var A_TRS = null; /* المدرب والاشتراك المفتوحين في تاب المدربين */

function aEsc(s){
  return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function aNorm(s){
  return String(s == null ? '' : s)
    .replace(/[\u064B-\u0652\u0640\u0670]/g,'')
    .replace(/[\u0623\u0625\u0622\u0671]/g,'\u0627')
    .replace(/\u0649/g,'\u064A').replace(/\u0629/g,'\u0647')
    .replace(/\s+/g,' ').trim();
}
function aNum(v){ var n = Number(String(v == null ? '' : v).replace(/[^\d.\-]/g,'')); return isFinite(n) ? n : 0; }
function aMoney(n){ return moneyH(aNum(n)); }
function aInit(n){ var p = String(n||'').trim().split(/\s+/); return (p[0]||'').slice(0,1) + (p[1]||'').slice(0,1); }
function aDate(v){
  var s = String(v == null ? '' : v).trim();
  if (!s) return { d:'', t:'' };
  var m = s.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
  if (m) return { d: m[3] + '/' + m[2] + '/' + m[1], t: m[4] + ':' + m[5] };
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return { d: m[3] + '/' + m[2] + '/' + m[1], t: '' };
  return { d: s, t: '' };
}

/* بناء موديل الأكاديمية من الرفعة — مرة واحدة لكل تحميل */
function aModel(){
  if (A_SRC === RAW && A_M !== undefined) return A_M;
  A_SRC = RAW; A_M = null;
  var d = RAW || {};
  var st = d.ac_student, py = d.ac_payment;
  if (!st || !st.rows || !st.rows.length) return null;
  var rds = reader(st), rdp = reader(py || { head: [], rows: [] });
  var gradeN = mapOf(d.ac_grade), schoolN = mapOf(d.ac_school), stateN = mapOf(d.ac_status),
      yearN = mapOf(d.ac_years), payN = mapOf(d.ac_pay_type), clsN = mapOf(d.ac_class);

  /* ترتيب الاشتراكات زي ترتيب جدول السنوات في الأكسس */
  var yOrder = {}, yi = 0;
  ((d.ac_years && d.ac_years.rows) || []).forEach(function(r){
    var k = String(r[0]).trim(); if (k && yOrder[k] == null) yOrder[k] = yi++;
  });

  var pays = [], bySer = {}, subsBy = {}, subsDet = {}, taxBy = {};
  (py && py.rows ? py.rows : []).forEach(function(r){
    var ser = str(rdp(r,'student_ser'));
    if (!ser) return;
    var yc = str(rdp(r,'year_code'));
    var sub = yearN[yc] || (yc ? ('اشتراك ' + yc) : '');
    var p = {
      ser: ser,
      rec: str(rdp(r,'reciept_no')),
      date: str(rdp(r,'reciept_date')),
      amount: aNum(rdp(r,'amount')),
      sub: sub,
      method: payN[str(rdp(r,'pay_type_code'))] || str(rdp(r,'pay_type_code')),
      month: str(rdp(r,'month_no')),
      mod: str(rdp(r,'modarib_code')),
      tax: aNum(rdp(r,'dariba')),
      net: aNum(rdp(r,'bdon_dariba'))
    };
    if (!p.net) p.net = p.amount - p.tax;
    pays.push(p);
    if (!subsBy[ser]) subsBy[ser] = {};
    if (sub) subsBy[ser][sub] = 1;
    if (sub){
      if (!subsDet[ser]) subsDet[ser] = {};
      var sk = sub + '|' + p.month;
      if (!subsDet[ser][sk]) subsDet[ser][sk] = { sub: sub, month: p.month, yc: yc, n: 0 };
      subsDet[ser][sk].n++;
    }
    taxBy[ser] = (taxBy[ser] || 0) + p.tax;
  });

  /* الفصل ممكن ييجي من الرفعة كنص (أ / 1) أو ككود (1 / 0) حسب طريقة التصدير —
     بنعرف من البيانات نفسها: لو فيه قيمة بالحروف يبقى نص، غير كده يبقى كود */
  var clsVals = {};
  st.rows.forEach(function(r){ var v = str(rds(r,'class_code')); if (v) clsVals[v] = 1; });
  var clsNamesMode = Object.keys(clsVals).some(function(v){ return !/^[0-9]+$/.test(v); });
  function isInside(v){
    var shown = clsNamesMode ? v : (clsN[v] || v);
    return !/^[0-9]+$/.test(shown);
  }

  var students = [];
  st.rows.forEach(function(r){
    var ser = str(rds(r,'student_ser'));
    if (!ser) return;
    var cls = str(rds(r,'class_code'));
    var o = {
      ser: ser,
      name: str(rds(r,'student_name')),
      code: str(rds(r,'computer_no')) || str(rds(r,'file_no')),
      mobil: str(rds(r,'mobil')),
      phone: (typeof phoneFromRow === 'function') ? phoneFromRow(r, st.head, ['w_m','mobil','hometel','worktel']) : '',
      grade: gradeN[str(rds(r,'grade_code'))] || '',
      school: schoolN[str(rds(r,'school_code'))] || '',
      state: stateN[str(rds(r,'state_code'))] || '',
      cls: clsN[cls] || cls,
      /* داخل المدارس = فصل بالحروف (أ) · خارج المدارس = فصل برقم (1) */
      inside: isInside(cls),
      rosoom: aNum(rds(r,'tot_rosoom')),
      paid: aNum(rds(r,'tot_pay')),
      rest: aNum(rds(r,'rest')),
      tax: taxBy[ser] || 0,
      subs: []
    };
    var names = Object.keys(subsBy[ser] || {});
    names.sort(function(a,b){
      var oa = yOrder[a] == null ? 999 : yOrder[a], ob = yOrder[b] == null ? 999 : yOrder[b];
      return oa - ob;
    });
    o.subs = names;
    var det = Object.keys(subsDet[ser] || {}).map(function(k){ return subsDet[ser][k]; });
    det.sort(function(a,b){
      var oa = yOrder[a.yc] == null ? 999 : yOrder[a.yc], ob = yOrder[b.yc] == null ? 999 : yOrder[b.yc];
      if (oa !== ob) return oa - ob;
      return (aNum(a.month) || 0) - (aNum(b.month) || 0);
    });
    o.subsDet = det;
    students.push(o); bySer[ser] = o;
  });

  A_M = { students: students, payments: pays, bySer: bySer };
  return A_M;
}

function aMatch(s, q){
  q = aNorm(q);
  if (!q) return true;
  if (/^[0-9]+$/.test(q)){
    return String(s.ser) === q || String(s.code).indexOf(q) >= 0 || String(s.mobil).indexOf(q) >= 0;
  }
  var n = aNorm(s.name);
  if (n.indexOf(q) >= 0) return true;
  var parts = q.split(' ').filter(function(w){ return !!w; });
  return parts.length > 0 && parts.every(function(w){ return n.indexOf(w) >= 0; });
}


/* أيقونات تابات الأكاديمية: SVG جوّه الماركب نفسه، فمفيش حاجة بتتزرع بعد الرسم */
var A_ICONS = {
  summary: '<path d="M4 19V5"/><path d="M4 19h16"/><path d="M8 16v-5"/><path d="M12 16V7"/><path d="M16 16v-8"/>',
  students: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17.5" cy="9" r="2.2"/><path d="M16 14.2c2.8.3 5 2.6 5 5.3"/>',
  subs: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18"/><path d="M7 14h4"/>',
  months: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/>',
  trainers: '<circle cx="12" cy="7" r="3"/><path d="M5 21c0-3.9 3.1-7 7-7s7 3.1 7 7"/><path d="M9 14l3 3 3-3"/>',
  pay: '<path d="M12 3v18"/><path d="M16.5 7.5c0-1.7-2-3-4.5-3s-4.5 1.1-4.5 2.8S9 10 12 10.6s4.5 1.6 4.5 3.4-2 3-4.5 3-4.5-1.2-4.5-2.9"/>',
  arrears: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
};
function aIc(k){
  var p = A_ICONS[k];
  return p ? ('<svg class="tbic" viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>') : '';
}

function aSetTab(t){ A_TAB = t; A_MON = null; A_TRS = null; aPaint(); }
function aSetStf(f){ A_STF = f; aPaint(); }
function aQ(el){ A_Q[A_STF] = el.value || ''; aPaintList(); }

function aPaint(){
  var box = document.getElementById('apane');
  if (box) box.innerHTML = aInner();
  try { var at = document.querySelector('#astabs .tab.on'); if (at && at.scrollIntoView) at.scrollIntoView({ inline:'center', block:'nearest' }); } catch(e){}
}
function aPaintList(){
  var m = aModel(); if (!m) return;
  var rows = aFiltered(m);
  var box = document.getElementById('alist');
  if (box) box.innerHTML = aList(rows);
  var c = document.getElementById('acnt');
  if (c) c.textContent = aCountText(rows);
}

function aFiltered(m){
  var list = m.students.filter(function(s){
    return A_STF === 'all' ? true : (A_STF === 'in' ? s.inside : !s.inside);
  });
  var q = A_Q[A_STF] || '';
  if (q.trim()) list = list.filter(function(s){ return aMatch(s, q); });
  return list;
}
function aCountText(rows){
  var nm = A_STF === 'in' ? 'طلاب من داخل المدارس' : (A_STF === 'out' ? 'طلاب من خارج المدارس' : 'الطلاب');
  return nm + ' — ' + rows.length + ' طالب';
}
function aList(rows){
  if (!rows.length) return '<div class="empty">لا توجد نتائج.</div>';
  var h = '<div class="aslist">';
  rows.forEach(function(s){
    var rest = aNum(s.rest);
    var chips = '';
    var det = (s.subsDet && s.subsDet.length) ? s.subsDet : (s.subs || []).map(function(x){ return { sub: x, month: '', n: 1 }; });
    det.forEach(function(x){
      var lbl = x.sub + (x.month ? (' \u00b7 \u0634\u0647\u0631 ' + x.month) : '') + (x.n > 1 ? (' \u00d7' + x.n) : '');
      chips += '<span class="chip">' + aEsc(lbl) + '</span>';
    });
    var meta = [s.grade, s.school, s.state].filter(function(x){ return !!x; }).join(' · ');
    h += '<div class="ascard">' +
      '<div class="ashead">' +
        '<span class="av">' + aEsc(aInit(s.name)) + '</span>' +
        '<div class="asnm"><div class="nm">' + aEsc(s.name) + '</div>' +
        (meta ? '<div class="meta">' + aEsc(meta) + '</div>' : '') + '</div>' +
        '<div class="asrest ' + (rest > 0 ? 'r' : 'g') + '">' + (rest > 0 ? aMoney(rest) : 'مسدد') + '</div>' +
      '</div>' +
      (chips ? '<div class="chips">' + chips + '</div>' : '') +
      '<div class="asrow">' +
        '<span>الرسوم <b class="money">' + aMoney(s.rosoom) + '</b></span>' +
        '<span>المسدد <b class="money g">' + aMoney(s.paid) + '</b></span>' +
        '<span>المتبقي <b class="money ' + (rest > 0 ? 'r' : 'g') + '">' + aMoney(rest) + '</b></span>' +
        (aNum(s.tax) > 0 ? '<span>الضريبة <span dir="ltr">15%</span> <b class="money">' + aMoney(s.tax) + '</b></span>' : '') +
      '</div></div>';
  });
  return h + '</div>';
}

function aInner(){
  var m = aModel();
  var h = '';
  if (!m){
    return '<div class="card"><div class="empty">لا توجد بيانات للأكاديمية بعد — تُحدَّث مع أول رفع من جهاز المكتب.</div></div>';
  }
  var st = m.students;
  var nAll = st.length, nIn = 0, nOut = 0, tRos = 0, tPaid = 0, tRest = 0;
  st.forEach(function(s){ if (s.inside) nIn++; else nOut++; tRos += aNum(s.rosoom); tPaid += aNum(s.paid); tRest += aNum(s.rest); });

  h += '<div class="kpis">';
  h += '<div class="kpi"><div class="lbl">عدد الطلاب</div><div class="val">' + aMoney(nAll) + '</div></div>';
  h += '<div class="kpi"><div class="lbl">إجمالي الرسوم</div><div class="val b">' + aMoney(tRos) + '</div></div>';
  h += '<div class="kpi"><div class="lbl">المسدد</div><div class="val g">' + aMoney(tPaid) + '</div></div>';
  h += '<div class="kpi"><div class="lbl">المتبقي</div><div class="val r">' + aMoney(tRest) + '</div></div>';
  h += '</div>';

  h += '<div class="tabs amin">';
  h += '<div class="tab ' + (A_TAB==='summary'?'on':'') + '" onclick="aSetTab(\'summary\')">' + aIc('summary') + 'ملخص</div>';
  h += '<div class="tab ' + (A_TAB==='students'?'on':'') + '" onclick="aSetTab(\'students\')">' + aIc('students') + 'الطلاب</div>';
  h += '<div class="tab ' + (A_TAB==='subs'?'on':'') + '" onclick="aSetTab(\'subs\')">' + aIc('subs') + 'الاشتراكات</div>';
  h += '<div class="tab ' + (A_TAB==='months'?'on':'') + '" onclick="aSetTab(\'months\')">' + aIc('months') + 'الشهور</div>';
  h += '<div class="tab ' + (A_TAB==='trainers'?'on':'') + '" onclick="aSetTab(\'trainers\')">' + aIc('trainers') + 'المدربون</div>';
  h += '<div class="tab ' + (A_TAB==='pay'?'on':'') + '" onclick="aSetTab(\'pay\')">' + aIc('pay') + 'السداد</div>';
  h += '<div class="tab ' + (A_TAB==='arrears'?'on':'') + '" onclick="aSetTab(\'arrears\')">' + aIc('arrears') + 'المتأخرون</div>';
  h += '</div>';

  if (A_TAB === 'students'){
    h += '<div class="tabs mini" id="astabs">';
    h += '<div class="tab ' + (A_STF==='all'?'on':'') + '" onclick="aSetStf(\'all\')">طلاب عام ' + nAll + '</div>';
    h += '<div class="tab ' + (A_STF==='in'?'on':'') + '" onclick="aSetStf(\'in\')">طلاب من داخل المدارس ' + nIn + '</div>';
    h += '<div class="tab ' + (A_STF==='out'?'on':'') + '" onclick="aSetStf(\'out\')">طلاب من خارج المدارس ' + nOut + '</div>';
    h += '</div>';
    /* خانة بحث خاصة بكل تاب من التلاتة — لكل واحد نص بحثه لوحده */
    h += '<div class="aq"><span class="mag">⌕</span>' +
         '<input id="aq_' + A_STF + '" type="search" autocomplete="off" inputmode="search" ' +
         'placeholder="كود الطالب أو الاسم (أي جزء منه)" value="' + aEsc(A_Q[A_STF] || '') + '" oninput="aQ(this)"></div>';
    var rows = aFiltered(m);
    /* عدد الطلاب لكل نوع اشتراك — رقم مش مبلغ */
    var cSub = {}, cWho = {};
    /* الرسم بيتبع فلتر التاب: عام / داخل المدارس / خارج المدارس */
    var allow = null;
    if (A_STF !== 'all'){
      allow = {};
      (m.students || []).forEach(function(st){
        var ok = (A_STF === 'in') ? !!st.inside : !st.inside;
        if (ok) allow[String(st.ser)] = 1;
      });
    }
    m.payments.forEach(function(p){
      if (allow && !allow[String(p.ser)]) return;
      var k = p.sub || 'غير محدد';
      if (!cWho[k]) cWho[k] = {};
      cWho[k][p.ser] = 1;
    });
    var cKeys = Object.keys(cWho).sort(function(a,b){ return Object.keys(cWho[b]).length - Object.keys(cWho[a]).length; });
    if (cKeys.length){
      var nShow = allow ? Object.keys(allow).length : stCount(m);
      h += '<div class="card"><div class="fh">الطلاب حسب نوع الاشتراك</div>' +
           '<div class="lg" style="margin:0 0 8px">' + lg('var(--paid)', 'عدد الطلاب لكل اشتراك — من إجمالي ', aMoney(nShow) + ' طالب') + '</div>';
      cKeys.forEach(function(k){
        var n = Object.keys(cWho[k]).length;
        var pc = nShow > 0 ? (n / nShow * 100).toFixed(1) : '0';
        h += hbRow(k, n, nShow, 'var(--paid)', n + ' من ' + aMoney(nShow) + ' طالب · ' + pc + '%');
      });
      h += '</div>';
    }
    h += '<div class="card"><div class="fh" id="acnt">' + aEsc(aCountText(rows)) + '</div>';
    h += '<div id="alist">' + aList(rows) + '</div></div>';
  } else if (A_TAB === 'summary'){
    h += aPaneSummary(m);
  } else if (A_TAB === 'subs'){
    h += aPaneSubs(m);
  } else if (A_TAB === 'months'){
    h += aPaneMonths(m);
  } else if (A_TAB === 'trainers'){
    h += aPaneTrainers(m);
  } else if (A_TAB === 'arrears'){
    h += aPaneArrears(m);
  } else {
    h += aPanePay(m);
  }
  return h;
}

/* ملخص الأكاديمية: نسب التحصيل والتوزيع */
function aPct(a, b){ var v = b > 0 ? (aNum(a) / aNum(b) * 100) : 0; return v; }
function aSline(lbl, val, pct, cls){
  var w = Math.max(0, Math.min(100, pct));
  return '<div class="sline"><span class="sn">' + aEsc(lbl) + '</span><b>' + aEsc(val) + '</b>' +
    '<em>' + w.toFixed(1) + '%</em></div>' +
    '<div class="sbar ' + (cls || '') + '"><i style="width:' + w.toFixed(1) + '%"></i></div>';
}
function stCount(m){ return (m && m.students) ? m.students.length : 0; }

function aPaneSummary(m){
  var st = m.students;
  var nIn = 0, nOut = 0, tRos = 0, tPaid = 0, tRest = 0;
  st.forEach(function(s){
    if (s.inside) nIn++; else nOut++;
    tRos += aNum(s.rosoom); tPaid += aNum(s.paid); tRest += aNum(s.rest);
  });
  var bySub = {}, byMeth = {}, tax = 0, net = 0;
  m.payments.forEach(function(p){
    var k = p.sub || 'غير محدد';
    bySub[k] = (bySub[k] || 0) + aNum(p.amount);
    var k2 = p.method || 'غير محدد';
    byMeth[k2] = (byMeth[k2] || 0) + aNum(p.amount);
    tax += aNum(p.tax); net += aNum(p.net);
  });
  var subs = Object.keys(bySub).sort(function(a,b){ return bySub[b] - bySub[a]; });
  var meths = Object.keys(byMeth).sort(function(a,b){ return byMeth[b] - byMeth[a]; });

  var h = '';
  /* تلات كروت صغيرة جنب بعض: دونات + مفتاح لكل واحد */
  var pPaid = aPct(tPaid, tRos), pRest = aPct(tRest, tRos);
  var pIn = aPct(nIn, st.length), pOut = aPct(nOut, st.length);
  h += '<div class="dgrid">';
  h += donutCard('التحصيل', [
    { label: 'المسدد', val: tPaid, color: '#22c55e' },
    { label: 'المتبقي', val: tRest, color: '#f87171' }
  ], pPaid.toFixed(1) + '%', 'محصَّل');
  h += donutCard('توزيع الطلاب', [
    { label: 'داخل المدارس', val: nIn, color: '#facc15' },
    { label: 'خارج المدارس', val: nOut, color: '#f97316' }
  ], String(st.length), 'طالب');
  h += donutCard('الضريبة والصافي', [
    { label: 'الصافي بعد الضريبة', val: net, color: '#22c55e' },
    { label: 'الضريبة 15%', val: tax, color: '#8fa3c4' }
  ], aPct(net, tPaid).toFixed(1) + '%', 'صافي');
  h += '</div>';

  return h;
}

function aPaneSubs(m){
  var map = {};
  m.payments.forEach(function(p){
    var k = p.sub || 'غير محدد';
    if (!map[k]) map[k] = { n: 0, amt: 0, who: {} };
    map[k].n++; map[k].amt += aNum(p.amount); map[k].who[p.ser] = 1;
  });
  var keys = Object.keys(map).sort(function(a,b){ return map[b].amt - map[a].amt; });
  var total = 0; keys.forEach(function(k){ total += map[k].amt; });
  var h = '<div class="card"><div class="fh">الاشتراكات — ' + aMoney(total) + ' إجمالي</div>';
  if (!keys.length) return h + '<div class="empty">لا توجد اشتراكات مسجلة.</div></div>';
  h += '<div class="lg" style="margin:0 0 8px">' + lg('var(--paid)', 'كل عمود = مبلغ مسدَّد', aMoney(total)) + '</div>';
  keys.forEach(function(k){
    var pc = total > 0 ? (map[k].amt / total * 100).toFixed(1) : '0';
    h += hbRow(k, map[k].amt, total, 'var(--paid)',
      map[k].n + ' عملية · ' + Object.keys(map[k].who).length + ' طالب · ' + pc + '%');
  });
  h += '<div class="hb" style="border-top:1px solid var(--line);padding-top:10px;margin-top:6px">' +
       '<span class="l" style="color:var(--ink);font-weight:700">الإجمالي</span><span class="t" style="visibility:hidden"></span>' +
       '<span class="v">' + aMoney(total) + '<small>' + keys.length + ' نوع · 100%</small></span></div>';
  var bodyS = '<div class="rlist">';
  keys.forEach(function(k){
    bodyS += rrow(k, [['عدد الطلاب', Object.keys(map[k].who).length], ['عدد العمليات', map[k].n], ['الإجمالي', aMoney(map[k].amt)]]);
  });
  bodyS += '</div>';
  h += foldHead('asubs', 'تفاصيل كل اشتراك<small>' + keys.length + ' نوع · ' + aMoney(total) + '</small>') + foldBody('asubs', bodyS);
  return h + '</div>';
}

/* الشهور: تجميع الاشتراكات حسب month_no — الشهور بتطلع من البيانات نفسها */
function aPaneMonths(m){
  var byM = {};
  m.payments.forEach(function(p){
    var mo = String(p.month == null ? '' : p.month).trim();
    if (!mo || mo === '0') return;
    var k = /^[0-9]+$/.test(mo) ? String(parseInt(mo, 10)) : mo;
    if (!byM[k]) byM[k] = { map: {}, total: 0, n: 0 };
    var b = byM[k];
    var t = p.sub || 'غير محدد';
    if (!b.map[t]) b.map[t] = { n: 0, amt: 0, who: {}, list: [] };
    b.map[t].n++; b.map[t].amt += aNum(p.amount); b.map[t].who[p.ser] = 1; b.map[t].list.push(p);
    b.total += aNum(p.amount); b.n++;
  });
  var keys = Object.keys(byM).sort(function(a,b){
    var na = Number(a), nb = Number(b);
    if (isFinite(na) && isFinite(nb)) return na - nb;
    return String(a).localeCompare(String(b));
  });
  if (!keys.length) return '<div class="card"><div class="empty">لا توجد شهور مسجلة.</div></div>';
  if (A_MON) return aMonView(m, byM);
  var seq = [];
  keys.forEach(function(k){
    var n = parseInt(k, 10);
    if (n >= 1 && n <= 12) seq.push({ m: n, y: '', amount: byM[k].total });
  });
  seq.sort(function(a, b){ return a.m - b.m; });
  var h = '';
  if (seq.length){
    var mTot = 0;
    seq.forEach(function(x){ mTot += x.amount; });
    h += '<div class="card"><div class="fh">السداد حسب الشهر</div>' +
         '<div class="lg" style="margin:0 0 6px">' + lg('var(--paid)', 'كل عمود = مبلغ مسدَّد', aMoney(mTot)) + '</div>' +
         monthChart(seq) + '</div>';
    h += aCompare(seq, byM);
  }
  keys.forEach(function(k){
    var b = byM[k];
    var subs = Object.keys(b.map).sort(function(a,c){ return b.map[c].amt - b.map[a].amt; });
    var bodyM = '<div class="rlist">';
    subs.forEach(function(t){
      bodyM += '<div style="cursor:pointer" onclick="aMonOpen(\'' + k + '\',\'' + encodeURIComponent(t) + '\')">'
             + rrow(t, [['عدد الطلاب', Object.keys(b.map[t].who).length], ['عدد العمليات', b.map[t].n], ['الإجمالي', aMoney(b.map[t].amt)]])
             + '<div style="text-align:left;font-size:11px;opacity:.75;padding:0 10px 6px">اضغط لعرض طلاب هذا الاشتراك ' + ICO_BACK + '</div></div>';
    });
    bodyM += '</div>';
    h += '<div class="card">' + foldHead('mon' + k, 'شهر ' + aEsc(k) + '<small>' + b.n + ' عملية · ' + aMoney(b.total) + '</small>') + foldBody('mon' + k, bodyM) + '</div>';
  });
  return h;
}



/* كارت الطلاب والدفعات — واحد للشهور وللمدربين عشان الشكل يبقى واحد */
function aStuCards(m, list){
  var bySer = {}, i;
  for (i = 0; i < list.length; i++){
    var p = list[i];
    if (!bySer[p.ser]) bySer[p.ser] = { s: (m.bySer && m.bySer[p.ser]) || { ser: p.ser, name: 'طالب ' + p.ser, code: '' }, n: 0, amt: 0, pays: [] };
    bySer[p.ser].n++;
    bySer[p.ser].amt += aNum(p.amount);
    bySer[p.ser].pays.push(p);
  }
  var arr = Object.keys(bySer).map(function(k){ return bySer[k]; });
  arr.sort(function(a, c){ return c.amt - a.amt; });
  var h = '<div class="card"><div class="fh">الطلاب (' + arr.length + ')</div>';
  if (!arr.length){
    h += '<div class="empty">لا يوجد طلاب مسجلون هنا.</div>';
  }
  arr.forEach(function(x){
    var lines = '';
    x.pays.slice().sort(function(a, c){ return String(c.date).localeCompare(String(a.date)); }).forEach(function(p){
      var d = aDate(p.date);
      lines += '<div>' + aEsc(d.d || '—') + (d.t ? (' ' + aEsc(d.t)) : '') + (p.rec ? (' · سند ' + aEsc(p.rec)) : '')
             + ' · ' + aMoney(p.amount) + (p.method ? (' · ' + aEsc(p.method)) : '')
             + (p.month ? (' · شهر ' + aEsc(p.month)) : '') + '</div>';
    });
    h += '<div class="rrow" style="align-items:flex-start"><div class="rname">' + aEsc(x.s.name)
       + '<div style="font-size:10.5px;opacity:.7">كود ' + aEsc(x.s.ser) + (x.s.code ? (' · ' + aEsc(x.s.code)) : '') + ' · ' + x.n + ' عملية</div></div>'
       + '<div class="rfigs"><span>المبلغ <b>' + aMoney(x.amt) + '</b></span></div></div>'
       + '<div style="font-size:11px;opacity:.85;line-height:1.8;padding:0 10px 10px">' + lines + '</div>';
  });
  h += '</div>';
  return h;
}
function aTotRow(label, n, ops, amt){
  return '<div class="rlist">' + rrow(label, [['عدد الطلاب', n], ['عدد العمليات', ops], ['الإجمالي', aMoney(amt)]]) + '</div>';
}

/* المدرب: طلاب اشتراك واحد للمدرب ده */
function aTrOpen(tr, sub, month){ A_TRS = { tr: String(tr), sub: decodeURIComponent(String(sub)), month: String(month || '') }; aPaint(); }
function aTrBack(){ A_TRS = null; aPaint(); }
function aTrPdf(){
  if (typeof doPdf !== 'function' || !A_TRS) return;
  doPdf('أكاديمية أجيال القيم للتدريب — المدربون — ' + (A_TRS.name || ('مدرب ' + A_TRS.tr)) + ' — ' + A_TRS.sub + (A_TRS.month ? (' — شهر ' + A_TRS.month) : ''));
}
function aTrView(m){
  var t = A_TRS;
  var list = m.payments.filter(function(p){
    var k = String(p.mod || '').trim();
    if (k === '0') k = '';
    if (k !== t.tr) return false;
    if (String(p.sub || 'غير محدد') !== t.sub) return false;
    if (t.month && String(p.month || '') !== t.month) return false;
    return true;
  });
  var tot = 0;
  list.forEach(function(p){ tot += aNum(p.amount); });
  var who = {};
  list.forEach(function(p){ who[p.ser] = 1; });
  var h = '<div class="card"><div class="fh">' + aEsc(t.name || ('مدرب ' + t.tr)) + ' · ' + aEsc(t.sub) + (t.month ? (' · شهر ' + aEsc(t.month)) : '') + '</div>';
  h += '<div style="margin:0 0 8px;display:flex;gap:8px;flex-wrap:wrap">'
     + '<button class="btn2" onclick="aTrBack()">' + ICO_BACK + ' رجوع للمدربين</button>'
     + (aCanPrint() ? '<button class="btn2" onclick="aTrPdf()">تصدير PDF</button>' : '') + '</div>';
  h += aTotRow('إجمالي الاشتراك مع هذا المدرب', Object.keys(who).length, list.length, tot);
  h += '</div>';
  h += aStuCards(m, list);
  return h;
}

/* طلاب شهر واحد واشتراك واحد: الاسم وكل عملياته */
function aMonOpen(mo, sub){ A_MON = { m: String(mo), sub: decodeURIComponent(String(sub)) }; aPaint(); }
function aMonBack(){ A_MON = null; aPaint(); }
function aMonPdf(){
  if (typeof doPdf !== 'function' || !A_MON) return;
  doPdf('أكاديمية أجيال القيم للتدريب — الشهور — شهر ' + A_MON.m + ' — ' + A_MON.sub);
}
function aMonView(m, byM){
  var mo = A_MON.m, sub = A_MON.sub;
  var b = byM[mo] || { map: {} };
  var cell = b.map[sub] || { list: [], n: 0, amt: 0, who: {} };
  var bySer = {}, i;
  for (i = 0; i < cell.list.length; i++){
    var p = cell.list[i];
    if (!bySer[p.ser]) bySer[p.ser] = { s: (m.bySer && m.bySer[p.ser]) || { ser: p.ser, name: 'طالب ' + p.ser, code: '' }, n: 0, amt: 0, pays: [] };
    bySer[p.ser].n++;
    bySer[p.ser].amt += aNum(p.amount);
    bySer[p.ser].pays.push(p);
  }
  var arr = Object.keys(bySer).map(function(k){ return bySer[k]; });
  arr.sort(function(a, c){ return c.amt - a.amt; });
  var h = '<div class="card"><div class="fh">شهر ' + aEsc(mo) + ' · ' + aEsc(sub) + '</div>';
  h += '<div style="margin:0 0 8px;display:flex;gap:8px;flex-wrap:wrap">'
     + '<button class="btn2" onclick="aMonBack()">' + ICO_BACK + ' رجوع للشهور</button>'
     + (aCanPrint() ? '<button class="btn2" onclick="aMonPdf()">تصدير PDF</button>' : '') + '</div>';
  h += '<div class="rlist">' + rrow('إجمالي الشهر والاشتراك', [['عدد الطلاب', arr.length], ['عدد العمليات', cell.n], ['الإجمالي', aMoney(cell.amt)]]) + '</div>';
  h += '</div>';
  h += '<div class="card"><div class="fh">الطلاب (' + arr.length + ')</div>';
  if (!arr.length){
    h += '<div class="empty">لا يوجد طلاب في هذا الشهر لهذا الاشتراك.</div>';
  }
  arr.forEach(function(x){
    var lines = '';
    x.pays.slice().sort(function(a, c){ return String(c.date).localeCompare(String(a.date)); }).forEach(function(p){
      var d = aDate(p.date);
      lines += '<div>' + aEsc(d.d || '—') + (d.t ? (' ' + aEsc(d.t)) : '') + (p.rec ? (' · سند ' + aEsc(p.rec)) : '') + ' · ' + aMoney(p.amount) + (p.method ? (' · ' + aEsc(p.method)) : '') + '</div>';
    });
    h += '<div class="rrow" style="align-items:flex-start"><div class="rname">' + aEsc(x.s.name)
       + '<div style="font-size:10.5px;opacity:.7">كود ' + aEsc(x.s.ser) + (x.s.code ? (' · ' + aEsc(x.s.code)) : '') + ' · ' + x.n + ' عملية</div></div>'
       + '<div class="rfigs"><span>المبلغ <b>' + aMoney(x.amt) + '</b></span></div></div>'
       + '<div style="font-size:11px;opacity:.85;line-height:1.8;padding:0 10px 10px">' + lines + '</div>';
  });
  h += '</div>';
  return h;
}

/* مقارنة آخر شهر باللي قبله — نفس أرقام المدارس */
function aCompare(seq, byM){
  if (!seq || !seq.length) return '';
  var last = seq[seq.length - 1];
  var prev = seq.length > 1 ? seq[seq.length - 2] : null;
  var a = aNum(last.amount), b = prev ? aNum(prev.amount) : 0;
  var an = (byM[String(last.m)] || {}).n || 0;
  var bn = prev ? ((byM[String(prev.m)] || {}).n || 0) : 0;
  var d = a - b, dp = b > 0 ? (d / b * 100) : 0;
  var cls = d > 0 ? ' up' : (d < 0 ? ' dn' : '');
  var arrow = d > 0 ? ICO_UP : (d < 0 ? ICO_DN : ICO_FB);
  var h = '<div class="card"><div class="fh">مقارنة بالشهر السابق</div><div class="cmp">';
  h += '<div class="cbox"><div class="ch">' + (prev ? ('شهر ' + prev.m) : 'لا يوجد شهر سابق') + '</div>' +
       '<div class="cl"><span>المبلغ</span><b class="money">' + aMoney(b) + '</b></div>' +
       '<div class="cl"><span>عدد العمليات</span><b>' + bn + '</b></div>' +
       '<div class="cl"><span>متوسط العملية</span><b class="money">' + aMoney(bn > 0 ? Math.round(b / bn * 100) / 100 : 0) + '</b></div></div>';
  h += '<div class="cbox"><div class="ch">شهر ' + last.m + '</div>' +
       '<div class="cl"><span>المبلغ</span><b class="money">' + aMoney(a) + '</b></div>' +
       '<div class="cl"><span>عدد العمليات</span><b>' + an + '</b></div>' +
       '<div class="cl"><span>متوسط العملية</span><b class="money">' + aMoney(an > 0 ? Math.round(a / an * 100) / 100 : 0) + '</b></div></div>';
  h += '</div>';
  h += '<div class="diff' + cls + '"><span>' + arrow + ' الفرق في المبلغ</span><b class="money">' +
       (d >= 0 ? '+' : '\u2212') + aMoney(Math.abs(d)) + (b > 0 ? (' · ' + (dp >= 0 ? '+' : '\u2212') + Math.abs(dp).toFixed(1) + '%') : '') + '</b></div>';
  h += '<div class="diff' + (an - bn > 0 ? ' up' : (an - bn < 0 ? ' dn' : '')) + '" style="margin-top:7px"><span>الفرق في عدد العمليات</span><b>' +
       (an - bn >= 0 ? '+' : '\u2212') + Math.abs(an - bn) + '</b></div></div>';
  return h;
}

/* صورة المدرب: مطابقة بالاسم مع موظفي قاعدة المدارس (نفس صور تاب الغياب)
   الترتيب: اسم مطابق تمامًا -> بداية الاسم (فريد) -> كل كلمات الاسم موجودة بالترتيب (فريد) -> وإلا الحروف */
var A_PH = null, A_PH_SRC = null;
function aTokens(s){ return aNorm(s).split(' ').filter(function(x){ return !!x; }); }
function aSubseq(toks, etoks){
  var i = 0;
  for (var k = 0; k < etoks.length; k++){ if (i < toks.length && etoks[k] === toks[i]) i++; }
  return i === toks.length;
}
function aPhotoFor(name){
  try {
    if (typeof PHOTOS === 'undefined' || !PHOTOS) return '';
    if (A_PH_SRC !== M || !A_PH){
      A_PH = { byName: {}, list: [] };
      A_PH_SRC = M;
      ((M && M.employees) || []).forEach(function(e){
        var n = aNorm(e && e.name);
        if (!n) return;
        if (!A_PH.byName[n]) A_PH.byName[n] = e.code;
        A_PH.list.push({ c: e.code, t: n.split(' ') });
      });
    }
    var n = aNorm(name);
    if (!n) return '';
    var code = A_PH.byName[n];
    if (!code){
      var toks = aTokens(n);
      var key = toks.join(' ');
      var pf = A_PH.list.filter(function(e){ return e.t.slice(0, toks.length).join(' ') === key; });
      if (pf.length === 1) code = pf[0].c;
      else if (!pf.length){
        var sq = A_PH.list.filter(function(e){ return aSubseq(toks, e.t); });
        if (sq.length === 1) code = sq[0].c;
      }
    }
    return (code && PHOTOS[code]) ? PHOTOS[code] : '';
  } catch (e) { return ''; }
}
/* جوال المدرب: جدول المدربين فيه الاسم بس، فبنجيبه من الموظف المطابق بالاسم
   (اسم مطابق تمامًا، أو بداية اسم فريدة) — من غير أي تخمين لو مش متأكد */
var A_EMPPH = null, A_EMPPH_SRC = null;
function aEmpPhone(name){
  try {
    if (!M || !M.employees) return '';
    if (A_EMPPH_SRC !== M || !A_EMPPH){
      A_EMPPH = { byName: {}, list: [] };
      A_EMPPH_SRC = M;
      M.employees.forEach(function(e){
        var n = aNorm(e.name);
        if (!n) return;
        if (!A_EMPPH.byName[n]) A_EMPPH.byName[n] = e.phone || '';
        A_EMPPH.list.push({ n: n, ph: e.phone || '', toks: n.split(' ') });
      });
    }
    var k = aNorm(name);
    if (!k) return '';
    if (A_EMPPH.byName[k]) return waNumber(A_EMPPH.byName[k]);
    var toks = k.split(' ');
    var pref = A_EMPPH.list.filter(function(e){ return e.toks.slice(0, toks.length).join(' ') === k; });
    if (pref.length === 1) return waNumber(pref[0].ph);
    return '';
  } catch (e) { return ''; }
}

/* النادي: أيقونة رياضية مرسومة جوّه الكود (ميدالية كحلي وذهبي) بدل الصورة */
function aIsClub(name){
  var t = aTokens(name);
  if (!t.length) return false;
  if (t.length === 1 && (t[0] === '\u0646\u0627\u062F\u064A' || t[0] === '\u0627\u0644\u0646\u0627\u062F\u064A')) return true;
  return t.indexOf('\u0627\u0644\u0646\u0627\u062F\u064A') >= 0;
}
function aClubAv(){
  return '<span class="av ph sv" title="\u0627\u0644\u0646\u0627\u062F\u064A">'
    + '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">'
    + '<path d="M9.1 2.4h2.3l1.5 4.4-2.6.9z" fill="#e0b64a"/>'
    + '<path d="M14.9 2.4h-2.3l-1.5 4.4 2.6.9z" fill="#c99a2e"/>'
    + '<circle cx="12" cy="14.7" r="6.3" fill="#f3c64f"/>'
    + '<circle cx="12" cy="14.7" r="4.5" fill="#0f1729"/>'
    + '<path d="M12 11.5l1.03 2.09 2.31.34-1.67 1.63.39 2.3L12 16.77l-2.06 1.09.39-2.3-1.67-1.63 2.31-.34z" fill="#f3c64f"/>'
    + '</svg></span>';
}
function aAv(name){
  if (aIsClub(name)) return aClubAv();
  var ph = aPhotoFor(name);
  if (ph) return '<span class="av ph"><img src="data:image/jpeg;base64,' + ph + '" alt=""></span>';
  return '<span class="av">' + aEsc(aInit(name)) + '</span>';
}

/* قائمة المتأخرين في الأكاديمية — الأكبر أولاً + واتساب لولي الأمر */
function aPaneArrears(m){
  var list = (m.students || []).filter(function(s){ return aNum(s.rest) > 0.5; })
    .sort(function(a, b){ return aNum(b.rest) - aNum(a.rest); });
  if (!list.length) return '<div class="card"><div class="empty">لا توجد متأخرات على طلاب الأكاديمية.</div></div>';
  var tot = 0;
  list.forEach(function(s){ tot += aNum(s.rest); });
  var h = '<div class="card"><div class="fh">قائمة المتأخرين — ' + list.length + ' طالب · ' + aMoney(tot) + '</div>';
  h += '<div class="lg" style="margin:0 0 8px">' + lg('var(--red)', 'المتبقي على كل طالب — الأكبر أولاً', aMoney(tot)) + '</div>';
  list.forEach(function(s, i){
    var sub = (s.subs || []).join(' · ');
    h += '<div class="arow">';
    h += '<div class="rn">' + (i + 1) + '</div>';
    h += '<div style="flex:1;min-width:0"><div class="nm">' + aEsc(s.name) + '</div>';
    h += '<div class="mt">' + aEsc(sub || s.cls || '') + '</div></div>';
    h += '<div class="amt money">' + aMoney(s.rest) + '</div>';
    var aNum2 = s.phone || (typeof waNumber === 'function' ? waNumber(s.mobil) : '');
    h += (typeof waAnchor === 'function') ? waAnchor(aNum2, WA_ACAD) : '';
    h += '</div>';
  });
  return h + '</div>';
}

/* المدربون: تجميع الدفعات حسب modarib_code + نوع الاشتراك + الشهر */
function aSetTr(code){ A_TR = (A_TR === code) ? '' : code; aPaint(); }

function aPaneTrainers(m){
  if (A_TRS){
    /* اسم المدرب من جدول المدربين */
    ((RAW && RAW.ac_modarib && RAW.ac_modarib.rows) || []).forEach(function(r){
      if (String(r[0]).trim() === A_TRS.tr) A_TRS.name = String(r[1] || '').trim();
    });
    return aTrView(m);
  }
  if (typeof PHOTOS_LOADED !== 'undefined' && !PHOTOS_LOADED && !PHOTOS_FAIL && typeof loadPhotos === 'function'){
    loadPhotos(function(){ if (A_TAB === 'trainers') aPaint(); });
  }
  var names = {}, order = [];
  ((RAW && RAW.ac_modarib && RAW.ac_modarib.rows) || []).forEach(function(r){
    var c = String(r[0]).trim();
    if (c === '' || c === '0') return;
    names[c] = String(r[1] || '').trim();
    order.push(c);
  });
  var byT = {}, extra = [];
  m.payments.forEach(function(p){
    var k = String(p.mod || '').trim();
    if (k === '' || k === '0') k = '';
    if (!byT.hasOwnProperty(k)) { byT[k] = { lines: {}, total: 0, n: 0, who: {} }; if (k && names[k] == null) extra.push(k); }
    var g = byT[k];
    var lk = (p.sub || '') + '|' + (p.month || '');
    if (!g.lines[lk]) g.lines[lk] = { sub: p.sub || 'غير محدد', month: p.month || '', n: 0, amt: 0, who: {} };
    var L = g.lines[lk];
    L.n++; L.amt += aNum(p.amount); L.who[p.ser] = 1;
    g.total += aNum(p.amount); g.n++; g.who[p.ser] = 1;
  });

  var keys = order.concat(extra);
  var h = '';
  var shown = 0;
  var totT = 0;
  keys.forEach(function(c){ var g0 = byT[c]; if (g0) totT += g0.total; });
  h += '<div class="card" style="padding:12px 14px"><div class="lg">' + lg('var(--paid)', 'إجمالي مسدَّد المدربين ', aMoney(totT)) + '</div></div>';

  keys.forEach(function(c){
    var g = byT[c];
    if (!g) g = { lines: {}, total: 0, n: 0, who: {} };
    var nm = names[c] || ('مدرب ' + c);
    var open = (A_TR === c);
    shown += g.n;
    h += '<div class="card" onclick="aSetTr(\'' + aEsc(c) + '\')" style="cursor:pointer">' +
      '<div class="ashead">' + aAv(nm) +
      '<div class="asnm"><div class="nm">' + aEsc(nm) + '</div>' +
      '<div class="meta">' + (g.n ? (g.n + ' عملية · ' + Object.keys(g.who).length + ' طالب · ' + (totT > 0 ? (g.total / totT * 100).toFixed(1) : '0') + '%') : 'لا توجد اشتراكات مسجلة') + '</div></div>' +
      '<div class="asrest ' + (g.total > 0 ? '' : 'g') + '">' + aMoney(g.total) + '</div>' +
      ((typeof waAnchor === 'function') ? waAnchor(aEmpPhone(nm), WA_ACAD) : '') +
      '<span class="pm' + (open ? ' on' : '') + '">' + (open ? '\u2212' : '+') + '</span></div>' +
      '<div class="minibar"><i style="width:' + (totT > 0 ? Math.max(1.5, g.total / totT * 100).toFixed(1) : '0') + '%"></i></div>';
    if (open){
      var lk = Object.keys(g.lines);
      lk.sort(function(a,b){ return g.lines[b].amt - g.lines[a].amt; });
      if (!lk.length){
        h += '<div class="empty">لا توجد اشتراكات مسجلة على هذا المدرب.</div>';
      } else {
        h += '<div class="rlist">';
        lk.forEach(function(k){
          var L = g.lines[k];
          h += '<div style="cursor:pointer" onclick="event.stopPropagation();aTrOpen(\'' + aEsc(c) + '\',\'' + encodeURIComponent(L.sub) + '\',\'' + aEsc(L.month || '') + '\')">'
             + rrow(aEsc(L.sub) + (L.month ? (' · شهر ' + L.month) : ''), [['عدد الطلاب', Object.keys(L.who).length], ['المبلغ', aMoney(L.amt)]])
             + '<div style="text-align:left;font-size:11px;opacity:.75;padding:0 10px 6px">اضغط لعرض الطلاب ' + ICO_BACK + '</div></div>';
        });
        h += '</div>';
      }
    }
    h += '</div>';
  });

  var g0 = byT[''];
  if (g0 && g0.n){
    var open0 = (A_TR === '0');
    h += '<div class="card" onclick="aSetTr(\'0\')" style="cursor:pointer">' +
      '<div class="ashead"><span class="av">—</span>' +
      '<div class="asnm"><div class="nm">بدون مدرب</div>' +
      '<div class="meta">' + g0.n + ' عملية · ' + Object.keys(g0.who).length + ' طالب · ' + (totT > 0 ? (g0.total / totT * 100).toFixed(1) : '0') + '%</div></div>' +
      '<div class="asrest">' + aMoney(g0.total) + '</div>' +
      '<span class="pm' + (open0 ? ' on' : '') + '">' + (open0 ? '\u2212' : '+') + '</span></div>' +
      '<div class="minibar"><i style="width:' + (totT > 0 ? Math.max(1.5, g0.total / totT * 100).toFixed(1) : '0') + '%"></i></div>';
    if (open0){
      var l0 = Object.keys(g0.lines);
      l0.sort(function(a,b){ return g0.lines[b].amt - g0.lines[a].amt; });
      h += '<div class="rlist">';
      l0.forEach(function(k){
        var L = g0.lines[k];
        h += rrow(aEsc(L.sub) + (L.month ? (' · شهر ' + L.month) : ''), [['عدد الطلاب', Object.keys(L.who).length], ['المبلغ', aMoney(L.amt)]]);
      });
      h += '</div>';
    }
    h += '</div>';
  }
  return h;
}

function aPanePay(m){
  var pay = m.payments;
  var map = {};
  pay.forEach(function(p){
    var k = p.method || 'غير محدد';
    if (!map[k]) map[k] = { n: 0, amt: 0, who: {} };
    map[k].n++; map[k].amt += aNum(p.amount); map[k].who[p.ser] = 1;
  });
  var keys = Object.keys(map).sort(function(a,b){ return map[b].amt - map[a].amt; });
  var total = 0, tax = 0, net = 0;
  pay.forEach(function(p){ total += aNum(p.amount); tax += aNum(p.tax); net += aNum(p.net); });

  var h = '<div class="card"><div class="fh">أنواع السداد</div>';
  if (!keys.length) return h + '<div class="empty">لا توجد عمليات سداد.</div></div>';
  /* نفس شكل المدارس: عمود لكل طريقة سداد + تفصيلة تحته */
  h += '<div class="lg" style="margin:0 0 8px">' + lg('var(--paid)', 'كل عمود = مبلغ مسدَّد', aMoney(total)) + '</div>';
  keys.forEach(function(k){
    var pc = total > 0 ? (map[k].amt / total * 100).toFixed(1) : '0';
    h += hbRow(k, map[k].amt, total, 'var(--paid)',
      map[k].n + ' سند · ' + Object.keys(map[k].who).length + ' طالب · ' + pc + '%');
  });
  h += '<div class="hb" style="border-top:1px solid var(--line);padding-top:10px;margin-top:6px">' +
       '<span class="l" style="color:var(--ink);font-weight:700">الإجمالي</span>' +
       '<span class="t" style="visibility:hidden"></span>' +
       '<span class="v">' + aMoney(total) + '<small>' + pay.length + ' سند · 100%</small></span></div>';
  h += '<div class="rtot">' +
       '<div class="ln"><span>الإجمالي</span><b class="money">' + aMoney(total) + '</b></div>' +
       '<div class="ln"><span>الضريبة <span dir="ltr">15%</span></span><b class="money">' + aMoney(tax) + '</b></div>' +
       '<div class="ln g"><span>الصافي بعد الضريبة</span><b class="money">' + aMoney(net) + '</b></div>' +
       '</div></div>';

  /* آخر 10 عمليات سداد — الأحدث أول */
  var recent = pay.slice().sort(function(a,b){
    var da = String(a.date || ''), db = String(b.date || '');
    if (da !== db) return da < db ? 1 : -1;
    return aNum(b.rec) - aNum(a.rec);
  }).slice(0, 10);
  if (recent.length){
    var bodyP = '';
    var rTot = 0;
    recent.forEach(function(p){
      rTot += aNum(p.amount);
      var s = m.bySer[p.ser] || {};
      var dt = aDate(p.date);
      bodyP += '<div class="apcard"><div class="aprow"><span class="pnm">' + aEsc(s.name || ('#' + p.ser)) + '</span><b class="money">' + aMoney(p.amount) + '</b></div>' +
        '<div class="apmeta">' + aEsc(p.sub || '') + (p.method ? ' · ' + aEsc(p.method) : '') + (dt.d ? ' · ' + aEsc(dt.d) + (dt.t ? ' ' + aEsc(dt.t) : '') : '') + (p.rec ? ' · إيصال ' + aEsc(p.rec) : '') + '</div>' +
        '<div class="apmeta">ضريبة ' + aMoney(p.tax) + ' · صافي ' + aMoney(p.net) + '</div></div>';
    });
    h += '<div class="card">' + foldHead('apay', 'آخر 10 عمليات سداد<small>' + recent.length + ' عملية · ' + aMoney(rTot) + '</small>') + foldBody('apay', bodyP) + '</div>';
  }
  return h;
}

function paneAcad(){
  var h = '<div class="ahero">' +
    '<img class="alogo" src="acad-logo.jpg" alt="أكاديمية أجيال القيم للتدريب">' +
    '<h2>أكاديمية أجيال القيم للتدريب</h2>' +
    '<div class="asub">الاشتراكات والسداد</div>' +
    '<div class="aline"></div></div>' +
    '<div id="apane">' + aInner() + '</div>';
  return h;
}
