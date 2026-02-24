/**
 * assets/js/dashboard.js
 *
 * DPR Dashboard — all data operations use the REST API.
 * Auth guard runs immediately; all entry CRUD talks to /api/entries.
 */

// ── Auth guard ────────────────────────────────────────────────────────────
(function () {
  if (!DPR.session.requireAuth()) return; // redirects to login.html if not signed in
  document.addEventListener('DOMContentLoaded', function () {
    var session = DPR.session.get();
    var nameEl  = document.getElementById('user-name');
    if (nameEl && session) nameEl.textContent = session.name || session.email;
  });
})();

// ── Constants ─────────────────────────────────────────────────────────────
var DAYS   = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
var MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

// ── In-memory state (synced from API) ────────────────────────────────────
var rows   = [];   // currently displayed rows (may be filtered)
var master = [];   // full unfiltered list from server

// ── Boot ──────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', function () {
  loadEntries();

  document.getElementById('f-date').addEventListener('change', function () {
    var v = this.value, tag = document.getElementById('day-tag');
    if (!v) { tag.textContent = 'Select a date to see the day'; return; }
    var d = new Date(v + 'T00:00:00');
    tag.textContent = '📅 ' + DAYS[d.getDay()] + ' · ' + d.toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' });
  });

  var selIds = ['f-emp','f-des','f-task','f-ext'];
  selIds.forEach(function (sid) {
    var el = document.getElementById(sid);
    if (!el) return;
    el.addEventListener('change', function () {
      toggleCbox('cb-' + sid.replace('f-',''), this.value === '__c');
    });
  });

  document.querySelectorAll('.cbox input').forEach(function (inp) {
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); inp.nextElementSibling.click(); }
    });
  });
});

// ── Load all entries from API ─────────────────────────────────────────────
async function loadEntries() {
  try {
    var data = await DPR.api.get('/entries');
    master = data.entries || [];
    rows   = master.slice();
    render(rows);
    stats();
    fillEmpFilter();
  } catch (err) {
    toast('Failed to load entries: ' + (err.error || 'Server error'), 'err');
  }
}

// ── Custom dropdown helpers ───────────────────────────────────────────────
function toggleCbox(cbId, show) {
  var cb = document.getElementById(cbId);
  if (!cb) return;
  if (show) { cb.classList.add('on'); cb.querySelector('input').focus(); }
  else        cb.classList.remove('on');
}

function onCustom(sel, cbId) {
  toggleCbox(cbId, sel.value === '__c');
}

function confirmCustom(selId, cbId, ciId) {
  var sel = document.getElementById(selId);
  var cb  = document.getElementById(cbId);
  var inp = document.getElementById(ciId);
  var val = inp.value.trim();
  if (!val) { toast('Please type a value first', 'err'); inp.focus(); return; }
  var customOpt = sel.querySelector('option[value="__c"]');
  var newOpt    = document.createElement('option');
  newOpt.value = val; newOpt.textContent = val;
  sel.insertBefore(newOpt, customOpt);
  sel.value = val;
  inp.value = '';
  cb.classList.remove('on');
  toast('"' + val + '" added', 'ok');
}

// ── Add Row ───────────────────────────────────────────────────────────────
async function addRow() {
  var date  = document.getElementById('f-date').value;
  var emp   = document.getElementById('f-emp').value;
  var des   = document.getElementById('f-des').value;
  var task  = document.getElementById('f-task').value;
  var pages = document.getElementById('f-pages').value.trim();
  var work  = document.getElementById('f-work').value;
  var ext   = document.getElementById('f-ext').value;

  if (!date)               { toast('Please select a date', 'err'); return; }
  if (!emp || emp==='__c') { toast('Please select an employee', 'err'); return; }

  var d    = new Date(date + 'T00:00:00');
  var body = {
    date:  date,
    day:   DAYS[d.getDay()],
    emp:   emp, des: des, task: task,
    pages: pages || 'N.A',
    work:  work,
    ext:   (ext && ext !== '__c') ? ext : '—'
  };

  try {
    var data = await DPR.api.post('/entries', body);
    master.push(data.entry);
    rows = master.slice();
    render(rows); stats(); fillEmpFilter();
    toast('Entry added!', 'ok');
  } catch (err) {
    toast('Failed to add entry: ' + (err.error || 'Server error'), 'err');
  }
}

