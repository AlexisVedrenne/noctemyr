#!/usr/bin/env bash
# Moving picture of the README, from the finished film: night, door, then the fight.
#   docs/demo/video-loop.sh <film.mp4> <out.webp> [from:to] [from:to]      in Git Bash or on Linux, with Docker
# The two times (seconds) are the parts kept. Every picture is stored whole (-kmax 1): when only the changes
# are stored, a slow change such as nightfall leaves squares of the older picture behind.
set -euo pipefail
folder="$(cd "$(dirname "$1")" && (pwd -W 2>/dev/null || pwd))"
MSYS_NO_PATHCONV=1 docker run --rm -i -v "$folder:/film:ro" --entrypoint bash linuxserver/ffmpeg:latest -s "$(basename "$1")" "${3:-1:9.2}" "${4:-15:18.8}" > "$2" <<'IN'
set -euo pipefail
{ apt-get update -qq && apt-get install -y -qq webp; } >/dev/null 2>&1
mkdir /tmp/p
ffmpeg -nostdin -y -loglevel error -i "/film/$1" -filter_complex "[0:v]split[a][b];[a]trim=$2,setpts=PTS-STARTPTS[x];[b]trim=$3,setpts=PTS-STARTPTS[y];[x][y]concat=n=2:v=1,fps=12,scale=800:-1:flags=lanczos" /tmp/p/%04d.png
img2webp -loop 0 -kmin 0 -kmax 1 -lossy -q 40 -m 4 -d 83 /tmp/p/*.png -o /tmp/loop.webp >/dev/null 2>&1
cat /tmp/loop.webp
IN
ls -lh "$2" | awk '{ print "  " $5, $9 }'
