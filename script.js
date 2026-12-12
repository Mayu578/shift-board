const MAX = 13 * 60;
const W = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
let cur = new Date(); cur = new Date(cur.getFullYear(), cur.getMonth(), 1);
let store = {};
try { store = JSON.parse(localStorage.getItem("shift-data") || "{}"); } catch (e) { store = {}; }
function save(){ try { localStorage.setItem("shift-data", JSON.stringify(store)); } catch (e) {} }
const toMin = v => { if(!v) return null; const [h,m] = v.split(":").map(Number); return h*60+m; };
const fmt = m => Math.floor(m/60) + ":" + String(m%60).padStart(2,"0");
const key = d => cur.getFullYear() + "-" + String(cur.getMonth()+1).padStart(2,"0") + "-" + String(d).padStart(2,"0");

function calc(r){
  const ps = toMin(r.ps), pe = toMin(r.pe);
  let as = toMin(r.as), ae = toMin(r.ae);
  const res = {early:0, late:0, msg:""};
  if (ps===null || pe===null) return res;
  if (pe <= ps) { res.msg = "Planned end is before start"; return res; }
  if (as===null) as = ps;
  if (ae===null) ae = pe;
  if (ae <= as) { res.msg = "Actual end is before start"; return res; }
  res.early = Math.max(0, ps - as);
  res.late = Math.max(0, ae - pe);
  if (ae - as > MAX) res.msg = "Over 13 h (" + fmt(ae-as) + ")";
  return res;
}

function render(){
  document.getElementById("month").textContent = cur.toLocaleString("en-US", {month:"long", year:"numeric"});
  const days = new Date(cur.getFullYear(), cur.getMonth()+1, 0).getDate();
  const tb = document.getElementById("rows"); tb.innerHTML = "";
  for (let d=1; d<=days; d++){
    const dow = new Date(cur.getFullYear(), cur.getMonth(), d).getDay();
    const k = key(d), r = store[k] || {};
    const tr = document.createElement("tr"); tr.dataset.k = k;
    const cls = dow===6 ? "sat" : dow===0 ? "sun-" : "";
    tr.innerHTML = '<td class="d ' + cls + '">' + d + " " + W[dow] + "</td>" +
      ["ps","pe","as","ae"].map(f => '<td><input type="time" data-f="' + f + '" value="' + (r[f]||"") + '" aria-label="Day ' + d + ' ' + f + '"></td>').join("") +
      '<td class="ot"></td><td class="msg"></td>';
    tb.appendChild(tr);
  }
  update();
}

function update(){
  let early=0, late=0, warn=0;
  document.querySelectorAll("#rows tr").forEach(tr => {
    const r = store[tr.dataset.k] || {};
    const c = calc(r);
    early += c.early; late += c.late;
    const isWarn = c.msg.startsWith("Over");
    if (isWarn) warn++;
    tr.querySelector(".ot").textContent = (c.early + c.late) ? fmt(c.early + c.late) : "";
    tr.querySelector(".msg").textContent = c.msg;
    tr.classList.toggle("bad", !!c.msg);
  });
  document.getElementById("tOT").textContent = fmt(early + late);
  document.getElementById("tEarly").textContent = fmt(early);
  document.getElementById("tLate").textContent = fmt(late);
  document.getElementById("tWarn").textContent = warn + (warn === 1 ? " day" : " days");
  drawCal();
}

document.getElementById("rows").addEventListener("input", e => {
  const f = e.target.dataset.f; if (!f) return;
  const k = e.target.closest("tr").dataset.k;
  store[k] = store[k] || {}; store[k][f] = e.target.value;
  save(); update();
});
document.getElementById("prev").onclick = () => { cur = new Date(cur.getFullYear(), cur.getMonth()-1, 1); render(); };
document.getElementById("next").onclick = () => { cur = new Date(cur.getFullYear(), cur.getMonth()+1, 1); render(); };
document.getElementById("clear").onclick = () => {
  const b = document.getElementById("clear");
  if (b.dataset.sure) {
    Object.keys(store).filter(k => k.startsWith(key(1).slice(0,7))).forEach(k => delete store[k]);
    save(); delete b.dataset.sure; b.textContent = "Clear month"; render();
  } else { b.dataset.sure = "1"; b.textContent = "Press again to delete"; setTimeout(() => { delete b.dataset.sure; b.textContent = "Clear month"; }, 4000); }
};

const RED = 11*60, YEL = 11*60 + 30;
function dkey(dt){ return dt.getFullYear() + "-" + String(dt.getMonth()+1).padStart(2,"0") + "-" + String(dt.getDate()).padStart(2,"0"); }
function dayTimes(dt){
  const r = store[dkey(dt)] || {};
  const ps = toMin(r.ps), pe = toMin(r.pe);
  if (ps===null || pe===null || pe<=ps) return null;
  let s = toMin(r.as), e = toMin(r.ae);
  if (s===null) s = ps;
  if (e===null) e = pe;
  if (e<=s) return null;
  return {s, e};
}
function gapBefore(dt){
  const t = dayTimes(dt); if (!t) return null;
  for (let i=1; i<=10; i++){
    const p = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()-i);
    const pt = dayTimes(p);
    if (pt) return {i, gap: i*1440 + t.s - pt.e};
  }
  return null;
}
function drawCal(){
  const box = document.getElementById("cal"); box.innerHTML = "";
  W.forEach(w => { const h = document.createElement("div"); h.className = "h"; h.textContent = w; box.appendChild(h); });
  const y = cur.getFullYear(), m = cur.getMonth();
  const first = new Date(y, m, 1).getDay(), days = new Date(y, m+1, 0).getDate();
  for (let i=0; i<first; i++){ const c = document.createElement("div"); c.className = "cell empty"; box.appendChild(c); }
  let nRed = 0, nYel = 0;
  for (let d=1; d<=days; d++){
    const dt = new Date(y, m, d), t = dayTimes(dt), g = gapBefore(dt), c = calc(store[dkey(dt)] || {});
    let cls = "", tag = "";
    if (g && g.i === 1){
      if (g.gap <= RED){ cls = " red"; nRed++; tag = '<span class="tag red">Gap ' + fmt(g.gap) + '</span>'; }
      else if (g.gap <= YEL){ cls = " yel"; nYel++; tag = '<span class="tag yel">Gap ' + fmt(g.gap) + '</span>'; }
      else tag = '<span class="tag ok">Gap ' + fmt(g.gap) + '</span>';
    }
    const cell = document.createElement("div");
    cell.className = "cell" + cls;
    cell.innerHTML = '<div class="n">' + d + '</div>' +
      (t ? '<div>' + fmt(t.s) + '–' + fmt(t.e) + '</div>' : '') + tag +
      ((c.early + c.late) ? '<div class="ot2">OT ' + fmt(c.early + c.late) + '</div>' : '');
    box.appendChild(cell);
  }
  document.getElementById("calCount").textContent = "Red " + nRed + " / Yellow " + nYel + " days";
}
function setView(v){
  document.getElementById("listView").hidden = v !== "list";
  document.getElementById("calView").hidden = v !== "cal";
  document.getElementById("tabList").setAttribute("aria-pressed", v === "list");
  document.getElementById("tabCal").setAttribute("aria-pressed", v === "cal");
}
document.getElementById("tabList").onclick = () => setView("list");
document.getElementById("tabCal").onclick = () => setView("cal");
render();