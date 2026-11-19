#!/bin/bash
# usage: tile.sh out.jpg width cols file...
out=$1; w=$2; cols=$3; shift 3; args=(); f=""; i=0
for x in "$@"; do args+=(-i "$x"); f="$f[$i]"; i=$((i+1)); done
rows=$(( (i + cols - 1) / cols ))
ffmpeg -v error -y "${args[@]}" -filter_complex "${f}concat=n=$i:v=1:a=0,scale=$w:-1,tile=${cols}x${rows}" -frames:v 1 "$out"
