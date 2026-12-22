const wheel = (x, y, r) => `<g transform="translate(${x} ${y})"><g class="spin"><circle r="${r}" fill="#2a1836"/><circle r="${r * 0.62}" fill="#f6e7c4"/><path d="M0 ${-r * 0.6}V${r * 0.6}M${-r * 0.6} 0H${r * 0.6}M${-r * 0.42} ${-r * 0.42}L${r * 0.42} ${r * 0.42}M${r * 0.42} ${-r * 0.42}L${-r * 0.42} ${r * 0.42}" stroke="#2a1836" stroke-width="12"/><circle r="${r * 0.2}" fill="#2a1836"/></g></g>`

const frame = (name, art) => `<svg class="${name}" viewBox="0 0 1254 1254" stroke-linejoin="round" stroke-linecap="round">${art}</svg>`

export const PROPS = [
  frame('bike', `
    ${wheel(215, 1085, 125)}${wheel(1070, 1085, 125)}
    <path d="M215 1085L330 850M1070 1085L850 1010" stroke="#c9cdd8" stroke-width="30"/>
    <path d="M905 1110H1215" stroke="#c9cdd8" stroke-width="44"/><path d="M1215 1110h20" stroke="#2a1836" stroke-width="30"/>
    <path d="M330 900C430 860 520 930 640 930L1010 905C1090 900 1120 950 1080 985L930 1010L880 1120H470L400 1010Z" fill="#e23d3d" stroke="#2a1836" stroke-width="16"/>
    <path d="M430 935C500 925 560 975 640 975H820" stroke="#ffd98a" stroke-width="20" fill="none"/>
    <circle cx="665" cy="1075" r="48" fill="#c9cdd8" stroke="#2a1836" stroke-width="14"/>
    <path d="M330 850L455 800" stroke="#2a1836" stroke-width="34"/>
    <circle cx="288" cy="885" r="50" fill="#fff3bf" stroke="#2a1836" stroke-width="16"/>`),
  frame('car', `
    <path d="M330 925L255 735" stroke="#2a1836" stroke-width="26"/><path d="M345 905L282 750L430 905Z" fill="#cfeaf5" fill-opacity=".75"/>
    <path d="M75 1080C75 975 190 940 330 925H1010C1130 925 1200 985 1200 1080V1150C1200 1190 1180 1210 1140 1210H130C95 1210 75 1190 75 1150Z" fill="#2f9bd8" stroke="#2a1836" stroke-width="18"/>
    <path d="M85 1090H1190" stroke="#fff6dc" stroke-width="26"/>
    <path d="M700 960V1175" stroke="#2a1836" stroke-width="8"/><path d="M745 1035H810" stroke="#2a1836" stroke-width="16"/>
    <circle cx="125" cy="1035" r="40" fill="#fff3bf" stroke="#2a1836" stroke-width="14"/>
    <path d="M1170 1010V1060" stroke="#e23d3d" stroke-width="30"/>
    <path d="M60 1180H200M1090 1180H1215" stroke="#c9cdd8" stroke-width="34"/>
    ${wheel(330, 1195, 100)}${wheel(955, 1195, 100)}`),
  frame('plane', `
    <path d="M1080 980L1240 690C1290 690 1310 720 1300 760L1260 1040Z" fill="#e23d3d" stroke="#2a1836" stroke-width="18"/>
    <path d="M110 1050C120 930 260 905 420 905H930C1100 905 1230 960 1290 1010C1240 1110 1050 1225 760 1225H400C230 1225 100 1170 110 1050Z" fill="#ffc93f" stroke="#2a1836" stroke-width="18"/>
    <path d="M330 912C330 1060 330 1140 345 1220" stroke="#e23d3d" stroke-width="40" fill="none"/>
    <path d="M430 1060C560 1030 800 1040 930 1075C980 1090 960 1140 900 1140H470C400 1140 380 1075 430 1060Z" fill="#e23d3d" stroke="#2a1836" stroke-width="18"/>
    <path d="M390 905L330 790L500 900" fill="#cfeaf5" fill-opacity=".8" stroke="#2a1836" stroke-width="14"/>
    <g transform="translate(92 1055)"><ellipse class="prop" rx="26" ry="235" fill="#8a5a34" stroke="#2a1836" stroke-width="12"/></g>
    <circle cx="96" cy="1055" r="42" fill="#c9cdd8" stroke="#2a1836" stroke-width="14"/>
    <path d="M480 1225L440 1290M640 1225L680 1290" stroke="#2a1836" stroke-width="18"/>`),
].join('')

export const BAZOOKA = `<svg viewBox="-520 -220 1040 440" stroke-linejoin="round" stroke="#2a1836" stroke-width="16">
  <path d="M60 50L95 175H165L140 50Z" fill="#8a5a34"/><path d="M-150 50L-130 150H-70L-80 50Z" fill="#8a5a34"/>
  <rect x="-410" y="-68" width="760" height="136" rx="26" fill="#5b8f34"/>
  <path d="M-410 -100L-470 -118V118L-410 100Z" fill="#ffc93f"/><path d="M350 -78L410 -112V112L350 78Z" fill="#ffc93f"/>
  <path d="M-300 -68V68M-245 -68V68M230 -68V68" stroke="#ffc93f" stroke-width="26"/><path d="M-160 -34H150" stroke="#86bb52" stroke-width="22" stroke-linecap="round"/>
  <rect x="-60" y="-138" width="150" height="50" rx="20" fill="#c9cdd8"/><path d="M-20 -88V-68M50 -88V-68"/></svg>`

export const ROCKET = `<svg viewBox="-80 -60 200 120" stroke="#2a1836" stroke-width="7" stroke-linejoin="round">
  <path d="M35 0L112 -44L92 -8L118 0L92 8L112 44Z" fill="#5b8f34"/><ellipse rx="62" ry="42" fill="#ffc93f"/>
  <path d="M-38 -30L20 38M-8 -41L48 24M-48 14L-4 -40M-24 38L36 -32" stroke="#e08a1e" stroke-width="5"/></svg>`
