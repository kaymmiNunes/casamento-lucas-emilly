#!/usr/bin/env python3
# Uso: python3 scripts/gen_botanicals.py assets/illustrations/botanicals.svg
"""Gera o sprite botânico tropical do convite (assets/illustrations/botanicals.svg).

Formas procedurais e determinísticas: monstera, folha de palmeira, hibisco,
flor em camadas (dália), buganvília, eucalipto e botões. As composições
(bouquet, sprig) são montadas a partir desses símbolos.
"""
import math, random, sys

R = random.Random(20270501)
f = lambda v: f"{v:.1f}".rstrip('0').rstrip('.') if abs(v) >= 0.05 else "0"


def pts(points):
    return " ".join(f"{f(x)} {f(y)}" for x, y in points)


def smooth_path(points, closed=True):
    """Catmull-Rom -> Bézier cúbica, para contornos orgânicos."""
    n = len(points)
    if n < 3:
        return "M" + pts(points)
    d = [f"M{f(points[0][0])} {f(points[0][1])}"]
    rng = range(n if closed else n - 1)
    for i in rng:
        p0 = points[(i - 1) % n] if closed or i > 0 else points[0]
        p1 = points[i]
        p2 = points[(i + 1) % n]
        p3 = points[(i + 2) % n] if closed or i + 2 < n else points[-1]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d.append(f"C{f(c1[0])} {f(c1[1])} {f(c2[0])} {f(c2[1])} {f(p2[0])} {f(p2[1])}")
    if closed:
        d.append("Z")
    return "".join(d)


# ------------------------------------------------------------------ monstera
def monstera():
    cx, cy, Rr = 0, -52, 50

    def r_of(th):
        r = Rr * (1 - 0.1 * math.cos(math.radians(th)))
        r *= 1 - 0.5 * math.exp(-((th - 180) / 16) ** 2)
        r *= 1 + 0.1 * math.exp(-(th / 16) ** 2)
        return r

    def edge(th, side):
        r = r_of(th)
        a = math.radians(th)
        return (cx + side * r * math.sin(a) * 1.05, cy - r * math.cos(a))

    slits = [38, 62, 88, 114, 140]
    outline = []
    for side in (1, -1):
        seq = []
        th = 0.0
        k = 0
        while th <= 180:
            if k < len(slits) and abs(th - slits[k]) < 3.5:
                s = slits[k]
                depth = 0.42 + 0.08 * math.sin(s)
                ang = math.radians(s - 16)
                ri = r_of(s) * depth
                apex = (cx + side * ri * math.sin(ang) * 1.05, cy - ri * math.cos(ang))
                seq += [edge(s - 2.6, side), apex, edge(s + 2.6, side)]
                th = s + 4
                k += 1
                continue
            seq.append(edge(th, side))
            th += 4
        outline.append(seq)
    right, left = outline
    poly = right + left[::-1]
    # path (polígono denso, suficiente para escalas usadas)
    d = "M" + " L".join(f"{f(x)} {f(y)}" for x, y in poly) + "Z"
    holes = []
    for i in range(len(slits) - 1):
        th = (slits[i] + slits[i + 1]) / 2 - 8
        for side in (1, -1):
            a = math.radians(th)
            rr = r_of(th) * 0.5
            hx, hy = cx + side * rr * math.sin(a), cy - rr * math.cos(a)
            rx, ry = 1.6, 3.6
            rot = side * (th - 90) * 0.6
            holes.append((hx, hy, rx, ry, rot))
    hole_d = ""
    for hx, hy, rx, ry, rot in holes:
        # elipse como dois arcos
        t = math.radians(rot)
        dx, dy = ry * math.sin(t), -ry * math.cos(t)
        hole_d += (f"M{f(hx+dx)} {f(hy+dy)}A{f(rx)} {f(ry)} {f(rot)} 1 0 {f(hx-dx)} {f(hy-dy)}"
                   f"A{f(rx)} {f(ry)} {f(rot)} 1 0 {f(hx+dx)} {f(hy+dy)}Z")
    base = edge(180, 1)
    veins = [f"M{f(base[0])} {f(base[1]+2)}Q2 -50 0 {f(cy - r_of(0) + 4)}"]
    for i in range(len(slits) - 1):
        th = (slits[i] + slits[i + 1]) / 2
        for side in (1, -1):
            a = math.radians(th - 10)
            r1 = r_of(th) * 0.12
            r2 = r_of(th) * 0.88
            x1, y1 = cx + side * r1 * math.sin(a), cy - r1 * math.cos(a)
            x2, y2 = edge(th, side)
            x2, y2 = cx + (x2 - cx) * 0.9, cy + (y2 - cy) * 0.9
            veins.append(f"M{f(x1)} {f(y1)}L{f(x2)} {f(y2)}")
    return f'''<g id="monstera">
<path d="M0 30Q-2 12 0 {f(base[1])}" fill="none" stroke="#4a6a5b" stroke-width="2.4" stroke-linecap="round"/>
<path d="{d}{hole_d}" fill="currentColor" fill-rule="evenodd"/>
<path d="{''.join(veins)}" fill="none" stroke="#e8f0e4" stroke-opacity=".28" stroke-width=".9" stroke-linecap="round"/>
</g>'''


