import { useState, useMemo } from "react";

// ─── CONSTANTS ────────────────────────────────────────────────
const MONTHS = ["January","February","March","April","May","June",
  "July","August","September","October","November","December"];
const DAYS_SHORT = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const SYNODIC = 29.530588853;
const REF_NEW_MOON_JD = 2451550.26; // Jan 6 2000 new moon

// ─── ASTRONOMY ────────────────────────────────────────────────
function toJD(date) {
  let y = date.getFullYear(), m = date.getMonth() + 1;
  const d = date.getDate();
  if (m <= 2) { y--; m += 12; }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
}

function fmtH(raw) {
  let h = ((raw % 24) + 24) % 24;
  const hh = Math.floor(h);
  let mm = Math.round((h - hh) * 60);
  if (mm === 60) return `${String((hh + 1) % 24).padStart(2,"0")}:00`;
  return `${String(hh).padStart(2,"0")}:${String(mm).padStart(2,"0")}`;
}

function moonData(date) {
  const jd = toJD(date);
  let age = (jd - REF_NEW_MOON_JD) % SYNODIC;
  if (age < 0) age += SYNODIC;
  const phase = age / SYNODIC;
  const illum = Math.round((1 - Math.cos(phase * 2 * Math.PI)) / 2 * 100);

  let name, emoji;
  if (age < 1.85)       { name = "New Moon";        emoji = "🌑"; }
  else if (age < 7.38)  { name = "Waxing Crescent"; emoji = "🌒"; }
  else if (age < 9.22)  { name = "First Quarter";   emoji = "🌓"; }
  else if (age < 14.77) { name = "Waxing Gibbous";  emoji = "🌔"; }
  else if (age < 16.61) { name = "Full Moon";        emoji = "🌕"; }
  else if (age < 22.15) { name = "Waning Gibbous";  emoji = "🌖"; }
  else if (age < 23.99) { name = "Last Quarter";    emoji = "🌗"; }
  else                  { name = "Waning Crescent"; emoji = "🌘"; }

  let quality, score, qColor;
  if (age < 1.85 || age > 27.65)                     { quality="Excellent"; score=5; qColor="#e8b84b"; }
  else if (age > 13.5 && age < 16.61)                { quality="Excellent"; score=5; qColor="#e8b84b"; }
  else if ((age>=1.85&&age<3.7)||(age>26&&age<=27.65)){ quality="Very Good"; score=4; qColor="#5dba6a"; }
  else if ((age>12&&age<=13.5)||(age>=16.61&&age<18.5)){ quality="Very Good"; score=4; qColor="#5dba6a"; }
  else if ((age>=3.7&&age<7.38)||(age>23.5&&age<=26)){ quality="Good";      score=3; qColor="#40b8cc"; }
  else if ((age>=7.38&&age<10)||(age>=21&&age<=23.5)) { quality="Moderate"; score=2; qColor="#7a9cb5"; }
  else                                                { quality="Fair";     score=1; qColor="#5a6e7a"; }

  return { age, phase, illum, name, emoji, quality, score, qColor };
}

function solunarTimes(date) {
  const { phase } = moonData(date);
  // Moon transit SAST: new moon transits at noon (12:00), shifts +50min/day
  const tr  = (12 + phase * 24) % 24;
  const at  = (tr + 12) % 24;
  const mr  = ((tr - 6.2) + 24) % 24;
  const ms  = (tr + 6.2) % 24;
  return {
    major: [
      { label:"Moon overhead",  period:`${fmtH(tr-1)} – ${fmtH(tr+1)}`,    peak:fmtH(tr), desc:"Prime feeding window — moon at zenith" },
      { label:"Moon underfoot", period:`${fmtH(at-1)} – ${fmtH(at+1)}`,    peak:fmtH(at), desc:"Secondary major — moon directly below" },
    ],
    minor: [
      { label:"Moonrise",  period:`${fmtH(mr-.75)} – ${fmtH(mr+.75)}`, peak:fmtH(mr), desc:"Transition feeding trigger" },
      { label:"Moonset",   period:`${fmtH(ms-.75)} – ${fmtH(ms+.75)}`, peak:fmtH(ms), desc:"Transition feeding trigger" },
    ],
    moonrise: fmtH(mr),
    moonset:  fmtH(ms),
  };
}

