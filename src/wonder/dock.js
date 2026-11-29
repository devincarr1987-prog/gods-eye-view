/**
 * The Wonder Origins dock: a small panel on the globe with
 *  - Lake Country: fly to the Wonder camera presets (wonder/presets.json);
 *  - Snapshot: a framed PNG of the current view with attribution, and the
 *    app's own /share/ link (the stock Share button);
 *  - Inside God's Eye: the living AI's brain as a node graph
 *    (wonder/data/ontology.json), every node cited;
 *  - Rotation: the AI team 24-hour rotation stack (wonder/data/rotation.json),
 *    a read-only snapshot.
 * The Wonder map layers themselves live in DATA LAYERS ▸ Library.
 */
import presets from '../../wonder/presets.json' with { type: 'json' };
import ontology from '../../wonder/data/ontology.json' with { type: 'json' };
import rotation from '../../wonder/data/rotation.json' with { type: 'json' };
import registry from '../../wonder/layers.json' with { type: 'json' };
import { layoutGraph } from './graph.js';
import {
  canvasOf,
  cameraOf,
  findCredits,
  findFrame,
} from '../render/rendererOf.js';
import './dock.css';

const GROUP_COLORS = {
  core: '#ffe1a0',
  persona: '#c9a7ff',
  agent: '#80dbcc',
  data: '#7fb2ff',
  boundary: '#ff8a7a',
  network: '#9be38f',
  seat: '#d8c9a8',
};

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  }
  for (const child of children.flat(Infinity))
    node.append(
      child instanceof Node ? child : document.createTextNode(String(child)),
    );
  return node;
}

const svg = (tag, attrs = {}) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
};

export function flyToPoi(viewer, poi, durationS = 2.5) {
  const camera = cameraOf(viewer);
  const toRad = (d) => (d * Math.PI) / 180;
  const pitch = toRad(poi.pitch ?? -45);
  // Stand back from the target along the heading so it sits mid-screen.
  const back = (poi.alt ?? 5000) * Math.cos(pitch);
  const up = (poi.alt ?? 5000) * Math.sin(-pitch);
  const h = toRad(poi.heading ?? 0);
  const dLat = (-Math.cos(h) * back) / 111320;
  const dLon = (-Math.sin(h) * back) / (111320 * Math.cos(toRad(poi.lat)));
  camera.cancelFlight?.();
  camera.flyTo(
    {
      lon: poi.lon + dLon,
      lat: poi.lat + dLat,
      height: up + (poi.buildingHeight ?? 0) + 150,
    },
    {
      orientation: { heading: h, pitch, roll: 0 },
      durationS,
      endFrame: 'world',
    },
  );
}

function frameCredits(viewer) {
  try {
    return (findCredits(viewer)?.list() ?? [])
      .map(({ text }) => text)
      .filter(Boolean);
  } catch {
    return [];
  }
}

/** Compose the framed snapshot onto a new canvas. Pure canvas drawing. */
export function composeSnapshot(source, { place, credits, when }) {
  const band = Math.max(72, Math.round(source.height * 0.09));
  const out = document.createElement('canvas');
  out.width = source.width;
  out.height = source.height + band;
  const ctx = out.getContext('2d');
  ctx.drawImage(source, 0, 0);
  // Thin frame.
  ctx.strokeStyle = '#ffe1a0';
  ctx.lineWidth = Math.max(4, Math.round(source.width / 320));
  ctx.strokeRect(
    ctx.lineWidth / 2,
    ctx.lineWidth / 2,
    out.width - ctx.lineWidth,
    source.height - ctx.lineWidth / 2,
  );
  ctx.fillStyle = '#10161c';
  ctx.fillRect(0, source.height, out.width, band);
  const pad = Math.round(band * 0.28);
  ctx.fillStyle = '#ffe1a0';
  ctx.font = `700 ${Math.round(band * 0.32)}px system-ui, sans-serif`;
  ctx.textBaseline = 'top';
  ctx.fillText('WONDER ORIGINS', pad, source.height + pad * 0.7);
  ctx.fillStyle = '#ecdfc7';
  ctx.font = `${Math.round(band * 0.2)}px system-ui, sans-serif`;
  ctx.fillText(
    `${place} · ${when} · Lone Wolf Studios`,
    pad,
    source.height + pad * 0.7 + band * 0.38,
  );
  ctx.textAlign = 'right';
  ctx.font = `${Math.round(band * 0.15)}px system-ui, sans-serif`;
  const right = out.width - pad;
  const maxWidth = out.width * 0.62;
  const words =
    `Imagery & data: ${[...new Set(credits)].join(' · ') || 'see app credits'}`.split(
      ' ',
    );
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  const shown = lines.slice(0, 3);
  if (lines.length > 3) shown[2] += ' …';
  shown.push("Built on God's Eye View by Bilawal Sidhu (MIT licence)");
  shown.forEach((text, i) =>
    ctx.fillText(text, right, source.height + pad * 0.5 + i * band * 0.19),
  );
  return out;
}

