"""Exercise the distributable directory in isolation, with no repository imports."""
import csv
import json
import shutil
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / 'skills' / 'nourishcare-review'


class SkillTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.root = Path(cls.tmp.name)
        cls.addClassCleanup(cls.tmp.cleanup)
        shutil.copytree(SKILL, cls.root / 'isolated copy')
        cls.script = cls.root / 'isolated copy/scripts/review.py'

    def call(self, *args, invalid=False):
        run = subprocess.run([sys.executable, str(self.script), '--json', *args],
                             cwd=self.root, capture_output=True, text=True)
        if invalid:
            self.assertNotEqual(run.returncode, 0)
            self.assertEqual(run.stdout, '')
            self.assertNotIn('Traceback', run.stderr)
            return
        self.assertEqual(run.returncode, 0, run.stderr)
        return json.loads(run.stdout)

    def test_engine_identity(self):
        self.assertEqual((SKILL/'scripts/engine.js').read_bytes(), (ROOT/'src/engine.js').read_bytes())

    def test_whole_schedule(self):
        out = self.call('--gaps','3')
        self.assertEqual((out['complete'], out['scheduled'], out['incomplete'], out['uneatenMains']),
                         (224,350,126,52))
        self.assertEqual(out['status'],'withheld')
        self.assertNotIn('comparison',out)
        self.assertEqual([c['needed'] for c in out['coverage']],[12,10])
        self.assertEqual(len(out['gapSample']),3)
        self.assertEqual(out['gapSample'][0]['missing'],['main'])

    def test_example(self):
        comp = self.call('--example','R01','--points','17','18')['comparison']
        self.assertEqual(comp['fixedAt25'],'Fragile')
        self.assertAlmostEqual(comp['firstTiePoints'],100*9.925/55.9)
        self.assertEqual([s['outcome'] for s in comp['scenarios']],['No reversal','Reversal possible'])
        self.assertAlmostEqual(comp['means'][1]['estimatedG'],24.765)
        self.assertAlmostEqual(comp['scenarios'][1]['maxDifferenceG'],.137)
        self.assertNotIn('comparison',self.call('--example','R02'))

    def fixture(self,lines,count,invalid=False):
        path = self.root / 'synthetic fixture.csv'
        with path.open('w',newline='') as f:
            writer = csv.writer(f)
            writer.writerow('resident date main_code main_eaten rice_eaten broccoli_eaten'.split())
            writer.writerows(lines)
        before = path.read_bytes()
        out = self.call('--csv',str(path),'--residents',str(count),'--start','2025-09-07',
                        '--days','1',invalid=invalid)
        self.assertEqual(path.read_bytes(),before)
        return out

    def test_custom_threshold_and_zero(self):
        rows = [[f'R{i+1:02d}','2025-09-07',('18-323' if i<10 else '16-373'),
                 (1 if i<10 else 0),1,(1 if i%10<7 else '')] for i in range(20)]
        out = self.fixture(rows,20)
        self.assertEqual(out['uneatenMains'],10)
        self.assertEqual(out['comparison']['fixedAt25'],'Robust')
        rows[0][3]=''
        self.assertNotIn('comparison',self.fixture(rows,20))
        out = self.fixture(rows[:1],1)
        self.assertEqual(out['status'],'withheld')
        self.assertIsNone(out['coverage'][1]['needed'])

    def test_reject_bad_inputs(self):
        row = ['R01','2025-09-07','18-323','0.25',1,1]
        for index,value in [(0,'name'),(1,'2025-09-08'),(2,''),(2,'16-372'),(3,'1.1'),
                            (3,'1.000000000000000001'),(4,'-1'),(5,'NaN')]:
            with self.subTest(index=index,value=value):
                bad = row.copy()
                bad[index] = value
                self.fixture([bad],1,invalid=True)
        self.fixture([row,row],1,invalid=True)
        self.fixture([row],2,invalid=True)
        self.call('--points','26',invalid=True)
        self.call('--gaps','21',invalid=True)
        self.call('--csv','missing.csv',invalid=True)


if __name__ == '__main__':
    unittest.main(verbosity=2)
