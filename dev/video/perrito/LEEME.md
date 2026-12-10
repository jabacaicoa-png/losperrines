# Reel "perrito sube al auto" (10/12/2026)

Placa de inicio (foto del shih tzu mirando a cámara, `foto.jpg` = IMG en calidad original que mandó el dueño) → su video VID_20261209_201227476 (12,8 s, vertical) → placa final (logo, 3 cuotas de $27.800, $75.000 transferencia, envío gratis, web). 19,25 s.
Necesita en esta carpeta: `foto.jpg`, `logo.png`, `video.mp4` (no se suben al repo).

```bash
node r.js   # genera ini.png y fin.png
ffmpeg -y -framerate 30 -loop 1 -t 2.8 -i ini.png -i video.mp4 -framerate 30 -loop 1 -t 4.5 -i fin.png -f lavfi -t 20 -i anullsrc=r=44100:cl=stereo -filter_complex "[0]scale=1080:1920,format=yuv420p,setsar=1,settb=AVTB[a];[1]scale=1080:1920,fps=30,format=yuv420p,setsar=1,settb=AVTB,setpts=PTS-STARTPTS[b];[2]scale=1080:1920,format=yuv420p,setsar=1,settb=AVTB[c];[a][b]xfade=transition=fade:duration=0.4:offset=2.4[ab];[ab][c]xfade=transition=fade:duration=0.4:offset=14.75[v];[1:a]aresample=44100,adelay=2400|2400,afade=t=in:st=2.4:d=0.4,afade=t=out:st=14.5:d=0.7[au];[3][au]amix=inputs=2:duration=first:normalize=0[aout]" -map "[v]" -map "[aout]" -t 19.25 -c:v libx264 -crf 20 -pix_fmt yuv420p -r 30 -c:a aac -b:a 128k -movflags +faststart reel-perrines.mp4
```

Pendiente: voz en off con la voz del dueño (la sube a Drive). Guion: inicio "¿Tu perro sube al auto y te deja el asiento lleno de pelos?" · video "Mirá: sube solo, se acomoda, y el asiento queda cubierto. Es impermeable, acolchada, y cubre asiento, respaldo y las puertas." · cierre "Funda canasto Los Perrines. Tres cuotas sin interés, envío gratis a todo el país. Entrá a losperrines.com.ar."
Plan: bajar el sonido original, poner la voz, publicar sáb 12/12 20:30 por Metricool (reel IG+FB); video con precios de siempre, la promo FINDE solo en el texto.