export function captureSnapshot(viewer, { place }) {
  const frame = findFrame(viewer);
  const canvas = canvasOf(viewer);
  if (!frame || !canvas) return Promise.reject(new Error('Globe not ready'));
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      remove();
      reject(new Error('No frame was drawn'));
    }, 4000);
    const remove = frame.on('postRender', () => {
      remove();
      clearTimeout(timer);
      try {
        const when = new Date().toLocaleString([], {
          dateStyle: 'medium',
          timeStyle: 'short',
        });
        const credits = [
          ...registry.layers.map((l) => l.attribution.text),
          ...frameCredits(viewer),
        ];
        resolve(composeSnapshot(canvas, { place, credits, when }));
      } catch (error) {
        reject(error);
      }
    });
    frame.requestRender('wonder-snapshot');
  });
}

function buildInside() {
  const W = 1200;
  const H = 760;
  const pos = layoutGraph(ontology, { width: W, height: H });
  const box = svg('svg', {
    viewBox: `0 0 ${W} ${H}`,
    class: 'wonder-graph',
    role: 'img',
    'aria-label': "Inside God's Eye graph",
  });
  const detail = el(
    'div',
    { class: 'wonder-graph-detail' },
    'Pick a node to see what it is and where it comes from.',
  );
  const linkEls = [];
  for (const [a, b, label] of ontology.links) {
    const p = pos.get(a);
    const q = pos.get(b);
    const line = svg('line', {
      x1: p.x,
      y1: p.y,
      x2: q.x,
      y2: q.y,
      class: 'wonder-link',
    });
    line.append(Object.assign(svg('title'), { textContent: label }));
    linkEls.push({ a, b, line });
    box.append(line);
  }
  const show = (node) => {
    for (const { a, b, line } of linkEls)
      line.classList.toggle('on', a === node.id || b === node.id);
    detail.replaceChildren(
      el('strong', {}, node.label),
      el(
        'span',
        { class: 'wonder-chip', style: `--c:${GROUP_COLORS[node.group]}` },
        ontology.groups[node.group],
      ),
      node.note ? el('p', {}, node.note) : '',
      el(
        'p',
        { class: 'wonder-src' },
        'Source: ',
        ...node.src.map((s, i) => [
          i ? ' · ' : '',
          el(
            'a',
            {
              href: ontology.sources[s].url,
              target: '_blank',
              rel: 'noopener noreferrer',
            },
            ontology.sources[s].title,
          ),
        ]),
      ),
      el(
        'p',
        { class: 'wonder-src' },
        'Links: ',
        ontology.links
          .filter(([a, b]) => a === node.id || b === node.id)
          .map(
            ([a, b, l]) =>
              `${a === node.id ? '→' : '←'} ${l} ${ontology.nodes.find((n) => n.id === (a === node.id ? b : a)).label}`,
          )
          .join('; ') || 'none',
      ),
    );
  };
  for (const node of ontology.nodes) {
    const { x, y } = pos.get(node.id);
    const g = svg('g', {
      class: 'wonder-node',
      tabindex: '0',
      transform: `translate(${x} ${y})`,
    });
    const r = node.group === 'core' ? 13 : 8;
    g.append(svg('circle', { r, fill: GROUP_COLORS[node.group] }));
    const text = svg('text', { x: r + 4, y: 4 });
    text.textContent = node.label;
    g.append(text);
    g.addEventListener('click', () => show(node));
    g.addEventListener(
      'keydown',
      (e) => (e.key === 'Enter' || e.key === ' ') && show(node),
    );
    box.append(g);
  }
  const legend = el(
    'div',
    { class: 'wonder-legend' },
    Object.entries(ontology.groups).map(([k, v]) =>
      el('span', { class: 'wonder-chip', style: `--c:${GROUP_COLORS[k]}` }, v),
    ),
  );
  return el(
    'div',
    { class: 'wonder-inside' },
    el(
      'p',
      { class: 'wonder-muted' },
      `As of ${ontology.asOf}. ${ontology.nodes.length} nodes and ${ontology.links.length} links, each citing its source document. Abstract graph only; no character art.`,
    ),
    legend,
    box,
    detail,
  );
}

function buildRotation() {
  const statusClass = (s) => s.toLowerCase().replace(/\s+/g, '-');
  return el(
    'div',
    { class: 'wonder-rotation' },
    el(
      'p',
      { class: 'wonder-muted' },
      `Snapshot ${new Date(rotation.snapshotAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })} · read-only. ${rotation.source.note}`,
    ),
    el(
      'ol',
      {},
      rotation.rows.map((row) =>
        el(
          'li',
          {},
          el(
            'div',
            { class: 'wonder-row-head' },
            el('strong', {}, row.agent),
            el(
              'span',
              { class: `wonder-status ${statusClass(row.status)}` },
              row.status,
            ),
            el('span', { class: 'wonder-muted' }, `due ${row.due}`),
          ),
          el('div', {}, `${row.lane} · ${row.task}`),
          el('div', { class: 'wonder-muted' }, `Next: ${row.next}`),
          el('div', { class: 'wonder-id' }, row.id),
        ),
      ),
    ),
    rotation.missing
      ? el('p', { class: 'wonder-muted' }, rotation.missing)
      : '',
  );
}

