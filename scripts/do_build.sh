#!/usr/bin/env bash
cd "$(dirname "$0")/.." || exit 1
./node_modules/.bin/vite build > /tmp/build.log 2>&1
echo "build:$?"
tail -5 /tmp/build.log
