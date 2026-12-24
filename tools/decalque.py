"""Gera as imagens do site a partir de tools/originais/.

Para cada obra saem estes arquivos em img/obras/:
  nome.webp           foto grande, com a luz puxada para a tatuagem
  nome-m.webp         1100 px, para tela cheia no celular (so nas fotos largas)
  nome-p.webp         640 px, para a parede do desktop e meia tela no celular
  nome-decalque.webp  a mesma foto antes da agulha: pele limpa e so o decalque roxo

Obra nova: ponha a foto em tools/originais/, adicione uma linha em OBRAS com o
contorno da tatuagem (pixels da foto original) e rode:
  pip install opencv-python-headless numpy
  python tools/decalque.py nome        (sem nome = todas)
"""
import os, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import cv2, numpy as np

RAIZ = Path(__file__).resolve().parent.parent
ORIG, DEST = RAIZ/'tools/originais', RAIZ/'img/obras'
PRETO, ROXO = np.float32([11, 9, 9]), np.float32([228, 103, 176])  # BGR de --tinta e --decalque

# contorno: poligono em volta da tatuagem | corte: x0,y0,x1,y1 | girar: codigo do cv2 | luz: brilho fora da arte
OBRAS = {
 'chainsaw': dict(corte=(0,0,1215,2126), contorno=[(120,700),(200,690),(330,700),(430,690),(505,790),(620,860),(770,945),(935,1040),(910,1110),(900,1215),(830,1300),(840,1370),(690,1480),(600,1480),(600,1400),(540,1300),(470,1320),(400,1270),(300,1215),(258,1250),(262,1430),(208,1410),(190,1150),(205,1060),(240,960),(170,870),(112,770)]),
 'agua-viva': dict(contorno=[(480,290),(1010,300),(1050,530),(1290,620),(1600,780),(1680,1230),(1500,1370),(1510,1490),(1700,1590),(2085,1925),(1800,2000),(1450,2050),(1260,2000),(1030,1800),(950,1800),(930,1510),(640,1350),(500,1210),(395,1000),(450,870),(640,850),(460,770),(460,650)]),
 'neotribal': dict(corte=(0,500,2268,3900), contorno=[(1650,1220),(1780,1290),(1765,1430),(1650,1850),(1480,2180),(1320,2520),(1170,2650),(780,3070),(630,3070),(375,3010),(375,2940),(455,2440),(440,2310),(600,2200),(640,2110),(640,2035),(690,2010),(790,1900),(900,1760),(1100,1545),(1410,1380)]),
 'escrita': dict(corte=(0,690,800,2080), girar=cv2.ROTATE_90_CLOCKWISE, contorno=[(345,775),(450,775),(450,1985),(345,1985)], luz=.75),
 'onca': dict(contorno=[(815,212),(930,205),(1015,300),(1012,410),(920,486),(925,630),(975,650),(985,800),(1040,830),(1010,940),(1015,1180),(940,1215),(850,1190),(690,1140),(600,930),(604,640),(690,440),(830,415),(935,360),(925,295),(820,290)]),
 'blasphemous': dict(contorno=[(1000,325),(1045,365),(935,520),(935,760),(775,945),(560,1015),(440,1112),(418,1090),(495,940),(495,740),(655,700),(655,525),(850,495)]),
 'leao': dict(contorno=[(30,150),(75,60),(250,8),(350,0),(405,30),(470,220),(530,210),(610,370),(560,480),(600,680),(640,830),(640,1136),(470,1136),(370,980),(330,900),(235,740),(110,620),(35,420)], granulo=240),
 'carpa': dict(contorno=[(400,20),(520,0),(610,5),(660,120),(655,230),(585,420),(480,690),(425,740),(345,900),(290,1055),(15,1040),(60,930),(190,690),(250,560),(300,470),(290,330),(330,190)]),
 'leoa': dict(contorno=[(740,130),(960,115),(1060,200),(1070,340),(1180,380),(1170,490),(1140,590),(1080,560),(1060,680),(950,880),(810,900),(770,1090),(700,1150),(570,1200),(560,1290),(450,1350),(420,1240),(130,1300),(200,1110),(250,960),(370,830),(520,810),(560,570),(650,540),(670,340)]),
 'tubarao-costelas': dict(contorno=[(0,20),(150,0),(290,0),(385,190),(425,350),(520,480),(580,590),(712,915),(600,910),(470,880),(400,780),(260,590),(130,420),(20,180)], granulo=130),
 'lirio': dict(corte=(180,90,1290,1330), granulo=120, contorno=[(598,186),(700,206),(800,226),(885,285),(870,420),(985,500),(985,530),(900,650),(815,765),(840,900),(830,1010),(780,1110),(735,1215),(690,1120),(690,1040),(740,970),(520,810),(530,790),(670,800),(540,700),(520,515),(600,455),(610,370),(690,310),(760,320),(810,260),(700,238),(605,212)], luz=.5),
 'memento': dict(corte=(120,66,640,880), contorno=[(290,125),(420,108),(540,195),(548,420),(510,620),(430,900),(120,900),(185,640),(212,420),(245,205)], luz=.1, pluma=38, decalque=False),
}
# a foto da abertura: a agua-viva girada pra ficar de pe, com a pele nascendo do preto. Tudo em pixels da foto original
HERO = dict(centro=(1133,1209), giro=25, lado=1533, saida=(1200,1812),
            pele=[(281,792),(264,639),(279,469),(322,332),(458,254),(703,232),(916,232),(1193,240),(1363,300),(1534,426),(1683,639),(1832,895),(1981,1193),(2130,1491),(2258,1747),(2311,1885),(2130,2028),(1874,2147),(1683,2207),(1363,2156),(1065,2070),(869,1947),(852,1832),(807,1619),(728,1470),(635,1325),(537,1193),(439,1061),(362,937)],
            sombra=[(1083,324),(1818,996)],                              # dali pra cima e pra direita a luz cai
            tapadas=[(9.5,[(1297,1735),(1296,1760),(1296,1785),(1299,1805),(1306,1825),(1315,1845),(1327,1864),(1345,1882)]),  # linhas que o brilho da vaselina tapou: grossura e caminho
                     (7.5,[(1345,1882),(1358,1891),(1372,1899),(1385,1903),(1398,1904),(1412,1901)]),
                     (9.5,[(1412,1901),(1430,1893),(1442,1880),(1452,1866),(1461,1850),(1468,1832),(1475,1812),(1481,1792)]),
                     (4.6,[(1344,1735),(1343,1755),(1339,1775),(1338,1795),(1338,1820),(1342,1838),(1350,1855),(1361,1870),(1371,1885),(1383,1897),(1396,1904)]),
                     (6.8,[(1320,1905),(1338,1914),(1352,1922),(1368,1929),(1384,1933),(1400,1935),(1416,1934)]),
                     (6.2,[(1320,1937),(1336,1947),(1350,1954),(1364,1960),(1380,1964),(1400,1966),(1420,1968),(1440,1968),(1458,1964),(1475,1957)]),
                     (4.8,[(580,383),(600,369),(618,357),(634,348),(650,340),(666,333),(684,328),(702,323),(720,320.5),(740,320),(760,320.5),(780,321)])])

