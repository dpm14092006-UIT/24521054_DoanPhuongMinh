import './PubgTacticalMap.css';

const MAPS = {
  Erangel: {
    center: [358, 176],
    radius: 88,
    squad: [330, 197],
    locations: [
      ['GEORGOPOL', 88, 83],
      ['ROZHOK', 284, 111],
      ['POCHINKI', 264, 207],
      ['YASNAYA', 463, 76],
      ['MILITARY BASE', 450, 302],
    ],
  },
  Miramar: {
    center: [306, 184],
    radius: 95,
    squad: [274, 197],
    locations: [
      ['EL POZO', 91, 74],
      ['SAN MARTIN', 345, 72],
      ['PECADO', 246, 167],
      ['HACIENDA', 432, 162],
      ['LOS LEONES', 409, 305],
    ],
  },
  Taego: {
    center: [348, 187],
    radius: 90,
    squad: [325, 206],
    locations: [
      ['HO SAN', 100, 77],
      ['BUK SAN SA', 202, 121],
      ['PALACE', 337, 164],
      ['TERMINAL', 459, 95],
      ['SHIPYARD', 407, 305],
    ],
  },
};

const CONTOURS = [
  'M-40 92 C35 24 96 142 168 84 S277 44 339 92 454 63 554 105',
  'M-28 132 C37 64 112 177 190 124 S296 84 356 133 461 108 550 147',
  'M-45 186 C27 116 110 226 190 176 S293 136 367 184 468 158 557 197',
  'M-42 235 C43 170 104 275 189 226 S297 186 370 234 467 211 551 247',
  'M-32 286 C28 222 117 325 197 277 S301 236 372 285 462 264 548 297',
];

export function PubgTacticalMap({ map = 'Erangel', phase = 'Phase 1' }) {
  const mapData = MAPS[map] ?? MAPS.Erangel;
  const [centerX, centerY] = mapData.center;
  const [squadX, squadY] = mapData.squad;

  return (
    <section className="map-panel" aria-labelledby="map-title">
      <header className="map-panel-heading">
        <div>
          <p className="panel-kicker">Tactical overview</p>
          <h2 id="map-title">{map}</h2>
        </div>
        <span className="map-phase">{phase}</span>
      </header>

      <div className="map-scene">
        <div className="map-coordinate map-coordinate-top">N ↑ <span>MAP GRID / 04</span></div>
        <svg
          className="tactical-map"
          viewBox="0 0 520 360"
          role="img"
          aria-label={`${map} tactical map showing the safe zone and ${map} squad position`}
        >
          <defs>
            <pattern id="tactical-grid" width="52" height="45" patternUnits="userSpaceOnUse">
              <path d="M 52 0 L 0 0 0 45" fill="none" stroke="#a8ba9d" strokeOpacity=".12" strokeWidth=".7" />
            </pattern>
            <linearGradient id="map-ground" x1="0" x2="1" y1="0" y2="1">
              <stop offset="0" stopColor="#42513c" />
              <stop offset=".52" stopColor="#303e31" />
              <stop offset="1" stopColor="#26372f" />
            </linearGradient>
            <radialGradient id="zone-fill">
              <stop offset="0" stopColor="#e7c45d" stopOpacity=".1" />
              <stop offset="1" stopColor="#e7c45d" stopOpacity=".02" />
            </radialGradient>
          </defs>

          <rect width="520" height="360" fill="url(#map-ground)" />
          <path d="M0 0h117l34 38-17 32 24 29-38 28 6 46-39 28 18 46-38 36 20 42-26 35H0z" fill="#344632" opacity=".76" />
          <path d="M520 0h-77l-18 37 23 32-29 38 31 39-18 34 33 45-15 35 37 34-18 35h51z" fill="#394a38" opacity=".68" />
          <path d="M120 360l30-50 28 4 28-36 37 9 25-31 41 13 37-41 45 8 32-37 44 3 22-32 31-4v196z" fill="#485342" opacity=".31" />
          <rect width="520" height="360" fill="url(#tactical-grid)" />

          <g className="map-contours" aria-hidden="true">
            {CONTOURS.map((path) => <path key={path} d={path} />)}
            <path d="M57 12c42 30 13 72 52 91s-2 57 39 78 10 68 53 91 4 58 44 79" />
            <path d="M465 8c-38 29-12 66-50 86s3 58-36 79-8 68-45 91-4 55-44 82" />
          </g>

          <g className="map-roads" aria-hidden="true">
            <path d="M48 281C114 248 125 205 191 198s90-42 145-37 84-45 151-60" />
            <path d="M92 59c51 42 77 46 106 91s61 57 82 108 69 43 114 65" />
            <path d="M170 28c-12 48 17 75 34 102s-4 65 27 89 49 56 52 112" />
          </g>

          <circle className="blue-zone" cx={centerX} cy={centerY} r="151" />
          <circle className="safe-zone-fill" cx={centerX} cy={centerY} r={mapData.radius} />
          <circle className="safe-zone" cx={centerX} cy={centerY} r={mapData.radius} />
          <circle className="zone-center" cx={centerX} cy={centerY} r="3.5" />

          {mapData.locations.map(([name, x, y]) => (
            <g className="map-place" key={name}>
              <circle cx={x} cy={y} r="2" />
              <text x={x + 7} y={y + 3}>{name}</text>
            </g>
          ))}

          <g className="squad-marker" transform={`translate(${squadX} ${squadY})`}>
            <circle className="marker-pulse" r="20" />
            <circle className="marker-ring" r="10" />
            <path d="M0 -5.8 5.4 4.2 0 2.1 -5.4 4.2z" />
          </g>
          <text className="marker-label" x={squadX + 14} y={squadY - 9}>SQUAD</text>
        </svg>
        <div className="map-coordinate map-coordinate-bottom">40.712° N <span>TACTICAL SIMULATION</span></div>
      </div>

      <footer className="map-legend" aria-label="Map legend">
        <span><i className="legend-blue" /> Blue zone</span>
        <span><i className="legend-safe" /> Safe zone</span>
        <span><i className="legend-squad" /> Selected squad</span>
      </footer>
    </section>
  );
}
