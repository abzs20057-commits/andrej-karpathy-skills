/* Semiconductor & S&P 500 – 6-Month Protection Dashboard
 * All data is simulated for illustrative / educational purposes.
 * Replace data arrays with live API calls (Yahoo Finance, Alpha Vantage, etc.) for production.
 */

// ── Colour palette ────────────────────────────────────────────────────────────
const COLORS = {
  spx:  '#58a6ff',
  nvda: '#3fb950',
  amd:  '#d29922',
  intc: '#f85149',
  tsm:  '#bc8cff',
  qcom: '#ffa657',
  avgo: '#39d353',
  vix:  '#ff7b72',
};

// ── Date labels (monthly, Dec 2025 → Dec 2026) ───────────────────────────────
const HIST_LABELS = ['Dec 25', 'Jan 26', 'Feb 26', 'Mar 26', 'Apr 26', 'May 26'];
const PROJ_LABELS = ['Jun 26', 'Jul 26', 'Aug 26', 'Sep 26', 'Oct 26', 'Nov 26', 'Dec 26'];
const ALL_LABELS  = [...HIST_LABELS, ...PROJ_LABELS];

// ── Simulated data ────────────────────────────────────────────────────────────
// S&P 500 index levels (historical then projected)
const SPX_HIST = [4780, 4910, 5050, 5120, 4980, 5200];
const SPX_PROJ = [5280, 5350, 5410, 5320, 5500, 5580, 5650];
const SPX_HI   = [5320, 5420, 5530, 5490, 5700, 5820, 5950]; // +1σ
const SPX_LO   = [5240, 5280, 5290, 5150, 5300, 5340, 5350]; // −1σ

// Normalised indexed prices (100 = Jun 1 2026 entry)
const SEMI_PROJ = {
  nvda: [100, 108, 115, 111, 122, 130, 138],
  amd:  [100, 103, 101, 98,  105, 109, 112],
  intc: [100, 97,  94,  90,  88,  91,  93],
  tsm:  [100, 104, 107, 105, 111, 116, 120],
  qcom: [100, 102, 99,  97,  103, 107, 110],
  avgo: [100, 106, 110, 108, 115, 119, 124],
};

// VIX proxy (historical + projected)
const VIX_ALL = [18, 21, 24, 22, 28, 23, 20, 19, 22, 25, 21, 18, 17];
const VIX_NOW = VIX_ALL[5]; // May 26 reading

// Max drawdown risk % (6-month horizon, per ticker)
const DRAWDOWN = {
  'SPX':  8,
  'NVDA': 22,
  'AMD':  18,
  'INTC': 28,
  'TSM':  15,
  'QCOM': 16,
  'AVGO': 14,
};

// Hedge signals
const SIGNALS = [
  { ticker: 'SPX',  action: 'HOLD',     cls: 'hold' },
  { ticker: 'NVDA', action: 'HOLD',     cls: 'hold' },
  { ticker: 'AMD',  action: 'BUY PUT',  cls: 'buy-put' },
  { ticker: 'INTC', action: 'BUY PUT',  cls: 'buy-put' },
  { ticker: 'TSM',  action: 'BUY CALL', cls: 'buy-call' },
  { ticker: 'QCOM', action: 'HOLD',     cls: 'hold' },
  { ticker: 'AVGO', action: 'BUY CALL', cls: 'buy-call' },
];

// Stock summary table data
const STOCKS = [
  { ticker: 'NVDA', name: 'NVIDIA',    price: 980,  proj6m: '+38%', beta: 1.72, dd: 'MED' },
  { ticker: 'AMD',  name: 'AMD',       price: 162,  proj6m: '+12%', beta: 1.58, dd: 'MED' },
  { ticker: 'INTC', name: 'Intel',     price: 33,   proj6m: '−7%',  beta: 0.92, dd: 'HIGH'},
  { ticker: 'TSM',  name: 'TSMC',      price: 198,  proj6m: '+20%', beta: 1.21, dd: 'LOW' },
  { ticker: 'QCOM', name: 'Qualcomm',  price: 175,  proj6m: '+10%', beta: 1.34, dd: 'MED' },
  { ticker: 'AVGO', name: 'Broadcom',  price: 2040, proj6m: '+24%', beta: 1.18, dd: 'LOW' },
];

// Rolling correlation vs SPX (projected, 7 months)
const CORR = {
  NVDA: [0.72, 0.70, 0.68, 0.65, 0.67, 0.71, 0.73],
  AMD:  [0.68, 0.66, 0.64, 0.60, 0.63, 0.66, 0.68],
  INTC: [0.55, 0.52, 0.50, 0.48, 0.50, 0.53, 0.55],
  TSM:  [0.61, 0.63, 0.65, 0.67, 0.66, 0.64, 0.62],
  QCOM: [0.64, 0.63, 0.61, 0.59, 0.62, 0.64, 0.65],
  AVGO: [0.58, 0.60, 0.62, 0.64, 0.63, 0.61, 0.59],
};

