/* ============================================================
   SkyCast — app.js  (clean rewrite, bulletproof)
   ============================================================ */
'use strict';

const API_KEY = '5501e1d2458233428b564c5d0ff7bad7';
const BASE    = 'https://api.openweathermap.org/data/2.5';

/* ── shortcuts ── */
const id = s => document.getElementById(s);

/* ── DOM ── */
const searchInput = id('searchInput');
const searchBtn   = id('searchBtn');
const errorWrap   = id('errorWrap');
const errorText   = id('errorText');
const loader      = id('loader');
const curWrap     = id('curWrap');
const curCard     = id('curCard');
const fcWrap      = id('fcWrap');
const fcTrack     = id('fcTrack');
const histWrap    = id('histWrap');
const histChips   = id('histChips');
const histClear   = id('histClear');
const btt         = id('btt');
const rainLayer   = id('rainLayer');

/* ============================================================
   STAR CANVAS
============================================================ */
(function initStars() {
  const canvas = id('starsCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let stars = [];

  function resize() {
    canvas.width  = window.innerWidth;
    canvas.height = window.innerHeight;
    stars = [];
    const n = Math.floor((canvas.width * canvas.height) / 5000);
    for (let i = 0; i < n; i++) {
      stars.push({
        x:     Math.random() * canvas.width,
        y:     Math.random() * canvas.height,
        r:     Math.random() * 1.4 + 0.2,
        alpha: Math.random(),
        speed: Math.random() * 0.008 + 0.002,
        phase: Math.random() * Math.PI * 2,
        color: Math.random() > 0.8 ? '#f0c674' : '#a5c8ff',
      });
    }
  }

  let t = 0;
  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    t += 0.5;
    stars.forEach(s => {
      const a = 0.3 + 0.7 * Math.abs(Math.sin(t * s.speed + s.phase));
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = s.color;
      ctx.globalAlpha = a;
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    requestAnimationFrame(draw);
  }

  window.addEventListener('resize', resize);
  resize();
  draw();
})();

/* ============================================================
   RAIN
============================================================ */
function startRain() {
  rainLayer.style.display = 'block';
  rainLayer.innerHTML = '';
  for (let i = 0; i < 70; i++) {
    const d = document.createElement('div');
    d.className = 'rain-drop';
    d.style.cssText = `left:${Math.random()*100}%;height:${15+Math.random()*30}px;`
      + `animation-duration:${0.4+Math.random()*0.7}s;animation-delay:${Math.random()*1.2}s;`
      + `opacity:${0.3+Math.random()*0.4};`;
    rainLayer.appendChild(d);
  }
}
function stopRain() { rainLayer.style.display = 'none'; rainLayer.innerHTML = ''; }

/* ============================================================
   BACK TO TOP
============================================================ */
window.addEventListener('scroll', () => btt.classList.toggle('show', window.scrollY > 300));
btt.addEventListener('click', () => window.scrollTo({ top:0, behavior:'smooth' }));

/* ============================================================
   HISTORY
============================================================ */
let hist = [];
try { hist = JSON.parse(localStorage.getItem('skycast_hist') || '[]'); } catch(e) { hist = []; }

function saveHist(city) {
  hist = [city, ...hist.filter(c => c.toLowerCase() !== city.toLowerCase())].slice(0, 8);
  try { localStorage.setItem('skycast_hist', JSON.stringify(hist)); } catch(e) {}
  renderHist();
}

function renderHist() {
  histChips.innerHTML = '';
  if (!hist.length) { histWrap.style.display = 'none'; return; }
  histWrap.style.display = 'block';
  hist.forEach((city, i) => {
    const b = document.createElement('button');
    b.className = 'hist-chip';
    b.textContent = city;
    b.style.animationDelay = i * 0.05 + 's';
    b.addEventListener('click', () => go(city));
    histChips.appendChild(b);
  });
}

histClear.addEventListener('click', () => {
  hist = [];
  try { localStorage.removeItem('skycast_hist'); } catch(e) {}
  renderHist();
});

renderHist();

/* ============================================================
   LOADER / ERROR
============================================================ */
const showLoader = () => loader.classList.add('on');
const hideLoader = () => loader.classList.remove('on');

function showErr(msg) {
  errorText.textContent = msg;
  errorWrap.classList.add('show');
  clearTimeout(showErr._t);
  showErr._t = setTimeout(() => errorWrap.classList.remove('show'), 5000);
}
function hideErr() { errorWrap.classList.remove('show'); }

/* ============================================================
   MAIN: FETCH + RENDER
============================================================ */
async function go(city) {
  const q = (city || '').trim();
  if (!q) { showErr('Please enter a city name.'); return; }
  hideErr();
  showLoader();

  try {
    const url = `${BASE}/weather?q=${encodeURIComponent(q)}&appid=${API_KEY}&units=metric`;
    const res = await fetch(url);
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.message || `"${q}" not found.`);
    }

    renderCurrent(data);
    fetchForecast(q);
    saveHist(data.name);

  } catch(err) {
    showErr(cap(err.message || 'Failed to fetch. Check connection.'));
  } finally {
    hideLoader();
  }
}

