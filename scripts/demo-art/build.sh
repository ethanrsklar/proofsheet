#!/bin/sh
# Renders every placeholder image and writes webp files to /demo. Needs gcc and sharp.
set -e
cd "$(dirname "$0")"
gcc -O3 -march=native -ffast-math -fopenmp render.c -lm -o /tmp/ps-render
r(){ /tmp/ps-render "$2" "$3" "$4" > "/tmp/ps-$1.ppm"; }
r arch 0 1200 1500; r vessels 1 1600 1100; r balance 2 1200 1500; r colonnade 3 1200 1600
r stairs 4 1200 1600; r discs 5 1300 1300; r dunes 6 1800 1100; r peaks 7 1800 1100
r monoliths 8 1600 1067; r cloth 9 1200 1500; r ridge 6 1200 1500; r drape 9 1600 1067
gcc -O3 -march=native -ffast-math -fopenmp lights.c -lm -o /tmp/ps-lights
l(){ /tmp/ps-lights "$2" "$3" "$4" > "/tmp/ps-$1.ppm"; }
l stage 0 1800 1200; l bokeh 1 1500 1000; l trails 2 1800 1100; l ink 3 1600 1200; l chrome 4 1800 1200
l vinyl 5 1500 1200; l skyline 6 1800 1100; l halo 7 1300 1500; l spheres 8 1700 1150; l neon 9 1300 1600
node pack.mjs