def poligono(pts, h, w, s, pluma):
    m = np.zeros((h, w), np.float32)
    cv2.fillPoly(m, [np.int32(np.float32(pts)*s)], 1)
    return cv2.GaussianBlur(m, (0, 0), pluma) if pluma else m

def xdog(g, sigma, eps, tau=.97, phi=60):
    d = cv2.GaussianBlur(g, (0, 0), sigma) - tau*cv2.GaussianBlur(g, (0, 0), sigma*1.6) - (1-tau)*.5
    return np.clip(np.where(d > -eps, 0, -np.tanh(phi*(d+eps))), 0, 1)

def linhas(img, contorno, s, granulo=70):
    """Line-art por diferenca de gaussianas, so dentro do contorno e sem reflexo de vaselina."""
    h, w = img.shape[:2]
    L = cv2.cvtColor(img, cv2.COLOR_BGR2LAB)[..., 0].astype(np.float32)/255
    brilho = cv2.dilate((L > .84).astype(np.float32), np.ones((15, 15)))
    L = cv2.bilateralFilter(L, 7, .08, 5)
    fundo = cv2.GaussianBlur(L, (0, 0), 45)
    desvio = np.sqrt(cv2.GaussianBlur((L-fundo)**2, (0, 0), 45)) + .03
    n = np.clip(.5 + (L-fundo)/desvio*.17, 0, 1)
    m = np.maximum(xdog(n, 1.7, .011), .9*xdog(n, 2.9, .018)) * (1-cv2.GaussianBlur(brilho, (0, 0), 3))
    m *= np.clip(poligono(contorno, h, w, s, 6)*1.7-.35, 0, 1)
    k, rot, st, _ = cv2.connectedComponentsWithStats((m > .3).astype(np.uint8), 8)
    fica = np.zeros(k, np.float32); fica[1:] = st[1:, cv2.CC_STAT_AREA] >= granulo
    return m*cv2.GaussianBlur(cv2.dilate(fica[rot], np.ones((3, 3))), (0, 0), .7)

