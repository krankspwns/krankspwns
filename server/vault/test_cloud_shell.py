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

    def test_no_implicit_launch(self):
        with self.assertRaises(SystemExit):
            self.attempt('micro', '')
        with self.assertRaises(SystemExit):
            self.attempt('paid')
        self.assertFalse(self.writes)


if __name__ == '__main__':
    unittest.main()
