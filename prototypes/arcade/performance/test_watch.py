import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import watch as w


class Gate(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        root = Path(tmp.name)
        self.patch(STATE=root, REPO=root, VAULT=root/"vault", UNITY=root/"unity")
        w.git("init", "-q")
        w.git("config","user.email","test@example.invalid")
        w.git("config","user.name","Test")
        w.git("remote","add","origin",w.URL)
        self.save("base","baseline")
        self.commit()
        for game in (*w.GAMES,"shared"):
            self.save(w.BASE+"acceptance/"+game+".md",
                      "ACCEPTED\nNative: test\nVisual: test\nFunctional: test\nEvidence: test")
        self.source = self.commit()
        self.data = dict(id=w.ID, tested_sha=self.source, status="READY_FOR_PERFORMANCE",
                         games=list(w.GAMES), shared="passed", native="passed",
                         visual="passed", functional="passed", blockers=[])

    def patch(self, **kwargs):
        p=patch.multiple(w, **kwargs)
        p.start()
        self.addCleanup(p.stop)

    def save(self, path, content):
        file=w.REPO/path
        file.parent.mkdir(exist_ok=True,parents=True)
        file.write_text(content)

    def commit(self):
        w.git("add",".")
        w.git("commit","-qm","fixture")
        return w.git("rev-parse","HEAD")

    def request(self, **kw):
        self.save(w.REQUEST,json.dumps({**self.data,**kw}))
        return self.commit()

    def test_idle(self):
        self.assertIsNone(w.candidate(self.source))
        self.assertIsNone(w.candidate(self.request(paused=True)))

    def test_invalid(self):
        for change in [dict(native="pending"),dict(games=list(w.GAMES[:-1])),
                       dict(tested_sha="0"*40),dict(blockers=["open"]),dict(id="other")]:
            with self.assertRaises(RuntimeError):
                w.candidate(self.request(**change))
            w.git("reset","--hard",self.source)  # disposable fixture only
        self.save("unrelated","unexpected")
        with self.assertRaises(RuntimeError):
            w.candidate(self.request())

    def test_missing_shared(self):
        self.save(w.BASE+"acceptance/shared.md","pending")
        with self.assertRaises(RuntimeError):
            w.candidate(self.request(tested_sha=self.commit()))

    def test_replay(self):
        self.assertEqual(w.candidate(self.request()),self.source)
        self.save(w.REPORT+"pickup.json","{}")
        self.assertIsNone(w.candidate(self.commit()))

    def test_dispatch(self):
        sha=self.request()
        real=w.git
        calls=[]
        state=w.REPO/".git"
        def fake(*args):
            if args[0]=="fetch":
                return ""
            if args[:2]==("rev-parse","FETCH_HEAD"):
                return sha
            return real(*args)
        def start(*args):
            calls.append(args)
            raise RuntimeError("simulated interruption")
        self.patch(STATE=state, VAULT=state/"vault",git=fake,tip=lambda:sha,
                   busy=lambda:False,dispatch=start)
        self.assertIn("dry run",w.tick(True))
        with w.exclusive(w.VAULT):
            self.assertEqual(w.tick(),"Busy")
        with patch.object(w,"busy",return_value=True):
            self.assertEqual(w.tick(),"Busy")
        with patch.object(w,"tip",side_effect=[sha,"0"*40]):
            self.assertEqual(w.tick(),"Deferred")
        self.assertFalse(calls)
        with self.assertRaisesRegex(RuntimeError,"simulated interruption"):
            w.tick()
        self.assertEqual(w.tick(),"Already dispatched")
        self.assertEqual(calls,[(sha,self.source)])


if __name__=="__main__":
    unittest.main()