def limpa(a, contorno, s):
    """Apaga a tatuagem: dentro do contorno, cada pixel de tinta vira a media da pele em volta."""
    p = cv2.resize(a, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA); h, w = p.shape[:2]
    v = p.max(2); topo = cv2.GaussianBlur(cv2.dilate(cv2.GaussianBlur(v, (0, 0), 3), np.ones((45, 45))), (0, 0), 16)
    vermelho = (p[..., 2]-p[..., 1])/np.maximum(v, 1e-3)                 # tinta vermelha e clara mas nao e pele
    pele = np.clip((v/np.maximum(topo, 1e-3)-.74)/.16, 0, 1)*np.clip((.66-vermelho)/.1, 0, 1)
    cheio = None
    for sig in (110, 50, 20, 7):                                        # do grosso pro fino, so confia onde ha pele por perto
        peso = cv2.GaussianBlur(pele, (0, 0), sig)[..., None]
        media = cv2.GaussianBlur(p*pele[..., None], (0, 0), sig)/(peso+1e-3)
        cheio = media if cheio is None else cheio+(media-cheio)*np.clip(peso*1.8-.25, 0, 1)
    m = np.clip(poligono(contorno, h, w, s*.5, 9)*1.6, 0, 1)[..., None]
    return cv2.resize(p*(1-m)+cheio*m, (a.shape[1], a.shape[0]), interpolation=cv2.INTER_CUBIC)

def decalca(foto, m, contorno, s, luz=1):
    """Pele fria com o decalque roxo por cima. foto em 0..1."""
    pele = limpa(foto, contorno, s); cinza = pele @ np.float32([.114, .587, .299])
    fria = (pele*.3+cinza[..., None]*.7)*np.float32([.66, .52, .57])*luz
    m = np.clip(m*1.2, 0, 1)[..., None]
    return fria*(1-m)+ROXO/255*m

def salva(nome, img, q):
    cv2.imwrite(str(DEST/nome), np.clip(img, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q])

def largura(img, w):
    s = w/img.shape[1]
    return cv2.resize(img, None, fx=s, fy=s, interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_LANCZOS4)

