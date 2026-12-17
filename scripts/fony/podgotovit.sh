#!/bin/bash
# Подготовка клипа для банка фонов (lib/rils/fony.ts): вертикаль 1080x1920, 30 кадров, без звука, не длиннее 15 с, короткие
# (меньше 9 с) «туда-обратно», затемнение под белый текст; превью 180x320 в public/rils/fony.
# bash scripts/fony/podgotovit.sh исходник.mp4 ID папка_клипов   (клипы потом копируются на сервер в /opt/psycont-fony)
set -e
SRC=$1; ID=$2; OUT=${3:-fony-gotovo}; mkdir -p "$OUT" public/rils/fony
D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$SRC")
OSN="fps=30,scale=1080:1920:force_original_aspect_ratio=increase:flags=bicubic,crop=1080:1920,setsar=1"
if python3 -c "import sys;sys.exit(0 if float('$D')<9 else 1)"; then F="[0:v]$OSN,split[a][b];[b]reverse[r];[a][r]concat=n=2:v=1:a=0"; else F="[0:v]$OSN,trim=duration=15,setpts=PTS-STARTPTS"; fi
ffmpeg -nostdin -loglevel error -y -i "$SRC" -filter_complex "$F,eq=saturation=0.9,drawbox=x=0:y=0:w=iw:h=ih:color=black@0.36:t=fill,format=yuv420p[v]" -map "[v]" -an -c:v libx264 -preset slow -crf 23 -movflags +faststart "$OUT/$ID.mp4"
ffmpeg -nostdin -loglevel error -y -ss 1 -i "$SRC" -frames:v 1 -vf "scale=180:320:force_original_aspect_ratio=increase,crop=180:320" -q:v 4 "public/rils/fony/$ID.jpg"
echo "$OUT/$ID.mp4 $(du -k "$OUT/$ID.mp4" | cut -f1) КБ"
