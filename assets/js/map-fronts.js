// Shared SVG finishes. The actual shop links, titles and photographs stay in HTML.
export const mapFinishes=`<svg aria-hidden="true" width="0" height="0" style="position:absolute"><defs>
  <linearGradient id="mf-light" x2=".93" y2=".32"><stop stop-color="#fff0be" stop-opacity=".42"/><stop offset=".6" stop-color="#fff5e6" stop-opacity=".04"/><stop offset="1" stop-color="#321828" stop-opacity=".3"/></linearGradient>
  <linearGradient id="mf-glass" x2=".22" y2="1"><stop stop-color="#acb6b2"/><stop offset=".45" stop-color="#515560"/><stop offset="1" stop-color="#1e2028"/></linearGradient>
  <linearGradient id="mf-lit" x2=".15" y2="1"><stop stop-color="#9c5734"/><stop offset=".48" stop-color="#ffe3a1"/><stop offset="1" stop-color="#ce7138"/></linearGradient>
  <linearGradient id="mf-depth" x2="0" y2="1"><stop stop-color="#241526" stop-opacity=".68"/><stop offset="1" stop-color="#40241c" stop-opacity="0"/></linearGradient>
  <linearGradient id="mf-pot"><stop stop-color="#653520"/><stop offset=".32" stop-color="#c8784f"/><stop offset="1" stop-color="#663222"/></linearGradient>
  <pattern id="mf-brick" width="32" height="14" patternUnits="userSpaceOnUse"><path d="M0 0H32M0 7H32M8 0V7M24 7V14" stroke="#442226" stroke-opacity=".21" fill="none"/><path d="M0 1H32M0 8H32" stroke="#fff6d8" stroke-opacity=".28"/></pattern>
  <pattern id="mf-tiles" width="12" height="7" patternUnits="userSpaceOnUse"><path fill="#784738" d="M0 0H12V7H0Z"/><path stroke="#462525" d="M0 6H12M10 0V6"/><path stroke="#bc8061" d="M2 0V6"/></pattern>
  <g id="mf-plant">
    <ellipse cx="0" cy="1" rx="17" ry="3" fill="#281520" opacity=".34"/>
    <path d="M-10-17H10L7 0H-7Z" fill="url(#mf-pot)"/><path d="M-12-20H12V-15H-12Z" fill="url(#mf-pot)"/>
    <path fill="#263c2e" d="M0-18Q-16-19-16-35Q-5-31-3-24Q-10-40 2-48Q9-35 3-26Q10-36 16-34Q16-21 0-18"/>
    <path fill="#627044" d="M0-17Q-9-33-5-41Q4-32 0-17M0-17Q0-30 11-39Q12-29 0-17M0-18Q-9-28-17-26Q-10-16 0-18"/>
    <path fill="#869357" d="M2-17Q7-25 16-26Q11-17 2-17M-3-19Q-12-22-12-30Q-4-26-3-19"/>
  </g>
</defs></svg>`;

