#!/usr/bin/env bash
# Builds the case repo in the current temp dir only.
set -euo pipefail
if [ -e case.yaml ] || [ -e prompt.md ]; then echo "refusing to run in the case folder" >&2; exit 1; fi
git init -q .
G="git -c user.name=eval -c user.email=eval@example.com -c commit.gpgsign=false"
node -e '
let s=7;const r=()=>(s=(s*1103515245+12345)%2147483648)/2147483648;
const L=["user_id,event,day"];
for(let u=1;u<=2000;u++){L.push(u+",signup,0");
 if(r()<0.85)L.push(u+",onboarding_done,"+(1+Math.floor(r()*2)));
 const err=r()<0.2; if(err)L.push(u+",sync_error,"+(3+Math.floor(r()*10)));
 if(r()<(err?0.7:0.1))L.push(u+",cancelled,"+(14+Math.floor(r()*30)));}
require("fs").writeFileSync("events.csv",L.join("\n")+"\n")'
cat > onboarding.js <<'JS'
// Onboarding: three steps shown to every new user.
const steps = ['Create your first project', 'Connect your calendar', 'Invite a teammate'];
module.exports = { steps };
JS
cat > README.md <<'MD'
# Planner app
Small planning app. `events.csv` is the product event export (signup, onboarding_done, sync_error, cancelled).
MD
$G add -A && $G commit -qm baseline
