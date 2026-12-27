#!/usr/bin/env bash
# Cuts the scenes of video.mjs into the film: one picture into the next, no sound.
#   docs/demo/video-edit.sh <folder of the scenes> <name>      in Git Bash or on Linux, with Docker (ffmpeg comes with it)
# Makes <name>.mp4 (1080p), <name>-small.mp4 (720p, for the site), <name>.webp (its first picture),
# <name>-loop.webp (moving picture for the README) and <name>.gif (for places that take nothing else), next to the folder.
set -euo pipefail
folder="$(cd "$1" && (pwd -W 2>/dev/null || pwd))"
MSYS_NO_PATHCONV=1 docker run --rm -i -v "$(dirname "$folder"):/film" -w "/film/$(basename "$folder")" --entrypoint bash linuxserver/ffmpeg:latest -s "$2" <<'IN'
set -euo pipefail
name="/film/$1"; fade=0.4; scenes=(sky door sheet fight end)
ff() { ffmpeg -nostdin -y -loglevel error "$@"; } # -nostdin: this script is read from there
for s in "${scenes[@]}"; do
  # Only the last 16:9 of the picture: the scenes of the map are higher, by the bar of the game.
  ff -f concat -safe 0 -i "$s.ffconcat" -vf "crop=iw:iw*9/16:0:ih-iw*9/16,scale=1920:1080:flags=lanczos,fps=60,format=yuv420p,setsar=1" -c:v libx264 -preset veryfast -crf 12 "cut-$s.mp4" &
done
wait
inputs=(); graph=""; last="[0:v]"; at=0
for i in "${!scenes[@]}"; do
  inputs+=(-i "cut-${scenes[$i]}.mp4")
  if [ "$i" -gt 0 ]; then
    graph+="$last[$i:v]xfade=transition=fade:duration=$fade:offset=$(awk "BEGIN { print $at - $fade }")[v$i];"; last="[v$i]"
    at=$(awk "BEGIN { print $at - $fade }")
  fi
  at=$(awk "BEGIN { print $at + $(ffprobe -v error -show_entries format=duration -of csv=p=0 "cut-${scenes[$i]}.mp4") }")
done
ff "${inputs[@]}" -filter_complex "${graph%;}" -map "$last" -c:v libx264 -preset slow -crf 20 -pix_fmt yuv420p -movflags +faststart "$name.mp4"
ff -i "$name.mp4" -vf "scale=1280:-2:flags=lanczos,fps=30" -c:v libx264 -preset slow -crf 25 -pix_fmt yuv420p -movflags +faststart "$name-small.mp4" &
ff -ss 1 -i "$name.mp4" -frames:v 1 -vf "scale=1280:-2" -quality 82 "$name.webp" &
# The first two scenes and the fight: what moves the most, for places that only take pictures.
three=(-ss 1 -i cut-sky.mp4 -i cut-door.mp4 -i cut-fight.mp4)
ff "${three[@]}" -filter_complex "[0:v][1:v][2:v]concat=n=3:v=1,fps=12,scale=800:-1:flags=lanczos" -c:v libwebp_anim -quality 55 -compression_level 6 -loop 0 "$name-loop.webp" &
ff "${three[@]}" -filter_complex "[0:v][1:v][2:v]concat=n=3:v=1,fps=10,scale=720:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle" "$name.gif" &
wait; rm cut-*.mp4
ls -lh "$name"* | awk '{ print "  " $5, $9 }'
ffprobe -v error -show_entries format=duration -of csv=p=0 "$name.mp4" | awk '{ printf "  %.1f s\n", $1 }'
IN
