#!/bin/zsh
# 全部烤一遍：tools/bake.sh <機台取樣數> <店面取樣數>
cd "$(dirname "$0")/.." || exit 1
mkdir -p work/bin; [[ work/bin/bake -nt tools/bake.swift ]] || swiftc -O tools/bake.swift -o work/bin/bake 2>&1 | grep error
node tools/scene.mjs && node --input-type=module -e "import { ALBEDO } from './src/scene/colors.js'; import { writeFileSync } from 'node:fs'; writeFileSync('work/bake/albedo.json', JSON.stringify(ALBEDO));"
for i in {0..$(( $(node -p "require('./work/bake/scene.json').cabs") - 1 ))}; do work/bin/bake work/bake/ cab$i $1 || exit 1; done
work/bin/bake work/bake/ env $2
