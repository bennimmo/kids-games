# Train a tiny digit CNN on MNIST with heavy augmentation (finger drawing is messy), export int8 weights.
import numpy as np, torch, torch.nn as nn, torch.nn.functional as F, json, base64, time
torch.manual_seed(0); np.random.seed(0)
torch.set_num_threads(4)
d = np.load('/tmp/claude-0/s/015595513170/scratchpad/mnist.npz')
xtr = torch.tensor(d['x_train'], dtype=torch.float32)[:, None] / 255.
ytr = torch.tensor(d['y_train'], dtype=torch.long)
xte = torch.tensor(d['x_test'], dtype=torch.float32)[:, None] / 255.
yte = torch.tensor(d['y_test'], dtype=torch.long)

class Net(nn.Module):
    def __init__(s):
        super().__init__()
        s.c1 = nn.Conv2d(1, 16, 3, padding=1); s.c2 = nn.Conv2d(16, 32, 3, padding=1); s.c3 = nn.Conv2d(32, 48, 3, padding=1)
        s.f1 = nn.Linear(48 * 3 * 3, 64); s.f2 = nn.Linear(64, 10); s.drop = nn.Dropout(0.25)
    def forward(s, x):
        x = F.max_pool2d(F.relu(s.c1(x)), 2)
        x = F.max_pool2d(F.relu(s.c2(x)), 2)
        x = F.max_pool2d(F.relu(s.c3(x)), 2)
        x = s.drop(F.relu(s.f1(x.flatten(1))))
        return s.f2(x)

def augment(x):
    n = x.shape[0]
    ang = (torch.rand(n) - .5) * 2 * 0.3          # ±17°
    sc = 0.8 + torch.rand(n) * 0.35
    sh = (torch.rand(n) - .5) * 0.5
    sx = sc * (0.85 + torch.rand(n) * 0.3)        # squash/stretch width
    cos, sin = torch.cos(ang), torch.sin(ang)
    th = torch.zeros(n, 2, 3)
    th[:, 0, 0] = cos / sx; th[:, 0, 1] = -sin / sc + sh; th[:, 1, 0] = sin / sx; th[:, 1, 1] = cos / sc
    th[:, :, 2] = (torch.rand(n, 2) - .5) * 0.25
    g = F.affine_grid(th, x.shape, align_corners=False)
    x = F.grid_sample(x, g, align_corners=False)
    # stroke thickness: some thicker, some thinner
    r = torch.rand(n)
    thick = F.max_pool2d(x, 3, 1, 1); thin = -F.max_pool2d(-x, 2, 1, 0)[:, :, :28, :28] if False else x
    x = torch.where((r < 0.3)[:, None, None, None], 0.5 * x + 0.5 * thick, x)
    x = torch.where((r > 0.85)[:, None, None, None], thick, x)
    return x.clamp(0, 1)

net = Net(); opt = torch.optim.Adam(net.parameters(), 2e-3)
EP = 12
sched = torch.optim.lr_scheduler.OneCycleLR(opt, 3e-3, total_steps=EP * (60000 // 128 + 1))
for ep in range(EP):
    t = time.time(); net.train(); perm = torch.randperm(60000)
    for i in range(0, 60000, 128):
        idx = perm[i:i + 128]; x = augment(xtr[idx])
        loss = F.cross_entropy(net(x), ytr[idx], label_smoothing=0.05)
        opt.zero_grad(); loss.backward(); opt.step(); sched.step()
    net.eval()
    with torch.no_grad():
        acc = (net(xte).argmax(1) == yte).float().mean().item()
        acca = (net(augment(xte)).argmax(1) == yte).float().mean().item()
    print(f'ep {ep} loss {loss.item():.3f} test {acc:.4f} test-aug {acca:.4f} {time.time()-t:.0f}s', flush=True)

# export: int8 per tensor, layer order c1 c2 c3 f1 f2 (weight, bias)
out = {'layers': []}
for name in ['c1', 'c2', 'c3', 'f1', 'f2']:
    m = getattr(net, name)
    for kind in ['weight', 'bias']:
        w = getattr(m, kind).detach().numpy().astype(np.float32).ravel()
        s = float(np.abs(w).max() / 127) or 1.0
        q = np.clip(np.round(w / s), -127, 127).astype(np.int8)
        out['layers'].append({'n': f'{name}.{kind}', 'shape': list(getattr(m, kind).shape), 's': s, 'q': base64.b64encode(q.tobytes()).decode()})
# check quantised accuracy
with torch.no_grad():
    for l in out['layers']:
        m, kind = l['n'].split('.')
        q = np.frombuffer(base64.b64decode(l['q']), dtype=np.int8).astype(np.float32) * l['s']
        getattr(getattr(net, m), kind).copy_(torch.tensor(q).reshape(l['shape']))
    print('int8 test', (net(xte).argmax(1) == yte).float().mean().item())
json.dump(out, open('/tmp/claude-0/s/015595513170/scratchpad/ml/digits.json', 'w'))
torch.save(net.state_dict(), '/tmp/claude-0/s/015595513170/scratchpad/ml/net.pt')
