const wheel = (x, y, r) => `<g transform="translate(${x} ${y})"><g class="spin"><circle r="${r}" fill="#2a1836"/><circle r="${r * 0.62}" fill="#f6e7c4"/><path d="M0 ${-r * 0.6}V${r * 0.6}M${-r * 0.6} 0H${r * 0.6}M${-r * 0.42} ${-r * 0.42}L${r * 0.42} ${r * 0.42}M${r * 0.42} ${-r * 0.42}L${-r * 0.42} ${r * 0.42}" stroke="#2a1836" stroke-width="12"/><circle r="${r * 0.2}" fill="#2a1836"/></g></g>`

const frame = (name, art) => `<svg class="${name}" viewBox="0 0 1254 1254" stroke-linejoin="round" stroke-linecap="round">${art}</svg>`

const bike = paint => `
    ${wheel(215, 1085, 125)}${wheel(1070, 1085, 125)}
    <path d="M215 1085L330 850M1070 1085L850 1010" stroke="#c9cdd8" stroke-width="30"/>
    <path d="M905 1110H1215" stroke="#c9cdd8" stroke-width="44"/><path d="M1215 1110h20" stroke="#2a1836" stroke-width="30"/>
    <path d="M330 900C430 860 520 930 640 930L1010 905C1090 900 1120 950 1080 985L930 1010L880 1120H470L400 1010Z" fill="${paint}" stroke="#2a1836" stroke-width="16"/>
    <path d="M430 935C500 925 560 975 640 975H820" stroke="#ffd98a" stroke-width="20" fill="none"/>
    <circle cx="665" cy="1075" r="48" fill="#c9cdd8" stroke="#2a1836" stroke-width="14"/>
    <path d="M330 850L455 800" stroke="#2a1836" stroke-width="34"/>
    <circle cx="288" cy="885" r="50" fill="#fff3bf" stroke="#2a1836" stroke-width="16"/>`

const car = paint => `
    <path d="M330 925L255 735" stroke="#2a1836" stroke-width="26"/><path d="M345 905L282 750L430 905Z" fill="#cfeaf5" fill-opacity=".75"/>
    <path d="M75 1080C75 975 190 940 330 925H1010C1130 925 1200 985 1200 1080V1150C1200 1190 1180 1210 1140 1210H130C95 1210 75 1190 75 1150Z" fill="${paint}" stroke="#2a1836" stroke-width="18"/>
    <path d="M85 1090H1190" stroke="#fff6dc" stroke-width="26"/>
    <path d="M700 960V1175" stroke="#2a1836" stroke-width="8"/><path d="M745 1035H810" stroke="#2a1836" stroke-width="16"/>
    <circle cx="125" cy="1035" r="40" fill="#fff3bf" stroke="#2a1836" stroke-width="14"/>
    <path d="M1170 1010V1060" stroke="#e23d3d" stroke-width="30"/>
    <path d="M60 1180H200M1090 1180H1215" stroke="#c9cdd8" stroke-width="34"/>
    ${wheel(330, 1195, 100)}${wheel(955, 1195, 100)}`

const plane = paint => `
    <path d="M1080 980L1240 690C1290 690 1310 720 1300 760L1260 1040Z" fill="#e23d3d" stroke="#2a1836" stroke-width="18"/>
    <path d="M110 1050C120 930 260 905 420 905H930C1100 905 1230 960 1290 1010C1240 1110 1050 1225 760 1225H400C230 1225 100 1170 110 1050Z" fill="${paint}" stroke="#2a1836" stroke-width="18"/>
    <path d="M330 912C330 1060 330 1140 345 1220" stroke="#e23d3d" stroke-width="40" fill="none"/>
    <path d="M430 1060C560 1030 800 1040 930 1075C980 1090 960 1140 900 1140H470C400 1140 380 1075 430 1060Z" fill="#e23d3d" stroke="#2a1836" stroke-width="18"/>
    <path d="M390 905L330 790L500 900" fill="#cfeaf5" fill-opacity=".8" stroke="#2a1836" stroke-width="14"/>
    <g transform="translate(92 1055)"><ellipse class="prop" rx="26" ry="235" fill="#8a5a34" stroke="#2a1836" stroke-width="12"/></g>
    <circle cx="96" cy="1055" r="42" fill="#c9cdd8" stroke="#2a1836" stroke-width="14"/>
    <path d="M480 1225L440 1290M640 1225L680 1290" stroke="#2a1836" stroke-width="18"/>`