async function fetchForecast(q) {
  try {
    const res  = await fetch(`${BASE}/forecast?q=${encodeURIComponent(q)}&appid=${API_KEY}&units=metric`);
    const data = await res.json();
    if (res.ok) renderForecast(data);
  } catch(e) { /* forecast is optional */ }
}

/* ============================================================
   RENDER CURRENT
============================================================ */
function renderCurrent(d) {
  const w = d.weather[0];

  id('curCity').textContent    = d.name;
  id('curCountry').textContent = d.sys && d.sys.country ? d.sys.country : '';
  id('curDate').textContent    = fmtDate(new Date());
  id('curTemp').textContent    = Math.round(d.main.temp);
  id('curDesc').textContent    = w.description;

  id('sHumidity').textContent  = d.main.humidity + '%';
  id('sWind').textContent      = Math.round((d.wind && d.wind.speed || 0) * 3.6) + ' km/h';
  id('sFeels').textContent     = Math.round(d.main.feels_like) + '°C';
  id('sVis').textContent       = d.visibility ? (d.visibility/1000).toFixed(1)+' km' : 'N/A';
  id('sSunrise').textContent   = d.sys && d.sys.sunrise ? fmtTime(d.sys.sunrise) : '—';
  id('sSunset').textContent    = d.sys && d.sys.sunset  ? fmtTime(d.sys.sunset)  : '—';

  const ico = id('curIcon');
  ico.src = `https://openweathermap.org/img/wn/${w.icon}@2x.png`;
  ico.alt = w.description;

  /* theme */
  curCard.classList.remove('sunny','rainy','cloudy','stormy','snowy','night');
  if (w.icon.endsWith('n')) {
    curCard.classList.add('night');
  } else {
    const map = { Clear:'sunny', Rain:'rainy', Drizzle:'rainy',
                  Thunderstorm:'stormy', Snow:'snowy', Clouds:'cloudy' };
    curCard.classList.add(map[w.main] || 'cloudy');
  }

  /* rain fx */
  ['Rain','Drizzle','Thunderstorm'].includes(w.main) ? startRain() : stopRain();

  /* show */
  curWrap.style.display = 'block';
}

/* ============================================================
   RENDER FORECAST
============================================================ */
function renderForecast(data) {
  fcTrack.innerHTML = '';

  /* pick best slot per day */
  const days = {};
  (data.list || []).forEach(item => {
    const d   = new Date(item.dt * 1000);
    const key = d.toDateString();
    if (!days[key]) { days[key] = item; return; }
    const prev = new Date(days[key].dt * 1000);
    if (Math.abs(d.getHours()-12) < Math.abs(prev.getHours()-12)) days[key] = item;
  });

  Object.values(days).slice(0, 5).forEach((item, i) => {
    const d    = new Date(item.dt * 1000);
    const w    = item.weather[0];
    const card = document.createElement('div');
    card.className = 'fc-card';
    card.style.animationDelay = (i * 0.1) + 's';
    card.innerHTML = `
      <div class="fc-day">${shortDay(d)}</div>
      <img class="fc-icon" src="https://openweathermap.org/img/wn/${w.icon}@2x.png" alt="${w.description}" loading="lazy"/>
      <div class="fc-temp">${Math.round(item.main.temp)}°</div>
      <div class="fc-hi-lo">H:${Math.round(item.main.temp_max||item.main.temp)}° · L:${Math.round(item.main.temp_min||item.main.temp)}°</div>
      <div class="fc-desc">${w.description}</div>
    `;
    fcTrack.appendChild(card);
  });

  fcWrap.style.display = 'block';
}

/* ============================================================
   HELPERS
============================================================ */
function fmtDate(d) {
  return d.toLocaleDateString('en-IN', { weekday:'long', day:'numeric', month:'long', year:'numeric' });
}
function fmtTime(unix) {
  return new Date(unix * 1000).toLocaleTimeString('en-IN', { hour:'2-digit', minute:'2-digit', hour12:true });
}
function shortDay(d) {
  const today = new Date(), tom = new Date(today);
  tom.setDate(today.getDate() + 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === tom.toDateString())   return 'Tomorrow';
  return d.toLocaleDateString('en-IN', { weekday:'short', day:'numeric', month:'short' });
}
function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }

/* ============================================================
   EVENTS
============================================================ */
searchBtn.addEventListener('click', () => go(searchInput.value));
searchInput.addEventListener('keydown', e => { if (e.key === 'Enter') go(searchInput.value); });

/* ============================================================
   INIT — auto-load on open
============================================================ */
go(hist.length ? hist[0] : 'New Delhi');
