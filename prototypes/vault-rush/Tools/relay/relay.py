"""Mac-side queue. No credentials, scheduling, git writes or pushes here."""
import argparse
import csv
import fcntl
import json
import os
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


def main():
    os.chdir(ROOT)
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["status","run","adopt","package"])
    parser.add_argument("--run-id")
    parser.add_argument("--tested-sha")
    args = parser.parse_args()
    data, sha, report, state = queue()
    key = data["id"]
    mode = data["mode"]
    print(state, key, mode, sha, flush=True)
    if args.action == "status" or state != "pending":
        return
    check(sys.platform == "darwin", "Run only on the isolated Mac")
    check(git("rev-parse","HEAD") == sha, "Request superseded. Check changes first.")
    work = Path("BenchRuns")
    work.mkdir(exist_ok=True)
    lock = (work/"relay.lock").open("a")
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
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
        with receipt.open("x") as f:
            json.dump(result,f)
        if args.action == "run":
            command = ["bash","Tools/benchmark/phase6.sh",run_id]
            if mode == "quick":
                command.append("--quick")
            with (work/(key+".log")).open("x") as log:
                code = sp.call(command,stdout=log,stderr=sp.STDOUT)
            result["exit_code"] = code
        result["status"] = "failed" if result.get("exit_code") else "passed"
        receipt.write_text(json.dumps(result))
        print(result)
        return
    result = json.loads(receipt.read_text())
    check(result["request_sha"] == sha and result["id"] == key and result["mode"] == mode,
          "Stale receipt")
    run = work/token(result["run"])
    notes = work/(key+".md")
    check(notes.is_file() and 25 <= notes.stat().st_size <= 16384, "Write a concise sanitized Mac assessment in "+str(notes))
    report.mkdir(parents=True,exist_ok=True)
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
        for shot in ("overview","gold","forge","water","leaves","ice"):
            for profile in ("high","previous"):
                sp.run(["/usr/bin/sips","-Z","960","-s","format","jpeg","-s","formatOptions","82",
                        run/profile/"media"/("inspect-"+shot+".png"),"--out",report/(profile+"-"+shot+".jpg")],check=True)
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
