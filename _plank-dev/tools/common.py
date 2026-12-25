import os,sys,shutil,subprocess
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))+'/..')
from build import assemble
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
def ready(d):
    """Puts a runnable copy of games/<d> in /tmp/plank/<d> and returns its folder."""
    o='/tmp/plank/'+d;shutil.rmtree(o,ignore_errors=True);os.makedirs('/tmp/plank',exist_ok=True);assemble(d,o,False);return o
