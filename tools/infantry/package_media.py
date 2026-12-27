"""Package unretouched game-frame captures as GIFs, preserving pixel scaling."""
from pathlib import Path
from PIL import Image
root=Path(__file__).resolve().parents[2]
for source,name,duration in [('run-frames','infantry-running',67),('entry-frames','infantry-entry',90),('firefight-frames','infantry-firefight',90)]:
 frames=[]
 for p in sorted((root/'artifacts/infantry'/source).glob('*.png')):
  im=Image.open(p).convert('RGB').resize((800,500),Image.Resampling.NEAREST)
  frames.append(im.quantize(colors=192))
 if frames:
  frames[0].save(root/'dist/media'/f'{name}.gif',save_all=True,append_images=frames[1:],duration=duration,loop=0,optimize=False)
  print(name,len(frames))
