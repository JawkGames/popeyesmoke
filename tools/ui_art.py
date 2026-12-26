"""Slice ImageGen's original 3×3 real-alpha character/UI sprite sheet."""
from pathlib import Path
from PIL import Image
root=Path(__file__).resolve().parent.parent/'assets'
im=Image.open(root/'src'/'wardrobe-sheet.png').convert('RGBA')
assert im.getchannel('A').histogram()[0]>im.width*im.height*.35
names=[f'suit{i}' for i in range(6)]+['chest','spinach','revive']
(root/'ui').mkdir(exist_ok=True)
for i,key in enumerate(names):
 r,c=divmod(i,3)
 cell=im.crop((round(c*im.width/3),round(r*im.height/3),round((c+1)*im.width/3),round((r+1)*im.height/3)))
 bbox=cell.getchannel('A').point(lambda a:255 if a>=25 else 0).getbbox()
 assert bbox,key
 cell=cell.crop(bbox);cell.thumbnail((256,256),Image.Resampling.LANCZOS)
 cell.save(root/'ui'/f'{key}.webp','WEBP',quality=92,method=6)
 print(key,cell.size)