// ── Chart.js defaults ─────────────────────────────────────────────────────────
Chart.defaults.color = '#8b949e';
Chart.defaults.borderColor = '#30363d';
Chart.defaults.font.family = "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
Chart.defaults.font.size = 11;

// ── KPI strip ─────────────────────────────────────────────────────────────────
const kpis = [
  { label: 'S&P 500 (May 26)', value: '5,200', sub: '+8.8% YTD', cls: 'up' },
  { label: 'SPX 6M Target',   value: '5,650', sub: '+8.7% proj', cls: 'up' },
  { label: 'VIX (implied)',   value: VIX_NOW,  sub: 'Moderate risk', cls: 'warn' },
  { label: 'Semi Index',      value: 'SOXX',   sub: '+18% YTD', cls: 'up' },
  { label: 'NVDA',            value: '$980',   sub: '+38% proj 6M', cls: 'up' },
  { label: 'INTC',            value: '$33',    sub: '−7% proj 6M',  cls: 'down' },
  { label: 'Sector Beta',     value: '1.33',   sub: 'vs S&P 500', cls: '' },
  { label: 'Hedge Signal',    value: '2 / 7',  sub: 'assets needing put', cls: 'warn' },
];

const strip = document.getElementById('kpiStrip');
kpis.forEach(k => {
  strip.innerHTML += `
    <div class="stat">
      <div class="label">${k.label}</div>
      <div class="value ${k.cls}">${k.value}</div>
      <div class="sub ${k.cls}">${k.sub}</div>
    </div>`;
});

document.getElementById('vixNow').textContent = VIX_NOW;

// ── S&P 500 projection chart ──────────────────────────────────────────────────
new Chart(document.getElementById('spxChart'), {
  type: 'line',
  data: {
    labels: ALL_LABELS,
    datasets: [
      {
        label: 'Historical',
        data: [...SPX_HIST, ...Array(PROJ_LABELS.length).fill(null)],
        borderColor: COLORS.spx,
        backgroundColor: 'transparent',
        borderWidth: 2,
        pointRadius: 3,
        tension: 0.3,
      },
      {
        label: 'Base Projection',
        data: [...Array(HIST_LABELS.length - 1).fill(null), SPX_HIST.at(-1), ...SPX_PROJ],
        borderColor: COLORS.spx,
        borderDash: [6, 4],
        backgroundColor: 'transparent',
        borderWidth: 2,
        pointRadius: 3,
        tension: 0.3,
      },
      {
        label: '+1σ Upper',
        data: [...Array(HIST_LABELS.length - 1).fill(null), SPX_HIST.at(-1), ...SPX_HI],
        borderColor: 'rgba(88,166,255,0.25)',
        backgroundColor: 'rgba(88,166,255,0.08)',
        borderWidth: 1,
        borderDash: [3, 3],
        pointRadius: 0,
        fill: '+1',
        tension: 0.3,
      },
      {
        label: '−1σ Lower',
        data: [...Array(HIST_LABELS.length - 1).fill(null), SPX_HIST.at(-1), ...SPX_LO],
        borderColor: 'rgba(88,166,255,0.25)',
        backgroundColor: 'rgba(88,166,255,0.08)',
        borderWidth: 1,
        borderDash: [3, 3],
        pointRadius: 0,
        fill: false,
        tension: 0.3,
      },
    ],
  },
  options: {
    responsive: true,
    plugins: {
      legend: { position: 'top', labels: { boxWidth: 12 } },
      tooltip: { mode: 'index', intersect: false },
    },
    scales: {
      y: {
        title: { display: true, text: 'Index Level' },
        ticks: { callback: v => v.toLocaleString() },
      },
    },
    interaction: { mode: 'nearest', axis: 'x', intersect: false },
  },
});

// ── VIX chart ─────────────────────────────────────────────────────────────────
new Chart(document.getElementById('vixChart'), {
  type: 'line',
  data: {
    labels: ALL_LABELS,
    datasets: [{
      label: 'VIX Proxy',
      data: VIX_ALL,
      borderColor: COLORS.vix,
      backgroundColor: 'rgba(248,81,73,0.15)',
      borderWidth: 2,
      fill: true,
      tension: 0.4,
      pointRadius: 3,
    }],
  },
  options: {
    responsive: true,
    plugins: { legend: { display: false } },
    scales: {
      y: {
        min: 10,
        title: { display: true, text: 'VIX' },
        grid: {
          color: ctx => ctx.tick.value === 25 ? 'rgba(210,153,34,0.5)' : '#30363d',
        },
      },
    },
  },
});

