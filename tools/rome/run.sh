# Every picture of the Roman pieces into a folder, about 45 minutes: bash run.sh folder   (needs python with bpy, scikit-image)
cd "$(dirname "$0")"; mkdir -p "$1"; export OUT=$1 PY=${PYTHON:-python3}
for j in cesar:0 pompee:0 crassus:0 cleopatre:0 pierre:0 roue:0 planche:0 bras:0 pot:0 flamme:0; do echo ${j/:/ }; done | SS=2 TH=2 xargs -P2 -L1 sh -c '$PY pieces.py $0 $1 "$OUT"'
for j in sol:{0..5} catapulte:{0..3} bateau:{0..4} galere:{0..3}; do echo ${j/:/ }; done | TH=2 xargs -P2 -L1 sh -c '$PY pieces.py $0 $1 "$OUT"'