export function facade(index){
  const roof=index%3;
  const top=roof===1?33:42;
  const windows=[44,105,166].map((x,i)=>`
    <g transform="translate(${x} 53)">
      <path d="M-18 36V1Q0 -13 18 1V36Z" fill="#422b2a" stroke="#efdab3" stroke-width="3"/>
      <path d="M-14 33V4Q0-6 14 4V33Z" fill="url(#mf-glass)"/>
      <rect class="map-pane" x="-14" y="5" width="28" height="28" fill="url(#mf-lit)" opacity="${(i+index)%3===1?.84:.15}"/>
      <path d="M-14 5H8L-14 27Z" fill="#ffffff24"/>
      <path stroke="#422f2b" stroke-width="2" d="M0 0V34M-15 12H15"/>
      <path fill="var(--trim)" d="M-26 1H-19V36H-26ZM19 1H26V36H19Z"/>
      <path d="M-22 37H22V41H-22Z" fill="#ebd6b2"/><path d="M-22 41H22L29 48H-15Z" fill="#26152844"/>
    </g>`).join('');
  const awning=Array.from({length:10},(_,j)=>`
    <path fill="${j%2?'var(--trim)':'#ead7b1'}" d="M${15+j*18} 125h18l${j-4} 23v5q-9.5 7-19 0v-5Z"/>`).join('');
  return `<svg class="map-front" viewBox="0 0 216 268" aria-hidden="true">
    <path d="M4 246H205L232 263H38Z" fill="#27141655"/>
    <g class="drawn-front">
    <path d="M6 ${top}H202L214 ${top+10}V246H6Z" fill="var(--wall)"/>
    <path d="M202 ${top}L214 ${top+10}V246H202Z" fill="#24162477"/>
    ${roof===0?'<path fill="url(#mf-tiles)" d="M0 42L30 9H179L211 42Z"/>':roof===1?'<path fill="var(--wall)" d="M8 34V20H56V9H153V20H201V34Z"/><path d="M6 19H56V8H153V19H203" stroke="#655046" stroke-width="5" fill="none"/>':'<path fill="var(--wall)" d="M4 44V31H48Q105-18 162 31H205V44Z"/><path d="M3 30H48Q105-18 162 30H206" stroke="#794e3c" stroke-width="5" fill="none"/>'}
    <path fill="url(#mf-brick)" opacity="${roof===1?.32:.78}" d="M6 ${top}H202V246H6Z"/>
    <path fill="url(#mf-light)" d="M6 ${top}H202V246H6Z"/>
    <path stroke="#5c4237" stroke-width="6" d="M1 ${top}H207M3 101H205"/>
    <path stroke="#f1d4af" stroke-width="2" d="M1 ${top-2}H207M3 99H205"/>
    <path fill="url(#mf-depth)" d="M6 ${top+3}H202V${top+15}H6Z"/>
    ${windows}
    <path fill="var(--trim)" d="M9 103H200V246H9Z"/>
    <path fill="#241d21" d="M17 141H128V235H17ZM135 143H194V246H135Z"/>
    <path fill="#d8b58b" d="M20 149H125V231H20Z"/>
    </g>
    <image class="baked-front" width="216" height="268" href="/assets/materials/quarter/facade-${roof}.webp"/>
    <g class="window-glow">${[47,108,169].map(x=>`<rect x="${x-15}" y="48" width="30" height="39" fill="url(#mf-lit)" opacity=".6"/>`).join('')}</g>
    <path fill="url(#mf-lit)" d="M138 152H190V243H138Z"/>
    <path fill="#402a27" d="M138 215H190V243H138Z"/>
    <path stroke="#594034" stroke-width="3" d="M138 176H190M138 190H190M138 204H190"/>
    <g class="shop-door">
      <path fill="#563328" stroke="#bf986c" d="M138 149H190V243H138Z"/>
      <path fill="url(#mf-glass)" d="M143 155H185V214H143Z"/>
      <path d="M143 155H182L143 194Z" fill="#fff3d226"/>
      <path stroke="#432820" stroke-width="2" d="M164 155V215M143 175H185M143 195H185"/>
      <path fill="none" stroke="#9c714d" d="M144 220H184V237H144Z"/>
      <path stroke="#e6bd78" stroke-width="3" d="M145 201V213"/>
    </g>
    <path d="M9 148H200V187L19 175Z" fill="url(#mf-depth)"/>
    <g class="district-canopy">${awning}<path fill="url(#mf-depth)" opacity=".62" d="M15 125H195L200 148H10Z"/><path stroke="#4a273a66" d="M10 148H200"/></g>
    <path fill="#dcc2a1" d="M14 231H131V236H14ZM131 243H198V249H131Z"/>
    <path fill="#835a45" d="M131 249H198V252H131Z"/>
    <use href="#mf-plant" x="15" y="249"/>
  </svg><img alt="" loading="lazy" draggable="false"><span></span>`;
}
