# maestro.pt -> red (.bin del entrenador) y cabeza (.cab)
import sys, torch, numpy as np

sys.path[:0] = ["trabajo/", "trabajo/cpp"]
from de_pt import escribe

m = torch.load(sys.argv[1] + ".pt", weights_only=True)["m"]
escribe(sys.argv[1] + ".bin", {k[2:]: v for k, v in m.items() if k.startswith("R.")})
np.concatenate(
    [m[k].float().numpy().ravel() for k in ("a.weight", "a.bias", "b.weight", "b.bias")]
).astype(np.float32).tofile(sys.argv[1] + ".cab")
