import { useId } from 'react'

type Props = { label: string; sku: string; compact?: boolean }

const finishes = [
  { body: '#315a49', edge: '#1f4034', accent: '#d0b27f', light: '#dce8df' },
  { body: '#b66a50', edge: '#854a39', accent: '#e3c895', light: '#f0ded0' },
  { body: '#667e72', edge: '#42594f', accent: '#d4c39e', light: '#dfe8e0' },
  { body: '#a7774f', edge: '#714e36', accent: '#e3c999', light: '#eee1d2' },
  { body: '#344b60', edge: '#233747', accent: '#c9aa7c', light: '#dce4e9' },
] as const

function productFamily(label: string) {
  const name = label.toLowerCase()
  if (name.includes('monitor riser') || name.includes('shelf organizer')) return 'riser'
  if (name.includes('desk mat') || name.includes('yoga mat')) return 'mat'
  if (name.includes('tray') || name.includes('catchall')) return 'tray'
  if (name.includes('laptop stand') || name.includes('phone stand')) return 'stand'
  if (name.includes('cable')) return 'cable'
  if (name.includes('keyboard')) return 'keyboard'
  if (name.includes('mouse')) return 'mouse'
  if (name.includes('usb hub') || name.includes('docking station')) return 'hub'
  if (name.includes('headphone stand')) return 'headphone-stand'
  if (name.includes('headphone')) return 'headphones'
  if (name.includes('earbud')) return 'earbuds'
  if (name.includes('speaker')) return 'speaker'
  if (name.includes('backpack')) return 'backpack'
  if (name.includes('duffel') || name.includes('weekender')) return 'duffel'
  if (name.includes('packing cube') || name.includes('luggage organizer') || name.includes('drawer divider')) return 'organizer'
  if (name.includes('wallet') || name.includes('card holder') || name.includes('passport')) return 'wallet'
  if (name.includes('basket') || name.includes('storage box')) return 'box'
  if (name.includes('bottle') || name.includes('tumbler') || name.includes('ceramic cup')) return 'bottle'
  if (name.includes('pour-over')) return 'pour-over'
  if (name.includes('phone case') || name.includes('tablet folio') || name.includes('laptop sleeve') || name.includes('audio case') || name.includes('marker case')) return 'folio'
  if (name.includes('charging pad')) return 'charging-pad'
  if (name.includes('lamp') || name.includes('reading light') || name.includes('light bar') || name.includes('lantern')) return 'lamp'
  if (name.includes('towel')) return 'towel'
  if (name.includes('recovery ball')) return 'recovery'
  if (name.includes('strap')) return 'strap'
  if (name.includes('sketchbook') || name.includes('journal')) return 'book'
  if (name.includes('pencil') || name.includes('marker')) return 'writing'
  if (name.includes('tool roll')) return 'roll'
  return 'everyday'
}