// ── Render table ──────────────────────────────────────────────────────────
function render(data) {
  var tbody = document.getElementById('tbody');
  if (!data.length) {
    tbody.innerHTML = '<tr><td colspan="10"><div class="empty"><div class="ei">📂</div><p>No entries yet. Fill the form and click <strong>Add Row</strong>.</p></div></td></tr>';
    return;
  }
  var html = '';
  for (var i = 0; i < data.length; i++) {
    var r      = data[i];
    var dl     = (r.des || '').toLowerCase();
    var tagCls = { qa:'tqa', pr:'tpr', acm:'tacm', ops:'tops' }[dl] || 'tcust';
    var wl     = (r.work || '').toLowerCase().replace(/\s/g, '');
    var wCls   = { fullday:'wfull', halfday:'whalf', leave:'wleave', compoff:'wleave', incomplete:'winc', off:'woff', sunday:'wsun' }[wl] || '';
    html += '<tr>';
    html += '<td style="color:var(--muted);font-size:.78rem">' + (r.srno || i + 1) + '</td>';
    html += '<td>' + fmtDate(r.date) + '</td>';
    html += '<td>' + esc(r.day) + '</td>';
    html += '<td><strong>' + esc(r.emp) + '</strong></td>';
    html += '<td><span class="tag ' + tagCls + '">' + esc(r.des) + '</span></td>';
    html += '<td style="max-width:200px;white-space:normal;word-break:break-word">' + esc(r.task) + '</td>';
    html += '<td>' + esc(r.pages) + '</td>';
    html += '<td><span class="' + wCls + '">' + esc(r.work) + '</span></td>';
    html += '<td style="max-width:200px;white-space:normal;word-break:break-word">' + esc(r.ext) + '</td>';
    html += '<td><button class="delbtn" onclick="delRow(' + r.id + ')">✕</button></td>';
    html += '</tr>';
  }
  tbody.innerHTML = html;
}

