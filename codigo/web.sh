#!/bin/bash
set -e; cd "$(dirname "$0")"
npx esbuild src/main.js --bundle --minify --format=iife --target=chrome70 --legal-comments=none --outfile=www/app.js --log-level=warning
npx esbuild src/app.css --minify --target=chrome70 --external:*.woff2 --bundle --outfile=www/app.css --log-level=warning
F=node_modules/@fontsource; cp $F/chango/files/chango-latin-400-normal.woff2 www/chango.woff2; for w in 500 700; do cp $F/rubik/files/rubik-latin-$w-normal.woff2 www/rubik$w.woff2; done
ls -la www
