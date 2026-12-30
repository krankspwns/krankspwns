"""Local Git integration tests. No GitHub, model sessions or LaunchAgents."""
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch
import watch


class WatchTest(unittest.TestCase):
    def setUp(self):
        directory=tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        tmp=Path(directory.name)
        self.up=tmp/'up'
        self.local=tmp/'mac'
        self.state=tmp/'state'
        self.state.mkdir()
        self.run_git('init','-q','-b',watch.REF.split('heads/')[1],str(self.up))
        self.key='classic-6a-004'
        self.request()
        self.run_git('clone','-q',str(self.up),str(self.local))
        for p in (patch.multiple(watch,ROOT=self.local,STATE=self.state,URLS={str(self.up)},
                                 BASE=self.run_git('-C',str(self.up),'rev-parse','HEAD')),
                  patch.object(watch,'dispatch')):
            p.start()
            self.addCleanup(p.stop)

    def run_git(self,*args):
        return subprocess.check_output(['git','-c','user.name=Fixture','-c','user.email=test@example.invalid',*args],text=True).strip()

    def commit(self,path,data):
        f=self.up/path
        f.parent.mkdir(parents=True,exist_ok=True)
        f.write_text(json.dumps(data))
        self.run_git('-C',str(self.up),'add','.')
        self.run_git('-C',str(self.up),'commit','-qm','fixture')

    def request(self,mode='full'):
        self.commit(watch.TASK,dict(id=self.key,mode=mode))

    def test_idle_and_next(self):
        self.commit(watch.P+'Reports/Relay/'+self.key+'/result.json',{})
        for _ in range(12):
            watch.tick()
        watch.dispatch.assert_not_called()
        self.key='audit-6a-001'
        self.request('quick')
        watch.tick(True)
        watch.dispatch.assert_not_called()
        watch.dispatch.side_effect=lambda *args:self.commit(watch.P+'Reports/Relay/'+self.key+'/result.json',{})
        for _ in range(12):
            watch.tick()
        watch.dispatch.assert_called_once()
        self.assertEqual(watch.dispatch.call_args.args[0],self.key)

    def test_paused_unrelated_and_untrusted(self):
        self.commit('notes.md',{})
        watch.tick()
        self.request('paused')
        watch.tick()
        self.key='../unsafe'
        self.request()
        with self.assertRaises(RuntimeError):
            watch.tick()
        watch.dispatch.assert_not_called()

    def test_active_and_recovery(self):
        work=self.local/watch.P/'BenchRuns'
        work.mkdir()
        receipt=work/(self.key+'.json')
        receipt.write_text('{"status":"started"}')
        with (work/'relay.lock').open('a') as lock:
            watch.fcntl.flock(lock,watch.fcntl.LOCK_EX)
            watch.tick()
        watch.dispatch.assert_not_called()
        receipt.write_text('{"status":"passed"}')
        with self.assertRaises(RuntimeError):
            watch.tick()
        watch.tick()
        watch.dispatch.assert_called_once()
        self.assertEqual(watch.dispatch.call_args.args[2],'package')

    def test_no_loop_on_failure(self):
        watch.dispatch.side_effect=RuntimeError('blocked')
        with self.assertRaises(RuntimeError):
            watch.tick()
        for _ in range(12):
            watch.tick()
        watch.dispatch.assert_called_once()

    def test_install(self):
        with patch.object(watch,'PLIST',self.state/'test.plist'),patch.object(watch,'check_repo'),patch.object(watch,'tick'),patch.object(watch.sp,'run'),patch.object(watch.sp,'check_output',return_value='--ephemeral --approve-for-me --sandbox'):
            watch.install()
            spec=watch.plistlib.loads(watch.PLIST.read_bytes())
            self.assertEqual(spec['StartInterval'],300)
            self.assertEqual(spec['ProgramArguments'][-1],'poll')
            watch.dispatch.assert_not_called()


if __name__=='__main__':
    unittest.main()
