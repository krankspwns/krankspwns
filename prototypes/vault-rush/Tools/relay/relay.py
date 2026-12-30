"""Mac-side queue. No credentials, scheduling, git writes or pushes here."""
import argparse
import csv
import fcntl
import json
import os
import plistlib
import time
from pathlib import Path
import re
import shutil
import subprocess as sp
import sys

ROOT = Path(__file__).resolve().parents[2]
TASK = Path("Tools/relay/request.json")
BRANCH = "prototypes/unity6-vault"
BASE = "d42e5c13563803ab66c49fde502769cc3c852721"
PROFILES = ("previous", "balanced", "high", "ultra")
PILOTS = ("dualHost", "dualGuest", "crowdHost", "crowdGuest", "webHost")


def git(*args):
    return sp.check_output(["git", *args], text=True).strip()


def check(ok, reason):
    if not ok:
        raise SystemExit(reason)


def token(value):
    check(isinstance(value, str) and re.fullmatch("[a-zA-Z0-9_-]{1,70}", value), "Invalid ID")
    return value


def queue():
    check(git("branch", "--show-current") == BRANCH, "Wrong branch")
    check(not git("status", "--porcelain", "--", str(TASK)), "Uncommitted request")
    data = json.loads(TASK.read_text())
    key = token(data["id"])
    check(data["mode"] in ("quick", "full", "paused"), "Invalid mode")
    sha = git("log", "-1", "--format=%H", "--", str(TASK))
    check(len(sha) == 40, "Missing request commit")
    report = Path("Reports/Relay") / key
    review = report / "review.md"
    if data["mode"] == "paused":
        state = "paused"
    elif review.is_file() and (report / "result.json").is_file():
        state = "reviewed"
    elif (report / "result.json").is_file():
        state = "awaiting-cloud"
    else:
        state = "pending"
    return data, sha, report, state


def verify(run, mode):
    check((run / "comparison.html").stat().st_size > 0, "Missing comparison")
    for pilot in PILOTS:
        check("Native peer passed" in (run / (pilot+".log")).read_text(errors="ignore"), pilot)
    for profile in (*PROFILES, "web"):
        folder = run if profile == "web" else run/profile
        pattern = "web-*.png" if profile == "web" else "inspect-*.png"
        check(len(list((folder/"media").glob(pattern))) == 19, "Missing views for "+profile)
        if mode == "full":
            with (folder/"results.csv").open() as f:
                rows = list(csv.DictReader(f))
            check(len(rows) == {"high":18, "balanced":13, "web":9}.get(profile,12)
                  and all(r["hidden"] != "True" for r in rows), "Incomplete timings for "+profile)


def submit(work, key, sha):
    # One job in the logged-in GUI domain. Nothing installed at login.
    label = "com.krankspwns.vaultrelay." + sha
    path = work/(key+".plist")
    domain = "gui/"+str(os.getuid())
    env = {k:os.environ[k] for k in ("PATH","UNITY_EDITOR","CHROMIUM_PATH","DOTNET_ROOT")
           if k in os.environ}
    spec = dict(Label=label, WorkingDirectory=str(ROOT), RunAtLoad=True,
                KeepAlive=False, ProcessType="Interactive", EnvironmentVariables=env,
                ProgramArguments=[sys.executable, str(Path(__file__).resolve()),
                                  "run", "--worker-sha",sha],
                StandardOutPath=str((work/(key+".worker.log")).resolve()),
                StandardErrorPath=str((work/(key+".worker.err")).resolve()))
    with path.open("xb") as f:
        plistlib.dump(spec,f)
    sp.run(["/bin/launchctl","bootstrap",domain,str(path.resolve())],check=True)


def await_worker(receipt):
    # Only the observer is attached to the calling shell.
    for i in range(14400):
        if receipt.exists():
            result=json.loads(receipt.read_text())
            if result["status"]!="started":
                print(result)
                return
        elif i>=90:
            raise SystemExit("Worker missing. Inspect the worker logs before any further action.")
        if i%60==0:
            print("Mac verification in progress. Leave the GUI session logged in.",flush=True)
        time.sleep(1)
    raise SystemExit("Observer timeout. Check the worker before packaging.")


def save(receipt,result):
    tmp=receipt.with_suffix(".tmp")
    tmp.write_text(json.dumps(result))
    os.replace(tmp,receipt)


def checklist(data):
    if not data["id"].startswith("audit-"):
        return ""
    original=token(data.get("original_id"))
    checks=data.get("audit_checks")
    check(re.fullmatch(r"classic-6a-00[1-4]",original) and isinstance(checks,list)
          and 0<len(checks)<=40 and all(isinstance(c,str) and c.isprintable()
          and re.fullmatch(r"F[0-9]{2} .{1,300}",c) for c in checks),"Invalid audit checks")
    return ("Independent Mac checks for "+original+"\n"
            "Review each finding independently. In BenchRuns/"+data["id"]+".md give each ID "
            "a verdict and evidence, or a reason it could not be tested. Keep failures reportable.\n"
            +"".join("- "+c+"\n" for c in checks))


