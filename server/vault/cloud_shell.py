"""Interactive Oracle Cloud Shell installer. No API keys or inbound admin wildcard."""
import hashlib
import io
import ipaddress
import json
import os
from pathlib import Path
import subprocess
import sys
import tarfile
import time
import urllib.request

REGION = 'ap-singapore-1'
SHAPE = 'VM.Standard.A1.Flex'
MICRO = 'VM.Standard.E2.1.Micro'
NAME = 'vault-rush-sg'
ROOT = Path.home() / '.vault-rush-sg'
KEY = ROOT / 'ssh'
SOURCE = 'https://raw.githubusercontent.com/krankspwns/krankspwns/a97f17417cad2db54b2988225af943a70db16de7/'
FILES = {
    'server/vault/index.js': '5ee9bdbe4435eeb0e24c1286e0a94c9f0e8de278de171697754755943678e43b',
    'server/vault/install.sh': '40f4f89350ae6a96d9505b354fef2e6f7d427d3896cc00ef7725d31c087f1a06',
    'server/vault/package.json': 'e391fe2688f7d0eb85ad67572d0d12e93dd475fef1a1b0150ba1cc92c9068fbf',
    'server/vault/package-lock.json': '79fc456d3080f2345c336749e530c406f10e1d7f396f782b36e81d84ee1dedc5',
    'lib/vault.js': '88b080bc44bb51365255711499d0692825ae51fb6cef143a76cc410ba534b2bc',
    'lib/vault-input.js': '587de38944af0d974dd5ee728466e284debea8004dbaa2b91904039f46f017f2',
    'public/vault/map.js': 'edacea4a0f05b08372a82256a9346e1a006d2a6a0b7220d861a4368254a9b68e',
    'public/vault/simulation.js': '4b767d8da72f0062bdc2de73d41930af806c67448f39f3375a9a0fcea15c57e6',
}


def require(ok, reason):
    if not ok:
        raise SystemExit(reason)


def oci(action, *args):
    cmd = ['oci', *action.split(), *args, '--region', REGION, '--output', 'json']
    if action == 'compute instance launch':
        proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        if proc.returncode:
            if 'out of host capacity' in proc.stderr.lower():
                sys.exit('Oracle has no capacity for the selected shape. Network saved. Retry later. '
                         'No automatic retry or shape change.')
            if 'TooManyRequests' in proc.stderr:
                sys.exit('Oracle rate limit reached. Keep the saved network and wait before retrying.')
            sys.stderr.write(proc.stderr)
            proc.check_returncode()
        result = proc.stdout
    else:
        result = subprocess.check_output(cmd, text=True)
    return json.loads(result)['data'] if result.strip() else []


def get(url):
    with urllib.request.urlopen(url, timeout=25) as response:
        return response.read()


def bundle():
    data = io.BytesIO()
    with tarfile.open(fileobj=data, mode='w:gz') as archive:
        for name, digest in FILES.items():
            raw = get(SOURCE + name)
            require(hashlib.sha256(raw).hexdigest() == digest, 'Installer file mismatch. Stopping.')
            entry = tarfile.TarInfo(name)
            entry.size = len(raw)
            archive.addfile(entry, io.BytesIO(raw))
    return data.getvalue()


def connect(ip, package):
    host = 'vault-' + str(ip).replace('.', '-') + '.sslip.io'
    print('Public hostname:', host)
    ssh = ['ssh', '-i', str(KEY), '-o', 'IdentitiesOnly=yes', '-o', 'BatchMode=yes',
           '-o', 'ConnectTimeout=6', '-o', 'StrictHostKeyChecking=accept-new',
           '-o', 'UserKnownHostsFile=' + str(ROOT / 'known_hosts'), 'ubuntu@' + str(ip)]
    print('Waiting for Ubuntu to start...')
    for _ in range(30):
        if subprocess.run(ssh + ['true'], stderr=subprocess.DEVNULL).returncode == 0:
            break
        time.sleep(5)
    else:
        sys.exit('SSH unavailable. Keep this Cloud Shell session. Do not create a second VM.')
    subprocess.run(ssh + ['mkdir -p vault && tar -xzf - -C vault'], input=package, check=True)
    subprocess.run(ssh + ['cloud-init status --wait >/dev/null; cd vault && sudo bash server/vault/install.sh ' + host], check=True)
    for _ in range(20):
        try:
            if json.loads(get('https://' + host + '/health')).get('protocol') == 1:
                print('HTTPS health check passed. Share only this URL: https://' + host)
                return
        except (OSError, ValueError):
            pass
        time.sleep(5)
    sys.exit('HTTPS pending. Check DNS and Caddy on this VM. Do not launch another.')