def obra(nome):
    cv2.setNumThreads(1)
    c = OBRAS[nome]; img = cv2.imread(str(ORIG/f'{nome}.jpg')); H, W = img.shape[:2]
    x0, y0, x1, y1 = c.get('corte', (0, 0, W, H))
    pts = [(x-x0, y-y0) for x, y in c['contorno']]; img = img[y0:y1, x0:x1]
    s = 1100/min(img.shape[:2]); trab = largura(img, round(img.shape[1]*s)); h, w = trab.shape[:2]
    luz = c.get('luz', .5); foco = luz + (1-luz)*np.clip(poligono(pts, h, w, s, c.get('pluma', 110))*1.5, 0, 1)
    na_arte = cv2.cvtColor(trab, cv2.COLOR_BGR2LAB)[..., 0][poligono(pts, h, w, s, 0) > 0]
    ganho = float(np.clip(118/np.median(na_arte), 1, 1.55))       # foto escura sobe, foto clara fica como esta
    foto = 255*(1-np.exp(-trab.astype(np.float32)/255*ganho*1.35))/(1-np.exp(-1.35))*foco[..., None] if ganho > 1.02 else trab.astype(np.float32)*foco[..., None]
    gira = (lambda a: cv2.rotate(a, c['girar'])) if 'girar' in c else (lambda a: a)
    antes = decalca(foto.clip(0, 255)/255, linhas(trab, pts, s, c.get('granulo', 70)), pts, s) if c.get('decalque', True) else None
    foto = gira(foto); g = 1400 if max(img.shape[:2]) > 1300 else 1280
    grande = largura(foto, round(g*min(1, foto.shape[1]/foto.shape[0])))
    salva(f'{nome}.webp', grande, 80); salva(f'{nome}-p.webp', largura(foto, 640), 74)
    if grande.shape[1] >= 1400: salva(f'{nome}-m.webp', largura(foto, 1100), 74)
    if antes is not None: salva(f'{nome}-decalque.webp', largura(gira(antes), min(900, grande.shape[1]))*255, 70)
    return nome, foto.shape

def curva(p):
    """Catmull-Rom: passa macio por todos os pontos."""
    p = np.float32([p[0], *p, p[-1]]); t = np.linspace(0, 1, 14, endpoint=False)[:, None]
    return np.vstack([.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t**2+(3*b-a-3*c+d)*t**3) for a, b, c, d in zip(p, p[1:], p[2:], p[3:])]+[p[-1:]])