# ------------------------------------------------------------------ palm frond
def palm():
    P0, P1, P2 = (0, 0), (30, -80), (4, -160)

    def bez(t):
        x = (1 - t) ** 2 * P0[0] + 2 * (1 - t) * t * P1[0] + t * t * P2[0]
        y = (1 - t) ** 2 * P0[1] + 2 * (1 - t) * t * P1[1] + t * t * P2[1]
        dx = 2 * (1 - t) * (P1[0] - P0[0]) + 2 * t * (P2[0] - P1[0])
        dy = 2 * (1 - t) * (P1[1] - P0[1]) + 2 * t * (P2[1] - P1[1])
        n = math.hypot(dx, dy)
        return (x, y), (dx / n, dy / n)

    leaflets = []
    N = 17
    for i in range(N):
        t = 0.08 + 0.9 * i / (N - 1)
        (x, y), (tx, ty) = bez(t)
        L = 58 * math.sin(math.pi * (0.12 + 0.82 * t)) * (1.05 - 0.55 * t) + 6
        for side in (1, -1):
            ang = math.radians(side * (58 - 26 * t) + R.uniform(-4, 4))
            # rota tangente
            ux = tx * math.cos(ang) - ty * math.sin(ang)
            uy = tx * math.sin(ang) + ty * math.cos(ang)
            # leve queda (gravidade) na ponta
            qx, qy = x + ux * L, y + uy * L + L * 0.18
            mx, my = x + ux * L * 0.5, y + uy * L * 0.5 + L * 0.05
            w = 3.2 + 1.4 * (1 - t)
            nx, ny = -uy, ux
            leaflets.append(
                f"M{f(x)} {f(y)}Q{f(mx+nx*w)} {f(my+ny*w)} {f(qx)} {f(qy)}Q{f(mx-nx*w*.6)} {f(my-ny*w*.6)} {f(x)} {f(y)}Z")
    return f'''<g id="palm">
<path d="{''.join(leaflets)}" fill="currentColor"/>
<path d="M0 8Q30 -80 4 -160" fill="none" stroke="#4a6a5b" stroke-width="1.8" stroke-linecap="round"/>
</g>'''


# ------------------------------------------------------------------ hibiscus
def hibiscus():
    Rr = 40
    petals = []
    for k in range(5):
        base = k * 72 - 90 + R.uniform(-5, 5)
        edge = []
        for j in range(15):
            u = -40 + 80 * j / 14
            rr = Rr * (1 + 0.06 * math.sin(math.radians(u) * 9 + k)) * (0.96 + 0.04 * math.cos(math.radians(u * 2)))
            a = math.radians(base + u)
            edge.append((rr * math.cos(a), rr * math.sin(a)))
        a0 = math.radians(base - 12)
        a1 = math.radians(base + 12)
        poly = [(3 * math.cos(a0), 3 * math.sin(a0))]
        poly += [(Rr * .55 * math.cos(math.radians(base - 36)), Rr * .55 * math.sin(math.radians(base - 36)))]
        poly += edge
        poly += [(Rr * .55 * math.cos(math.radians(base + 36)), Rr * .55 * math.sin(math.radians(base + 36)))]
        poly += [(3 * math.cos(a1), 3 * math.sin(a1))]
        petals.append(smooth_path(poly))
    veins = []
    for k in range(5):
        base = k * 72 - 90
        for u in (-22, -8, 6, 20):
            a = math.radians(base + u)
            veins.append(f"M{f(6*math.cos(a))} {f(6*math.sin(a))}L{f(Rr*.8*math.cos(a))} {f(Rr*.8*math.sin(a))}")
    stamen_end = (24, -30)
    dots = "".join(
        f'<circle cx="{f(stamen_end[0]+R.uniform(-4.5,4.5))}" cy="{f(stamen_end[1]+R.uniform(-4.5,4.5))}" r="{f(R.uniform(1.1,1.9))}"/>'
        for _ in range(11))
    return f'''<g id="hibiscus">
<g fill="url(#g-hibiscus)" stroke="#7a1043" stroke-opacity=".28" stroke-width=".7">{''.join(f'<path d="{p}"/>' for p in petals)}</g>
<path d="{''.join(veins)}" stroke="#ffd9ea" stroke-opacity=".32" stroke-width=".8" fill="none"/>
<circle r="9" fill="url(#g-hibiscus-eye)"/>
<path d="M0 0Q10 -12 {stamen_end[0]} {stamen_end[1]}" stroke="#f1d58c" stroke-width="2.2" fill="none" stroke-linecap="round"/>
<g fill="#e8b84f">{dots}</g>
</g>'''