def check_ssh(resources, tenant, source, ingress):
    # Cloud Shell can get a different outbound IP between attempts. Only
    # replace the SSH /32 on an unmodified installer-created security list.
    if 'firewall' not in resources:
        return
    listing = oci('network security-list get', '--security-list-id', resources['firewall'])
    require(listing['vcn-id'] == resources['network'] and listing['display-name'] == NAME
            and listing['compartment-id'] == tenant, 'Saved firewall mismatch. Stopped.')
    existing = listing['ingress-security-rules']
    ports = {}
    for rule in existing:
        tcp = rule.get('tcp-options') or {}
        dest = tcp.get('destination-port-range') or {}
        require(rule['protocol'] == '6' and not rule.get('is-stateless')
                and not tcp.get('source-port-range') and not rule.get('description')
                and dest.get('min') == dest.get('max'), 'Custom firewall detected. Stopped.')
        ports[dest.get('min')] = rule['source']
    require(len(existing) == 3 and set(ports) == {22, 80, 443}
            and ports[80] == ports[443] == '0.0.0.0/0' and ports[22].endswith('/32'),
            'Custom firewall detected. Stopped.')
    if ports[22] != str(source) + '/32':
        require(input('Cloud Shell IP changed. Type MOVE to replace the prior SSH /32 with this one: ') == 'MOVE',
                'SSH rules left unchanged.')
        oci('network security-list update', '--security-list-id', resources['firewall'],
            '--ingress-security-rules', json.dumps(ingress), '--force', '--wait-for-state', 'AVAILABLE')


