#!/bin/sh
set -eu
cd "$(dirname "$0")"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
g++ -O3 -ffast-math -fopenmp -std=c++17 flight.cpp -o "$work/flight"
OMP_NUM_THREADS=5 "$work/flight" | ffmpeg -loglevel error -y -f rawvideo -pix_fmt rgb24 -s 1280x720 -r 30 -i - -an -pix_fmt yuv420p -c:v libvpx-vp9 -row-mt 1 -threads 4 -tile-columns 2 -crf 35 -b:v 0 -g 12 -cpu-used 4 ../frontend/src/air/route.webm
ffmpeg -loglevel error -y -ss 1.3 -i ../frontend/src/air/route.webm -frames:v 1 ../frontend/src/air/poster.webp