const leg = (x, y, kind, near) => `<g transform="translate(${x} ${y})"><g class="${kind}"><path d="M0 0L-6 74L10 142" stroke="${near ? '#a9683a' : '#7f4a26'}" stroke-width="30" fill="none"/><path d="M10 140V160" stroke="#2a1836" stroke-width="32"/></g></g>`

const DEER = `
  ${leg(-92, 40, 'fore far', false)}${leg(104, 40, 'hind far', false)}
  <path d="M140 -34Q196 -66 190 -14Q176 10 144 8Z" fill="#f4e4c8" stroke="#2a1836" stroke-width="10"/>
  <path d="M-168 -118C-150 -60 -160 40 -70 66C10 88 120 80 148 30C166 -20 120 -62 40 -58C-30 -54 -60 -60 -84 -132Z" fill="#a9683a" stroke="#2a1836" stroke-width="13"/>
  <path d="M-128 20C-110 58 -40 74 40 66" stroke="#f4e4c8" stroke-width="22" fill="none"/>
  <path d="M-20 -56C-24 -10 -20 40 -8 74L74 70C84 30 82 -20 70 -56Z" fill="#c22b34" stroke="#2a1836" stroke-width="10"/><path d="M-20 -36H74M-12 54H78" stroke="#ffd45c" stroke-width="10"/>
  ${leg(-60, 52, 'fore', true)}${leg(126, 40, 'hind', true)}
  <path d="M-150 -198C-190 -250 -178 -300 -196 -336M-176 -262L-226 -286M-184 -292L-150 -326M-112 -198C-96 -250 -72 -270 -66 -322M-92 -254L-44 -266M-76 -284L-104 -318" stroke="#5e3a20" stroke-width="17" fill="none"/>
  <path d="M-84 -176L-28 -214Q-34 -160 -78 -150Z" fill="#a9683a" stroke="#2a1836" stroke-width="11"/>
  <path d="M-80 -168C-84 -214 -150 -222 -184 -194C-214 -186 -262 -168 -264 -138C-262 -106 -206 -104 -160 -104C-110 -102 -78 -126 -80 -168Z" fill="#b5743f" stroke="#2a1836" stroke-width="13"/>
  <path d="M-214 -172C-246 -162 -258 -150 -256 -134C-250 -114 -214 -114 -196 -118Z" fill="#f4e4c8"/>
  <ellipse cx="-256" cy="-152" rx="19" ry="15" fill="#2a1836"/><circle cx="-160" cy="-164" r="15" fill="#2a1836"/><circle cx="-165" cy="-170" r="5" fill="#fff"/>
  <ellipse cx="-128" cy="-138" rx="19" ry="11" fill="#e88f86"/>
  <path d="M-168 -92Q-128 -66 -84 -92" stroke="#1f7a45" stroke-width="24" fill="none"/><circle cx="-130" cy="-64" r="17" fill="#ffd45c" stroke="#2a1836" stroke-width="8"/>`

const team = `
  <path d="M130 985Q-60 950 -250 900Q-520 910 -770 850" stroke="#ffd45c" stroke-width="11" fill="none"/>
  <g transform="translate(-800 890)"><g class="deer">${DEER}</g></g><g transform="translate(-280 930)"><g class="deer late">${DEER}</g></g>`

