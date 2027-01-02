set -e

for i in full titan "$1"; do
if test -e "media/$i.webm" && ! test -e "media/$i.mp4"; then
 ffmpeg -loglevel error -i "media/$i.webm" -vf fps=30 -c:v libx264 -threads 4 -preset fast -crf 16 -pix_fmt yuv420p -movflags +faststart "media/$i.mp4"
fi
done
if test -e media/play-359.png && ! test -e media/play.mp4;then
 ffmpeg -loglevel error -framerate 30 -i media/play-%03d.png -c:v libx264 -threads 4 -crf 16 -pix_fmt yuv420p -movflags +faststart media/play.mp4
fi
if test -e media/captureWalk1439.jpg && ! test -e Classic-walk.mp4; then
 grep -q 'Classic walk passed' captureWalk.log
 ffmpeg -loglevel error -framerate 30 -i media/captureWalk%04d.jpg -c:v libx264 -threads 5 -crf 16 -pix_fmt yuv420p -movflags +faststart Classic-walk.mp4
fi
for seq in captureAction captureJourney; do
 if test -e media/${seq}0000.jpg && ! test -e "$seq.mp4"; then
   grep -Eq 'Polished action passed|Classic walk passed' "$seq.log"
   ffmpeg -loglevel error -framerate 30 -i "media/$seq%04d.jpg" -c:v libx264 -threads 5 -crf 16 -pix_fmt yuv420p -movflags +faststart "$seq.mp4"
 fi
done
