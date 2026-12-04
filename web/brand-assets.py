"""Export KNOWFIVE's five cut sheets, hand-lettered wordmark, icons and share art."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps

root = Path(__file__).parent / "public"
dest = root / "brand"
ink, flame, paper = "#211f22", "#ff795e", "#f7f2e9"

# Five independent sheets share a crease. The displaced edges remain distinct at icon size.
blades = [
    [(6 + i, 10 + 9*i), (29 + i, 2 + 9*i), (60 - i, 5 + 9*i),
     (36 - i, 13 + 9*i), (27 + i, 12 + 9*i), (2 + i, 18 + 9*i)]
    for i in range(5)
]
symbol = ''.join('<polygon points="' + ' '.join(f'{x},{y}' for x, y in p) + '"/>' for p in blades)

def svg(w, h, body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}">{body}</svg>\n'

def save(name, content):
    (dest / (name+'.svg')).write_text(content, encoding="utf-8")

for name, color in [('mark', flame), ('mark-ink', ink), ('mark-mono', 'currentColor')]:
    save(name, svg(64, 56, f'<g fill="{color}">{symbol}</g>'))

letters = [
    (28, 'M0 1h7v12L20 1h9L14 15l15 16H19L7 18v13H0Z'),
    (29, 'M0 1h7l15 19V1h7v30h-7L7 12v19H0Z'),
    (31, 'M7 1h17l7 7v16l-7 7H7l-7-7V8Zm3 7-3 3v10l3 3h11l3-3V11l-3-3Z'),
    (41, 'M0 1h8l5 20 6-17h5l6 17 5-20h7l-8 30h-8l-5-15-5 15H8Z'),
    (24, 'M0 1h25l-3 7H7v5h14l-2 7H7v11H0Z'), (7, 'M0 1h7v30H0Z'),
    (31, 'M0 1h8l8 21 8-21h8L20 31h-8Z'),
    (26, 'M0 1h26l-2 7H7v5h16v6H7v5h19v7H0Z')
]
glyphs, advance = [], 0
for width, path in letters:
    glyphs.append(f'<path transform="translate({advance} 0)" d="{path}"/>')
    advance += width + 2
word = '<g fill="currentColor" fill-rule="evenodd">' + ''.join(glyphs) + '</g>'
save('wordmark', svg(advance, 32, word))
for name, color, mark_color in [('lockup',paper,flame),('lockup-ink',ink,ink),('lockup-mono','currentColor','currentColor')]:
    save(name, svg(advance+53, 49, f'<g fill="{mark_color}" transform="translate(0 3) scale(.76)">{symbol}</g><g color="{color}" transform="translate(53 8)">{word}</g>'))

def draw_mark(image, color, left, top, size):
    draw = ImageDraw.Draw(image)
    for blade in blades:
        draw.polygon([(left+x*size/64, top+y*size/64) for x,y in blade], fill=color)

for size, name in [(32,'favicon'),(180,'apple-touch'),(192,'icon-192'),(512,'icon-512')]:
    image = Image.new('RGB',(1024,1024), ink)
    draw_mark(image, flame, 112, 162, 800)
    image.resize((size,size),Image.Resampling.LANCZOS).save(dest/(name+'.png'))

social = ImageOps.fit(Image.open(root/'worlds/cryptocurrencies-night.webp'),(1200,630))
d = ImageDraw.Draw(social)
def center(label, y, size, color):
    font = ImageFont.truetype(str(root/'fonts/archivo-black.ttf'),size)
    d.text((600,y),label,anchor='mt',font=font,fill=color,stroke_width=0)
draw_mark(social,flame,548,42,104)
center('KNOWFIVE',149,33,paper)
center('FIVE CLUES.',243,110,paper)
center('ONE TRUTH.',378,80,flame)
social.save(dest/'social.png',optimize=True)