const present = (x, y, size, paper, ribbon) => `<g transform="translate(${x} ${y})" stroke="#2a1836" stroke-width="11"><rect x="${-size / 2}" y="${-size}" width="${size}" height="${size}" rx="8" fill="${paper}"/><path d="M0 0V${-size}M${-size / 2} ${-size * 0.55}H${size / 2}" stroke="${ribbon}" stroke-width="${size * 0.16}"/><path d="M0 ${-size}Q${-size * 0.45} ${-size * 1.5} ${-size * 0.4} ${-size * 1.05}ZM0 ${-size}Q${size * 0.45} ${-size * 1.5} ${size * 0.4} ${-size * 1.05}Z" fill="${ribbon}"/></g>`

const lights = path => `<path d="${path}" stroke="#1d5b36" stroke-width="9" fill="none"/>${['#ffd45c', '#ff5b5b', '#6fd3ff'].map((color, i) => `<path class="lamp" style="animation-delay:${i * -0.3}s" d="${path}" stroke="${color}" stroke-width="30" stroke-dasharray="0 ${3 * 44}" stroke-dashoffset="${-i * 44}" fill="none"/>`).join('')}`

const wreath = (x, y) => `<g transform="translate(${x} ${y})"><circle r="42" fill="none" stroke="#2a1836" stroke-width="42"/><circle r="42" fill="none" stroke="#2f8f4e" stroke-width="28"/><g fill="#e23d3d"><circle cy="-42" r="9"/><circle cx="38" cy="16" r="9"/><circle cx="-38" cy="16" r="9"/></g><path d="M0 40L-34 72V24ZM0 40L34 72V24Z" fill="#e23d3d" stroke="#2a1836" stroke-width="8"/></g>`

const snow = path => `<path d="${path}" stroke="#2a1836" stroke-width="46" fill="none"/><path d="${path}" stroke="#fff" stroke-width="28" fill="none"/>`

const bat = (x, y, size, late) => `<g transform="translate(${x} ${y}) scale(${size})"><g class="bat-body${late ? ' late' : ''}" stroke="#ff4d5e" stroke-width="8">
  <path class="wing" d="M-14 -4C-60 -70 -120 -76 -170 -40C-140 -36 -134 -16 -136 10C-110 -6 -92 0 -84 26C-64 6 -40 8 -14 30Z" fill="#4b2a63"/><path class="wing right" d="M14 -4C60 -70 120 -76 170 -40C140 -36 134 -16 136 10C110 -6 92 0 84 26C64 6 40 8 14 30Z" fill="#4b2a63"/>
  <path d="M-30 -20L-26 -58L-8 -38H8L26 -58L30 -20C34 26 16 44 0 52C-16 44 -34 26 -30 -20Z" fill="#5f3a7a"/><g fill="#ff5b5b" stroke="none"><circle cx="-11" cy="-10" r="6"/><circle cx="11" cy="-10" r="6"/></g><path d="M-9 8L-5 18L-1 8M1 8L5 18L9 8" fill="#fff" stroke="none"/></g></g>`

