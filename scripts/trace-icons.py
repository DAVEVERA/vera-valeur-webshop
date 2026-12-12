# -*- coding: utf-8 -*-
"""
Vectoriseert de gebruikte iconen uit de bron-bibliotheek `public/icons/<categorie>/`
naar `public/icons/ui/<naam>.svg`, genormaliseerd op een 24x24 grid.

Gebruik:   pip install potracer opencv-python numpy
           python scripts/trace-icons.py

De bron-PNG's staan niet in git (zie .gitignore); alleen de uitvoer in
`public/icons/ui/` gaat mee. Wil je een icoon vervangen, pas dan MAPPING aan
en draai het script opnieuw.

Waarom tracen en niet de PNG tonen: de uitvoer wordt als CSS-masker gebruikt
(zie .vv-icon in globals.css), zodat het icoon `currentColor` volgt en dus in
de donkere modus meekleurt. Vector blijft bovendien scherp op elk scherm.
"""

# sleutel in Icon.tsx -> bronbestand in public/icons
MAPPING = {
 'search':   'interface-en-bediening/zoeken-met-vergrootglas',
 'account':  'account-en-klantenservice/gebruikersprofiel',
 'heart':    'symbolen-en-status/gelaagd-hart',
 'bag':      'bestellen-en-bezorgen/papieren-winkeltas',
 'menu':     'interface-en-bediening/menu-met-bloem',
 'close':    'interface-en-bediening/sluiten-kruis-met-bloemen',
 'next':     'navigatie/pijl-rechts-met-blaadje',
 'prev':     'navigatie/pijl-links-met-blaadjes',
 'chevron':  'navigatie/chevron-omlaag-met-bloem',
 'continue': 'navigatie/chevron-rechts-met-bloem',
 'filter':   'interface-en-bediening/filtertrechter-met-bloem',
 'check':    'symbolen-en-status/botanisch-vinkje-bevestiging',
 'truck':    'bestellen-en-bezorgen/cadeau-bezorgwagen',
 'return':   'navigatie/ongedaan-maken-met-bloem',
 'calendar': 'tijd-en-planning/maandkalender-met-bloem',
 'pin':      'bestellen-en-bezorgen/bloemenwinkel-locatiemarkering',
 'phone':    'communicatie/telefoonhoorn-met-bloem',
 'mail':     'communicatie/bloemenbrief-in-envelop',
 'lock':     'beveiliging-en-privacy/hangslot-met-blaadjes',
 'gift':     'cadeaus-en-gelegenheden/ingepakt-cadeau-met-strik',
 'leaf':     'bloemen-en-botanie/botanische-bladertak',
 'info':     'symbolen-en-status/informatie-met-bloem',
 'zoom':     'interface-en-bediening/inzoomen-met-bloem',
 'share':    'navigatie/delen-met-bloem',
 'video':    'media-en-content/afspelen-knop-met-bloem',
 'globe':    'apparaten-en-technologie/wereldbol-met-bloem',
 'instagram':'social-media/instagram-socialmedia',
 'trash':    'interface-en-bediening/prullenbak-met-bloem',
 'grid':     'interface-en-bediening/rasterweergave-met-bloem',
 'eye':      'media-en-content/oog-bekijken-met-bloem',
 'moon':     'weer-en-seizoenen/maansikkel-met-bloemen',
}

import sys, numpy as np, cv2, potrace

BOX, INK_BOX, UPSCALE = 24.0, 20.0, 8
SIGMA, TOL = 0.18, 2.0

def ink_mask(path, cutoff=0.5):
    """Continue inkt-dekking (alfa x donkerte) opschalen en pas daarna afkappen,
    zodat de lijndikte van het origineel behouden blijft."""
    img = cv2.imread(path, cv2.IMREAD_UNCHANGED)
    bgr = img[:, :, :3].astype(np.float32) / 255.0
    a = (img[:, :, 3].astype(np.float32) / 255.0) if img.shape[2] == 4 else np.ones(img.shape[:2], np.float32)
    cover = a * (1.0 - bgr.dot([0.114, 0.587, 0.299]))      # 0 = papier, 1 = volle inkt
    big = cv2.resize(cover, None, fx=UPSCALE, fy=UPSCALE, interpolation=cv2.INTER_CUBIC)
    big = cv2.GaussianBlur(big, (0, 0), UPSCALE * SIGMA)
    return big > cutoff

def num(v, prec=1):
    s = ('%.*f' % (prec, v)).rstrip('0').rstrip('.')
    if s in ('', '-0', '-'): s = '0'
    return s[1:] if s.startswith('0.') else ('-' + s[2:] if s.startswith('-0.') else s)

def build(png):
    mask = ink_mask(png)
    p = potrace.Bitmap(~mask).trace(turdsize=int(UPSCALE ** 2 * 0.25), alphamax=1.0,
                                    opticurve=True, opttolerance=TOL)
    ys, xs = np.nonzero(mask)
    x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
    s = INK_BOX / max(x1 - x0, y1 - y0)
    ox, oy = (BOX - (x1 - x0) * s) / 2 - x0 * s, (BOX - (y1 - y0) * s) / 2 - y0 * s
    T = lambda pt: (pt.x * s + ox, pt.y * s + oy)

    out = []
    cur = (0.0, 0.0)
    for curve in p:
        start = T(curve.start_point)
        out.append('m%s %s' % (num(start[0] - cur[0]), num(start[1] - cur[1])))
        cur = start
        for seg in curve:
            if seg.is_corner:
                for pt in (T(seg.c), T(seg.end_point)):
                    out.append('l%s %s' % (num(pt[0] - cur[0]), num(pt[1] - cur[1])))
                    cur = pt
            else:
                a, b, e = T(seg.c1), T(seg.c2), T(seg.end_point)
                out.append('c%s %s %s %s %s %s' % (
                    num(a[0] - cur[0]), num(a[1] - cur[1]),
                    num(b[0] - cur[0]), num(b[1] - cur[1]),
                    num(e[0] - cur[0]), num(e[1] - cur[1])))
                cur = e
        out.append('z')
        cur = start          # z zet het huidige punt terug op het begin van het subpad
    d = ''.join(out)
    # alleen de spatie vo\u00f3r een minteken mag weg; "1 .5" samentrekken zou het getal veranderen
    import re
    d = re.sub(r' (?=-)', '', d)
    return d



if __name__ == '__main__':
    import os
    out = 'public/icons/ui'
    os.makedirs(out, exist_ok=True)
    HEAD = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">'
    for key, src in MAPPING.items():
        d = build('public/icons/%s-icoon.png' % src)
        open('%s/%s.svg' % (out, key), 'w', encoding='utf-8', newline='\n').write(
            HEAD + '<path d="%s"/></svg>' % d)
    # plus/minus bestaan niet in de bibliotheek; bijgetekend op de gemeten lijndikte
    for key, d in {'plus': 'M12 2.6v18.8M2.6 12h18.8', 'minus': 'M2.6 12h18.8'}.items():
        open('%s/%s.svg' % (out, key), 'w', encoding='utf-8', newline='\n').write(
            HEAD + '<path d="%s" fill="none" stroke="#000" stroke-width=".8" stroke-linecap="round"/></svg>' % d)
    print('%d iconen geschreven naar %s' % (len(MAPPING) + 2, out))