function ObjectShape({ family, body, edge, accent, detail }: { family: string; body: string; edge: string; accent: string; detail: string }) {
  switch (family) {
    case 'mat': return <g><rect x="116" y="246" width="408" height="228" rx="28" fill={edge}/><rect x="124" y="232" width="392" height="230" rx="25" fill={body}/><path d="M152 265h330M152 283h330" stroke={accent} strokeWidth="4" opacity=".55"/><path d="M153 435h315" stroke={detail} strokeWidth="3" opacity=".5"/></g>
    case 'riser': return <g><rect x="164" y="176" width="312" height="166" rx="13" fill="#24312f"/><rect x="176" y="188" width="288" height="137" rx="7" fill="#e7ece6"/><path d="M310 342v37m20-37v37" stroke={edge} strokeWidth="12"/><path d="M124 388h392l-28 34H152z" fill={body}/><path d="M166 405h306" stroke={accent} strokeWidth="5" opacity=".8"/></g>
    case 'tray': return <g><path d="M128 270q0-26 28-26h336q28 0 28 26v148q0 26-28 26H156q-28 0-28-26z" fill={edge}/><rect x="151" y="270" width="346" height="140" rx="20" fill={body}/><rect x="173" y="290" width="302" height="100" rx="14" fill={detail} opacity=".42"/><path d="M184 306h278" stroke={accent} strokeWidth="4" opacity=".7"/></g>
    case 'stand': return <g><rect x="186" y="186" width="270" height="164" rx="15" fill="#26332f"/><rect x="199" y="199" width="244" height="138" rx="8" fill="#e8eee8"/><path d="M210 352 169 434h296l-43-82" fill={body}/><path d="M188 426h260" stroke={accent} strokeWidth="9" strokeLinecap="round"/><path d="m218 361 51 58m154-58-52 58" stroke={edge} strokeWidth="8" strokeLinecap="round"/></g>
    case 'cable': return <g><path d="M172 366c0-67 296-67 296 0s-296 67-296 0 296-67 296 0-296 67-296 0" fill="none" stroke={body} strokeWidth="25" strokeLinecap="round"/><path d="M174 366c0-67 296-67 296 0" fill="none" stroke={detail} strokeWidth="5" strokeLinecap="round" opacity=".9"/><rect x="252" y="292" width="132" height="42" rx="19" fill={edge}/><rect x="279" y="304" width="78" height="18" rx="9" fill={accent}/><path d="M464 359h70v25h-70m70-25h14v25h-14" stroke={edge} strokeWidth="9" strokeLinecap="round"/></g>
    case 'keyboard': return <g><rect x="112" y="258" width="416" height="190" rx="25" fill={edge}/>{[0,1,2].map(row=><g key={row}>{Array.from({length:row===2?10:12},(_,col)=><rect key={col} x={132+col*(row===2?36:32)} y={278+row*47} width={row===2?27:26} height="31" rx="6" fill={row===1&&col===5?accent:body} />)}</g>)}</g>
    case 'mouse': return <g><path d="M320 190c-93 0-150 68-150 166v50c0 73 58 111 150 111s150-38 150-111v-50c0-98-57-166-150-166z" fill={body}/><path d="M320 194v141" stroke={accent} strokeWidth="7"/><path d="M320 195c-47 0-75 31-75 83 0 27 33 42 75 42s75-15 75-42c0-52-28-83-75-83z" fill={edge}/><rect x="309" y="217" width="22" height="44" rx="11" fill={accent}/></g>
    case 'hub': return <g><rect x="148" y="274" width="344" height="142" rx="30" fill={body}/><rect x="169" y="296" width="302" height="94" rx="20" fill={edge}/>{[0,1,2,3].map(i=><rect key={i} x={202+i*62} y="326" width="35" height="17" rx="5" fill={accent}/>) }<circle cx="447" cy="365" r="8" fill="#d9e9d9"/></g>
    case 'headphones': case 'headphone-stand': return <g><path d="M184 344v-30c0-87 61-151 136-151s136 64 136 151v30" fill="none" stroke={edge} strokeWidth="38" strokeLinecap="round"/><rect x="154" y="324" width="88" height="146" rx="32" fill={body}/><rect x="398" y="324" width="88" height="146" rx="32" fill={body}/><path d="M172 349v94m296-94v94" stroke={accent} strokeWidth="7" opacity=".7"/>{family==='headphone-stand'&&<path d="M320 446v-92m-58 94h116" stroke={detail} strokeWidth="14" strokeLinecap="round"/>}</g>
    case 'earbuds': return <g><rect x="174" y="334" width="292" height="144" rx="64" fill={body}/><path d="M225 356q95-40 190 0" fill="none" stroke={accent} strokeWidth="7"/><path d="M249 290c-21 0-35 17-35 38v53h26v-49a9 9 0 0 1 18 0v49h26v-53c0-21-14-38-35-38zm142 0c-21 0-35 17-35 38v53h26v-49a9 9 0 0 1 18 0v49h26v-53c0-21-14-38-35-38z" fill={edge}/></g>
    case 'speaker': return <g><rect x="204" y="178" width="232" height="286" rx="34" fill={body}/><rect x="224" y="198" width="192" height="246" rx="22" fill={edge}/><circle cx="320" cy="292" r="55" fill={detail}/><circle cx="320" cy="292" r="29" fill={body}/><circle cx="320" cy="377" r="22" fill={accent}/></g>
    case 'backpack': return <g><path d="M230 244q0-86 90-86t90 86l43 44v155q0 38-38 38H225q-38 0-38-38V288z" fill={body}/><path d="M244 250q0-67 76-67t76 67" fill="none" stroke={accent} strokeWidth="18"/><rect x="224" y="319" width="192" height="103" rx="25" fill={edge}/><path d="M256 337v69m128-69v69" stroke={detail} strokeWidth="5" opacity=".75"/></g>
    case 'duffel': return <g><path d="M176 282h288l38 44v105q0 38-38 38H176q-38 0-38-38V326z" fill={body}/><path d="M226 282q0-71 95-71t95 71" fill="none" stroke={edge} strokeWidth="24"/><path d="M170 327h300" stroke={accent} strokeWidth="8"/><rect x="252" y="351" width="136" height="75" rx="17" fill={edge}/></g>
    case 'organizer': case 'box': return <g><path d="m162 286 158-92 158 92v166l-158 83-158-83z" fill={body}/><path d="m162 286 158 91 158-91-158-92z" fill={detail}/><path d="M320 377v158m-158-83 158 83 158-83" fill="none" stroke={edge} strokeWidth="8"/><path d="m231 267 89 51 89-51" fill="none" stroke={accent} strokeWidth="6"/></g>
    case 'wallet': return <g><path d="M155 244q0-24 28-24h267q29 0 29 29v190q0 27-29 27H183q-28 0-28-27z" fill={body}/><path d="M175 274h274v151H175z" fill={edge}/><path d="M195 292h148v112H195z" fill={body}/><rect x="350" y="318" width="92" height="60" rx="16" fill={detail}/><path d="M363 348h51" stroke={accent} strokeWidth="7" strokeLinecap="round"/></g>
    case 'bottle': return <g><path d="M279 184h82v52q0 15 20 33 39 39 39 96v116q0 35-35 35H255q-35 0-35-35V365q0-57 39-96 20-18 20-33z" fill={body}/><rect x="272" y="160" width="96" height="35" rx="10" fill={edge}/><path d="M246 358h148" stroke={accent} strokeWidth="8" opacity=".8"/><path d="M264 393v91" stroke={detail} strokeWidth="9" strokeLinecap="round"/></g>
    case 'pour-over': return <g><path d="M253 204h134l-21 98H274z" fill={body}/><path d="M264 305h112l-32 57h-48z" fill={edge}/><path d="M300 363h42v63h-42z" fill={detail}/><path d="M273 426h96q22 0 22 22v20H251v-20q0-22 22-22z" fill={body}/><path d="M285 243h70" stroke={accent} strokeWidth="7"/></g>
    case 'folio': return <g><rect x="171" y="204" width="298" height="258" rx="25" fill={edge}/><rect x="188" y="219" width="266" height="228" rx="17" fill={body}/><path d="M222 219v228" stroke={accent} strokeWidth="8"/><rect x="392" y="300" width="38" height="58" rx="12" fill={detail}/><path d="M242 252h164" stroke="#ffffff88" strokeWidth="5"/></g>
    case 'charging-pad': return <g><rect x="173" y="226" width="294" height="232" rx="55" fill={body}/><circle cx="320" cy="342" r="72" fill="none" stroke={edge} strokeWidth="13"/><circle cx="320" cy="342" r="44" fill="none" stroke={accent} strokeWidth="6"/><path d="M454 340h51q35 0 35 32v31" fill="none" stroke={detail} strokeWidth="13" strokeLinecap="round"/></g>
    case 'lamp': return <g><path d="M265 226 375 226l58 105H207z" fill={body}/><path d="M320 331v118m-94 0h188" stroke={edge} strokeWidth="18" strokeLinecap="round"/><path d="M244 333h152" stroke={accent} strokeWidth="8" opacity=".8"/><circle cx="320" cy="314" r="12" fill="#fff2cb"/></g>
    case 'towel': return <g><rect x="186" y="232" width="267" height="225" rx="24" fill={body}/><path d="M212 263h215M212 282h215M212 421h215" stroke={accent} strokeWidth="5" opacity=".72"/><path d="M391 232v225" stroke={edge} strokeWidth="11"/><path d="M207 255v18m0 128v20" stroke={detail} strokeWidth="7" strokeLinecap="round"/></g>
    case 'recovery': return <g><circle cx="240" cy="351" r="82" fill={body}/><circle cx="400" cy="351" r="82" fill={edge}/><circle cx="320" cy="247" r="65" fill={detail}/><path d="M182 345q58 48 115 0m44-97q-24 45-42 91m118 6q-58 47-115 0" fill="none" stroke={accent} strokeWidth="7" opacity=".75"/></g>
    case 'strap': return <g><path d="M214 430c10-180 208-180 212-17 2 98-155 81-144 2 8-59 69-72 100-39" fill="none" stroke={body} strokeWidth="27" strokeLinecap="round"/><path d="M214 430c10-180 208-180 212-17" fill="none" stroke={accent} strokeWidth="5" strokeDasharray="8 12"/><rect x="196" y="410" width="42" height="40" rx="8" fill={edge}/><rect x="389" y="397" width="49" height="38" rx="8" fill={edge}/></g>
    case 'book': return <g><rect x="188" y="183" width="270" height="314" rx="18" fill={edge}/><rect x="205" y="197" width="237" height="286" rx="12" fill={body}/><path d="M240 198v282" stroke={accent} strokeWidth="9"/><path d="M274 271h132m-132 36h132m-132 36h108" stroke="#ffffff99" strokeWidth="6" strokeLinecap="round"/><circle cx="359" cy="416" r="20" fill={detail}/></g>
    case 'writing': return <g>{[0,1,2,3].map(i=><g key={i} transform={`rotate(${(i-1.5)*7} 320 338)`}><rect x={220+i*36} y="203" width="24" height="276" rx="12" fill={i%2?body:detail}/><path d={`M${220+i*36} 203h24l-12-35z`} fill={edge}/><path d={`M${224+i*36} 243h16`} stroke={accent} strokeWidth="5"/></g>)}</g>
    case 'roll': return <g><rect x="177" y="256" width="285" height="193" rx="24" fill={body}/><path d="M177 297h285m-285 44h285m-285 44h285" stroke={edge} strokeWidth="7"/><path d="M211 247v208m218-208v208" stroke={accent} strokeWidth="8" opacity=".8"/><path d="m191 251 24-34m231 34-24-34" stroke={detail} strokeWidth="12" strokeLinecap="round"/></g>
    default: return <g><rect x="180" y="224" width="280" height="240" rx="34" fill={body}/><path d="M205 260h230m-230 22h230" stroke={edge} strokeWidth="8"/><path d="M220 419h200" stroke={accent} strokeWidth="8" strokeLinecap="round"/><circle cx="320" cy="345" r="44" fill={detail}/></g>
  }
}