def hero(_=0):
    cv2.setNumThreads(1)
    (w, h), (cx, cy) = HERO['saida'], HERO['centro']; s = w/HERO['lado']
    M = cv2.getRotationMatrix2D((cx, cy), -HERO['giro'], s); M[:, 2] += w/2-cx, h/2-cy
    leva = lambda p: [tuple(M @ (x, y, 1)) for x, y in p]
    img = cv2.warpAffine(cv2.imread(str(ORIG/'agua-viva.jpg')), M, (w, h), flags=cv2.INTER_CUBIC)
    arte, corpo, borra = leva(OBRAS['agua-viva']['contorno']), leva(HERO['pele']), lambda a, k: cv2.GaussianBlur(a, (0, 0), k)
    dentro = poligono(corpo, h, w, 1, 0)
    # o brilho da vaselina sai: refaz a pele e religa as linhas, so dentro das manchas. No azul ele se separa da pele clara
    mancha = cv2.dilate(((borra(img[..., 0].astype(np.float32), .8) > 178)*255*dentro).astype(np.uint8), np.ones((7, 7)))
    f = cv2.inpaint(img, mancha, 5, cv2.INPAINT_TELEA).astype(np.float32)/255
    poro = borra(np.random.default_rng(5).normal(0, .045, (h, w)).astype(np.float32), .8)
    tinta = np.zeros((h, w), np.float32)
    for grossura, p in HERO['tapadas']: cv2.polylines(tinta, [np.int32(curva(leva(p))*16)], False, 1, max(1, round(grossura*s)), cv2.LINE_AA, 4)
    tinta, mancha = borra(tinta, .9)[..., None], borra(mancha.astype(np.float32)/255, 1.6)[..., None]
    f = f*(1-mancha)+(limpa(f, arte, 1)*(1+poro[..., None])*(1-tinta)+np.float32([.1, .094, .118])*tinta)*mancha
    f = (1-np.exp(-f*1.35))/(1-np.exp(-1.35))*.87; f = np.clip(f*1.05-.05, 0, 1)      # sombra funda, preto preto
    antes = decalca(f, linhas((f*255).astype(np.uint8), arte, 1, 90), arte, 1, 1.12)
    # luz: forte no meio do desenho, cai pros lados; a silhueta do corpo segura a borda da esquerda
    y, x = np.mgrid[0:h, 0:w].astype(np.float32); suave = lambda a: np.clip(a, 0, 1)**2*(3-2*np.clip(a, 0, 1))
    p, q = np.float32(leva(HERO['sombra'])); n = np.float32([(q-p)[1], (p-q)[0]])/np.hypot(*(q-p))
    luz = suave((1.34-np.hypot((x-w*.48)/(630*s), (y-h*.48)/(1110*s)))/.86)*suave((.115-((x-p[0])*n[0]+(y-p[1])*n[1])/(2100*s))/.15)
    luz *= poligono(corpo, h, w, 1, 7)*suave(np.minimum(np.minimum(x, w-1-x)/80, np.minimum(y, h-1-y)/60))
    parede = np.clip((f[..., 1]*1.13-f[..., 2])*14, 0, 1)*(1-cv2.erode(dentro, np.ones((46, 46))))    # pele nunca e verde: o que for, na borda, e a parede de tras
    luz = (luz*(1-borra(parede, 3)))[..., None]
    for arq, im in (('hero', f), ('hero-decalque', antes)):
        im = PRETO+np.clip(im*255-PRETO, 0, 255)*luz
        for suf, larg in (('', w), ('-p', 800)):
            cv2.imwrite(str(RAIZ/f'img/{arq.replace("hero", "hero"+suf)}.webp'), largura(im, larg).clip(0, 255).round().astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 64])
    return 'hero', f.shape

def caderno(_=0):
    """O caderno de flash: recorta, aumenta e apaga o estudio em volta."""
    img = cv2.imread(str(ORIG/'flash.jpg'))[262:856, 0:600]; s = 1300/600
    a = largura(img, 1300); a = np.float32(cv2.addWeighted(a, 1.6, cv2.GaussianBlur(a, (0, 0), 2.1), -.6, 0))
    folha = [(8, 318), (355, 20), (395, 20), (582, 268), (560, 290), (255, 570), (230, 560)]
    maos = [(75, 100), (190, 90), (235, 160), (150, 262), (75, 235)]
    m = np.maximum(poligono(folha, *a.shape[:2], s, 30), poligono(maos, *a.shape[:2], s, 40))
    a *= (.3+.7*np.clip(m*1.5, 0, 1))[..., None]
    cv2.imwrite(str(RAIZ/'img/caderno.webp'), a.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 82])
    cv2.imwrite(str(RAIZ/'img/caderno-p.webp'), largura(a, 800).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 78])
    return 'caderno', a.shape

