#!/bin/bash
# Puts the team's picks on a rendered video without rendering it again.
# finish.sh <video.mp4> <out base without extension> [cover.jpg|-] [music id|none|-] [clean voice+sfx .m4a|-]
set -e
IN="$1"; OUT="$2"; CV="${3:--}"; MU="${4:--}"; CL="${5:--}"; FF="${FFMPEG_PATH:-ffmpeg}"
D=$("$FF" -i "$IN" 2>&1 | grep -oP 'Duration: \K[0-9:.]+' | awk -F: '{print $1*3600+$2*60+$3}')
I=(-i "$IN"); N=1; FC=""; VM="0:v:0"; VC=(-c:v:0 copy); AM="0:a:0?"; AC=(-c:a copy); PIC=()
if [ "$CV" != "-" ] && [ -s "$CV" ]; then
  "$FF" -y -loglevel error -i "$CV" -vf "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920" -q:v 2 -pix_fmt yuvj420p "$OUT.jpg"
  I+=(-loop 1 -t 1 -i "$OUT.jpg"); FC="[$N:v]format=yuv420p[c];[0:v:0][c]overlay=0:0:enable='lt(n,4)':eof_action=pass,format=yuv420p[v]"; N=$((N+1))
  I+=(-i "$OUT.jpg"); PIC=(-map "$N:v:0" -c:v:1 copy -disposition:v:1 attached_pic); N=$((N+1))
  VM="[v]"; VC=(-c:v:0 libx264 -preset:v:0 fast -crf:v:0 17 -profile:v:0 high -colorspace:v:0 bt709 -color_primaries:v:0 bt709 -color_trc:v:0 bt709)
fi
# no new cover: keep the thumbnail that is already in the file
if [ ${#PIC[@]} = 0 ] && "$FF" -i "$IN" 2>&1 | grep -q "attached pic"; then PIC=(-map 0:v:1 -c:v:1 copy -disposition:v:1 attached_pic); fi
if [ "$MU" != "-" ] && [ -s "$CL" ]; then
  I+=(-i "$CL"); C=$N; N=$((N+1)); [ -n "$FC" ] && FC="$FC;"
  if [ "$MU" != "none" ] && [ -s "team/music/$MU.mp3" ]; then
    I+=(-stream_loop -1 -i "team/music/$MU.mp3"); B=$N; N=$((N+1)); E=$(awk "BEGIN{print $D-1.2}")
    FC="$FC[$C:a]aformat=channel_layouts=stereo,aresample=44100,asplit[a][k];[$B:a]aformat=channel_layouts=stereo,aresample=44100,atrim=0:$D,asetpts=N/SR/TB[m];[m][k]sidechaincompress=threshold=0.06:ratio=2:attack=20:release=300[d];[d]afade=t=in:d=0.3,afade=t=out:st=$E:d=1.2[e];[a][e]amix=inputs=2:normalize=0:duration=longest,alimiter=limit=0.97:level=0[o]"
  else FC="$FC[$C:a]anull[o]"; fi
  AM="[o]"; AC=(-c:a aac -b:a 192k)
fi
[ -n "$FC" ] && G=(-filter_complex "$FC") || G=()
"$FF" -y -loglevel error "${I[@]}" "${G[@]}" -map "$VM" -map "$AM" "${PIC[@]}" "${VC[@]}" "${AC[@]}" -t "$D" -movflags +faststart "$OUT.fin.mp4"
"$FF" -y -loglevel error -i "$OUT.fin.mp4" -map 0:v:0 -map 0:a? -vf "scale=720:-2:flags=lanczos" -c:v libx264 -preset veryfast -crf 24 -maxrate 2500k -bufsize 5000k -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart "$OUT.preview.mp4"
mv "$OUT.fin.mp4" "$OUT.mp4"