export const PROPS = [
  frame('bike', bike('#e23d3d')),
  frame('car', car('#2f9bd8')),
  frame('plane', plane('#ffc93f')),
  frame('snowbike', `${team}${present(1010, 905, 150, '#c22b34', '#ffd45c')}${bike('#1f7a45')}${lights('M390 965Q560 1050 720 960T1010 960')}${snow('M860 915Q960 900 1060 912')}${wreath(288, 885)}`),
  frame('snowcar', `${team}${present(930, 930, 170, '#1f7a45', '#ff5b5b')}${present(1080, 935, 120, '#ffd45c', '#c22b34')}${car('#c22b34')}${lights('M130 960Q330 1080 520 985T900 985T1180 1000')}${snow('M90 1150Q400 1172 700 1150T1180 1150')}${wreath(125, 1050)}`),
  frame('snowplane', `${team}${present(1010, 915, 140, '#c22b34', '#ffd45c')}${plane('#1f7a45')}${lights('M340 950Q520 1050 700 960T1060 965')}${snow('M430 1066Q660 1034 910 1080')}${snow('M1240 705L1290 730')}`),
  frame('sleigh', `${team}
    <path d="M880 890C850 700 930 610 1050 620C1170 630 1210 760 1170 900Z" fill="#a86b3c" stroke="#2a1836" stroke-width="16"/><path d="M930 690Q1040 740 1150 690" stroke="#ffd45c" stroke-width="20" fill="none"/>
    ${present(960, 700, 120, '#1f7a45', '#ff5b5b')}${present(1090, 670, 130, '#6fb7e8', '#fff')}
    <path d="M80 1175Q-10 1175 0 1110M60 1180H1130Q1200 1180 1230 1120" stroke="#2a1836" stroke-width="44" fill="none"/><path d="M80 1175Q-10 1175 0 1110M60 1180H1130Q1200 1180 1230 1120" stroke="#ffd45c" stroke-width="24" fill="none"/>
    <path d="M330 1100V1170M900 1100V1170" stroke="#2a1836" stroke-width="40"/><path d="M330 1100V1170M900 1100V1170" stroke="#ffd45c" stroke-width="20"/>
    <path d="M130 860C60 800 100 730 170 760C230 790 250 900 380 915H820C930 910 960 800 1090 790C1200 790 1240 850 1200 960C1170 1060 1080 1120 960 1120H330C190 1110 130 1000 130 860Z" fill="#c22b34" stroke="#2a1836" stroke-width="18"/>
    <path d="M176 880C196 990 250 1062 350 1070H950C1050 1066 1120 1020 1150 940" stroke="#ffd45c" stroke-width="18" fill="none"/>
    <g fill="#ffd45c"><path d="M640 950L656 984L692 988L664 1012L672 1048L640 1030L608 1048L616 1012L588 988L624 984Z"/></g>
    ${lights('M390 962Q500 1010 580 962M700 962Q790 1010 880 950')}${snow('M390 912Q600 926 815 910')}${wreath(1080, 930)}`),
  frame('bats', `${bat(130, 560, 1.15)}${bat(1190, 540, 1.15, true)}${bat(330, 60, 0.9, true)}${bat(980, 40, 0.9)}${bat(660, -90, 1)}${bat(60, 1010, 0.75, true)}${bat(1280, 1000, 0.75)}
    <path d="M150 620L250 760M1170 600L1060 750" stroke="#c9cdd8" stroke-width="8" stroke-dasharray="16 12"/>`),
].join('')

export const RUNAWAYS = `<svg viewBox="-1100 -400 1100 800" stroke-linejoin="round" stroke-linecap="round"><g transform="translate(-800 60)"><g class="deer">${DEER}</g></g><g transform="translate(-280 100)"><g class="deer late">${DEER}</g></g></svg>`

export const BAZOOKA = `<svg viewBox="-520 -220 1040 440" stroke-linejoin="round" stroke="#2a1836" stroke-width="16">
  <path d="M60 50L95 175H165L140 50Z" fill="#8a5a34"/><path d="M-150 50L-130 150H-70L-80 50Z" fill="#8a5a34"/>
  <rect x="-410" y="-68" width="760" height="136" rx="26" fill="#5b8f34"/>
  <path d="M-410 -100L-470 -118V118L-410 100Z" fill="#ffc93f"/><path d="M350 -78L410 -112V112L350 78Z" fill="#ffc93f"/>
  <path d="M-300 -68V68M-245 -68V68M230 -68V68" stroke="#ffc93f" stroke-width="26"/><path d="M-160 -34H150" stroke="#86bb52" stroke-width="22" stroke-linecap="round"/>
  <rect x="-60" y="-138" width="150" height="50" rx="20" fill="#c9cdd8"/><path d="M-20 -88V-68M50 -88V-68"/></svg>`

export const ROCKET = `<svg viewBox="-80 -60 200 120" stroke="#2a1836" stroke-width="7" stroke-linejoin="round">
  <path d="M35 0L112 -44L92 -8L118 0L92 8L112 44Z" fill="#5b8f34"/><ellipse rx="62" ry="42" fill="#ffc93f"/>
  <path d="M-38 -30L20 38M-8 -41L48 24M-48 14L-4 -40M-24 38L36 -32" stroke="#e08a1e" stroke-width="5"/></svg>`