// ── Semiconductor normalised chart ────────────────────────────────────────────
new Chart(document.getElementById('semiChart'), {
  type: 'line',
  data: {
    labels: PROJ_LABELS,
    datasets: [
      { label: 'NVDA', data: SEMI_PROJ.nvda, borderColor: COLORS.nvda, backgroundColor: 'transparent', borderWidth: 2, tension: 0.3, pointRadius: 3 },
      { label: 'AMD',  data: SEMI_PROJ.amd,  borderColor: COLORS.amd,  backgroundColor: 'transparent', borderWidth: 2, tension: 0.3, pointRadius: 3 },
      { label: 'INTC', data: SEMI_PROJ.intc, borderColor: COLORS.intc, backgroundColor: 'transparent', borderWidth: 2, tension: 0.3, pointRadius: 3 },
      { label: 'TSM',  data: SEMI_PROJ.tsm,  borderColor: COLORS.tsm,  backgroundColor: 'transparent', borderWidth: 2, tension: 0.3, pointRadius: 3 },
      { label: 'QCOM', data: SEMI_PROJ.qcom, borderColor: COLORS.qcom, backgroundColor: 'transparent', borderWidth: 2, tension: 0.3, pointRadius: 3 },
      { label: 'AVGO', data: SEMI_PROJ.avgo, borderColor: COLORS.avgo, backgroundColor: 'transparent', borderWidth: 2, tension: 0.3, pointRadius: 3 },
    ],
  },
  options: {
    responsive: true,
    plugins: {
      legend: { position: 'top', labels: { boxWidth: 12 } },
      tooltip: { mode: 'index', intersect: false, callbacks: {
        label: ctx => ` ${ctx.dataset.label}: ${ctx.parsed.y.toFixed(1)}`
      }},
    },
    scales: {
      y: {
        title: { display: true, text: 'Indexed Price (100 = Entry)' },
        grid: {
          color: ctx => ctx.tick.value === 100 ? 'rgba(139,148,158,0.4)' : '#30363d',
        },
      },
    },
    interaction: { mode: 'nearest', axis: 'x', intersect: false },
  },
});

// ── Hedge signals ─────────────────────────────────────────────────────────────
const sigBox = document.getElementById('signals');
SIGNALS.forEach(s => {
  sigBox.innerHTML += `
    <div class="signal ${s.cls}">
      <div class="ticker">${s.ticker}</div>
      <div class="action">${s.action}</div>
    </div>`;
});

// ── Drawdown bar chart ────────────────────────────────────────────────────────
const ddTickers = Object.keys(DRAWDOWN);
const ddVals    = Object.values(DRAWDOWN);
const ddColors  = ddVals.map(v => v >= 22 ? 'rgba(248,81,73,0.75)' : v >= 16 ? 'rgba(210,153,34,0.75)' : 'rgba(63,185,80,0.75)');

new Chart(document.getElementById('drawdownChart'), {
  type: 'bar',
  data: {
    labels: ddTickers,
    datasets: [{
      label: 'Max Drawdown Risk (%)',
      data: ddVals,
      backgroundColor: ddColors,
      borderColor: ddColors.map(c => c.replace('0.75', '1')),
      borderWidth: 1,
      borderRadius: 4,
    }],
  },
  options: {
    responsive: true,
    plugins: { legend: { display: false } },
    scales: {
      y: {
        title: { display: true, text: 'Drawdown %' },
        max: 35,
        ticks: { callback: v => v + '%' },
      },
    },
  },
});

// ── Correlation line chart ────────────────────────────────────────────────────
const corrColors = [COLORS.nvda, COLORS.amd, COLORS.intc, COLORS.tsm, COLORS.qcom, COLORS.avgo];
const corrDatasets = Object.entries(CORR).map(([ticker, data], i) => ({
  label: ticker,
  data,
  borderColor: corrColors[i],
  backgroundColor: 'transparent',
  borderWidth: 2,
  tension: 0.3,
  pointRadius: 3,
}));

new Chart(document.getElementById('corrChart'), {
  type: 'line',
  data: { labels: PROJ_LABELS, datasets: corrDatasets },
  options: {
    responsive: true,
    plugins: {
      legend: { position: 'top', labels: { boxWidth: 12 } },
      tooltip: { mode: 'index', intersect: false },
    },
    scales: {
      y: {
        min: 0.3,
        max: 0.9,
        title: { display: true, text: 'Correlation (r)' },
        ticks: { callback: v => v.toFixed(2) },
      },
    },
    interaction: { mode: 'nearest', axis: 'x', intersect: false },
  },
});

// ── Stock summary table ───────────────────────────────────────────────────────
const table = document.getElementById('stockTable');
const ddClass = { LOW: 'low', MED: 'med', HIGH: 'high' };
table.innerHTML = `
  <thead><tr>
    <th>Ticker</th>
    <th>Name</th>
    <th>Price</th>
    <th>6M Proj</th>
    <th>Beta</th>
    <th>DD Risk</th>
  </tr></thead>
  <tbody>
    ${STOCKS.map(s => `
    <tr>
      <td><b>${s.ticker}</b></td>
      <td style="color:#8b949e">${s.name}</td>
      <td>$${s.price.toLocaleString()}</td>
      <td class="${s.proj6m.startsWith('+') ? 'up' : 'down'}">${s.proj6m}</td>
      <td>${s.beta}</td>
      <td><span class="pill ${ddClass[s.dd]}">${s.dd}</span></td>
    </tr>`).join('')}
  </tbody>`;
