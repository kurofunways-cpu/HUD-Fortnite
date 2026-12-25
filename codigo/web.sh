#!/bin/bash
set -e; cd "$(dirname "$0")"
npx esbuild src/main.js --bundle --minify --format=iife --target=chrome70 --legal-comments=none --outfile=www/app.js --log-level=warning
npx esbuild src/app.css --minify --target=chrome70 --external:*.woff2 --bundle --outfile=www/app.css --log-level=warning
F=node_modules/@fontsource; cp $F/stardos-stencil/files/stardos-stencil-latin-700-normal.woff2 www/estencil.woff2; for w in 500 700; do cp $F/barlow/files/barlow-latin-$w-normal.woff2 www/barlow$w.woff2; done; rm -f www/chango.woff2 www/rubik*.woff2
ls -la www