def retrato(_=0):
    """Retrato em pontilhismo: difusao de erro numa malha e um ponto de giz por celula."""
    n, lado = 300, 1020; passo = lado/n
    img = cv2.resize(cv2.imread(str(ORIG/'perfil.jpg')), (n, n), interpolation=cv2.INTER_CUBIC)
    g = cv2.createCLAHE(3, (3, 3)).apply(cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)).astype(np.float32)/255
    g = np.clip(g+1.1*(g-cv2.GaussianBlur(g, (0, 0), 5)), 0, 1)
    mascara = np.clip((img[..., 0].astype(np.float32)-img[..., 2]-18)/40, 0, 1)
    parede = np.clip((cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32)-165)/30, 0, 1)
    g = np.clip((g-.15)/.72, 0, 1)**1.3*(1-.5*cv2.GaussianBlur(parede, (0, 0), 2)) + .3*mascara
    yy, xx = np.mgrid[0:n, 0:n]/n
    halo = np.clip(1.12-1.5*np.hypot((xx-.47)*1.0, (yy-.42)*1.05), 0, 1)**1.2
    g = g*(.1+.9*halo); rng = np.random.default_rng(7)
    out = np.zeros((lado, lado), np.uint8)
    for y in range(n):
        for x in (range(n) if y % 2 == 0 else range(n-1, -1, -1)):
            v = g[y, x]; on = v + rng.normal(0, .07) > .5; e = v-on; d = 1 if y % 2 == 0 else -1
            if 0 <= x+d < n: g[y, x+d] += e*7/16
            if y+1 < n:
                g[y+1, x] += e*5/16
                if 0 <= x-d < n: g[y+1, x-d] += e*3/16
                if 0 <= x+d < n: g[y+1, x+d] += e/16
            if on:
                c = ((np.array([x, y])+.5+rng.uniform(-.24, .24, 2))*passo*16).astype(int)
                cv2.circle(out, tuple(int(k) for k in c), int(rng.uniform(1.1, 1.65)*16), 255, -1, cv2.LINE_AA, 4)
    out = np.round(out/85)*85/255                                       # 4 tons bastam e o arquivo cai pela metade
    cor = PRETO+(np.float32([224, 226, 228])-PRETO)*out[..., None]
    cv2.imwrite(str(RAIZ/'img/retrato.webp'), cor.round().astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 101])
    return 'retrato', out.shape

def papel(_=0):
    """Papel da ficha: textura que se repete sem emenda e o decalque da agua-viva em roxo sobre branco (o CSS multiplica pelo papel)."""
    rng = np.random.default_rng(3); n = 320
    fx, fy = np.meshgrid(np.fft.fftfreq(n), np.fft.fftfreq(n)); f = np.hypot(fx, fy)
    faixa = lambda a, b: np.real(np.fft.ifft2(np.fft.fft2(rng.normal(size=(n, n)))*np.exp(-(f/b)**2)*(1-np.exp(-(f/a)**2))))
    g = sum(k*(x/x.std()) for k, x in ((2.6, faixa(.12, .5)), (2, faixa(.02, .1)), (1.3, faixa(.004, .02))))
    cv2.imwrite(str(RAIZ/'img/papel.webp'), np.clip(np.float32([209, 214, 217])+g[..., None], 0, 255).round().astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88])
    img = cv2.imread(str(ORIG/'agua-viva.jpg')); s = 1100/min(img.shape[:2]); pts = OBRAS['agua-viva']['contorno']
    m = linhas(largura(img, round(img.shape[1]*s)), pts, s); ys, xs = np.where(m > .3)
    m = largura(m[ys.min():ys.max()+1, xs.min():xs.max()+1], 720)[..., None]
    roxo = 255-(255-np.float32([134, 42, 95]))*np.clip(m*1.2, 0, 1)
    cv2.imwrite(str(RAIZ/'img/ficha-decalque.webp'), roxo.round().astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 60])
    return 'papel', roxo.shape

if __name__ == '__main__':
    DEST.mkdir(parents=True, exist_ok=True)
    quais = sys.argv[1:] or [n for n in OBRAS if (ORIG/f'{n}.jpg').exists()]  # memento.jpg nao vai pro repositorio
    with ProcessPoolExecutor(max_workers=max(2, (os.cpu_count() or 4)//2)) as ex:
        fila = [ex.submit(obra, n) for n in quais if n in OBRAS]
        fila += [ex.submit(f) for f in (hero, caderno, retrato, papel) if not sys.argv[1:] or f.__name__ in quais]
        for f in fila: print(*f.result())