def main():
    os.chdir(ROOT)
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["status","run","adopt","package"])
    parser.add_argument("--run-id")
    parser.add_argument("--tested-sha")
    parser.add_argument("--worker-sha",help=argparse.SUPPRESS)
    args = parser.parse_args()
    data, sha, report, state = queue()
    key = data["id"]
    mode = data["mode"]
    print(state, key, mode, sha, flush=True)
    instructions=checklist(data)
    if instructions:
        print(instructions,flush=True)
    if args.action == "status" and state=="pending":
        local=Path("BenchRuns")/(key+".json")
        if local.exists():
            print("Local receipt", json.loads(local.read_text())["status"])
        elif local.with_suffix(".plist").exists():
            print("Job submitted. Inspect worker logs if no receipt appears within 90 seconds.")
    if args.action == "status" or state != "pending":
        return
    check(sys.platform == "darwin", "Run only on the isolated Mac")
    check(git("rev-parse","HEAD") == sha, "Request superseded. Check changes first.")
    if args.worker_sha:
        check(args.action=="run" and args.worker_sha==sha,"Stale worker")
    work = Path("BenchRuns")
    work.mkdir(exist_ok=True)
    lock = (work/"relay.lock").open("a")
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | (0 if args.worker_sha else fcntl.LOCK_NB))
    except BlockingIOError:
        raise SystemExit("Mac busy")
    receipt = work/(key+".json")
    if args.action in ("run","adopt"):
        check(not git("status","--porcelain"), "Use a clean dedicated checkout")
        check(not receipt.exists(), "Already attempted. Inspect local receipt and logs.")
        tested = sha
        run_id = "relay-"+key
        if args.action == "adopt":
            run_id = token(args.run_id)
            tested = args.tested_sha
            check(tested == sha or (key == "classic-6a-001" and tested == BASE), "Wrong revision")
            changes = git("diff","--name-only",tested,sha).splitlines()
            check(all(p.startswith("prototypes/vault-rush/Tools/relay/") or
                      p=="prototypes/vault-rush/HANDOFF.md" for p in changes), "Build inputs changed")
            verify(work/run_id, mode)
        result = dict(id=key, request_sha=sha, tested_sha=tested, mode=mode, run=run_id, status="started")
        if args.action=="run" and not args.worker_sha:
            check(not receipt.with_suffix(".plist").exists(),"Already submitted. Check worker logs.")
            submit(work,key,sha)
            lock.close()
            await_worker(receipt)
            return
        save(receipt,result)
        if args.action == "run":
            command = ["bash","Tools/benchmark/phase6.sh",run_id]
            if mode == "quick":
                command.append("--quick")
            with (work/(key+".log")).open("x") as log:
                code = sp.call(command,stdout=log,stderr=sp.STDOUT)
            result["exit_code"] = code
        result["status"] = "failed" if result.get("exit_code") else "passed"
        save(receipt,result)
        print(result)
        return
    result = json.loads(receipt.read_text())
    check(result["request_sha"] == sha and result["id"] == key and result["mode"] == mode,
          "Stale receipt")
    run = work/token(result["run"])
    notes = work/(key+".md")
    check(notes.is_file() and 25 <= notes.stat().st_size <= 16384, "Write a concise sanitized Mac assessment in "+str(notes))
    report.mkdir(parents=True,exist_ok=True)
    if instructions:
        (report/"audit-checks.md").write_text(instructions)
    if result["status"] == "passed":
        verify(run,mode)
        for profile in (*PROFILES,"web"):
            folder = run if profile == "web" else run/profile
            if mode == "full":
                shutil.copyfile(folder/"results.csv",report/(profile+".csv"))
        if mode == "full":
            shutil.copyfile(run/"pacing.csv",report/"pacing.csv")
        for pilot in PILOTS:
            shutil.copyfile(run/(pilot+".csv"),report/(pilot+".csv"))
            extra=pilot+".corrections.csv"
            if (run/extra).is_file():
                shutil.copyfile(run/extra,report/extra)
        for shot in ("overview","gold","forge","water","leaves","ice"):
            for profile in ("high","previous"):
                sp.run(["/usr/bin/sips","-Z","960","-s","format","jpeg","-s","formatOptions","82",
                        run/profile/"media"/("inspect-"+shot+".png"),"--out",report/(profile+"-"+shot+".jpg")],check=True)
        if instructions:
            for profile in ("high","previous"):
                source=run/profile/"media"/"inspect-verdant-landing.png"
                if source.is_file():
                    sp.run(["/usr/bin/sips","-Z","960","-s","format","jpeg","-s","formatOptions","82",
                            source,"--out",report/(profile+"-verdant.jpg")],check=True)
        # Match the Mac 001 combat sheet at 30 fps. Use existing frames only.
        for frame in (17, 101, 154, 219):
            source = run/"high"/"media"/f"captureAction{frame:04d}.jpg"
            if source.is_file():
                sp.run(["/usr/bin/sips","-Z","960","-s","format","jpeg","-s","formatOptions","82",
                        source,"--out",report/f"combat-{frame}.jpg"],check=True)
    else:
        result["status"] = "failed"
    shutil.copyfile(notes,report/"mac.md")
    check(sum(p.stat().st_size for p in report.iterdir()) < 6*1024*1024,"Report too large")
    (report/"result.json").write_text(json.dumps(result,indent=2)+"\n")
    print("Review and commit only", report)


if __name__ == "__main__":
    main()
