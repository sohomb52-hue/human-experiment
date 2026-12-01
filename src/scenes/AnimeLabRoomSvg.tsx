import type { EveVisualState } from '../hooks/useEveVisualState';
import { EVE_STATE_PROFILES } from '../utils/eveState.js';

interface AnimeLabRoomBackProps {
  eveState: EveVisualState;
  reducedMotion: boolean;
}

/**
 * Intricate 2D cel-shaded anime laboratory chamber walls, upper mezzanine catwalk,
 * fractured observation window, cryo-stasis tanks, piping, cables, surgical lamp,
 * and specimen shelves. Rendered once as crisp vector architecture and panned via GPU transform.
 */
export function AnimeLabRoomBack({ eveState, reducedMotion }: AnimeLabRoomBackProps) {
  const { primaryHex, secondaryHex } = EVE_STATE_PROFILES[eveState];
  const alertColor = eveState === 'WARNING' ? '#FF5555' : primaryHex;
  const trimColor = eveState === 'WARNING' ? '#FFB547' : secondaryHex;

  return (
    <svg
      viewBox="0 0 1600 900"
      preserveAspectRatio="xMidYMid slice"
      className="w-full h-full select-none"
      aria-hidden="true"
    >
      <defs>
        {/* Room Atmospheric Gradients */}
        <linearGradient id="room-back-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#070A0E" />
          <stop offset="55%" stopColor="#0C131A" />
          <stop offset="100%" stopColor="#080D12" />
        </linearGradient>

        <linearGradient id="room-left-wall" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#070B10" />
          <stop offset="100%" stopColor="#0E1720" />
        </linearGradient>

        <linearGradient id="room-right-wall" x1="1" y1="0" x2="0" y2="0">
          <stop offset="0%" stopColor="#070B10" />
          <stop offset="100%" stopColor="#0D151D" />
        </linearGradient>

        <linearGradient id="cryo-fluid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={alertColor} stopOpacity="0.48" />
          <stop offset="45%" stopColor="#14586A" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#081C24" stopOpacity="0.58" />
        </linearGradient>

        <linearGradient id="lamp-beam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E8F6FF" stopOpacity="0.22" />
          <stop offset="55%" stopColor={alertColor} stopOpacity="0.08" />
          <stop offset="100%" stopColor="#080A0D" stopOpacity="0" />
        </linearGradient>

        <linearGradient id="obs-glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#132533" stopOpacity="0.65" />
          <stop offset="55%" stopColor="#0A141D" stopOpacity="0.82" />
          <stop offset="100%" stopColor="#193242" stopOpacity="0.52" />
        </linearGradient>
      </defs>

      {/* 1. ENCLOSED ROOM STRUCTURAL SHELL (Back, Left & Right Perspective Walls, Ceiling) */}
      <rect x="0" y="0" width="1600" height="900" fill="#06090D" />

      {/* Back Wall */}
      <polygon points="310,170 1290,170 1290,625 310,625" fill="url(#room-back-wall)" />
      {/* Upper Concrete Structural Panels & Ribbing */}
      <g stroke="#223242" strokeWidth="1.5" opacity="0.85">
        <line x1="470" y1="195" x2="470" y2="420" />
        <line x1="1130" y1="195" x2="1130" y2="420" />
        <line x1="310" y1="278" x2="1290" y2="278" strokeDasharray="16 8" strokeOpacity="0.45" />
      </g>
      {/* Lower Ceramic Wainscoting Tiles on Back Wall (static crisp lines for instant raster) */}
      <g stroke="#213242" strokeWidth="1.2" opacity="0.82">
        {[454, 488, 522, 556, 590].map((ty) => (
          <line key={`wt-h-${ty}`} x1="310" y1={ty} x2="1290" y2={ty} />
        ))}
        {Array.from({ length: 19 }, (_, idx) => {
          const tx = 355 + idx * 48;
          return <line key={`wt-v-${tx}`} x1={tx} y1="420" x2={tx} y2="625" />;
        })}
      </g>
      <line x1="310" y1="420" x2="1290" y2="420" stroke="#31465A" strokeWidth="3.5" />

      {/* Left Angled Perspective Wall */}
      <polygon points="0,0 310,170 310,625 0,780" fill="url(#room-left-wall)" stroke="#213140" strokeWidth="2.5" />
      <line x1="105" y1="58" x2="105" y2="728" stroke="#1E2C3B" strokeWidth="2.5" />
      <line x1="210" y1="115" x2="210" y2="676" stroke="#223242" strokeWidth="2.5" />
      <line x1="0" y1="440" x2="310" y2="420" stroke="#2E4254" strokeWidth="3" />

      {/* Right Angled Perspective Wall */}
      <polygon points="1600,0 1290,170 1290,625 1600,780" fill="url(#room-right-wall)" stroke="#213140" strokeWidth="2.5" />
      <line x1="1495" y1="58" x2="1495" y2="728" stroke="#1E2C3B" strokeWidth="2.5" />
      <line x1="1390" y1="115" x2="1390" y2="676" stroke="#223242" strokeWidth="2.5" />
      <line x1="1290" y1="420" x2="1600" y2="440" stroke="#2E4254" strokeWidth="3" />

      {/* Ceiling Structural Vault & Exposed Overhead Ductwork */}
      <polygon points="0,0 1600,0 1290,170 310,170" fill="#070B10" stroke="#1F2E3D" strokeWidth="2.5" />
      <g stroke="#040608" strokeWidth="2">
        <rect x="260" y="34" width="1080" height="26" rx="4" fill="#131E29" stroke="#283A4B" strokeWidth="1.5" />
        <rect x="340" y="72" width="920" height="16" rx="3" fill="#172431" stroke="#2A3E52" strokeWidth="1.2" />
        <line x1="340" y1="77" x2="1260" y2="77" stroke={alertColor} strokeOpacity="0.45" strokeWidth="1.8" />
        {/* Vertical Pipe Drops & Flanges */}
        <rect x="390" y="58" width="14" height="122" fill="#14202B" stroke="#2A3C4D" strokeWidth="1.2" />
        <rect x="385" y="108" width="24" height="8" rx="2" fill="#243545" />
        <rect x="1195" y="58" width="14" height="122" fill="#14202B" stroke="#2A3C4D" strokeWidth="1.2" />
        <rect x="1190" y="108" width="24" height="8" rx="2" fill="#243545" />
      </g>

      {/* 2. UPPER MEZZANINE OBSERVATION CATWALK & SAFETY RAILINGS */}
      <g>
        {/* Catwalk Deck Beam */}
        <polygon points="150,156 1450,156 1380,192 220,192" fill="#111A24" stroke="#05070A" strokeWidth="2.5" />
        <line x1="220" y1="192" x2="1380" y2="192" stroke="#374D63" strokeWidth="3.5" />
        {/* Under-deck Truss Struts */}
        {[280, 460, 640, 800, 960, 1140, 1320].map((x) => (
          <line key={`strut-${x}`} x1={x} y1="192" x2={x + (x < 800 ? 22 : -22)} y2="218" stroke="#273848" strokeWidth="3.5" />
        ))}
        {/* Safety Handrails */}
        <line x1="175" y1="100" x2="1425" y2="100" stroke="#364C61" strokeWidth="3.5" />
        <line x1="190" y1="128" x2="1410" y2="128" stroke="#27384A" strokeWidth="2.2" />
        {Array.from({ length: 19 }, (_, idx) => {
          const rx = 200 + idx * 66;
          return <line key={`rail-${idx}`} x1={rx} y1="100" x2={rx} y2="160" stroke="#2C3F52" strokeWidth="2.8" />;
        })}
        {/* Upper Mezzanine Observation Booth Door & Bulkhead Lights */}
        <rect x="748" y="82" width="104" height="74" fill="#080D13" stroke="#2A3D50" strokeWidth="2.5" />
        <rect x="762" y="94" width="76" height="42" fill="#0E1B26" stroke={alertColor} strokeOpacity="0.38" strokeWidth="1.4" />
        <rect x="520" y="136" width="32" height="9" rx="2" fill={alertColor} fillOpacity="0.88" />
        <rect x="1048" y="136" width="32" height="9" rx="2" fill={alertColor} fillOpacity="0.88" />
      </g>

      {/* 3. BACK OBSERVATION WINDOW (REINFORCED MULLIONS + FRACTURED GLASS DETAIL) */}
      <g>
        <rect x="512" y="292" width="576" height="148" rx="4" fill="#0A1118" stroke="#32475B" strokeWidth="4.5" />
        {/* Left & Right Observation Panes */}
        <rect x="525" y="303" width="268" height="126" fill="url(#obs-glass)" stroke="#293E52" strokeWidth="2.2" />
        <rect x="807" y="303" width="268" height="126" fill="url(#obs-glass)" stroke="#293E52" strokeWidth="2.2" />
        {/* Interior Observation Booth Silos & Console Glow Behind Glass */}
        <rect x="558" y="326" width="44" height="92" fill="#0B1620" stroke="#1E3446" strokeWidth="1.2" opacity="0.85" />
        <rect x="625" y="338" width="72" height="80" fill="#0B1620" stroke="#1E3446" strokeWidth="1.2" opacity="0.85" />
        <rect x="638" y="352" width="42" height="14" fill={alertColor} fillOpacity="0.22" />
        <rect x="840" y="332" width="56" height="86" fill="#0B1620" stroke="#1E3446" strokeWidth="1.2" opacity="0.85" />
        <rect x="848" y="346" width="34" height="10" fill={trimColor} fillOpacity="0.24" />
        {/* Anime Diagonal Glass Sheen */}
        <polygon points="545,303 592,303 542,429 525,429" fill="#9CE2FF" fillOpacity="0.1" />
        <polygon points="825,303 862,303 820,429 807,429" fill="#9CE2FF" fillOpacity="0.1" />
        {/* Fractured Glass Spiderweb Vectors on Right Pane */}
        <g stroke="#B8ECFF" strokeOpacity="0.5" strokeWidth="1.3" fill="none">
          <circle cx="965" cy="362" r="5" fill="#B8ECFF" fillOpacity="0.32" />
          <path d="M965 362 L922 325 M965 362 L995 316 M965 362 L1038 352 M965 362 L1026 402 M965 362 L960 418 M965 362 L904 396" />
          <path d="M944 344 Q968 335 985 344 Q1004 364 996 384 Q968 398 942 385 Z" strokeOpacity="0.28" />
        </g>
        {/* Observation Desk Silhouette Below Window */}
        <rect x="518" y="446" width="564" height="94" fill="#0D151E" stroke="#243545" strokeWidth="2.5" />
        {[546, 634, 722, 878, 966].map((dx) => (
          <rect key={`drawer-${dx}`} x={dx} y="460" width="76" height="64" fill="#121D28" stroke="#26384A" strokeWidth="1.8" />
        ))}
        {/* Analog Oscilloscope & Equipment Boxes on Back Bench */}
        <rect x="652" y="406" width="70" height="40" fill="#111C27" stroke="#2E4458" strokeWidth="2" />
        <rect x="661" y="414" width="40" height="24" fill="#06141C" stroke={alertColor} strokeOpacity="0.72" strokeWidth="1.2" />
        <polyline points="664,427 672,427 676,419 681,433 686,424 697,424" fill="none" stroke={trimColor} strokeWidth="1.7" />
        <rect x="892" y="412" width="88" height="34" fill="#111C27" stroke="#2E4458" strokeWidth="2" />
        <circle cx="912" cy="429" r="5" fill={alertColor} fillOpacity="0.88" />
        <circle cx="930" cy="429" r="5" fill={trimColor} fillOpacity="0.88" />
        <rect x="948" y="422" width="22" height="14" fill="#071219" stroke="#2E4458" strokeWidth="1" />
      </g>

      {/* 4. ARTICULATED SURGICAL OVERHEAD LAMP & VOLUMETRIC CONE */}
      <g>
        <path d="M775 188 L742 226 L792 246" fill="none" stroke="#283A4B" strokeWidth="8.5" strokeLinecap="round" strokeLinejoin="round" />
        <polygon points="755,260 845,260 1030,635 570,635" fill="url(#lamp-beam)" />
        <ellipse cx="800" cy="256" rx="48" ry="17" fill="#17232F" stroke="#05080B" strokeWidth="3" />
        <ellipse cx="800" cy="260" rx="36" ry="10.5" fill="#E8F9FF" fillOpacity="0.92" />
        {[-18, 0, 18].map((ox) => (
          <circle key={`bulb-${ox}`} cx={800 + ox} cy={260} r="3.4" fill="#FFFFFF" />
        ))}
      </g>

      {/* 5. LEFT ROOM WING: CRYO-STASIS CYLINDERS, GAS TANKS & WALL GAUGE PANEL (positioned to frame inside sidebar too) */}
      <g>
        {/* Wall Telemetry & Valve Panel */}
        <rect x="418" y="294" width="66" height="114" fill="#101822" stroke="#2C4054" strokeWidth="2.2" />
        <circle cx="437" cy="324" r="10" fill="#070B10" stroke={alertColor} strokeWidth="1.8" />
        <line x1="437" y1="324" x2="443" y2="318" stroke={trimColor} strokeWidth="2" />
        <circle cx="465" cy="324" r="10" fill="#070B10" stroke={alertColor} strokeWidth="1.8" />
        <line x1="465" y1="324" x2="459" y2="319" stroke="#FFFFFF" strokeWidth="1.8" />
        <rect x="429" y="354" width="44" height="18" fill="#070B10" stroke="#2A3E52" strokeWidth="1.4" />
        <rect x="433" y="359" width="26" height="8" fill={alertColor} fillOpacity="0.72" />

        {/* Pressurized Oxygen Canisters */}
        {[420, 444, 468].map((cx) => (
          <g key={`o2-${cx}`}>
            <rect x={cx} y="438" width="18" height="112" rx="8" fill="#16222E" stroke="#06090D" strokeWidth="2.2" />
            <rect x={cx + 5} y="430" width="8" height="10" fill="#2A3C4E" />
            <line x1={cx + 5} y1="454" x2={cx + 5} y2="532" stroke="#45617A" strokeWidth="2.2" />
          </g>
        ))}

        {/* Secondary Cryo-Stasis Cylinder (#2 - clearly visible next to Control Room sidebar) */}
        <g opacity="0.92">
          <rect x="302" y="252" width="96" height="320" rx="8" fill="url(#cryo-fluid)" stroke={alertColor} strokeOpacity="0.62" strokeWidth="2.4" />
          <rect x="312" y="264" width="10" height="296" rx="3" fill="#CFF8FF" fillOpacity="0.14" />
          <path d="M350 322 C334 338, 333 374, 341 416 L338 524 L362 524 L364 416 C370 374, 366 338, 350 322 Z" fill="#071B22" fillOpacity="0.7" />
          <circle cx="350" cy="306" r="13" fill="#071B22" fillOpacity="0.72" />
          <rect x="294" y="228" width="112" height="30" rx="5" fill="#131E29" stroke="#05080B" strokeWidth="2.5" />
          <rect x="292" y="566" width="116" height="36" rx="5" fill="#131E29" stroke="#05080B" strokeWidth="2.5" />
          <ellipse cx="350" cy="264" rx="38" ry="7.5" fill={alertColor} fillOpacity="0.6" />
        </g>

        {/* Foreground Stasis Cylinder (#1) */}
        <g>
          <rect x="136" y="0" width="52" height="196" fill="#111B24" stroke="#05080B" strokeWidth="2.5" />
          <rect x="96" y="206" width="136" height="412" rx="10" fill="url(#cryo-fluid)" stroke={alertColor} strokeOpacity="0.78" strokeWidth="2.8" />
          <rect x="108" y="220" width="14" height="384" rx="4" fill="#CFF8FF" fillOpacity="0.2" />
          <path
            d="M164 292 C148 308, 147 348, 154 395 L148 548 L180 548 L176 398 C184 354, 180 308, 164 292 Z"
            fill="#071921"
            fillOpacity="0.78"
          />
          <circle cx="164" cy="276" r="16" fill="#071921" fillOpacity="0.8" />
          <rect x="84" y="176" width="160" height="38" rx="6" fill="#14202B" stroke="#05080B" strokeWidth="3" />
          <rect x="80" y="610" width="168" height="46" rx="6" fill="#14202B" stroke="#05080B" strokeWidth="3" />
          <ellipse cx="164" cy="218" rx="54" ry="9" fill="#B8F3FF" fillOpacity="0.62" />
          {!reducedMotion && (
            <g fill="#CFF8FF" fillOpacity="0.68">
              <circle cx="132" cy="495" r="3.4" />
              <circle cx="192" cy="410" r="4.2" />
              <circle cx="152" cy="340" r="2.8" />
              <circle cx="178" cy="525" r="3" />
              <circle cx="332" cy="445" r="3.2" />
              <circle cx="368" cy="380" r="2.8" />
            </g>
          )}
        </g>
      </g>

      {/* 6. RIGHT ROOM WING: STEEL STAIRCASE, SPECIMEN SHELVING & CABLES */}
      <g>
        {/* Multi-Tier Reagent & Specimen Shelf Unit */}
        <g>
          <rect x="1126" y="346" width="170" height="226" fill="none" stroke="#283A4B" strokeWidth="3.5" />
          {[398, 456, 514, 572].map((sy, sIdx) => (
            <g key={`shelf-${sy}`}>
              <line x1="1126" y1={sy} x2="1296" y2={sy} stroke="#334A5F" strokeWidth="3.5" />
              {[0, 1, 2, 3].map((jIdx) => {
                const jx = 1142 + jIdx * 38;
                const jh = 26 + ((jIdx + sIdx) % 2) * 8;
                return (
                  <g key={`jar-${sIdx}-${jIdx}`}>
                    <rect
                      x={jx}
                      y={sy - jh}
                      width="20"
                      height={jh}
                      rx="3"
                      fill={jIdx === 1 && sIdx === 0 ? trimColor : alertColor}
                      fillOpacity="0.34"
                      stroke="#3C5870"
                      strokeWidth="1.6"
                    />
                    <rect x={jx + 3} y={sy - jh - 5} width="14" height="5" fill="#223240" />
                  </g>
                );
              })}
            </g>
          ))}
        </g>

        {/* Industrial Angled Steel Staircase Descending From Right Catwalk */}
        <g>
          <polygon points="1420,156 1575,260 1490,705 1320,645" fill="#0B1219" fillOpacity="0.68" />
          <line x1="1400" y1="185" x2="1295" y2="635" stroke="#273849" strokeWidth="8.5" />
          <line x1="1520" y1="210" x2="1445" y2="695" stroke="#1E2C3B" strokeWidth="9.5" />
          <line x1="1395" y1="100" x2="1292" y2="545" stroke="#364C62" strokeWidth="4.5" />
          {Array.from({ length: 11 }, (_, idx) => {
            const p = idx / 10;
            const lx = 1400 - p * 105;
            const ly = 195 + p * 435;
            const rx = 1520 - p * 75;
            const ry = 215 + p * 475;
            return (
              <line
                key={`step-${idx}`}
                x1={lx}
                y1={ly}
                x2={rx}
                y2={ry}
                stroke="#2F4458"
                strokeWidth="5.5"
              />
            );
          })}
        </g>

        {/* Heavy Braided Wall Conduits & Hanging Cables */}
        <path
          d="M1280 245 Q1340 310 1320 430 T1355 620"
          fill="none"
          stroke="#182430"
          strokeWidth="9.5"
          strokeLinecap="round"
        />
        <path
          d="M1292 250 Q1352 315 1330 435 T1365 625"
          fill="none"
          stroke={alertColor}
          strokeOpacity="0.42"
          strokeWidth="2.4"
        />
        <path
          d="M310 265 Q275 355 298 465 T280 615"
          fill="none"
          stroke="#182430"
          strokeWidth="8.5"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

/**
 * Detailed 2D Anime Perspective Floor Layer: tiled laboratory floor, drainage grate,
 * raised containment dais, hazard perimeter stripes, and umbilical power cables.
 */
export function AnimeLabRoomFloor({ eveState }: { eveState: EveVisualState }) {
  const { primaryHex, secondaryHex } = EVE_STATE_PROFILES[eveState];
  const alertColor = eveState === 'WARNING' ? '#FF5555' : primaryHex;
  const trimColor = eveState === 'WARNING' ? '#FFB547' : secondaryHex;

  return (
    <svg
      viewBox="0 0 1400 380"
      preserveAspectRatio="none"
      className="w-full h-full select-none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="floor-surface" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#091016" />
          <stop offset="55%" stopColor="#0D161E" />
          <stop offset="100%" stopColor="#070B10" />
        </linearGradient>

        <radialGradient id="floor-lamp-pool" cx="50%" cy="35%" r="48%">
          <stop offset="0%" stopColor={alertColor} stopOpacity="0.22" />
          <stop offset="60%" stopColor={trimColor} stopOpacity="0.06" />
          <stop offset="100%" stopColor="#080A0D" stopOpacity="0" />
        </radialGradient>

        <linearGradient id="tile-grid-fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1C2A37" stopOpacity="0.45" />
          <stop offset="65%" stopColor={alertColor} stopOpacity="0.32" />
          <stop offset="100%" stopColor={trimColor} stopOpacity="0.48" />
        </linearGradient>
      </defs>

      {/* Base Epoxy / Ceramic Room Floor */}
      <polygon points="180,0 1220,0 1400,380 0,380" fill="url(#floor-surface)" />
      <polygon points="180,0 1220,0 1400,380 0,380" fill="url(#floor-lamp-pool)" />

      {/* Perspective Floor Tile Seams */}
      {Array.from({ length: 19 }, (_, i) => {
        const xBottom = (i / 18) * 1400;
        const xTop = 700 + (xBottom - 700) * 0.28;
        return (
          <line
            key={`ft-v-${i}`}
            x1={xTop}
            y1="0"
            x2={xBottom}
            y2="380"
            stroke="url(#tile-grid-fade)"
            strokeWidth={i === 9 ? '1.8' : '1.1'}
          />
        );
      })}

      {[24, 58, 102, 158, 226, 308].map((yPos, idx) => (
        <line
          key={`ft-h-${idx}`}
          x1="0"
          y1={yPos}
          x2="1400"
          y2={yPos}
          stroke={alertColor}
          strokeOpacity={0.14 + idx * 0.045}
          strokeWidth="1.2"
        />
      ))}

      {/* Floor Umbilical Power Conduits Connecting Tanks & Dais */}
      <g fill="none" strokeLinecap="round">
        <path d="M160 120 Q340 165 495 182" stroke="#080C10" strokeWidth="10" />
        <path d="M160 120 Q340 165 495 182" stroke={alertColor} strokeOpacity="0.42" strokeWidth="2.2" />
        <path d="M1240 135 Q1060 170 905 182" stroke="#080C10" strokeWidth="10" />
        <path d="M1240 135 Q1060 170 905 182" stroke={trimColor} strokeOpacity="0.38" strokeWidth="2.2" />
      </g>

      {/* Stepped Containment Platform / Dais Beneath E.V.E. */}
      <g>
        <polygon points="455,148 945,148 995,212 405,212" fill="#0B1219" stroke="#223242" strokeWidth="2" />
        <polygon points="405,212 995,212 995,226 405,226" fill="#070B10" stroke="#16212C" strokeWidth="1.5" />
        {/* Outer Containment Ring */}
        <ellipse
          cx="700"
          cy="176"
          rx="225"
          ry="44"
          fill="#0C141D"
          stroke={alertColor}
          strokeOpacity="0.68"
          strokeWidth="2.5"
        />
        <ellipse
          cx="700"
          cy="172"
          rx="160"
          ry="28"
          fill="#070C12"
          stroke={trimColor}
          strokeOpacity="0.58"
          strokeWidth="1.6"
          strokeDasharray="14 6"
        />
      </g>

      {/* Recessed Iron Drainage Grate in Foreground */}
      <g>
        <polygon points="620,282 795,282 825,352 590,352" fill="#05080B" stroke="#233240" strokeWidth="2" />
        {Array.from({ length: 8 }, (_, idx) => {
          const p = idx / 7;
          const xTop = 634 + p * 147;
          const xBot = 608 + p * 200;
          return (
            <line
              key={`grate-${idx}`}
              x1={xTop}
              y1="286"
              x2={xBot}
              y2="348"
              stroke="#1A2632"
              strokeWidth="2.6"
            />
          );
        })}
        <line x1="608" y1="306" x2="806" y2="306" stroke="#1A2632" strokeWidth="2" />
        <line x1="600" y1="328" x2="815" y2="328" stroke="#1A2632" strokeWidth="2" />
      </g>
    </svg>
  );
}