function fmtDate(d) {
  if (!d) return '—';
  return new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' });
}
function esc(s) {
  return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

// ── Delete row ────────────────────────────────────────────────────────────
async function delRow(id) {
  try {
    await DPR.api.delete('/entries/' + id);
    master = master.filter(function (r) { return r.id !== id; });
    rows   = rows.filter(function (r) { return r.id !== id; });
    render(rows); stats(); fillEmpFilter();
    toast('Entry deleted', 'info');
  } catch (err) {
    toast('Failed to delete: ' + (err.error || 'Server error'), 'err');
  }
}

// ── Stats ─────────────────────────────────────────────────────────────────
function stats() {
  var fh  = master.filter(function (r) { var w = (r.work || '').toLowerCase(); return w === 'full day' || w === 'half day'; }).length;
  var ext = master.filter(function (r) { return r.ext && r.ext !== '—'; }).length;
  document.getElementById('hdr-rec').textContent   = master.length + ' Record' + (master.length !== 1 ? 's' : '');
  document.getElementById('hdr-days').textContent  = fh + ' Full/Half';
  document.getElementById('hdr-ext').textContent   = ext + ' External';
  document.getElementById('s-entries').textContent = master.length;
  document.getElementById('s-days').textContent    = fh;
  document.getElementById('s-ext').textContent     = ext;
}

// ── Clear form ────────────────────────────────────────────────────────────
function clearForm() {
  document.getElementById('f-date').value  = '';
  document.getElementById('f-pages').value = '';
  document.getElementById('f-work').value  = 'Full day';
  document.getElementById('f-ext').value   = '';
  document.getElementById('day-tag').textContent = 'Select a date to see the day';
  document.querySelectorAll('.cbox').forEach(function (cb) {
    cb.classList.remove('on');
    cb.querySelector('input').value = '';
  });
}

// ── Employee filter list ──────────────────────────────────────────────────
function fillEmpFilter() {
  var names = [];
  master.forEach(function (r) { if (names.indexOf(r.emp) === -1) names.push(r.emp); });
  names.sort();
  var sel  = document.getElementById('fi-emp');
  var html = '<option value="">All Employees</option>';
  names.forEach(function (n) { html += '<option value="' + esc(n) + '">' + esc(n) + '</option>'; });
  sel.innerHTML = html;
}

// ── Quick Actions ─────────────────────────────────────────────────────────
function openQA()  { document.getElementById('qa-ov').classList.add('open'); }
function closeQA() { document.getElementById('qa-ov').classList.remove('open'); }
function qaBackdrop(e) {
  var box = document.querySelector('#qa-ov .ov-box');
  if (box && !box.contains(e.target)) closeQA();
}

// ── Filters ───────────────────────────────────────────────────────────────
async function applyFilters() {
  var fd  = document.getElementById('fi-date').value;
  var fm  = document.getElementById('fi-month').value;
  var fy  = document.getElementById('fi-year').value;
  var fes = document.getElementById('fi-emp').value;
  var fn  = document.getElementById('fi-name').value.trim().toLowerCase();

  try {
    var params = [];
    if (fd)  params.push('date=' + encodeURIComponent(fd));
    if (fy)  params.push('year=' + encodeURIComponent(fy));
    if (fm)  params.push('month=' + encodeURIComponent(MONTHS.indexOf(fm) + 1));
    if (fes) params.push('emp='  + encodeURIComponent(fes));
    var qs = params.length ? '?' + params.join('&') : '';

    var data = await DPR.api.get('/entries' + qs);
    var res  = data.entries || [];
    if (fn) res = res.filter(function (r) { return r.emp.toLowerCase().indexOf(fn) !== -1; });
    rows = res;
    render(rows);
    closeQA();
    toast('Showing ' + res.length + ' result(s)', 'info');
  } catch (err) {
    toast('Filter error: ' + (err.error || 'Server error'), 'err');
  }
}

function resetFilters() {
  ['fi-date','fi-month','fi-year','fi-emp','fi-name'].forEach(function (id) {
    document.getElementById(id).value = '';
  });
  rows = master.slice();
  render(rows);
  toast('Filters cleared', 'info');
}

async function clearAllData() {
  if (!confirm('Delete ALL your entries? This cannot be undone.')) return;
  try {
    await DPR.api.delete('/entries');
    master = []; rows = [];
    render(rows); stats(); fillEmpFilter();
    closeQA();
    toast('All data cleared', 'info');
  } catch (err) {
    toast('Failed to clear: ' + (err.error || 'Server error'), 'err');
  }
}

// ── Upload XLSX / CSV ─────────────────────────────────────────────────────
function handleUpload(inp) {
  var f = inp.files[0];
  if (!f) return;
  inp.value = '';
  closeQA();
  var name   = f.name.toLowerCase();
  var reader = new FileReader();

  if (name.endsWith('.xlsx') || name.endsWith('.xls')) {
    reader.onload = async function (e) {
      try {
        var wb      = XLSX.read(e.target.result, { type:'binary', cellDates:true, raw:false });
        var ws      = wb.Sheets[wb.SheetNames[0]];
        var data    = XLSX.utils.sheet_to_json(ws, { header:1, raw:false, defval:'' });
        var entries = parseRows(data, 'xlsx');
        if (!entries.length) { toast('No data rows found', 'err'); return; }
        await bulkImport(entries);
      } catch (err) { toast('Parse error: ' + err.message, 'err'); }
    };
    reader.readAsBinaryString(f);
  } else if (name.endsWith('.csv')) {
    reader.onload = async function (e) {
      var lines   = e.target.result.trim().split(/\r?\n/);
      var entries = parseRows(lines, 'csv');
      if (!entries.length) { toast('No data rows found', 'err'); return; }
      await bulkImport(entries);
    };
    reader.readAsText(f);
  } else {
    toast('Please upload a .xlsx or .csv file', 'err');
  }
}

function parseRows(data, type) {
  var results = [];
  var start   = 0;
  if (type === 'xlsx' && data.length && isNaN(parseInt(String(data[0][0]).trim()))) start = 1;
  if (type === 'csv'  && data.length && isNaN(parseInt(data[0].split(',')[0].trim()))) start = 1;

  for (var i = start; i < data.length; i++) {
    var row = (type === 'xlsx') ? data[i] : data[i].split(',').map(function(c){ return c.replace(/^"|"$/g,'').trim(); });
    var srRaw = String(row[0] || '').trim();
    if (!srRaw || isNaN(parseInt(srRaw))) continue;

    var dateStr = parseExcelDate(String(row[1] || ''));
    var dayName = '—';
    if (dateStr) { try { dayName = DAYS[new Date(dateStr+'T00:00:00').getDay()]; } catch(x) {} }
    var emp = String(row[3] || '').trim();
    if (!emp) continue;

    var pgs = String(row[6] || '').trim() || 'N.A';
    var ext = String(row[8] || '').trim() || '—';
    if (!pgs || pgs === 'null') pgs = 'N.A';
    if (!ext || ext === 'null' || ext === 'None') ext = '—';

    results.push({
      srno: parseInt(srRaw) || (results.length + 1),
      date: dateStr || String(row[1] || ''),
      day:  dayName, emp: emp,
      des:  String(row[4] || '').trim() || '—',
      task: String(row[5] || '').trim() || '—',
      pages: pgs, work: String(row[7] || '').trim() || '—', ext: ext
    });
  }
  return results;
}

async function bulkImport(entries) {
  try {
    var result = await DPR.api.post('/entries/bulk', { entries: entries });
    await loadEntries();
    toast('Imported ' + result.inserted + ' rows ✓', 'ok');
  } catch (err) {
    toast('Import failed: ' + (err.error || 'Server error'), 'err');
  }
}

function parseExcelDate(raw) {
  if (!raw) return '';
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  if (/^\d{1,2}[\/-]\d{1,2}[\/-]\d{4}$/.test(raw)) {
    var p = raw.split(/[\/-]/);
    return p[2] + '-' + p[1].padStart(2,'0') + '-' + p[0].padStart(2,'0');
  }
  if (/^\d{4,5}$/.test(raw)) {
    return new Date(Math.round((parseFloat(raw) - 25569) * 86400 * 1000)).toISOString().split('T')[0];
  }
  if (raw.indexOf('T') !== -1) return raw.split('T')[0];
  return '';
}

// ── Export ────────────────────────────────────────────────────────────────
function doExport(type) {
  var data = master; // always export full data

  if (type === 'pdf') {
    if (!data.length) { toast('No data to export', 'err'); return; }
    closeQA();
    setTimeout(function () {
      try {
        var doc = new window.jspdf.jsPDF({ orientation:'landscape', unit:'mm', format:'a4' });
        doc.setFontSize(14); doc.setFont('helvetica','bold');
        doc.text('Daily Progress Report', 14, 16);
        doc.setFontSize(9); doc.setFont('helvetica','normal');
        doc.text('Generated: ' + new Date().toLocaleDateString(), 14, 22);
        doc.autoTable({
          head:[['#','Date','Day','Employee','Designation','Task Name','Pages','Working','External']],
          body: data.map(function(r,i){ return [i+1,r.date,r.day,r.emp,r.des,r.task,r.pages,r.work,r.ext]; }),
          startY:27, styles:{fontSize:8,cellPadding:3},
          headStyles:{fillColor:[108,99,255],textColor:255,fontStyle:'bold'},
          alternateRowStyles:{fillColor:[245,245,255]},
          margin:{left:14,right:14}
        });
        doc.save('DPR_Report.pdf');
        toast('PDF exported!', 'ok');
      } catch (err) { toast('PDF error: ' + err.message, 'err'); }
    }, 300);
    return;
  }

  if (type === 'print') {
    if (!data.length) { toast('No data to print', 'err'); return; }
    closeQA();
    var ex = document.getElementById('print-modal');
    if (ex) ex.remove();
    var tableRows = data.map(function(r,i){
      return '<tr><td>'+(i+1)+'</td><td>'+r.date+'</td><td>'+r.day+'</td><td>'+esc(r.emp)+'</td><td>'+esc(r.des)+'</td><td>'+esc(r.task)+'</td><td>'+esc(r.pages)+'</td><td>'+esc(r.work)+'</td><td>'+esc(r.ext)+'</td></tr>';
    }).join('');
    var modal = document.createElement('div');
    modal.id = 'print-modal';
    modal.style.cssText = 'position:fixed;inset:0;background:#fff;z-index:9999;overflow:auto;padding:32px;font-family:Arial,sans-serif;color:#1a1d2e';
    modal.innerHTML = '<div style="max-width:1100px;margin:0 auto"><div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:20px;flex-wrap:wrap;gap:10px"><div><h2 style="font-size:1.4rem;margin-bottom:3px">Daily Progress Report</h2><div style="color:#777;font-size:.82rem">Generated: '+new Date().toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric'})+'</div></div><div style="display:flex;gap:10px"><button onclick="window.print()" style="padding:9px 20px;background:#6c63ff;color:#fff;border:none;border-radius:8px;font-size:.88rem;cursor:pointer">🖨 Print</button><button onclick="document.getElementById(\'print-modal\').remove()" style="padding:9px 20px;background:#e8eaf0;color:#555;border:none;border-radius:8px;font-size:.88rem;cursor:pointer">✕ Close</button></div></div><table style="width:100%;border-collapse:collapse;font-size:.82rem"><thead><tr style="background:#6c63ff"><th style="color:#fff;padding:10px 11px;text-align:left">#</th><th style="color:#fff;padding:10px 11px;text-align:left">Date</th><th style="color:#fff;padding:10px 11px;text-align:left">Day</th><th style="color:#fff;padding:10px 11px;text-align:left">Employee</th><th style="color:#fff;padding:10px 11px;text-align:left">Designation</th><th style="color:#fff;padding:10px 11px;text-align:left">Task</th><th style="color:#fff;padding:10px 11px;text-align:left">Pages</th><th style="color:#fff;padding:10px 11px;text-align:left">Working</th><th style="color:#fff;padding:10px 11px;text-align:left">External</th></tr></thead><tbody id="ptbody">'+tableRows+'</tbody></table><div style="margin-top:16px;font-size:.75rem;color:#999;text-align:right">Total: '+data.length+' entries</div></div>';
    document.body.appendChild(modal);
    modal.querySelectorAll('#ptbody tr').forEach(function(tr,i){
      tr.querySelectorAll('td').forEach(function(td){ td.style.cssText='padding:8px 11px;border-bottom:1px solid #e8eaf0;'+(i%2===1?'background:#f5f5ff':''); });
    });
    return;
  }

  if (type === 'jpg') {
    if (!data.length) { toast('No data to capture', 'err'); return; }
    closeQA(); toast('Generating image…','info');
    setTimeout(function(){
      try{
        var cols=['#','Date','Day','Employee','Designation','Task','Pages','Working','External'];
        var colW=[30,70,60,100,80,90,50,70,100];
        var rowH=28,headH=34,padX=10,fs=11;
        var tw=colW.reduce(function(a,b){return a+b;},0)+padX*2;
        var th=headH+rowH*data.length+padX*2+40;
        var cv=document.createElement('canvas');
        cv.width=tw*2;cv.height=th*2;
        var cx=cv.getContext('2d');cx.scale(2,2);
        cx.fillStyle='#fff';cx.fillRect(0,0,tw,th);
        cx.fillStyle='#1a1d2e';cx.font='bold 14px Arial';cx.fillText('Daily Progress Report',padX,padX+14);
        cx.fillStyle='#7b8099';cx.font='10px Arial';cx.fillText('Generated: '+new Date().toLocaleDateString('en-IN'),padX,padX+28);
        var sy=padX+40,x=padX;
        cx.fillStyle='#6c63ff';cx.fillRect(x,sy,tw-padX,headH);
        cx.fillStyle='#fff';cx.font='bold '+fs+'px Arial';
        cols.forEach(function(c,ci){cx.fillText(c,x+6,sy+headH/2+fs/2-1);x+=colW[ci];});
        data.forEach(function(r,ri){
          var y=sy+headH+ri*rowH;
          cx.fillStyle=ri%2===0?'#fff':'#f5f5ff';cx.fillRect(padX,y,tw-padX,rowH);
          cx.strokeStyle='#e8eaf0';cx.lineWidth=0.5;cx.beginPath();cx.moveTo(padX,y+rowH);cx.lineTo(padX+tw-padX,y+rowH);cx.stroke();
          cx.fillStyle='#1a1d2e';cx.font=fs+'px Arial';
          var vals=[ri+1,r.date,r.day,r.emp,r.des,r.task,r.pages,r.work,r.ext];
          x=padX;
          vals.forEach(function(v,ci){
            var t=String(v),mw=colW[ci]-10;
            while(cx.measureText(t).width>mw&&t.length>1)t=t.slice(0,-1);
            if(t!==String(v))t=t.slice(0,-1)+'…';
            cx.fillText(t,x+6,y+rowH/2+fs/2-1);x+=colW[ci];
          });
        });
        cv.toBlob(function(blob){
          var a=document.createElement('a');a.download='DPR_Report.jpg';a.href=URL.createObjectURL(blob);
          document.body.appendChild(a);a.click();
          setTimeout(function(){document.body.removeChild(a);URL.revokeObjectURL(a.href);},500);
          toast('JPG downloaded!','ok');
        },'image/jpeg',0.95);
      }catch(err){toast('JPG error: '+err.message,'err');}
    },200);
    return;
  }

  if (!data.length) { toast('No data to export', 'err'); return; }

  if (type === 'csv' || type === 'xlsx') {
    var lines = ['#,Date,Day,Employee,Designation,Task Name,Pages,Working,External'];
    data.forEach(function(r,i){ lines.push([i+1,r.date,r.day,'"'+r.emp+'"',r.des,r.task,r.pages,r.work,r.ext].join(',')); });
    dlFile('DPR_Report.csv', lines.join('\n'), 'text/csv');
    toast('CSV exported!', 'ok');
  } else if (type === 'word') {
    var h='<html><head><meta charset="UTF-8"/></head><body><h2 style="font-family:Arial">Daily Progress Report</h2><table border="1" cellpadding="7" cellspacing="0" style="border-collapse:collapse;font-family:Arial;font-size:12px"><tr style="background:#6c63ff;color:white"><th>#</th><th>Date</th><th>Day</th><th>Employee</th><th>Designation</th><th>Task Name</th><th>Pages</th><th>Working</th><th>External</th></tr>';
    data.forEach(function(r,i){ h+='<tr><td>'+(i+1)+'</td><td>'+r.date+'</td><td>'+r.day+'</td><td>'+r.emp+'</td><td>'+r.des+'</td><td>'+r.task+'</td><td>'+r.pages+'</td><td>'+r.work+'</td><td>'+r.ext+'</td></tr>'; });
    h+='</table></body></html>';
    dlFile('DPR_Report.doc', h, 'application/msword');
    toast('Word exported!', 'ok');
  }
  closeQA();
}

function dlFile(name,content,mime){
  var a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([content],{type:mime}));
  a.download=name;document.body.appendChild(a);a.click();
  setTimeout(function(){document.body.removeChild(a);URL.revokeObjectURL(a.href);},500);
}

