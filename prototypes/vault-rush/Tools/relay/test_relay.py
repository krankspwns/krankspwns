"""Exercise the queue with temporary files only. No Unity or network."""
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import relay


class RelayTest(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.addCleanup(os.chdir, os.getcwd())
        os.chdir(self.directory.name)
        relay.TASK.parent.mkdir(parents=True)
        relay.TASK.write_text(json.dumps(dict(id="test-01",mode="quick")))
        def fake_git(action,*args):
            return {"diff":"", "branch":relay.BRANCH, "status":"", "log":"1"*40,"rev-parse":"1"*40}[action]
        for p in (patch.object(relay,"ROOT",Path.cwd()),patch.object(relay,"git",fake_git),
                  patch.object(relay.sys,"platform","darwin")):
            p.start()
            self.addCleanup(p.stop)

    def invoke(self,*args):
        with patch.object(relay.sys,"argv",["relay.py",*args]):
            relay.main()

    def test_submission(self):
        with patch.object(relay.sp,"run") as launch, patch.object(relay,"await_worker"):
            self.invoke("run")
            with self.assertRaises(SystemExit):
                self.invoke("run")
            launch.assert_called_once()
            with Path("BenchRuns/test-01.plist").open("rb") as f:
                spec=relay.plistlib.load(f)
            self.assertFalse(spec["KeepAlive"])
            self.assertTrue(spec["RunAtLoad"])
            self.assertEqual(spec["ProgramArguments"][-2:],["--worker-sha","1"*40])
            with self.assertRaises(SystemExit):
                self.invoke("run","--worker-sha","2"*40)
        with patch.object(relay.sp,"call",return_value=0) as build:
            self.invoke("run","--worker-sha","1"*40)
            build.assert_called_once()
            relay.await_worker(Path("BenchRuns/test-01.json"))

    def test_failure(self):
        with patch.object(relay.sp,"call",return_value=1) as call:
            self.invoke("run","--worker-sha","1"*40)
            with self.assertRaises(SystemExit):
                self.invoke("run")
            Path("BenchRuns/test-01.md").write_text("Example interrupted client test")
            self.invoke("package")
            self.assertEqual(relay.queue()[3],"awaiting-cloud")
            self.invoke("run")
            self.assertEqual(call.call_count,1)
            (relay.queue()[2]/"review.md").touch()
            self.assertEqual(relay.queue()[3],"reviewed")

    def test_full(self):
        relay.TASK.write_text(json.dumps(dict(id="test-01",mode="full")))
        run=Path("BenchRuns/fixture")
        run.mkdir(parents=True)
        (run/"comparison.html").write_text("report")
        (run/"pacing.csv").touch()
        for pilot in relay.PILOTS:
            (run/(pilot+".log")).write_text("Native peer passed")
            (run/(pilot+".csv")).touch()
        for name,n in zip((*relay.PROFILES,"web"),(12,13,18,12,9)):
            folder=run if name=="web" else run/name
            (folder/"media").mkdir(parents=True)
            (folder/"results.csv").write_text("hidden\n"+"False\n"*n)
            for i in range(19):
                (folder/"media"/(("web-" if name=="web" else "inspect-")+str(i)+".png")).touch()
        for i in (17,101,154,219):
            (run/"high"/"media"/f"captureAction{i:04d}.jpg").touch()
        self.invoke("adopt","--run-id","fixture","--tested-sha","1"*40)
        Path("BenchRuns/test-01.md").write_text("Example complete report with notes")
        with patch.object(relay.sp,"run") as convert:
            self.invoke("package")
            self.assertEqual(convert.call_count,16)
        (run/"results.csv").write_text("hidden\n"+"True\n"*9)
        with self.assertRaises(SystemExit):
            relay.verify(run,"full")

    def test_audit(self):
        import contextlib,io
        task=dict(id="audit-6a-001",original_id="classic-6a-004",mode="quick",audit_checks=["F06 Check visibility"])
        relay.TASK.write_text(json.dumps(task))
        with contextlib.redirect_stdout(io.StringIO()) as output, patch.object(relay.sp,"call",return_value=1):
            self.invoke("status")
            self.invoke("run","--worker-sha","1"*40)
            Path("BenchRuns/audit-6a-001.md").write_text("Interrupted before camera capture")
            self.invoke("package")
        self.assertEqual(output.getvalue().count("F06 Check visibility"),3)
        self.assertIn("F06 Check visibility",(relay.queue()[2]/"audit-checks.md").read_text())
        with self.assertRaises(SystemExit):
            relay.checklist(dict(task,audit_checks=["bad\ncheck"]))

    def test_invalid(self):
        for value in ("..","a/b","$x",""):
            with self.assertRaises(SystemExit):
                relay.token(value)
        relay.TASK.write_text(json.dumps(dict(id="test-02",mode="paused")))
        self.assertEqual(relay.queue()[3],"paused")
        with patch.object(relay.sp,"call") as call:
            self.invoke("run")
            call.assert_not_called()


if __name__=="__main__":
    unittest.main()
