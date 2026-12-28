#!/usr/bin/env bash
# Junta num só arquivo os avisos de copyright das bibliotecas Rust do servidor. As licenças MIT, BSD e
# Apache-2.0 exigem que eles acompanhem o programa.
# Uso (na pasta backend, com as dependências baixadas): scripts/collect-licenses.sh <destino>
set -euo pipefail
OUT="$1"
CACHE="${CARGO_HOME:-$HOME/.cargo}/registry/src"
mkdir -p "$(dirname "$OUT")"
{
  echo "Bibliotecas de terceiros incluídas no servidor do InkConvert"
  cargo tree --locked -p inkconvert-server -e normal --prefix none --no-dedupe -f '{p}|{l}|{r}' |
    grep -v '(/' | sort -u |
    while IFS='|' read -r crate license repository; do
      name="${crate%% v*}"
      version="${crate#* v}"
      version="${version%% *}"
      printf '\n%s\n%s %s — %s\n%s\n' "$(printf '=%.0s' {1..80})" "$name" "$version" "$license" "$repository"
      find "$CACHE"/*/"$name-$version" -maxdepth 2 -type f \
        \( -iname 'licen[sc]e*' -o -iname 'copying*' -o -iname 'copyright*' -o -iname 'notice*' -o -iname 'unlicense*' \) |
        sort | while read -r file; do printf '\n--- %s\n\n' "$(basename "$file")"; cat "$file"; done
    done
} > "$OUT"
echo "Avisos de licença: $OUT ($(grep -c '^=====' "$OUT") bibliotecas)"