function sunTimes(date) {
  const LAT = -30 * Math.PI / 180; // central SA
  const LON = 25;                   // degrees E
  const start = new Date(date.getFullYear(), 0, 1);
  const doy = Math.round((date - start) / 86400000) + 1;
  const decl = -23.45 * Math.PI/180 * Math.cos(2*Math.PI/365*(doy+10));
  const cosHA = -Math.tan(LAT) * Math.tan(decl);
  const HA = Math.acos(Math.max(-1, Math.min(1, cosHA))) * 180/Math.PI;
  const B2 = 2*Math.PI*(doy-81)/365;
  const eot = 9.87*Math.sin(2*B2) - 7.53*Math.cos(B2) - 1.5*Math.sin(B2);
  const corr = (2 - LON/15) + eot/60;
  return {
    sunrise: fmtH(12 - HA/15 + corr),
    sunset:  fmtH(12 + HA/15 + corr),
    noon:    fmtH(12 + corr),
    daylightHours: (HA/15*2).toFixed(1),
  };
}

// ─── STYLES ───────────────────────────────────────────────────
const CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700&family=Nunito:ital,wght@0,400;0,500;0,600;0,700;1,400&display=swap');

  *{box-sizing:border-box;margin:0;padding:0}

  .alma{
    min-height:100vh;
    background:#08101e;
    font-family:'Nunito','Segoe UI',system-ui,sans-serif;
    color:#c4d4e8;
    padding-bottom:60px;
  }

  /* ── header ── */
  .alma-hdr{
    background:linear-gradient(180deg,#05090f 0%,#0a1525 100%);
    border-bottom:1px solid rgba(232,184,75,0.15);
    padding:22px 16px 18px;
    text-align:center;
  }
  .alma-logo{font-size:28px;line-height:1;margin-bottom:6px}
  .alma-title{
    font-family:'Cinzel',Georgia,serif;
    font-size:clamp(17px,4.5vw,26px);
    font-weight:700;
    color:#e8b84b;
    letter-spacing:0.08em;
    line-height:1.2;
  }
  .alma-sub{
    font-size:11px;
    color:#3c5a78;
    letter-spacing:0.2em;
    text-transform:uppercase;
    margin-top:5px;
    font-weight:600;
  }

  /* ── month nav ── */
  .alma-nav{
    display:flex;
    align-items:center;
    justify-content:space-between;
    max-width:520px;
    margin:0 auto;
    padding:14px 12px 8px;
    gap:6px;
  }
  .nav-mo{
    display:flex;
    align-items:center;
    gap:4px;
    flex:1;
  }
  .nav-btn{
    width:36px;height:36px;border-radius:50%;
    border:1px solid rgba(232,184,75,0.22);
    background:rgba(232,184,75,0.06);
    color:#e8b84b;cursor:pointer;font-size:17px;
    display:flex;align-items:center;justify-content:center;
    transition:all 0.18s;flex-shrink:0;
  }
  .nav-btn:hover{background:rgba(232,184,75,0.16);transform:scale(1.08)}
  .nav-monthlabel{
    font-family:'Cinzel',Georgia,serif;
    font-size:clamp(14px,3.5vw,18px);
    font-weight:600;
    color:#d4e4f4;
    text-align:center;
    flex:1;
    white-space:nowrap;
  }
  .yr-btns{display:flex;gap:4px}
  .yr-btn{
    background:rgba(255,255,255,0.04);
    border:1px solid rgba(255,255,255,0.08);
    color:#3c5a78;padding:5px 9px;
    border-radius:20px;font-size:11px;
    cursor:pointer;transition:all 0.18s;
    font-family:'Nunito',sans-serif;font-weight:600;
    white-space:nowrap;
  }
  .yr-btn:hover{color:#c4d4e8;border-color:rgba(255,255,255,0.18)}

  /* ── calendar grid ── */
  .alma-cal{
    max-width:520px;
    margin:0 auto;
    padding:0 10px;
  }
  .day-names{
    display:grid;
    grid-template-columns:repeat(7,1fr);
    gap:3px;
    margin-bottom:5px;
  }
  .day-name{
    text-align:center;font-size:10px;
    font-weight:700;letter-spacing:0.14em;
    color:#2e4a62;text-transform:uppercase;
    padding:3px 0;
  }
  .grid{
    display:grid;
    grid-template-columns:repeat(7,1fr);
    gap:3px;
  }
  .cell{
    aspect-ratio:1;
    background:rgba(255,255,255,0.025);
    border:1px solid rgba(255,255,255,0.055);
    border-radius:9px;cursor:pointer;
    display:flex;flex-direction:column;
    align-items:center;justify-content:space-between;
    padding:4px 3px 4px;
    transition:transform 0.15s,background 0.15s,border-color 0.15s;
    position:relative;overflow:hidden;
  }
  .cell:hover{
    background:rgba(255,255,255,0.07);
    border-color:rgba(232,184,75,0.3);
    transform:scale(1.05);z-index:1;
  }
  .cell.sel{
    border-color:rgba(232,184,75,0.55)!important;
    box-shadow:0 0 14px rgba(232,184,75,0.18);
    transform:scale(1.05);z-index:1;
  }
  .cell.tod{
    border-color:#e8b84b!important;
    box-shadow:0 0 10px rgba(232,184,75,0.35);
  }
  .cell.empty{
    background:transparent!important;border:none!important;
    cursor:default!important;pointer-events:none;
    transform:none!important;
  }
  .dnum{
    font-size:clamp(9px,2.2vw,11px);font-weight:700;
    color:#4a6a88;align-self:flex-start;line-height:1;
    padding-left:2px;
  }
  .cell.tod .dnum{color:#e8b84b}
  .cell.sel .dnum{color:#e8b84b}
  .moon-ico{font-size:clamp(14px,3.8vw,21px);line-height:1;filter:drop-shadow(0 0 4px rgba(255,255,220,0.2))}
  .qdot{
    width:5px;height:5px;border-radius:50%;
    align-self:flex-end;margin-right:1px;
    flex-shrink:0;opacity:0.85;
  }

  /* ── detail panel ── */
  .panel{
    max-width:520px;
    margin:12px auto 0;
    padding:0 10px;
  }
  .panel-inner{
    background:#0d1e35;
    border:1px solid rgba(232,184,75,0.2);
    border-radius:16px;
    overflow:hidden;
    animation:su 0.28s cubic-bezier(.22,1,.36,1);
  }
  @keyframes su{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:translateY(0)}}
  .phdr{
    padding:16px 18px 14px;
    border-bottom:1px solid rgba(255,255,255,0.07);
    display:flex;justify-content:space-between;align-items:flex-start;
    gap:12px;
  }
  .phdr-left{flex:1;min-width:0}
  .pdate{
    font-family:'Cinzel',Georgia,serif;
    font-size:13px;color:#e8b84b;margin-bottom:10px;
    font-weight:600;
  }
  .pmoon-row{display:flex;align-items:center;gap:14px}
  .pmoon-ico{font-size:46px;line-height:1;flex-shrink:0;filter:drop-shadow(0 0 10px rgba(255,255,220,0.3))}
  .pmoon-name{font-size:16px;font-weight:700;color:#d4e4f4;margin-bottom:3px}
  .pmoon-sub{font-size:12px;color:#3c5a78;line-height:1.5}
  .qbadge{
    display:inline-flex;align-items:center;gap:6px;
    padding:5px 10px;border-radius:20px;margin-top:7px;
    border:1px solid;font-size:12px;font-weight:700;
  }
  .qstars{display:flex;gap:2px;font-size:11px}
  .pclose{
    background:rgba(255,255,255,0.07);border:none;
    color:#4a6a88;width:30px;height:30px;border-radius:50%;
    cursor:pointer;font-size:14px;display:flex;
    align-items:center;justify-content:center;flex-shrink:0;
    transition:all 0.2s;
  }
  .pclose:hover{background:rgba(255,255,255,0.15);color:#c4d4e8}

  .pbody{padding:14px 18px 18px}
  .psect{
    font-size:10px;font-weight:700;letter-spacing:0.18em;
    text-transform:uppercase;color:#2e4a62;
    margin:14px 0 7px;
  }
  .psect:first-child{margin-top:0}

  .brow{
    display:flex;justify-content:space-between;align-items:center;
    padding:9px 12px;background:rgba(255,255,255,0.03);
    border-radius:8px;margin-bottom:4px;
    border:1px solid rgba(255,255,255,0.05);
  }
  .bleft{display:flex;flex-direction:column;gap:2px}
  .blabel{font-size:12px;color:#6888a8;font-weight:600}
  .bdesc{font-size:10px;color:#2e4a62}
  .bright{text-align:right}
  .bperiod{font-size:13px;font-weight:700;font-variant-numeric:tabular-nums}
  .bpeak{font-size:10px;color:#3c5a78;margin-top:2px;font-variant-numeric:tabular-nums}

  .sun-row{
    display:flex;justify-content:space-around;
    padding:10px 0;
  }
  .si{text-align:center}
  .slabel{font-size:10px;color:#2e4a62;text-transform:uppercase;letter-spacing:0.12em;font-weight:700}
  .stime{font-size:16px;font-weight:700;color:#e8b84b;font-variant-numeric:tabular-nums;margin-top:3px}
  .stime.dim{color:#7a9cb5}

  /* rating bar */
  .rbar{
    display:flex;gap:3px;
    background:rgba(255,255,255,0.03);
    border:1px solid rgba(255,255,255,0.05);
    border-radius:8px;padding:10px 12px;
    align-items:center;justify-content:space-between;
    margin-bottom:4px;
  }
  .rbar-label{font-size:12px;color:#6888a8;font-weight:600}
  .rbars-wrap{display:flex;gap:3px}
  .rbar-seg{height:8px;width:28px;border-radius:4px}

  /* tip */
  .tip{
    max-width:520px;margin:10px auto 0;
    padding:0 10px;
  }
  .tipbox{
    background:rgba(255,255,255,0.02);
    border:1px solid rgba(255,255,255,0.06);
    border-radius:8px;padding:10px 14px;
    font-size:11px;color:#2e4a62;line-height:1.7;
    text-align:center;font-weight:500;
  }

  /* legend */
  .legend{
    max-width:520px;margin:10px auto 0;
    padding:0 10px;
    display:flex;flex-wrap:wrap;gap:6px 14px;justify-content:center;
  }
  .li{display:flex;align-items:center;gap:5px;font-size:11px;color:#3c5a78;font-weight:600}
  .li-dot{width:8px;height:8px;border-radius:50%;flex-shrink:0}

  /* moon phase guide strip */
  .phases{
    max-width:520px;margin:14px auto 0;padding:0 10px;
  }
  .phases-inner{
    background:rgba(255,255,255,0.02);
    border:1px solid rgba(255,255,255,0.06);
    border-radius:10px;padding:10px 14px;
    display:flex;justify-content:space-around;align-items:center;
    gap:6px;flex-wrap:wrap;
  }
  .ph-item{display:flex;flex-direction:column;align-items:center;gap:3px}
  .ph-ico{font-size:18px;line-height:1}
  .ph-lbl{font-size:9px;color:#2e4a62;font-weight:700;letter-spacing:0.05em;text-align:center;line-height:1.2;max-width:50px}
`;

// ─── HELPERS ──────────────────────────────────────────────────
const BITE_BG = { 5:"rgba(232,184,75,0.1)", 4:"rgba(93,186,106,0.1)", 3:"rgba(64,184,204,0.1)", 2:"rgba(122,156,181,0.1)", 1:"rgba(58,74,90,0.1)" };

function Stars({ score, color }) {
  return (
    <div className="qstars">
      {[1,2,3,4,5].map(n => (
        <span key={n} style={{ color: n <= score ? color : "#1e3050", fontSize:"12px" }}>★</span>
      ))}
    </div>
  );
}

function BiteRow({ item, color }) {
  return (
    <div className="brow">
      <div className="bleft">
        <span className="blabel">{item.label}</span>
        <span className="bdesc">{item.desc}</span>
      </div>
      <div className="bright">
        <div className="bperiod" style={{ color }}>{item.period}</div>
        <div className="bpeak">Peak: {item.peak} SAST</div>
      </div>
    </div>
  );
}

// ─── MAIN COMPONENT ───────────────────────────────────────────
export default function FishingAlmanac() {
  const today = new Date();
  const [month, setMonth]       = useState(today.getMonth());
  const [year, setYear]         = useState(today.getFullYear());
  const [selDate, setSelDate]   = useState(null);

  const { firstDay, dim } = useMemo(() => ({
    firstDay: new Date(year, month, 1).getDay(),
    dim: new Date(year, month + 1, 0).getDate(),
  }), [year, month]);

  const cells = useMemo(() => {
    const arr = Array(firstDay).fill(null);
    for (let d = 1; d <= dim; d++) {
      const date = new Date(year, month, d);
      arr.push({ d, date, moon: moonData(date) });
    }
    return arr;
  }, [year, month, firstDay, dim]);

  const detail = useMemo(() => {
    if (!selDate) return null;
    return { moon: moonData(selDate), sol: solunarTimes(selDate), sun: sunTimes(selDate) };
  }, [selDate]);

  const isToday = d =>
    d.getFullYear() === today.getFullYear() &&
    d.getMonth()    === today.getMonth()    &&
    d.getDate()     === today.getDate();

  const isSel = d => selDate && d.toDateString() === selDate.toDateString();

  const prevMo = () => {
    setSelDate(null);
    if (month === 0) { setMonth(11); setYear(y => y-1); }
    else setMonth(m => m-1);
  };
  const nextMo = () => {
    setSelDate(null);
    if (month === 11) { setMonth(0); setYear(y => y+1); }
    else setMonth(m => m+1);
  };

  const weekday = d => ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"][d.getDay()];
  const dateLabel = d => `${weekday(d)}, ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;

  const PHASE_GUIDE = [
    { e:"🌑", l:"New\nMoon" }, { e:"🌒", l:"Waxing\nCrescent" }, { e:"🌓", l:"First\nQuarter" }, { e:"🌔", l:"Waxing\nGibbous" },
    { e:"🌕", l:"Full\nMoon" }, { e:"🌖", l:"Waning\nGibbous" }, { e:"🌗", l:"Last\nQuarter" }, { e:"🌘", l:"Waning\nCrescent" },
  ];

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="alma">

        {/* ── HEADER ── */}
        <div className="alma-hdr">
          <div className="alma-logo">🎣</div>
          <div className="alma-title">South Africa Fishing Almanac</div>
          <div className="alma-sub">Solunar Bite Times · Lat 30°S · UTC+2 SAST</div>
        </div>

        {/* ── MONTH NAV ── */}
        <div className="alma-nav">
          <div className="yr-btns">
            <button className="yr-btn" onClick={() => { setYear(y => y-1); setSelDate(null); }}>◀ {year-1}</button>
          </div>
          <div className="nav-mo">
            <button className="nav-btn" onClick={prevMo}>‹</button>
            <div className="nav-monthlabel">{MONTHS[month]} {year}</div>
            <button className="nav-btn" onClick={nextMo}>›</button>
          </div>
          <div className="yr-btns">
            <button className="yr-btn" onClick={() => { setYear(y => y+1); setSelDate(null); }}>{year+1} ▶</button>
          </div>
        </div>

        {/* ── CALENDAR ── */}
        <div className="alma-cal">
          <div className="day-names">
            {DAYS_SHORT.map(d => <div key={d} className="day-name">{d}</div>)}
          </div>
          <div className="grid">
            {cells.map((cell, i) => {
              if (!cell) return <div key={`e${i}`} className="cell empty" />;
              const tod = isToday(cell.date);
              const sel = isSel(cell.date);
              let cls = "cell";
              if (tod) cls += " tod";
              if (sel) cls += " sel";
              return (
                <div
                  key={cell.d}
                  className={cls}
                  style={{ background: sel ? BITE_BG[cell.moon.score] : undefined }}
                  onClick={() => setSelDate(sel ? null : cell.date)}
                  title={`${cell.date.toLocaleDateString("en-ZA")} — ${cell.moon.name} — ${cell.moon.quality}`}
                >
                  <span className="dnum">{cell.d}</span>
                  <span className="moon-ico">{cell.moon.emoji}</span>
                  <div className="qdot" style={{ background: cell.moon.qColor }} />
                </div>
              );
            })}
          </div>
        </div>

        {/* ── DETAIL PANEL ── */}
        {selDate && detail && (
          <div className="panel">
            <div className="panel-inner">
              <div className="phdr">
                <div className="phdr-left">
                  <div className="pdate">{dateLabel(selDate)}</div>
                  <div className="pmoon-row">
                    <span className="pmoon-ico">{detail.moon.emoji}</span>
                    <div>
                      <div className="pmoon-name">{detail.moon.name}</div>
                      <div className="pmoon-sub">
                        {detail.moon.illum}% illuminated · Day {Math.round(detail.moon.age)} of {Math.round(SYNODIC)}-day cycle
                      </div>
                      <div
                        className="qbadge"
                        style={{
                          color: detail.moon.qColor,
                          borderColor: `${detail.moon.qColor}44`,
                          background: BITE_BG[detail.moon.score],
                        }}
                      >
                        <Stars score={detail.moon.score} color={detail.moon.qColor} />
                        <span>{detail.moon.quality} Bite</span>
                      </div>
                    </div>
                  </div>
                </div>
                <button className="pclose" onClick={() => setSelDate(null)}>✕</button>
              </div>

              <div className="pbody">
                {/* Sun times */}
                <div className="psect">☀️ Sun times — {detail.sun.daylightHours}h daylight</div>
                <div className="sun-row">
                  <div className="si">
                    <div className="slabel">Sunrise</div>
                    <div className="stime">{detail.sun.sunrise}</div>
                  </div>
                  <div className="si">
                    <div className="slabel">Solar Noon</div>
                    <div className="stime dim">{detail.sun.noon}</div>
                  </div>
                  <div className="si">
                    <div className="slabel">Sunset</div>
                    <div className="stime">{detail.sun.sunset}</div>
                  </div>
                  <div className="si">
                    <div className="slabel">Moonrise</div>
                    <div className="stime dim" style={{ fontSize:"14px" }}>🌙 {detail.sol.moonrise}</div>
                  </div>
                  <div className="si">
                    <div className="slabel">Moonset</div>
                    <div className="stime dim" style={{ fontSize:"14px" }}>🌙 {detail.sol.moonset}</div>
                  </div>
                </div>

                {/* Major bite times */}
                <div className="psect">🎣 Major bite times — 2-hour windows</div>
                {detail.sol.major.map((b, i) => (
                  <BiteRow key={i} item={b} color="#e8b84b" />
                ))}

                {/* Minor bite times */}
                <div className="psect">🌊 Minor bite times — 1.5-hour windows</div>
                {detail.sol.minor.map((b, i) => (
                  <BiteRow key={i} item={b} color="#40b8cc" />
                ))}

                {/* Bite intensity bar */}
                <div className="psect" style={{ marginTop:"14px" }}>📊 Bite intensity today</div>
                <div className="rbar">
                  <span className="rbar-label">Solunar rating</span>
                  <div className="rbars-wrap">
                    {[1,2,3,4,5].map(n => (
                      <div
                        key={n}
                        className="rbar-seg"
                        style={{ background: n <= detail.moon.score ? detail.moon.qColor : "rgba(255,255,255,0.07)" }}
                      />
                    ))}
                  </div>
                  <span style={{ fontSize:"12px", fontWeight:"700", color: detail.moon.qColor }}>{detail.moon.quality}</span>
                </div>

                {/* Fishing tip */}
                <div style={{
                  marginTop:"12px",
                  padding:"9px 12px",
                  background:"rgba(232,184,75,0.05)",
                  border:"1px solid rgba(232,184,75,0.12)",
                  borderRadius:"8px",
                  fontSize:"11px",
                  color:"#6888a8",
                  lineHeight:"1.6",
                }}>
                  💡 Best results: cast 30–45 min before each major peak. For {detail.moon.score >= 4 ? "excellent" : detail.moon.score >= 3 ? "good" : "average"} conditions like today,
                  {detail.moon.score >= 4
                    ? " fish are highly active — extended bite windows expected."
                    : detail.moon.score >= 3
                    ? " moderate activity expected around the solunar peaks."
                    : " focus tightly on the peak minutes for best results."}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── PHASE GUIDE ── */}
        <div className="phases">
          <div className="phases-inner">
            {PHASE_GUIDE.map(p => (
              <div key={p.e} className="ph-item">
                <div className="ph-ico">{p.e}</div>
                <div className="ph-lbl">{p.l}</div>
              </div>
            ))}
          </div>
        </div>

        {/* ── LEGEND ── */}
        <div className="legend">
          {[
            [5,"Excellent","#e8b84b"],
            [4,"Very Good","#5dba6a"],
            [3,"Good","#40b8cc"],
            [2,"Moderate","#7a9cb5"],
            [1,"Fair","#5a6e7a"],
          ].map(([s,l,c]) => (
            <div key={s} className="li">
              <div className="li-dot" style={{ background:c }} />
              <span>{l}</span>
            </div>
          ))}
        </div>

        {/* ── INFO TIP ── */}
        <div className="tip">
          <div className="tipbox">
            📍 Calibrated for South Africa — Lat 30°S · Lon 25°E · UTC+2 SAST · New &amp; Full moons produce the strongest bite activity
            · Tap any day for detailed solunar times · Data valid for any year
          </div>
        </div>

      </div>
    </>
  );
}