# ------------------------------------------------------------------ bloom (dália/peônia em camadas)
def bloom():
    rings = [(12, 1.0, ["#8d1853", "#b42c70", "#d44c92"]),
             (10, .78, ["#ac2467", "#d14b91", "#ec8bb6"]),
             (8, .56, ["#d04c8b", "#e778a8", "#f4b1cf"]),
             (6, .34, ["#e17da7", "#ed9fbe", "#f9cfde"])]
    out = []
    for n, s, cols in rings:
        off = R.uniform(0, 360)
        for i in range(n):
            ang = off + 360 * i / n + R.uniform(-6, 6)
            out.append(f'<use href="#bloom-petal" transform="rotate({f(ang)}) scale({s})" fill="{cols[i % 3]}"/>')
    return f'''<defs><path id="bloom-petal" d="M0 9C-31 -8 -29 -63 -5 -67C6 -74 28 -60 27 -41C23 -5 8 10 0 9Z" stroke="#76224b" stroke-opacity=".2" stroke-width=".8"/></defs>
<g id="bloom">{''.join(out)}
<circle r="8" fill="#a12c65"/><path d="M-7 -2Q0 -9 6 -2M-5 5Q0 -3 5 4" fill="none" stroke="#f0b5cb" stroke-width="2"/>
</g>'''


# ------------------------------------------------------------------ bougainvillea
def bougainvillea():
    bract = "M0 0C-9 -6 -13 -18 -6 -25C-2 -28 2 -28 6 -25C13 -18 9 -6 0 0Z"
    clusters = []
    for (x, y, s, rot) in [(0, 0, 1, 0), (-22, 14, .8, -40), (20, 16, .75, 35), (4, -24, .7, 10)]:
        g = []
        for k, col in zip(range(3), ["#c21878", "#d63d8e", "#e463a5"]):
            g.append(f'<path d="{bract}" transform="rotate({k*120 + R.uniform(-8,8):.0f})" fill="{col}"/>')
        g.append('<circle r="2.4" fill="#fff4d8"/><circle r="1" fill="#e8b84f"/>')
        clusters.append(f'<g transform="translate({x} {y}) rotate({rot}) scale({s})">{"".join(g)}</g>')
    return f'''<g id="bougainvillea">
<path d="M-40 30Q-10 10 0 0M0 0Q12 -14 4 -24M0 0Q14 8 20 16M0 0Q-12 6 -22 14" stroke="#6d5a43" stroke-width="1.2" fill="none"/>
<g stroke="#7c1046" stroke-opacity=".25" stroke-width=".6">{''.join(clusters)}</g>
</g>'''


# ------------------------------------------------------------------ eucalyptus
def eucalyptus():
    leaves = []
    P0, P1, P2 = (0, 0), (40, -30), (120, -10)
    for i in range(9):
        t = 0.08 + i / 9.5
        x = (1 - t) ** 2 * P0[0] + 2 * (1 - t) * t * P1[0] + t * t * P2[0]
        y = (1 - t) ** 2 * P0[1] + 2 * (1 - t) * t * P1[1] + t * t * P2[1]
        r = 9.5 - 5 * t
        for side in (1, -1):
            col = "#658377" if (i + (side > 0)) % 2 else "#8fa79b"
            cy = y + side * (r * .9)
            leaves.append(f'<ellipse cx="{f(x)}" cy="{f(cy)}" rx="{f(r)}" ry="{f(r*.86)}" fill="{col}"/>')
    return f'''<g id="eucalyptus">
<path d="M0 0Q40 -30 120 -10" stroke="#6b7f6f" stroke-width="1.4" fill="none"/>
<g stroke="#eef3ea" stroke-opacity=".35" stroke-width=".7">{''.join(leaves)}</g>
</g>'''


LEAF = '''<g id="leaf">
<path d="M0 0C-10 -24 -20 -39 -17 -55C-48 -64 -52 -104 -24 -120C2 -139 40 -119 43 -89C45 -64 24 -47 8 -47Z" fill="currentColor"/>
<path d="M0 -4Q3 -46 3 -114M3 -59Q-11 -77 -23 -82M3 -77Q17 -91 30 -97" fill="none" stroke="#edf1dd" stroke-opacity=".35" stroke-width="1.1"/>
</g>'''

