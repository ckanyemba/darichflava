// The hero picture: the truck trading at dusk under the Joburg skyline.
const bulbs = [60, 180, 300, 420, 540, 660, 780, 900, 1020, 1140];
const stripes = [0, 1, 2, 3, 4, 5, 6, 7];

export default function Truck() {
  return (
    <svg className="scene" viewBox="0 0 1200 560" preserveAspectRatio="xMidYMax slice" role="img"
      aria-label="A teal food truck with its serving hatch open in front of the Johannesburg skyline">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#ffb81c" /><stop offset="1" stopColor="#ff8a3c" /></linearGradient>
        <linearGradient id="body" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#12907f" /><stop offset="1" stopColor="#0a6a60" /></linearGradient>
        <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#d8f3f0" /><stop offset="1" stopColor="#7cc5c2" /></linearGradient>
      </defs>
      <rect width="1200" height="560" fill="url(#sky)" />
      <circle cx="905" cy="215" r="105" fill="#ffd866" />
      <g fill="#f5793a">
        <path d="M0 470V330h70v-40h60v60h50v-90h55v70h60v-30h70v60h60v-110h50v80h70v-50h60v90h80v-70h70v40h70v-90h60v70h60v-40h70v60h65v-30h120v160z" />
        {/* Hillbrow Tower */}
        <path d="M256 470V95h6V50h6v45h6v375zM240 130h50l-6 42h-38z" />
      </g>
      <g fill="#dd5a2c">
        {/* Ponte City */}
        <path d="M1010 470V170q45-14 90 0v300z" />
        <path d="M1002 150h106v24h-106z" fill="#fff1d6" />
        <path d="M0 470v-70h90v-35h75v45h110v-30h90v90zM1100 470v-95h100v95zM880 470v-80h80v80z" />
      </g>
      <rect y="462" width="1200" height="98" fill="#3a2320" />
      <rect y="462" width="1200" height="9" fill="#6b4038" />
      <path d="M40 528h130M290 528h130M540 528h130M790 528h130M1040 528h130" stroke="#ffd866" strokeWidth="6" />

      <path d="M0 40Q300 130 600 62T1200 40" fill="none" stroke="#5a2a1c" strokeWidth="3" />
      {bulbs.map((x, i) => <circle key={x} cx={x} cy={[56, 80, 90, 89, 74, 50, 31, 22, 23, 32][i] + 6} r="9" fill="#fff6d8" />)}

      <ellipse cx="610" cy="497" rx="335" ry="15" fill="#1f1110" />
      <path d="M300 190q0-22 22-22h430v300H300z" fill="url(#body)" />
      <path d="M752 225h84q22 0 33 20l45 88q16 4 20 20l10 115H752z" fill="url(#body)" />
      <path d="M300 420h640l4 48H300z" fill="#ffb81c" />
      <path d="M322 168h430v11H311q3-8 11-11z" fill="#5cc7b6" />
      <path d="M778 248h52q12 0 18 11l36 72H778z" fill="url(#glass)" />
      <path d="M800 248h18l-24 83h-16v-8z" fill="#fff" opacity=".45" />
      <path d="M765 350h26" stroke="#ffd866" strokeWidth="7" strokeLinecap="round" />
      <rect x="918" y="378" width="24" height="26" rx="8" fill="#fff1b8" />
      <rect x="290" y="440" width="18" height="20" rx="4" fill="#d9301f" />
      <rect x="926" y="440" width="34" height="20" rx="8" fill="#e9e1d6" />

      {/* Serving hatch */}
      <rect x="352" y="262" width="350" height="112" fill="#4a1d14" />
      <rect x="352" y="262" width="350" height="60" fill="#ffcf5a" opacity=".35" />
      <path d="M366 296h92M596 296h92" stroke="#c98a4b" strokeWidth="6" />
      <path d="M374 293v-18h14v18zM394 293v-22h12v22zM414 293v-16h16v16z" fill="#d9301f" />
      <path d="M606 293v-20h12v20zM626 293v-14h18v14zM652 293v-22h12v22z" fill="#fff1d6" />
      <g transform="translate(90 63.6) scale(.83)">
        <path d="M490 374q2-44 40-44t40 44z" fill="#fff" />
        <circle cx="530" cy="310" r="22" fill="#7a4326" />
        <path d="M508 300q-8-28 12-26 10-12 22 0 20-2 10 26z" fill="#fff" />
        <circle cx="522" cy="307" r="2.6" fill="#2a1512" /><circle cx="538" cy="307" r="2.6" fill="#2a1512" />
        <path d="M521 316q9 8 18 0" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      </g>
      <rect x="338" y="372" width="378" height="14" rx="4" fill="#e9e1d6" />
      <path d="M346 386h362v9H346z" fill="#074b44" />
      <path d="M594 372q4-26 34-26t34 26z" fill="#e0a04a" />
      <path d="M592 366h72v6h-72z" fill="#7a3518" />
      <path d="M396 372l5-30h28l5 30z" fill="#d9301f" />
      <path d="M403 342l-3-16 7 14 1-20 6 20 5-18 1 18 8-14-3 16z" fill="#ffd866" />

      {/* Awning */}
      {stripes.map((i) => (
        <path key={i} fill={i % 2 ? '#fff' : '#d9301f'}
          d={`M${352 + i * 43.75} 236h43.75l${(i - 3) * 4} 42q-${22} 16 -43.75 0z`} />
      ))}
      <rect x="346" y="230" width="362" height="9" rx="4" fill="#3a2320" />
      <text x="527" y="217" textAnchor="middle" className="sign">da rich flava</text>

      {[410, 835].map((x) => (
        <g key={x}>
          <path d={`M${x - 56} 468a56 56 0 0 1 112 0z`} fill="#074b44" />
          <circle cx={x} cy="468" r="42" fill="#1c1210" /><circle cx={x} cy="468" r="20" fill="#e9e1d6" />
          <circle cx={x} cy="468" r="7" fill="#3a2320" />
        </g>
      ))}
    </svg>
  );
}
