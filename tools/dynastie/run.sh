# Every frame of the pieces into a folder, about 45 minutes: bash run.sh folder   (needs python with bpy, scikit-image)
cd "$(dirname "$0")"; mkdir -p "$1"
for j in sol:{0..5} catapulte:{0..3} bateau:{0..4} galere:{0..3}; do echo ${j/:/ }; done | OUT=$1 TH=2 xargs -P2 -L1 sh -c '${PYTHON:-python3} pieces.py $0 $1 "$OUT"'