def main(account, mode='a1'):
    require(mode in ('micro', 'a1'), 'Choose micro or a1.')
    micro = mode == 'micro'
    shape = MICRO if micro else SHAPE
    config = [] if micro else ['--shape-config', '{"ocpus":1,"memoryInGBs":4}']
    os.umask(0o077)
    default = os.getenv('OCI_TENANCY') or os.getenv('OCI_CLI_TENANCY')
    ads = oci('iam availability-domain list', *(['--compartment-id', default] if default else []))
    require(ads, 'No Singapore availability domain. Check your region and account status.')
    tenant = default or ads[0].get('compartment-id')
    require(tenant and tenant.startswith('ocid1.tenancy.'), 'Could not verify tenancy in Cloud Shell.')
    tenancy = oci('iam tenancy get', '--tenancy-id', tenant)
    require(tenancy['name'].lower() == account.lower(), 'Cloud account mismatch. Stopped.')
    subs = oci('iam region-subscription list', '--tenancy-id', tenant)
    require(any(r['region-name'] == REGION and r['is-home-region'] and r['status'] == 'READY'
                for r in subs), 'Singapore ap-singapore-1 must be your active home region.')
    print('Verified account and Singapore home region.')
    scope = ['--compartment-id', tenant]
    subnet = '10.167.1.0/24'
    state = ROOT / (tenant + '.json')
    resources = json.loads(state.read_text()) if state.exists() else {}

    def create(label, action, *args, wait='AVAILABLE'):
        if label not in resources:
            print('Creating', label, flush=True)
            created = oci(action, *scope, '--display-name', NAME, *args, '--wait-for-state', wait)
            resources[label] = created['id']
            state.write_text(json.dumps(resources))
        return resources[label]

    # No inbound SSH access from the rest of the internet.
    source = ipaddress.IPv4Address(get('https://checkip.amazonaws.com/').decode().strip())
    require(source.is_global, 'No public Cloud Shell IPv4 detected.')
    ingress = [{'protocol':'6', 'source':str(source)+'/32' if p == 22 else '0.0.0.0/0',
                'tcpOptions':{'destinationPortRange':{'min':p,'max':p}}} for p in (22,80,443)]
    if 'vm' not in resources:
        # This is a bootstrap for an empty account. Quotas are not proof of free pricing.
        children = oci('iam compartment list', *scope, '--compartment-id-in-subtree', 'true', '--all')
        for cid in [tenant] + [x['id'] for x in children if x['lifecycle-state'] == 'ACTIVE']:
            compartment = ['--compartment-id', cid, '--all']
            for kind, action in [('instance', 'compute instance list'), ('volume', 'bv volume list'),
                                 ('boot volume', 'bv boot-volume list')]:
                entries = oci(action, *compartment)
                require(all(x['lifecycle-state'] == 'TERMINATED' for x in entries),
                        'Found existing ' + kind + '. Check available free usage before proceeding.')
        vcns = oci('network vcn list', *scope, '--all')
        require(not any(v['display-name'] == NAME and v['lifecycle-state'] != 'TERMINATED'
                        and v['id'] != resources.get('network') for v in vcns),
                'A Vault Rush network already exists. Stopped to prevent duplicates.')
        images = oci('compute image list', *scope, '--shape', shape, '--operating-system', 'Canonical Ubuntu',
                     '--operating-system-version', '24.04', '--sort-by', 'TIMECREATED', '--sort-order', 'DESC', '--all')
        # OCI returns only images compatible with the requested shape.
        image = next((i for i in images if ('aarch64' in i['display-name'].lower()) == (not micro)
                      and 'minimal' not in i['display-name'].lower() and i['lifecycle-state'] == 'AVAILABLE'), None)
        require(image, 'Compatible Ubuntu 24.04 image unavailable. No alternate shape will be launched.')
        package = bundle()
        spec = 'AMD, 1 GB RAM' if micro else 'ARM, 1 OCPU, 4 GB RAM'
        print('Plan: one ' + shape + ' (' + spec + '), 50 GB boot disk, public IPv4.')
        if 'subnet' in resources:
            print('Reusing saved Vault Rush network and subnet.')
        print('Open HTTPS/HTTP; SSH restricted to this Cloud Shell IP. DNS via sslip.io.')
        print('Confirm Always Free coverage in Oracle including storage, IPv4 and transfer.')
        print('Trial credits do not count. If unsure or any cost is shown, stop here.')
        require(input('Type FREE only after verifying eligibility to create these resources: ') == 'FREE',
                'Stopped before creating resources.')
        ROOT.mkdir(mode=0o700, exist_ok=True)
        # OCI Cloud Shell in FIPS mode rejects Ed25519. Preserve existing key pairs.
        require(KEY.exists() == KEY.with_suffix('.pub').exists(),
                'Incomplete SSH key pair. Check ~/.vault-rush-sg before proceeding.')
        if not KEY.exists():
            subprocess.run(['ssh-keygen', '-q', '-t', 'rsa', '-b', '3072', '-N', '', '-f', str(KEY)], check=True)
        vcn = create('network', 'network vcn create', '--cidr-block', '10.167.0.0/16')
        gateway = create('gateway', 'network internet-gateway create', '--vcn-id', vcn, '--is-enabled', 'true')
        route = create('route', 'network route-table create', '--vcn-id', vcn, '--route-rules',
                       json.dumps([{'destination':'0.0.0.0/0','destinationType':'CIDR_BLOCK','networkEntityId':gateway}]))
        check_ssh(resources, tenant, source, ingress)
        rules = create('firewall', 'network security-list create', '--vcn-id', vcn,
                       '--ingress-security-rules', json.dumps(ingress),
                       '--egress-security-rules', '[{"protocol":"all","destination":"0.0.0.0/0"}]')
        net = create('subnet', 'network subnet create', '--vcn-id', vcn, '--cidr-block', subnet,
                     '--route-table-id', route, '--security-list-ids', json.dumps([rules]))
        create('vm', 'compute instance launch', '--availability-domain', ads[0]['name'], '--shape', shape,
               *config, '--image-id', image['id'],
               '--boot-volume-size-in-gbs', '50', '--subnet-id', net, '--assign-public-ip', 'true', '--assign-private-dns-record', 'false',
               '--ssh-authorized-keys-file', str(KEY)+'.pub', wait='RUNNING')
    else:
        require(KEY.exists(), 'Original Cloud Shell private key missing. No changes made.')
        require(input('Type REINSTALL to restart the existing Vault Rush service: ') == 'REINSTALL', 'Stopped.')
        package = bundle()
        check_ssh(resources, tenant, source, ingress)
        print('Reusing saved instance. No new resources will be created.')
    vm = oci('compute instance get', '--instance-id', resources['vm'])
    require(vm['display-name'] == NAME and vm['compartment-id'] == tenant and vm['lifecycle-state'] == 'RUNNING',
            'Saved VM is not running or does not match. Stopped.')
    vnics = oci('compute instance list-vnics', '--instance-id', vm['id'])
    address = next((n['public-ip'] for n in vnics if n['is-primary'] and n['public-ip']), None)
    require(address, 'Missing public IPv4. Do not launch another VM.')
    connect(ipaddress.IPv4Address(address), package)


if __name__ == '__main__':
    require(len(sys.argv) in (2, 3), 'Usage: python3 sg.py ACCOUNT [micro|a1]')
    try:
        main(*sys.argv[1:])
    except (OSError, subprocess.CalledProcessError, KeyError, ValueError) as err:
        sys.exit('Setup stopped (' + type(err).__name__ + '). Check the error above. Keep ~/.vault-rush-sg for retries.')
