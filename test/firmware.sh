#!/bin/sh
# Builds and runs the firmware library's tests on this computer.
set -e
cd "$(dirname "$0")/.."
out=$(mktemp -d); trap 'rm -rf "$out"' EXIT
flags="-Isrc -Wall -Wextra -Werror -pedantic -g -fsanitize=address,undefined -fno-sanitize-recover=all"
${CC:-cc} -std=c99 $flags -c src/drain_bench.c -o "$out/lib.o"
${CC:-cc} -std=c99 $flags test/test_drain.c "$out/lib.o" -o "$out/c" && "$out/c"
${CXX:-c++} -std=c++11 $flags test/test_scope.cpp "$out/lib.o" -o "$out/cpp" && "$out/cpp"