// ── Password modal ────────────────────────────────────────────────────────
function openPwd()  { document.getElementById('pwd-ov').classList.add('open'); }
function closePwd() { document.getElementById('pwd-ov').classList.remove('open'); }
function pwdBackdrop(e) {
  var box = document.querySelector('#pwd-ov .modal-box');
  if (box && !box.contains(e.target)) closePwd();
}
function savePwd() {
  var p1 = document.getElementById('npwd').value;
  var p2 = document.getElementById('cpwd').value;
  if (!p1)         { toast('Enter a password', 'err'); return; }
  if (p1.length<4) { toast('Minimum 4 characters', 'err'); return; }
  if (p1 !== p2)   { toast('Passwords do not match', 'err'); return; }
  try { localStorage.setItem('dpr_pwd', btoa(p1)); } catch(e) {}
  toast('Password saved!', 'ok');
  document.getElementById('npwd').value = '';
  document.getElementById('cpwd').value = '';
  closePwd();
}

// ── Logout ────────────────────────────────────────────────────────────────
function logout() {
  DPR.session.clear();
  window.location.replace('login.html');
}

// ── Toast ─────────────────────────────────────────────────────────────────
var _tt = null;
function toast(msg, type) {
  var el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'toast show ' + (type==='ok'?'toast-ok':type==='err'?'toast-err':'toast-info');
  clearTimeout(_tt);
  _tt = setTimeout(function(){ el.className='toast'; }, 2800);
}
