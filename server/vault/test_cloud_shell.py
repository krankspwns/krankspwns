"""Run with python3 -B server/vault/test_cloud_shell.py. No live OCI calls."""
import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import cloud_shell as installer


class Retry(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.key = self.root / 'ssh'
        self.key.touch()
        self.key.with_suffix('.pub').touch()
        self.tenant = 'ocid1.tenancy.oc1..fixture'
        self.state = self.root / (self.tenant + '.json')
        self.saved = {k: k for k in ['network', 'gateway', 'route', 'subnet', 'firewall']}
        self.state.write_text(json.dumps(self.saved))
        self.writes = []
        self.ip = '1.1.1.1/32'

    def cli(self, command, *args):
        if command == 'compute instance launch':
            self.writes.append(args)
            return {'id': 'vm'}
        if command == 'network security-list update':
            self.writes.append(json.loads(args[args.index('--ingress-security-rules')+1]))
            return {}
        return {
            'iam availability-domain list': [{'name': 'ad-1'}],
            'iam tenancy get': {'name': 'demo'},
            'iam region-subscription list': [{'is-home-region': True, 'region-name': installer.REGION, 'status': 'READY'}],
            'iam compartment list': [], 'compute instance list': [], 'bv volume list': [], 'bv boot-volume list': [],
            'network vcn list': [{'display-name': installer.NAME, 'id': 'network', 'lifecycle-state': 'AVAILABLE'}],
            'network security-list get': {'vcn-id': 'network', 'display-name': installer.NAME, 'compartment-id': self.tenant,
                'ingress-security-rules': [{'protocol': '6', 'source': self.ip if p == 22 else '0.0.0.0/0',
                    'tcp-options': {'destination-port-range': {'min': p, 'max': p}}} for p in [22, 80, 443]]},
            'compute image list': [{'display-name': 'Ubuntu-'+tag, 'lifecycle-state': 'AVAILABLE', 'id': tag}
                                   for tag in ['aarch64', 'amd64']],
            'compute instance get': {'display-name': installer.NAME, 'compartment-id': self.tenant,
                                     'lifecycle-state': 'RUNNING', 'id': 'vm'},
            'compute instance list-vnics': [{'public-ip': '192.0.2.1', 'is-primary': True}],
        }[command]

    def attempt(self, mode, *answers):
        old = os.umask(0o077)
        self.addCleanup(os.umask, old)
        with patch.dict(os.environ, OCI_TENANCY=self.tenant), patch.multiple(
                installer, ROOT=self.root, KEY=self.key, oci=self.cli, bundle=lambda: b'',
                connect=lambda *a: None, get=lambda url: b'1.1.1.1'), patch('builtins.input', side_effect=answers):
            installer.main('demo', mode)

    def test_micro_retry(self):
        self.attempt('micro', 'FREE')
        launch, = self.writes
        self.assertIn(installer.MICRO, launch)
        self.assertIn('amd64', launch)
        self.assertNotIn('--shape-config', launch)
        self.assertIn('subnet', launch)

    def test_arm_retry(self):
        self.attempt('a1', 'FREE')
        launch, = self.writes
        self.assertIn(installer.SHAPE, launch)
        self.assertIn('aarch64', launch)
        self.assertIn('--shape-config', launch)

    def test_changed_source(self):
        self.ip = '8.8.8.8/32'
        with self.assertRaises(SystemExit):
            self.attempt('micro', 'FREE', 'no')
        self.assertFalse(self.writes)
        self.attempt('micro', 'FREE', 'MOVE')
        rules, launch = self.writes
        self.assertEqual(rules[0]['source'], '1.1.1.1/32')
        self.assertIn(installer.MICRO, launch)

    def auto(self, outcomes, wait=None):
        original = self.cli

        def simulate(command, *args):
            answer = original(command, *args)
            if command == 'compute instance launch':
                outcome = next(outcomes)
                if outcome:
                    raise outcome
            return answer

        with patch.object(self, 'cli', simulate), patch.object(installer.time, 'sleep', side_effect=wait) as sleep:
            self.attempt('auto', 'FREE')
            return [round(c[0][0]) for c in sleep.call_args_list]

    def test_auto_first_success(self):
        self.assertEqual(self.auto(iter([None])), [])
        self.assertEqual(len(self.writes), 1)
        self.assertIn(installer.SHAPE, self.writes[0])
        self.assertEqual(json.loads(self.state.read_text()), dict(self.saved, vm='vm'))

    def test_auto_alternates_then_stops(self):
        capacity = installer.LaunchRejected('Out of host capacity')
        self.assertEqual(self.auto(iter([capacity]*5 + [None])), [300, 600, 1200, 1800, 1800])
        self.assertEqual(len(self.writes), 6)
        for idx, args in enumerate(self.writes):
            self.assertIn(installer.MICRO if idx % 2 else installer.SHAPE, args)
            self.assertIn('amd64' if idx % 2 else 'aarch64', args)
        self.assertEqual(json.loads(self.state.read_text())['vm'], 'vm')

    def test_auto_rate_limit_resume(self):
        with self.assertRaises(KeyboardInterrupt):
            self.auto(iter([installer.LaunchRejected('Rate limited')]), KeyboardInterrupt)
        self.assertEqual(len(self.writes), 1)
        self.assertEqual(self.auto(iter([None])), [1200])
        self.assertIn(installer.MICRO, self.writes[1])

    def test_auto_unknown_outcome(self):
        with self.assertRaisesRegex(SystemExit, 'outcome unknown'):
            self.auto(iter([TimeoutError()]))
        state = json.loads(self.state.read_text())
        self.assertIn('pending', state)
        with self.assertRaisesRegex(SystemExit, 'outcome unknown'):
            self.auto(iter([]))
        self.assertEqual(len(self.writes), 1)
        found = {'id':'accepted', 'display-name':installer.NAME, 'freeform-tags':{'VaultRushLaunch':state['pending']}}
        with patch.object(installer, 'oci', return_value=[found]):
            installer.recover(self.state, state, [])
        self.assertEqual(json.loads(self.state.read_text()), dict(self.saved, vm='accepted'))

    def test_auto_non_capacity_error(self):
        with self.assertRaisesRegex(SystemExit, 'Launch denied'):
            self.auto(iter([installer.LaunchRejected('Launch denied: LimitExceeded')]))
        self.assertEqual(len(self.writes), 1)

    def test_recheck_before_retry(self):
        original = self.cli

        def busy(command, *args):
            if self.writes and command == 'compute instance list':
                return [{'lifecycle-state': 'PROVISIONING'}]
            return original(command, *args)

        with patch.object(self, 'cli', busy), self.assertRaisesRegex(SystemExit, 'existing instance'):
            self.auto(iter([installer.LaunchRejected('Out of host capacity')]))
        self.assertEqual(len(self.writes), 1)

    def test_lock(self):
        with (self.root / 'setup.lock').open('a') as lock:
            installer.fcntl.flock(lock, installer.fcntl.LOCK_EX)
            with self.assertRaisesRegex(SystemExit, 'already running'):
                self.attempt('auto', 'FREE')
        self.assertFalse(self.writes)

    def test_oci_errors(self):
        for status, code, message, expected in [
            (500, 'InternalError', 'Out of host capacity.', 'Out of host capacity'),
            (429, 'TooManyRequests', 'Too many requests for the tenant', 'Rate limited'),
        ]:
            error = {'status':status, 'code':code, 'message':message, 'operation_name':'launch_instance'}
            with patch.object(installer.subprocess, 'run') as run:
                run.return_value.returncode = 1
                run.return_value.stderr = 'ServiceError:\n' + json.dumps(error)
                with self.assertRaisesRegex(installer.LaunchRejected, expected):
                    installer.oci('compute instance launch')
                self.assertIn('--no-retry', run.call_args[0][0])

    def test_background_survives_parent_and_stops(self):
        # Exercise actual fork, file locks and redirected terminal descriptors.
        # A future deadline keeps the worker away from any launch request.
        import subprocess
        import sys
        import time
        env = dict(os.environ, HOME=str(self.root))
        script = str(Path(installer.__file__).resolve())
        child = """
import cloud_shell as c, sys
import time
def run(account, mode):
    worker = c.detach()
    if worker is None:
        return
    c.check_usage = lambda *args: sys.exit('unexpected launch')
    c.launch(None, {'retry_at':time.time()+30}, [], None, None, {}, mode)
c.setup = run
c.main('test', 'bg')
"""
        ready = subprocess.check_output([sys.executable, '-B', '-c', child], env=env,
                                        cwd=Path(script).parent, text=True, timeout=8)
        self.assertIn('Background started', ready)

        def control(command):
            return subprocess.check_output([sys.executable, '-B', script, command], text=True, env=env)

        self.assertIn('Background worker running', control('status'))
        with (self.root / '.vault-rush-sg' / 'setup.lock').open('a') as lock:
            with self.assertRaises(BlockingIOError):
                installer.fcntl.flock(lock, installer.fcntl.LOCK_EX | installer.fcntl.LOCK_NB)
        self.assertIn('Stop requested', control('stop'))
        for _ in range(32):
            time.sleep(.2)
            if 'No background worker running' in control('status'):
                break
        result = control('status')
        self.assertIn('No background worker running', result)
        self.assertIn('Background retries stopped', result)

    def test_no_detach_before_confirmation(self):
        with patch.object(installer, 'detach') as detach:
            with self.assertRaises(SystemExit):
                self.attempt('bg', '')
            detach.assert_not_called()
        self.assertFalse(self.writes)

    def test_mac_reuses_remote_network(self):
        self.state.unlink()
        original = self.cli
        kinds = {'internet-gateway':'gateway', 'security-list':'firewall',
                 'route-table':'route', 'subnet':'subnet'}

        def discover(command, *args):
            if command == 'network vcn list':
                return [dict(original(command, *args)[0], **{'cidr-block':'10.167.0.0/16'})]
            if command.startswith('network ') and command.endswith(' list'):
                return [{'vcn-id':'network', 'display-name':installer.NAME, 'lifecycle-state':'AVAILABLE',
                         'compartment-id':self.tenant, 'id':kinds[command.split()[1]],
                         'cidr-block':'10.167.1.0/24', 'route-table-id':'route', 'security-list-ids':['firewall']}]
            return original(command, *args)

        with patch.object(installer.sys, 'platform', 'darwin'), patch.object(self, 'cli', discover):
            self.attempt('mac', 'FREE')
        self.assertEqual(len(self.writes), 1)
        self.assertEqual(json.loads(self.state.read_text()), dict(self.saved, vm='vm'))

    def test_mac_refuses_missing_network(self):
        with self.assertRaises(SystemExit):
            installer.discover_network([], self.tenant, [])

    def test_mac_login(self):
        def login(cmd, **options):
            self.assertEqual(cmd[:3], ['oci', 'session', 'authenticate'])
            self.assertIn('demo', cmd)
            path = Path(cmd[cmd.index('--config-location')+1])
            path.write_text('[VaultRush]\ntenancy='+self.tenant+'\nsecurity_token_file=temp\n')

        with patch.dict(os.environ, OCI_CLI_PROFILE='untouched'), patch.object(installer.sys, 'platform', 'darwin'), \
                patch.object(installer, 'ROOT', self.root), patch('builtins.input', return_value='demo'), \
                patch('shutil.which', return_value='/usr/local/bin/oci'), patch.object(installer, 'main') as main, \
                patch.object(installer.subprocess, 'run', side_effect=login), patch.object(installer.subprocess, 'Popen') as awake:
            installer.mac_start()
            main.assert_called_once_with('demo', 'mac')
            self.assertEqual(os.environ['OCI_CLI_AUTH'], 'security_token')
            self.assertFalse(Path(os.environ['OCI_CLI_CONFIG_FILE']).exists())
            awake.return_value.terminate.assert_called_once()

    def test_no_implicit_launch(self):
        with self.assertRaises(SystemExit):
            self.attempt('micro', '')
        with self.assertRaises(SystemExit):
            self.attempt('paid')
        self.assertFalse(self.writes)


if __name__ == '__main__':
    unittest.main()
