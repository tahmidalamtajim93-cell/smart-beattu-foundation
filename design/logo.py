"""Redraws the foundation logo as crisp vector art and renders the PNG files in public/."""
import os, math
from playwright.sync_api import sync_playwright
OUT = os.path.join(os.path.dirname(__file__), '..', 'public')
G, G2, B, B2, Y = '#15803d', '#22a52a', '#0b3d91', '#1256c4', '#f5a800'
def star(cx, cy, R, r):
    return ' '.join(f'{cx + (R if i % 2 == 0 else r) * math.sin(i*math.pi/5):.1f},{cy - (R if i % 2 == 0 else r) * math.cos(i*math.pi/5):.1f}' for i in range(10))
EMBLEM = f'''
<path d="M287 420 C300 200 520 46 768 46 C1016 46 1236 200 1251 420 C1205 225 1000 74 768 74 C536 74 333 225 287 420Z" fill="{G2}"/>
<path d="M375 315 L411 314 L378 410 C520 385 660 395 769 455 C878 395 1018 385 1160 410 L1127 314 L1163 315 L1243 459 C1060 425 880 420 770 492 C660 420 480 420 303 445Z" fill="{B}"/>
<path d="M437 281 C560 285 670 340 740 443 C640 380 530 370 403 381Z" fill="{G2}"/>
<path d="M1101 281 C978 285 868 340 798 443 C898 380 1008 370 1135 381Z" fill="{G2}"/>
<path d="M445 322 C560 318 650 355 712 410 C630 360 540 335 445 322Z M1093 322 C978 318 888 355 826 410 C908 360 998 335 1093 322Z" fill="#fff"/>
<path d="M642 273 C712 300 750 345 768 372 C786 345 824 300 896 273 C840 335 815 390 799 440 C792 458 780 466 768 478 C756 466 744 458 737 440 C721 390 696 335 642 273Z" fill="{B2}"/>
<circle cx="768" cy="326" r="21" fill="{B2}"/>
<polygon points="{star(768, 276, 30, 13)}" fill="{Y}"/>
<path d="M502 166 L768 89 L1034 166 L914 208 C830 184 706 184 624 208Z" fill="{B}"/>
<path d="M625 194 C710 166 826 166 913 194 L913 264 C830 240 706 240 623 264Z" fill="{B}"/>
<path d="M986 178 L990 178 L990 224 C998 227 998 237 991 240 L1001 290 Q985 296 969 290 L980 240 C972 237 972 227 986 224Z" fill="{B}"/>
'''
FONT = "FreeSans, 'Noto Sans Bengali', sans-serif"
FULL = f'''<svg xmlns="http://www.w3.org/2000/svg" width="1536" height="1130" viewBox="0 0 1536 1130" font-family="{FONT}" font-weight="bold" text-anchor="middle">
<rect width="1536" height="1130" fill="#fff"/>{EMBLEM}
<text x="768" y="640" font-size="146"><tspan fill="{G}">বৃত্তি ও </tspan><tspan fill="{B}">ফাউন্ডেশন</tspan></text>
<rect x="301" y="685" width="934" height="102" rx="51" fill="{B}"/>
<text x="768" y="761" font-size="74" fill="#fff" font-family="Liberation Sans, sans-serif">Britti O Foundation</text>
<path d="M70 736 H285 M1251 736 H1466" stroke="{G2}" stroke-width="10"/>
<text x="768" y="873" font-size="68" fill="{B}">শিক্ষা • সুযোগ • সাফল্য</text>
<path d="M470 940 C620 880 760 975 1043 906 C850 1010 640 905 470 940Z" fill="{G2}"/>
<text x="768" y="1066" font-size="80" fill="{B}" font-family="Liberation Sans, sans-serif">2026</text>
<path d="M545 1038 H650 M886 1038 H991" stroke="{Y}" stroke-width="10" stroke-linecap="round"/>
</svg>'''
def emblem(box, w, h, bg):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="{box}">{bg}{EMBLEM}</svg>'
with sync_playwright() as p:
    br = p.chromium.launch()
    for name, svg, w, h in [('logo.png', FULL, 1536, 1130),
                            ('emblem.png', emblem('270 30 996 480', 249, 120, ''), 249, 120),
                            ('favicon.png', emblem('269 -231 1000 1000', 128, 128, ''), 128, 128)]:
        pg = br.new_page(viewport={'width': w, 'height': h})
        pg.set_content(f'<style>body{{margin:0}}svg{{display:block}}</style>{svg}'); pg.evaluate('document.fonts.ready')
        pg.screenshot(path=os.path.join(OUT, name), omit_background=name != 'logo.png'); pg.close()
    br.close()
