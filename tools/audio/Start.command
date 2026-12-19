#!/bin/bash
# Startknop voor de stem en het stadiongeluid van Aftrap '94.
MAP="$(cd "$(dirname "$0")" && pwd)"
if [ -d "$MAP/on-the-ball" ]; then cd "$MAP/on-the-ball"; else cd "$MAP/../.."; fi || exit 1
[ -f tools/audio/maak.mjs ] || { echo "De map on-the-ball ontbreekt naast deze startknop."; exit 1; }
[ -s "$HOME/.nvm/nvm.sh" ] && . "$HOME/.nvm/nvm.sh" >/dev/null 2>&1
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
ENVF=.env.local
if ! command -v node >/dev/null || [ "$(node -p 'Number(process.versions.node.split(".")[0])>=20')" != "true" ]; then
  echo "Node.js 20 of nieuwer ontbreekt. Haal het op via https://nodejs.org en start dan opnieuw."; exit 1
fi
waarde() { sed -n "s/^$1=//p" "$ENVF" 2>/dev/null | tail -1; }
sleutel() {
  echo; echo "Plak je ElevenLabs API-sleutel en druk op Enter. Je ziet niets verschijnen, dat klopt."
  read -rs K; K="$(printf %s "$K" | tr -d '[:space:]')"
  echo "Plak nu de code van de stem (Voice ID) en druk op Enter."
  read -r V; V="$(printf %s "$V" | tr -d '[:space:]')"
  if [ -z "$K" ] || [ -z "$V" ]; then echo "Een van de twee was leeg. Er is niets bewaard."; return 1; fi
  ( umask 077; { grep -v '^ELEVENLABS_' "$ENVF" 2>/dev/null; printf 'ELEVENLABS_API_KEY=%s\nELEVENLABS_VOICE_ID=%s\n' "$K" "$V"; } > "$ENVF.nieuw" ) && mv "$ENVF.nieuw" "$ENVF"
  K=; echo "Bewaard op deze Mac, in $ENVF."
}
SRV=
luister() {
  [ -n "$SRV" ] || { node -e 'const h=require("http"),f=require("fs"),p=require("path"),r=p.resolve("public/audio");h.createServer((q,s)=>{const n=p.normalize(p.join(r,decodeURIComponent(q.url.split("?")[0])));if(!n.startsWith(r+p.sep))return s.writeHead(403).end();f.readFile(n,(e,d)=>e?s.writeHead(404).end():s.writeHead(200,{"content-type":{".html":"text/html; charset=utf-8",".json":"application/json",".mp3":"audio/mpeg"}[p.extname(n)]||"application/octet-stream"}).end(d))}).on("error",()=>process.exit()).listen(8123,"127.0.0.1")' & SRV=$!; sleep 1; }
  open http://localhost:8123/luister.html
}
trap '[ -n "$SRV" ] && kill $SRV 2>/dev/null' EXIT
maak() {
  node tools/audio/maak.mjs "$@" --dry-run || return
  printf "\nMaken? Dit kost credits. Typ j en druk op Enter: "; read -r J
  if [ "$J" = j ] || [ "$J" = J ]; then node tools/audio/maak.mjs "$@" && luister; else echo "Niets gemaakt."; fi
}
[ -n "$(waarde ELEVENLABS_API_KEY)" ] && [ -n "$(waarde ELEVENLABS_VOICE_ID)" ] || sleutel
while true; do
  printf "\nAftrap '94: stem en stadiongeluid\n  1  Proef maken (5 zinnen en 3 effecten)\n  2  Alles maken\n  3  Een geluid opnieuw maken\n  4  Luisteren\n  5  Andere sleutel of stem invullen\n  0  Stoppen\nKeuze: "
  read -r C || exit 0
  case "$C" in
    1) maak --proef ;;
    2) maak ;;
    3) printf "Code, bijvoorbeeld naast-2: "; read -r I; [ -n "$I" ] && maak --alleen "$I" ;;
    4) luister ;;
    5) sleutel ;;
    0) exit 0 ;;
  esac
done
