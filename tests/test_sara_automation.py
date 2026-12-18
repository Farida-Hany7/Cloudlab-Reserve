"""Local unit-style control-flow tests with simulated CLI tools; no cloud or Docker access."""
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
INSTANCE = "i-0123456789abcdef0"

AWS = r"""#!/usr/bin/env python3
import json, os, sys
args = sys.argv[1:]
with open(os.environ['MOCK_CALLS'], 'a') as f: f.write('aws ' + ' '.join(args) + '\n')
if 'describe-instances' in args:
    if os.environ.get('MOCK_AWS_FAIL') == '1':
        print('AccessDenied (simulated)', file=sys.stderr); sys.exit(254)
    print(json.dumps([{'InstanceId':'i-0123456789abcdef0','Type':'t3.micro','State':'running'}]))
elif 'describe-volumes' in args:
    print(json.dumps([{'VolumeId':'vol-example','SizeGiB':20,'Type':'gp3'}]))
elif 'get-bucket-versioning' in args:
    print(json.dumps({'Status':'Enabled'}))
else:
    sys.exit(2)
"""

DOCKER = r"""#!/usr/bin/env python3
import os, sys
from pathlib import Path
args=sys.argv[1:]
state=Path(os.environ['MOCK_STATE'])
with open(os.environ['MOCK_CALLS'], 'a') as f: f.write('docker ' + ' '.join(args) + '\n')
if args[0]=='compose':
    args=args[5:]
    cmd=args[0]
    modern=os.environ.get('MOCK_LAYOUT')=='modern'
    backend='app' if modern else 'backend'
    frontend='web' if modern else 'frontend'
    if cmd=='config': print('db\n'+backend+'\n'+frontend)
    elif cmd=='port': print('0.0.0.0:80' if modern else '0.0.0.0:3000')
    elif cmd=='stop':
        assert args[1]==backend
        state.write_text('exited')
    elif cmd=='start':
        assert args[1]==backend
        state.write_text('running')
    elif cmd=='ps':
        if '-q' in args:
            if args[-1]==backend: print('backendid')
            else: print('dbid\nfrontendid'+('\nbackendid' if state.read_text()=='running' else ''))
        else: print('simulated compose ps: '+state.read_text())
    elif cmd=='logs': print('simulated logs')
    else: sys.exit(2)
elif args[0]=='inspect': print(state.read_text())
elif args[0]=='stats':
    if state.read_text()=='exited' and os.environ.get('MOCK_STATS_FAIL')=='1':
        print('simulated stats failure',file=sys.stderr); sys.exit(3)
    print('simulated stats')
else: sys.exit(2)
"""

CURL = r"""#!/usr/bin/env python3
import json, os, sys
from pathlib import Path
args=sys.argv[1:]
state=Path(os.environ['MOCK_STATE']).read_text()
path=Path(args[args.index('-o')+1])
if state=='running' and os.environ.get('MOCK_BAD_BASELINE')!='1':
    path.write_text(json.dumps({'status':'ok','database':'connected'}))
    print('200',end='')
else:
    path.write_text('simulated unavailable')
    print('502',end='')
"""

class AutomationTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.home=Path(self.tmp.name)
        self.bin=self.home/'bin'
        self.bin.mkdir()
        self.calls=self.home/'calls.txt'
        self.state=self.home/'state'
        self.state.write_text('running')
        self.compose=self.home/'compose.yaml'
        self.compose.write_text('services: {}\n')
        for name, content in [('aws',AWS),('docker',DOCKER),('curl',CURL)]:
            p=self.bin/name
            p.write_text(content)
            p.chmod(0o755)
        self.env=dict(os.environ, PATH=str(self.bin)+os.pathsep+os.environ['PATH'],
                      MOCK_CALLS=str(self.calls),MOCK_STATE=str(self.state))
        self.out=self.home/'evidence'

    def tearDown(self):
        self.tmp.cleanup()

    def run_script(self, name, args, **settings):
        return subprocess.run(['bash',str(ROOT/'scripts'/name),*args],
                              cwd=ROOT,env=dict(self.env,**settings), text=True,
                              stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=10)

    def inventory(self, **settings):
        return self.run_script('aws_inventory.sh',
            ['--region','us-east-1','--instance-id',INSTANCE,'--bucket','cloudlab-example',
             '--output-dir',str(self.out)], **settings)

    def recovery(self, **settings):
        return self.run_script('t8_recovery.sh',
            ['--compose-file',str(self.compose),'--confirm-stop','--output-dir',str(self.out)],**settings)

    def test_t7_three_calls_and_evidence(self):
        p=self.inventory()
        self.assertEqual(p.returncode,0,p.stdout+p.stderr)
        self.assertEqual(len(self.calls.read_text().splitlines()),3)
        self.assertIn('T7 PASS',(self.out/'summary.txt').read_text())
        self.assertEqual(json.loads((self.out/'03_s3.json').read_text())['Status'],'Enabled')

    def test_t7_rejects_missing_input_before_cli(self):
        p=self.run_script('aws_inventory.sh',['--region','us-east-1'])
        self.assertNotEqual(p.returncode,0)
        self.assertFalse(self.calls.exists())

    def test_t7_stops_after_cloud_error(self):
        p=self.inventory(MOCK_AWS_FAIL='1')
        self.assertNotEqual(p.returncode,0)
        self.assertEqual(len(self.calls.read_text().splitlines()),1)
        self.assertIn('AccessDenied',(self.out/'01_ec2.stderr.txt').read_text())
        self.assertNotIn('T7 PASS',(self.out/'summary.txt').read_text())

    def test_t8_repo_layout(self):
        p=self.recovery()
        self.assertEqual(p.returncode,0,p.stdout+p.stderr)
        self.assertEqual(self.state.read_text(),'running')
        self.assertEqual((self.out/'before.http.txt').read_text().strip(),'200')
        self.assertEqual((self.out/'during.http.txt').read_text().strip(),'502')
        self.assertEqual((self.out/'after.http.txt').read_text().strip(),'200')
        self.assertIn('T8 PASS',(self.out/'summary.txt').read_text())
        self.assertIn(' stop backend',self.calls.read_text())
        self.assertTrue((self.out/'during.stats.txt').exists())

    def test_t8_alternate_layout(self):
        p=self.recovery(MOCK_LAYOUT='modern')
        self.assertEqual(p.returncode,0,p.stdout+p.stderr)
        self.assertIn(' stop app',self.calls.read_text())
        self.assertIn(' start app',self.calls.read_text())

    def test_t8_unhealthy_baseline_does_not_stop(self):
        p=self.recovery(MOCK_BAD_BASELINE='1')
        self.assertNotEqual(p.returncode,0)
        self.assertNotIn(' stop ',self.calls.read_text())

    def test_t8_recovers_on_diagnosis_error(self):
        p=self.recovery(MOCK_STATS_FAIL='1')
        self.assertNotEqual(p.returncode,0)
        self.assertEqual(self.state.read_text(),'running')
        self.assertIn('Emergency restoration',(self.out/'summary.txt').read_text())

    def test_t8_requires_confirmation_before_docker(self):
        p=self.run_script('t8_recovery.sh',['--compose-file',str(self.compose)])
        self.assertNotEqual(p.returncode,0)
        self.assertFalse(self.calls.exists())

if __name__=='__main__':
    unittest.main()
