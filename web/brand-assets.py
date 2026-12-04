"""Export the original five-leaf aperture, outlined lettering and social card."""
from math import cos, sin, radians
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).parent / "public"
dest = root / "brand"
ink, amber, paper = "#101727", "#f3c78d", "#f7f1e7"

def blade(angle):
    points = [(31, 2), (55, 19), (42, 22), (30, 15), (18, 20)]
    a = radians(angle)
    return [(32+(x-32)*cos(a)-(y-32)*sin(a), 32+(x-32)*sin(a)+(y-32)*cos(a)) for x,y in points]

blades = [blade(i*72) for i in range(5)]
symbol = ''.join('<polygon points="'+' '.join(f'{x:.2f},{y:.2f}' for x,y in p)+'"/>' for p in blades)
def svg(w,h,body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}">{body}</svg>\n'
for variant, color in [('mark',amber),('mark-ink',ink),('mark-mono','currentColor')]:
    (dest/f'{variant}.svg').write_text(svg(64,64,f'<g fill="{color}">{symbol}</g>'))

letters = [
 (17,'M2 2V21 M16 2L6 11l11 10'),(18,'M2 21V2l14 19V2'),
 (19,'M8 2h5q5 0 5 5v9q0 5-5 5H8q-6 0-6-5V7q0-5 6-5Z'),
 (26,'M1 2l6 19 6-14 6 14 6-19'),(15,'M2 21V2h13 M3 11h10'),
 (4,'M2 2v19'),(18,'M1 2l8 19 8-19'),(16,'M15 2H2v19h14 M3 11h10')]
glyphs, x = '', 0
for width,path in letters:
    glyphs+=f'<path transform="translate({x} 0)" d="{path}"/>'
    x+=width+4
word=f'<g fill="none" stroke="currentColor" stroke-width="3.3" stroke-linejoin="bevel" stroke-linecap="square">{glyphs}</g>'
(dest/'wordmark.svg').write_text(svg(x,24,word))
for name,color,foil in [('lockup',paper,amber),('lockup-ink',ink,ink),('lockup-mono','currentColor','currentColor')]:
    (dest/f'{name}.svg').write_text(svg(203,36,f'<g fill="{foil}" transform="translate(0 0) scale(.56)">{symbol}</g><g color="{color}" transform="translate(45 5)">{word}</g>'))
def draw_mark(image, color, left, top, size):
    draw=ImageDraw.Draw(image)
    for p in blades: draw.polygon([(left+x*size/64,top+y*size/64) for x,y in p],fill=color)

for size,name in [(32,'favicon'),(180,'apple-touch'),(192,'icon-192'),(512,'icon-512')]:
    image=Image.new('RGB',(1024,1024),ink)
    draw_mark(image,amber,100,100,824)
    image.resize((size,size),Image.Resampling.LANCZOS).save(dest/(name+'.png'))
social=Image.new('RGB',(1200,630),ink)
draw_mark(social,"#25344b",646,23,590)
draw_mark(social,amber,58,63,65)
d=ImageDraw.Draw(social)
def font(name,size):
    return ImageFont.truetype(str(Path('C:/Windows/Fonts')/name),size)
d.text((146,77),'K N O W F I V E',font=font('arialbd.ttf',29),fill=paper)
d.text((56,190),'Five clues.',font=font('arial.ttf',99),fill=paper)
d.text((52,293),'One truth.',font=font('georgiai.ttf',106),fill=amber)
d.line((62,498,642,498),fill='#566278',width=2)
d.text((62,525),'COMPETITIVE CRYPTO DEDUCTION',font=font('arial.ttf',21),fill=paper)
social.save(dest/'social.png',optimize=True)

