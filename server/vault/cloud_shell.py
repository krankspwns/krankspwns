"""Interactive Oracle Cloud Shell installer. No API keys or inbound admin wildcard."""
import fcntl
import hashlib
import io
import ipaddress
import json
import os
from pathlib import Path
import secrets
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


class LaunchRejected(Exception):
    """Oracle explicitly rejected this launch before accepting an instance."""


def oci(action, *args):
    cmd = ['oci', *action.split(), *args, '--region', REGION, '--output', 'json']
    if action == 'compute instance launch':
        # Exactly one launch request. Let our loop control backoff and shape choice.
        proc = subprocess.run(cmd + ['--no-retry'], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        if proc.returncode:
            try:
                error, _ = json.JSONDecoder().raw_decode(proc.stderr[proc.stderr.index('{'):])
            except ValueError:
                error = {}
            if error.get('operation_name') == 'launch_instance':
                if error.get('status') == 500 and 'out of host capacity' in error.get('message', '').lower():
                    raise LaunchRejected('Out of host capacity')
                if error.get('status') == 429 and error.get('code') == 'TooManyRequests':
                    raise LaunchRejected('Rate limited')
                if error.get('status') in (400, 401, 403, 404):
                    raise LaunchRejected('Launch denied: ' + str(error.get('code')))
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
        sys.exit('SSH unavailable. Keep your SSH key. Do not create a second VM.')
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
        require(input('SSH source IP changed. Type MOVE to replace the prior SSH /32 with this one: ') == 'MOVE',
                'SSH rules left unchanged.')
        oci('network security-list update', '--security-list-id', resources['firewall'],
            '--ingress-security-rules', json.dumps(ingress), '--force', '--wait-for-state', 'AVAILABLE')


def save(state, resources):
    temp = state.with_suffix('.tmp')
    temp.write_text(json.dumps(resources))
    temp.replace(state)


def check_usage(scope, tenant):
    # Quotas do not establish pricing. Stop if another instance or disk appears.
    children = oci('iam compartment list', *scope, '--compartment-id-in-subtree', 'true', '--all')
    for cid in [tenant] + [x['id'] for x in children if x['lifecycle-state'] == 'ACTIVE']:
        for kind, action in [('instance', 'compute instance list'), ('volume', 'bv volume list'),
                             ('boot volume', 'bv boot-volume list')]:
            entries = oci(action, '--compartment-id', cid, '--all')
            require(all(x['lifecycle-state'] == 'TERMINATED' for x in entries),
                    'Found existing ' + kind + '. Check available free usage before proceeding.')


def image_id(scope, shape):
    images = oci('compute image list', *scope, '--shape', shape, '--operating-system', 'Canonical Ubuntu',
                 '--operating-system-version', '24.04', '--sort-by', 'TIMECREATED', '--sort-order', 'DESC', '--all')
    for image in images:
        name = image['display-name'].lower()
        if ('aarch64' in name) == (shape == SHAPE) and 'minimal' not in name and image['lifecycle-state'] == 'AVAILABLE':
            return image['id']
    sys.exit('Compatible Ubuntu 24.04 image unavailable for ' + shape + '.')


def record_vm(state, resources, vm_id):
    resources['vm'] = vm_id
    for k in ('pending', 'retry_at', 'failures', 'next_shape'):
        resources.pop(k, None)
    save(state, resources)
    print('Oracle accepted the VM. Launch retries stopped.', flush=True)


def recover(state, resources, scope):
    # A lost reply or interrupted launch is not evidence of a failed launch.
    instances = oci('compute instance list', *scope, '--all')
    matches = [p for p in instances if p['display-name'] == NAME and
               (p.get('freeform-tags') or {}).get('VaultRushLaunch') == resources['pending']]
    require(len(matches) == 1, 'Previous launch outcome unknown. No further launch. Check Compute > Instances '
            'and run this command again once the instance is visible.')
    record_vm(state, resources, matches[0]['id'])


def background_control(command):
    """Check the worker lock instead of trusting a PID left by an old shell."""
    if not ROOT.exists():
        print('No background run yet.')
        return
    with (ROOT / 'background.lock').open('a') as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            if command == 'stop':
                (ROOT / 'stop').touch()
                print('Stop requested. No further retries. Any pending launch or installation may finish.')
                return
            print('Background worker running.')
        else:
            print('No background worker running. Last log below if available.')
    log = ROOT / 'background.log'
    if log.exists():
        from collections import deque
        with log.open(errors='replace') as lines:
            print(''.join(deque(lines, maxlen=10)).rstrip())


def detach():
    """Fork only after all interactive checks. The child inherits setup.lock."""
    worker = (ROOT / 'background.lock').open('a')
    fcntl.flock(worker, fcntl.LOCK_EX | fcntl.LOCK_NB)
    stop = ROOT / 'stop'
    if stop.exists():
        stop.unlink()
    reader, writer = os.pipe()
    sys.stdout.flush()
    sys.stderr.flush()
    if os.fork():
        os.close(writer)
        ready = os.read(reader, 1)
        os.close(reader)
        worker.close()
        require(ready == b'1', 'Could not start worker. Check the background log.')
        print('Background started. You can close Safari. Oracle must keep Cloud Shell running.')
        print('Check: python3 ' + Path(sys.argv[0]).name + ' status')
        return None
    os.close(reader)
    os.setsid()
    with open(os.devnull, 'rb') as empty, (ROOT / 'background.log').open('w') as log:
        os.dup2(empty.fileno(), 0)
        os.dup2(log.fileno(), 1)
        os.dup2(log.fileno(), 2)
    sys.stdout.reconfigure(line_buffering=True)
    print('Background started at ' + time.strftime('%Y-%m-%d %H:%M UTC', time.gmtime()))
    os.write(writer, b'1')
    os.close(writer)
    return worker


def check_stop():
    require(not (ROOT / 'stop').exists(), 'Background retries stopped. Saved progress retained.')


def launch(state, resources, scope, tenant, ad, images, mode):
    background = mode == 'bg'
    shape = resources.get('next_shape', SHAPE) if mode in ('auto', 'bg', 'mac') else next(iter(images))
    last_refresh = time.time()
    while True:
        delay = resources.get('retry_at', 0) - time.time()
        if delay > 0:
            due = time.strftime('%H:%M:%S UTC', time.gmtime(resources['retry_at']))
            print('Next attempt: ' + shape + ' at ' + due, flush=True)
            if background:
                while delay > 0:
                    check_stop()
                    time.sleep(min(5, delay))
                    delay = resources['retry_at'] - time.time()
            else:
                time.sleep(delay)
        if background:
            check_stop()
        if mode == 'mac' and time.time() - last_refresh >= 15 * 60:
            # Oracle decides the maximum session lifetime. Stop if it expires.
            subprocess.run(['oci', 'session', 'refresh'], check=True)
            last_refresh = time.time()
        check_usage(scope, tenant)
        if background:
            check_stop()
        config = ['--shape-config', '{"ocpus":1,"memoryInGBs":4}'] if shape == SHAPE else []
        print('Trying ' + shape, flush=True)
        resources['pending'] = secrets.token_hex(16)
        save(state, resources)
        try:
            vm = oci('compute instance launch', *scope, '--display-name', NAME, '--availability-domain', ad,
                     '--shape', shape, *config, '--image-id', images[shape],
                     '--boot-volume-size-in-gbs', '50', '--subnet-id', resources['subnet'],
                     '--assign-public-ip', 'true', '--assign-private-dns-record', 'false',
                     '--freeform-tags', json.dumps({'VaultRushLaunch': resources['pending']}),
                     '--ssh-authorized-keys-file', str(KEY)+'.pub')
        except LaunchRejected as err:
            del resources['pending']
            if str(err) not in ('Out of host capacity', 'Rate limited'):
                save(state, resources)
                sys.exit(str(err))
            failures = resources.get('failures', 0) + 1
            minutes = min(30, 5 * 2**min(failures-1, 3))
            if str(err) == 'Rate limited':
                minutes = max(20, minutes)
            shape = MICRO if shape == SHAPE else SHAPE
            resources.update(failures=failures, next_shape=shape, retry_at=time.time()+minutes*60)
            save(state, resources)
            print(str(err) + '. Network saved.', flush=True)
            if mode not in ('auto', 'bg', 'mac'):
                sys.exit('Single attempt complete. Retry later.')
        except (OSError, subprocess.CalledProcessError, ValueError, KeyError):
            recover(state, resources, scope)
            return
        else:
            record_vm(state, resources, vm['id'])
            return


def discover_network(scope, tenant, vcns):
    """Reuse only the dedicated network made by the Cloud Shell installer."""
    matches = [v for v in vcns if v['display-name'] == NAME and v['lifecycle-state'] == 'AVAILABLE']
    require(len(matches) == 1 and matches[0]['cidr-block'] == '10.167.0.0/16',
            'Expected exactly one saved Vault Rush network in Singapore. No resources created.')
    network = matches[0]['id']
    found = {'network': network}
    for key, kind in [('gateway', 'internet-gateway'), ('route', 'route-table'),
                      ('firewall', 'security-list'), ('subnet', 'subnet')]:
        listed = oci('network ' + kind + ' list', *scope, '--vcn-id', network, '--all')
        options = [r for r in listed if r['display-name'] == NAME and r['lifecycle-state'] == 'AVAILABLE'
                   and r['compartment-id'] == tenant and r['vcn-id'] == network]
        require(len(options) == 1, 'Cannot identify saved ' + key + '. Stopped.')
        item = options[0]
        found[key] = item['id']
    require(item['cidr-block'] == '10.167.1.0/24' and item['route-table-id'] == found['route']
            and item['security-list-ids'] == [found['firewall']], 'Unexpected subnet configuration.')
    print('Found the existing Vault Rush network. No Cloud Shell keys will be copied.')
    return found


def mac_start():
    import configparser
    import shutil
    import tempfile

    require(sys.platform == 'darwin', 'Use this launcher on macOS.')
    os.umask(0o077)
    ROOT.mkdir(mode=0o700, exist_ok=True)
    print('Vault Rush Singapore — Mac Studio')
    print('Stop any Cloud Shell retry first. The Mac will use its own SSH key.')
    account = input('Oracle cloud account name (not email or password): ').strip()
    require(account and account.isascii() and account.isalnum(), 'Expected an alphanumeric cloud account name.')
    env_bin = ROOT / 'cli' / 'bin'
    if not shutil.which('oci'):
        if not (env_bin / 'oci').exists():
            require(input('Install Oracle CLI in a private Python environment under ~/.vault-rush-sg? [y/N] ').lower() == 'y',
                    'Oracle CLI required.')
            subprocess.run([sys.executable, '-m', 'venv', str(env_bin.parent)], check=True)
            subprocess.run([str(env_bin / 'python'), '-m', 'pip', 'install', 'oci-cli'], check=True)
        os.environ['PATH'] = str(env_bin) + os.pathsep + os.environ['PATH']

    # A one-run browser session. Keep the normal ~/.oci/config untouched.
    for name in list(os.environ):
        if name.startswith('OCI_CLI_') or name == 'OCI_TENANCY':
            del os.environ[name]
    with tempfile.TemporaryDirectory(prefix='login-', dir=str(ROOT)) as folder:
        config_file = str(Path(folder) / 'config')
        profile = 'VaultRush'
        subprocess.run(['oci', 'session', 'authenticate', '--region', REGION, '--tenancy-name', account,
                        '--profile-name', profile, '--config-location', config_file,
                        '--token-location', folder], check=True)
        config = configparser.RawConfigParser()
        config.read(config_file)
        require(config.has_option(profile, 'tenancy') and config.has_option(profile, 'security_token_file'),
                'Oracle login did not complete.')
        os.environ.update(OCI_CLI_PROFILE=profile, OCI_CLI_CONFIG_FILE=config_file,
                          OCI_CLI_AUTH='security_token', OCI_TENANCY=config[profile]['tenancy'])
        print('Signed in. Leave Terminal open. You can close Safari and let the display sleep.')
        awake = subprocess.Popen(['/usr/bin/caffeinate', '-i', '-w', str(os.getpid())])
        try:
            main(account, 'mac')
        finally:
            awake.terminate()
            awake.wait()


def main(account, mode='a1'):
    require(mode in ('micro', 'a1', 'auto', 'bg') or (mode == 'mac' and sys.platform == 'darwin'), 'Choose micro, a1, auto or bg.')
    os.umask(0o077)
    ROOT.mkdir(mode=0o700, exist_ok=True)
    with (ROOT / 'setup.lock').open('a') as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            sys.exit('Vault Rush setup is already running in this home directory.')
        setup(account, mode)


def setup(account, mode):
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

    if 'pending' in resources and 'vm' not in resources:
        recover(state, resources, scope)

    def create(label, action, *args, wait='AVAILABLE'):
        if label not in resources:
            print('Creating', label, flush=True)
            created = oci(action, *scope, '--display-name', NAME, *args, '--wait-for-state', wait)
            resources[label] = created['id']
            save(state, resources)
        return resources[label]

    # No inbound SSH access from the rest of the internet.
    source = ipaddress.IPv4Address(get('https://checkip.amazonaws.com/').decode().strip())
    require(source.is_global, 'No public IPv4 detected.')
    ingress = [{'protocol':'6', 'source':str(source)+'/32' if p == 22 else '0.0.0.0/0',
                'tcpOptions':{'destinationPortRange':{'min':p,'max':p}}} for p in (22,80,443)]
    if 'vm' not in resources:
        check_usage(scope, tenant)
        vcns = oci('network vcn list', *scope, '--all')
        if mode == 'mac':
            found = discover_network(scope, tenant, vcns)
            require(all(resources.get(k, v) == v for k, v in found.items()), 'Saved network changed. Stopped.')
            resources.update(found)
        require(not any(v['display-name'] == NAME and v['lifecycle-state'] != 'TERMINATED'
                        and v['id'] != resources.get('network') for v in vcns),
                'A Vault Rush network already exists. Stopped to prevent duplicates.')
        shapes = (SHAPE, MICRO) if mode in ('auto', 'bg', 'mac') else (MICRO if mode == 'micro' else SHAPE,)
        images = {shape: image_id(scope, shape) for shape in shapes}
        package = bundle()
        print('Plan: one VM, 50 GB boot disk, public IPv4.')
        for shape in shapes:
            print(shape, '(AMD, 1 GB RAM)' if shape == MICRO else '(ARM, 1 OCPU, 4 GB RAM)')
        if mode in ('auto', 'bg', 'mac'):
            print('Alternate until one succeeds. Delays: 5, 10, 20, then 30 minutes. Rate limits: at least 20 minutes.')
            print('Verify BOTH shapes are Always Free. Keep Terminal open.' if mode == 'mac' else
                  'Verify BOTH shapes are Always Free. Keep Cloud Shell running.')
            if mode == 'bg':
                print('Wait for Background started before closing Safari. Oracle session limits still apply.')
            else:
                print('Ctrl+C stops retries.')
        if 'subnet' in resources:
            print('Reusing saved Vault Rush network and subnet.')
        print('Open HTTPS/HTTP; SSH restricted to this public IP. DNS via sslip.io.')
        print('Confirm Always Free coverage in Oracle including storage, IPv4 and transfer.')
        print('Trial credits do not count. If unsure or any cost is shown, stop here.')
        require(input('Type FREE only after verifying eligibility to create these resources: ') == 'FREE',
                'Stopped before creating resources.')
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
        create('subnet', 'network subnet create', '--vcn-id', vcn, '--cidr-block', subnet,
                     '--route-table-id', route, '--security-list-ids', json.dumps([rules]))
        if mode == 'bg':
            worker = detach()
            if worker is None:
                return
        launch(state, resources, scope, tenant, ads[0]['name'], images, mode)
    else:
        require(KEY.exists(), 'Original private key missing. No changes made.')
        require(input('Type REINSTALL to restart the existing Vault Rush service: ') == 'REINSTALL', 'Stopped.')
        package = bundle()
        check_ssh(resources, tenant, source, ingress)
        print('Reusing saved instance. No new resources will be created.')
    # Persist the OCID before waiting so an SSH or provisioning failure never
    # restarts the launch loop.
    for _ in range(60):
        vm = oci('compute instance get', '--instance-id', resources['vm'])
        if vm['lifecycle-state'] not in ('PROVISIONING', 'STARTING'):
            break
        time.sleep(10)
    require(vm['display-name'] == NAME and vm['compartment-id'] == tenant and vm['lifecycle-state'] == 'RUNNING',
            'Saved VM is not running or does not match. Stopped.')
    vnics = oci('compute instance list-vnics', '--instance-id', vm['id'])
    address = next((n['public-ip'] for n in vnics if n['is-primary'] and n['public-ip']), None)
    require(address, 'Missing public IPv4. Do not launch another VM.')
    connect(ipaddress.IPv4Address(address), package)


if __name__ == '__main__':
    if len(sys.argv) == 2 and sys.argv[1] in ('status', 'stop'):
        background_control(sys.argv[1])
        sys.exit(0)
    require(len(sys.argv) in (2, 3), 'Usage: python3 bg.py ACCOUNT [micro|a1|auto|bg]')
    try:
        main(*sys.argv[1:])
    except KeyboardInterrupt:
        sys.exit('Stopped. Saved network and launch state retained.')
    except (OSError, subprocess.CalledProcessError, KeyError, ValueError) as err:
        sys.exit('Setup stopped (' + type(err).__name__ + '). Check the error above. Keep ~/.vault-rush-sg for retries.')