/**
 * Mount the dock. Safe to call once the scene exists.
 * @param {{viewer: object, signal?: AbortSignal}} options
 */
export function mountWonderDock({ viewer, signal } = {}) {
  if (document.querySelector('.wonder-dock')) return null;
  const preset = presets.presets[0];
  const status = el('div', { class: 'wonder-status-line', role: 'status' });
  const say = (text) => (status.textContent = text);

  const lake = el(
    'div',
    { class: 'wonder-pane' },
    presets.presets.map((p) => [
      el('h4', {}, p.name),
      el(
        'div',
        { class: 'wonder-buttons' },
        p.pois.map((poi) =>
          el(
            'button',
            {
              type: 'button',
              onclick: () => {
                flyToPoi(viewer, poi);
                // i18n-ignore: Wonder dock copy is English-only in v0.1
                say(`Flying to ${poi.name}.`);
              },
            },
            poi.name,
          ),
        ),
      ),
    ]),
    el(
      'p',
      { class: 'wonder-muted' },
      'Wonder layers (NAIP Aerial, Places, Air) switch on and off in DATA LAYERS ▸ Library.',
    ),
  );

  const snap = el(
    'div',
    { class: 'wonder-pane' },
    el(
      'p',
      { class: 'wonder-muted' },
      "Save the current view as a framed Wonder Origins picture with its imagery credits, or copy the app's share link for this view.",
    ),
    el(
      'div',
      { class: 'wonder-buttons' },
      el(
        'button',
        {
          type: 'button',
          'data-wonder-snapshot': '',
          onclick: async () => {
            // i18n-ignore: Wonder dock copy is English-only in v0.1
            say('Capturing…');
            try {
              const canvas = await captureSnapshot(viewer, {
                place: preset.name.replace(/^Wonder: /, ''),
              });
              const url = canvas.toDataURL('image/png');
              globalThis.__wonderLastSnapshot = url;
              const a = el('a', {
                href: url,
                download: `wonder-origins-${Date.now()}.png`,
              });
              document.body.append(a);
              a.click();
              a.remove();
              // i18n-ignore: Wonder dock copy is English-only in v0.1
              say('Snapshot saved as a PNG.');
            } catch (error) {
              // i18n-ignore: Wonder dock copy is English-only in v0.1
              say(`Snapshot failed: ${error.message}`);
            }
          },
        },
        'Save snapshot (PNG)',
      ),
      el(
        'button',
        {
          type: 'button',
          onclick: () => {
            const share = document.getElementById('share-btn');
            if (share) {
              share.click();
              // i18n-ignore: Wonder dock copy is English-only in v0.1
              say('Share link copied by the app (/share/…).');
              // i18n-ignore: Wonder dock copy is English-only in v0.1
            } else say("The app's share button is not available yet.");
          },
        },
        'Copy share link',
      ),
    ),
  );

  const panes = {
    lake: ['Lake Country', lake],
    snapshot: ['Snapshot', snap],
    inside: ["Inside God's Eye", null],
    rotation: ['Rotation', null],
  };
  const body = el('div', { class: 'wonder-body' });
  const tabs = el('div', { class: 'wonder-tabs', role: 'tablist' });
  const open = (key) => {
    const entry = panes[key];
    if (!entry[1])
      entry[1] = key === 'inside' ? buildInside() : buildRotation();
    body.replaceChildren(entry[1], status);
    dock.dataset.pane = key;
    for (const b of tabs.children)
      b.setAttribute('aria-selected', String(b.dataset.key === key));
  };
  for (const [key, [label]] of Object.entries(panes))
    tabs.append(
      el(
        'button',
        {
          type: 'button',
          role: 'tab',
          'data-key': key,
          onclick: () => open(key),
        },
        label,
      ),
    );

  const toggle = el(
    'button',
    {
      type: 'button',
      class: 'wonder-toggle',
      'aria-expanded': 'false',
      onclick: () => {
        const expanded = dock.classList.toggle('open');
        toggle.setAttribute('aria-expanded', String(expanded));
      },
    },
    'WONDER',
  );
  const dock = el(
    'section',
    { class: 'wonder-dock', 'aria-label': 'Wonder Origins' },
    toggle,
    el('div', { class: 'wonder-panel' }, tabs, body),
  );
  document.body.append(dock);

  const params = new URLSearchParams(location.search);
  const want = params.get('wonder');
  open(Object.hasOwn(panes, want) ? want : 'lake');
  if (want) {
    dock.classList.add('open');
    toggle.setAttribute('aria-expanded', 'true');
  }
  if (want === 'lake' || params.has('wonder-fly'))
    setTimeout(() => flyToPoi(viewer, preset.pois[0], 0.1), 500);

  globalThis.__wonder = {
    viewer,
    open,
    flyToPoi: (i = 0) => flyToPoi(viewer, preset.pois[i], 0.1),
  };
  signal?.addEventListener('abort', () => dock.remove(), { once: true });
  return dock;
}