/** SKU-specific concept artwork keeps seeded products visually distinct while no verified photo exists. */
export function ProductPlaceholder({ label, sku, compact = false }: Props) {
  const id = useId().replaceAll(':', '')
  const variant = Math.max(0, Number(sku.match(/(\d{2})$/)?.[1] ?? 1) - 1) % finishes.length
  const finish = finishes[variant]
  const family = productFamily(label)
  return <figure className={compact ? 'rc-placeholder rc-placeholder-compact product-placeholder' : 'rc-placeholder product-placeholder'} data-testid="product-placeholder" role="img" aria-label={`Illustrated concept artwork for ${label}`} data-artwork-family={family}>
    <svg className="product-artwork" viewBox="0 0 640 640" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-surface`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fffdf8"/><stop offset="1" stopColor={finish.light}/></linearGradient>
        <linearGradient id={`${id}-finish`} x1="0" y1="0" x2="1" y2="1"><stop stopColor={finish.body}/><stop offset="1" stopColor={finish.edge}/></linearGradient>
        <filter id={`${id}-shadow`} x="-30%" y="-30%" width="160%" height="180%"><feGaussianBlur stdDeviation="13"/></filter>
        <pattern id={`${id}-grain`} width="22" height="22" patternUnits="userSpaceOnUse"><path d="M0 5h22M0 16h22" stroke={finish.accent} strokeWidth="1.2" opacity=".15"/></pattern>
      </defs>
      <rect width="640" height="640" rx="24" fill={`url(#${id}-surface)`}/>
      <circle cx="528" cy="112" r="116" fill={finish.light} opacity=".75"/>
      <circle cx="92" cy="522" r="76" fill={finish.accent} opacity=".1"/>
      <ellipse cx="320" cy="516" rx="190" ry="24" fill="#142820" opacity=".16" filter={`url(#${id}-shadow)`}/>
      <g transform="translate(0 8)"><ObjectShape family={family} body={`url(#${id}-finish)`} edge={finish.edge} accent={finish.accent} detail={finish.light}/></g>
      <path d="M106 537h428" stroke={finish.accent} strokeWidth="3" strokeLinecap="round" opacity=".7"/>
      <path d="M106 547h120" stroke={finish.body} strokeWidth="2" strokeLinecap="round" opacity=".22"/>
    </svg>
    <figcaption><small>Illustrated concept · not product photography</small></figcaption>
  </figure>
}