BUD = '''<g id="bud">
<path d="M0 6V-8" stroke="#5c7a6b" stroke-width="1.4"/>
<path d="M0 -6C-8 -12 -7 -26 0 -32C7 -26 8 -12 0 -6Z" fill="#c21878"/>
<path d="M0 -6C-3 -14 -2 -24 0 -30" stroke="#f3a9cb" stroke-width=".8" fill="none"/>
<path d="M0 -4C-6 -6 -8 -10 -7 -14C-3 -11 0 -8 0 -4ZM0 -4C6 -6 8 -10 7 -14C3 -11 0 -8 0 -4Z" fill="#658377"/>
</g>'''


def use(id_, x, y, rot=0, s=1, color=None, extra=""):
    st = f' style="color:{color}"' if color else ""
    return f'<use href="#{id_}" transform="translate({x} {y}) rotate({rot}) scale({s})"{st}{extra}/>'


def bouquet():
    """Arranjo de canto: nasce do canto superior esquerdo (0,0) e se abre para a diagonal."""
    parts = [
        '<path d="M6 8Q120 60 210 170M8 14Q40 120 30 210" fill="none" stroke="#7d8e78" stroke-width="1.4" stroke-opacity=".55"/>',
        use("palm", 18, 22, 104, 1.55, "#6f8f80"),
        use("palm", 14, 30, 166, 1.35, "#56786a"),
        use("palm", 26, 20, 134, 1.2, "#8aa596"),
        use("monstera", 58, 52, 128, 1.45, "#4a6a5b"),
        use("monstera", 40, 24, 82, 1.0, "#6b8a7c"),
        use("monstera", 22, 70, 178, .9, "#5f8070"),
        use("eucalyptus", 30, 30, 14, 1.35),
        use("eucalyptus", 26, 40, 64, 1.15),
        use("bougainvillea", 196, 96, 18, 1.0),
        use("bougainvillea", 90, 190, -24, .95),
        use("bougainvillea", 150, 150, 40, .7),
        use("bloom", 52, 50, 10, .7),
        use("hibiscus", 118, 92, 18, 1.2),
        use("hibiscus", 50, 140, -32, .86),
        use("bloom", 178, 46, 50, .36),
        use("bloom", 28, 196, 0, .32),
        use("bud", 232, 128, 112, 1.25),
        use("bud", 132, 196, 150, 1.05),
        use("bud", 214, 30, 78, .95),
        use("bud", 62, 236, 196, .9),
        '<path d="M150 22Q210 16 250 44M20 220Q4 250 22 290" fill="none" stroke="#b89a62" stroke-width="1.1"/>',
        '<g fill="#c5a16a"><circle cx="250" cy="44" r="3.4"/><circle cx="231" cy="31" r="2.2"/><circle cx="22" cy="290" r="3.4"/><circle cx="12" cy="264" r="2"/></g>',
    ]
    return f'<symbol id="bouquet" viewBox="0 0 300 300" overflow="visible">{"".join(parts)}</symbol>'


def sprig():
    """Ramo horizontal delicado para cartões e divisores."""
    parts = [
        use("eucalyptus", 6, 40, -6, .95),
        use("leaf", 70, 46, 70, .35, "#7f9a8c"),
        use("bougainvillea", 104, 36, 10, .7),
        use("hibiscus", 70, 34, 15, .45),
        use("bud", 146, 32, 75, .9),
        use("bud", 30, 30, -60, .7),
    ]
    return f'<symbol id="sprig" viewBox="0 0 170 70" overflow="visible">{"".join(parts)}</symbol>'


def defs():
    return '''<defs>
<radialGradient id="g-hibiscus" cx="0" cy="0" r="42" gradientUnits="userSpaceOnUse">
<stop offset="0" stop-color="#7e0f45"/><stop offset=".22" stop-color="#a51b60"/><stop offset=".6" stop-color="#c21878"/><stop offset="1" stop-color="#e46aa6"/>
</radialGradient>
<radialGradient id="g-hibiscus-eye"><stop offset="0" stop-color="#5a0a30"/><stop offset="1" stop-color="#8d1450" stop-opacity="0"/></radialGradient>
</defs>'''


SINGLES = '''<symbol id="hibiscus-single" viewBox="-50 -50 100 100" overflow="visible"><use href="#hibiscus"/></symbol>
<symbol id="monstera-single" viewBox="-60 -110 120 145" overflow="visible"><use href="#monstera" style="color:#4f6f60"/></symbol>'''


def main(out):
    prims = "\n".join([LEAF, monstera(), palm(), hibiscus(), bloom(), bougainvillea(), eucalyptus(), BUD])
    body = "\n".join([defs().replace("</defs>", prims + "\n</defs>"), bouquet(), sprig(), SINGLES])
    svg = f'<svg xmlns="http://www.w3.org/2000/svg">\n<!-- Sprite botânico — Tropical Elegante. Gerado por scripts/gen_botanicals.py -->\n{body}\n</svg>\n'
    open(out, "w", encoding="utf-8").write(svg)
    print(out, len(svg), "bytes")


if __name__ == "__main__":
    main(sys.argv[1])
