#!/bin/bash
# libocr.so para Android (sem NDK: clang + lld, usando a libc do próprio celular)
set -euo pipefail
cd "$(dirname "$0")"
one() { # pasta, alvo, opções
  local L=../lib/$1 T; T=$(mktemp -d); local F="--target=$2 -O3 -ffast-math -fPIC -ffreestanding -nostdlibinc -fno-stack-protector -Iinc $3"
  clang $F -fvisibility=hidden -Wno-misleading-indentation -c ocr.c -o $T/ocr.o
  clang $F -c libc_stub.c -o $T/libc.o
  ld.lld -shared -soname libc.so -o $T/libc.so $T/libc.o
  ld.lld -shared -soname libocr.so -z max-page-size=16384 -z now -z relro --hash-style=both --allow-shlib-undefined -o $L/libocr.so $T/ocr.o $L/libonnxruntime.so $T/libc.so
  echo "$1: $(readelf --dyn-syms -W $L/libocr.so | awk '$7=="UND"&&$8{printf "%s ",$8}')"
}
one arm64-v8a aarch64-linux-android26 "-mno-outline-atomics"
one armeabi-v7a armv7a-linux-androideabi26 "-mcpu=cortex-a53 -mfpu=neon-vfpv4 -mfloat-abi=softfp -mthumb"
