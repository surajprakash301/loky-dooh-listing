/** Original line drawings. The glowing green shape is where an ad screen could go. */
const line = { fill: "none", stroke: "currentColor", strokeWidth: 1.4, strokeLinecap: "round", strokeLinejoin: "round" } as const;

function Screen({ x, y, width, height }: { x: number; y: number; width: number; height: number }) {
  return (
    <g>
      <rect x={x - 5} y={y - 5} width={width + 10} height={height + 10} rx={7} className="fill-lk opacity-20" />
      <rect x={x} y={y} width={width} height={height} rx={3} className="fill-lk" />
    </g>
  );
}

function Mall() {
  return (
    <>
      <g {...line}>
        <path d="M20 150h280M42 150V62h236v88M42 84h236M42 112h236" />
        <path d="M122 150V50l38-24 38 24v100M122 50h76M160 26v24" />
        <path d="M140 150v-30h40v30M160 120v30" />
        <path d="M60 84v28M82 84v28M104 84v28M216 84v28M238 84v28M260 84v28M62 150v-24h40v24M218 150v-24h40v24" />
      </g>
      <Screen x={134} y={60} width={52} height={40} />
    </>
  );
}

function Airport() {
  return (
    <>
      <g {...line}>
        <path d="M14 150h292M30 150v-42c64-38 190-42 260-8v50M30 108c70-24 190-24 260 0" />
        <path d="M66 94v56M104 86v64M216 86v64M254 93v57M30 130h92M198 130h92" />
        <path d="M232 70V28h16v42M226 28h28l-4-12h-20zM240 16V6" />
        <path d="m58 50 60-16c8-2 14 2 10 6l-18 8-24 24h-9l10-21-22 5-9 9h-7l5-12z" />
      </g>
      <Screen x={129} y={100} width={62} height={34} />
    </>
  );
}

function Railway() {
  return (
    <>
      <g {...line}>
        <path d="M14 150h292M24 142h272M40 142v8M74 142v8M108 142v8M142 142v8M176 142v8M210 142v8M244 142v8M278 142v8" />
        <path d="M34 84V52h172v32M34 52l22-16h128l22 16M106 36V16l14-10 14 10v20" />
        <circle cx="120" cy="23" r="6" />
        <path d="M120 19v4l3 2M54 84V66h18v18M88 84V66h18v18M134 84V66h18v18M168 84V66h18v18" />
        <path d="M24 136V92h150c22 0 38 18 42 34 1 6-2 10-8 10zM24 122h191M172 92v30h41" />
        <path d="M40 102h22v12H40zM76 102h22v12H76zM112 102h22v12h-22zM148 102h14v12h-14z" />
        <circle cx="60" cy="138" r="4" />
        <circle cx="156" cy="138" r="4" />
        <path d="M262 136V98" />
      </g>
      <Screen x={236} y={44} width={52} height={54} />
    </>
  );
}

const ART = { mall: Mall, airport: Airport, railway: Railway } as const;

export function CategoryArt({ id }: { id: keyof typeof ART }) {
  const Art = ART[id];
  return (
    <svg aria-hidden viewBox="0 0 320 160" className="h-auto w-full text-white/55">
      <Art />
    </svg>
  );
}
