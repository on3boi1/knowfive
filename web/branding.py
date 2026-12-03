"""Render the local wordmark and icon exports. Optional argument: original 3-panel art atlas."""
from pathlib import Path
import sys
from math import sin, cos, tau
from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parent / "public"
ink, acid, light = "#161813", "#d5f86a", "#eaece4"
if len(sys.argv) == 2:
    with Image.open(sys.argv[1]) as atlas:
        for i, name in enumerate(("raven", "prism", "serpent")):
            width, height = atlas.size
            panel = atlas.crop((width*i//3, 0, width*(i+1)//3, height)).convert("RGB")
            panel.save(root / "art" / (name+".webp"), quality=83, method=6)

for size, name in ((32, "favicon"), (180, "apple-touch"), (192, "icon-192"), (512, "icon-512")):
    image = Image.new("RGB", (1024, 1024), acid)
    drawer = ImageDraw.Draw(image)
    for points in [[(16,12),(26,12),(23.2,30.6),(41,12),(53,12),(33.2,32.5),(48,52),(35,52),(22.4,35.5),(20,52),(9,52)],[(47.5,33.5),(52.5,28.5),(57.5,33.5),(52.5,38.5)]]:
        drawer.polygon([(x*16,y*16) for x,y in points],fill=ink)
    image.resize((size,size),Image.Resampling.LANCZOS).save(root / "brand" / (name+".png"))
im=Image.new("RGB",(1200,630),ink)
d=ImageDraw.Draw(im)
for j in range(37):
    pts=[(880+(90+j*5)*cos(t*tau/240+0.007*j)*(1+0.13*sin(t*tau/240*5)),320+(140+j*4)*sin(t*tau/240)*(1+0.11*cos(t*tau/240*5))) for t in range(241)]
    d.line(pts, fill=("#83994f" if j%5==0 else "#445036"), width=1)
def font(size):
    return ImageFont.truetype(str(root / "fonts/barlow-condensed-black.ttf"),size)
d.text((50,28),"KNOWFIVE",font=font(41),fill=acid)
d.text((48,153),"FIVE CLUES.",font=font(123),fill=light)
d.text((48,271),"ONE TRUTH.",font=font(123),fill=acid)
d.text((54,531),"MULTIPLAYER DEDUCTION CARD GAME",font=font(25),fill=light)
d.line((50,510,625,510),fill="#4a5040",width=2)
im.save(root / "brand/social.png", optimize=True)
