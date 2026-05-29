---
name: activation
description: Neural network activation functions — what they are, which to choose, and how to implement them correctly. Use when building, debugging, or explaining neural networks where activation function choice affects training stability, gradient flow, and model performance.
license: MIT
---

# Activation Functions

A practical guide to neural network activation functions, grounded in how gradients actually flow and how networks actually train.

**Core insight:** Activation functions break linearity. Without them, a deep network is just matrix multiplication — linear all the way through, no matter how many layers. The choice of activation determines whether gradients flow cleanly, whether neurons die, and whether the network can represent the functions you need.

---

## The Landscape

### ReLU — `max(0, x)`

The default for hidden layers in most modern networks.

```python
def relu(x):
    return torch.clamp(x, min=0)
    # or equivalently: x * (x > 0)
```

**Gradient:** 1 if x > 0, else 0. This is the key insight — no gradient saturation for positive activations.

**Use when:** Building hidden layers in MLPs, CNNs, residual networks.

**Watch out for:** Dead neurons. If a neuron's pre-activation is always negative, it gets zero gradient forever and stops learning. This happens with:
- Bad initialization (weights too large → neurons immediately saturate negative)
- High learning rates → weights pushed hard negative
- Diagnosis: monitor fraction of zero activations. If > 50% of neurons are dead, something is wrong.

**Fix for dead neurons:** Leaky ReLU (`max(0.01x, x)`), reduce learning rate, or use a different init.

---

### GELU — `x * Φ(x)`

The standard for transformers and modern language models (GPT, BERT, etc.).

```python
import math

def gelu(x):
    return 0.5 * x * (1 + torch.tanh(math.sqrt(2 / math.pi) * (x + 0.044715 * x**3)))

# PyTorch has this built in:
torch.nn.functional.gelu(x)
```

**Gradient:** Smooth, non-zero everywhere. Soft version of ReLU — gates input by its own magnitude.

**Use when:** Transformer architectures, when you want smooth gradients and don't want dead neurons.

**Why it works:** Unlike ReLU which hard-gates at zero, GELU smoothly attenuates small and negative values. This empirically trains better on language modeling tasks.

---

### Tanh — `(e^x - e^-x) / (e^x + e^-x)`

Output range (-1, 1). Zero-centered, unlike sigmoid.

```python
torch.tanh(x)
```

**Gradient:** `1 - tanh(x)^2`. Saturates for large |x| — gradient vanishes toward zero at extremes.

**Use when:**
- RNNs (historically standard; LSTMs use tanh internally)
- When you need zero-centered outputs
- Output layer for tasks where output should be in (-1, 1)

**Watch out for:** Vanishing gradients in deep networks. Saturated neurons have near-zero gradients, which compounds across layers.

---

### Sigmoid — `1 / (1 + e^-x)`

Output range (0, 1). Maps any real number to a probability.

```python
torch.sigmoid(x)
```

**Gradient:** `sigmoid(x) * (1 - sigmoid(x))`. Max gradient is 0.25 at x=0.

**Use when:**
- **Binary classification output layer** — the only correct use in modern networks
- Gates in LSTMs (where you explicitly want 0-1 range)

**Don't use for:** Hidden layers in deep networks. Two problems:
1. Not zero-centered — all outputs positive, so gradients are all same sign → zigzag updates
2. Saturates in both directions — vanishing gradients even worse than tanh

---

### Softmax

Converts logits to a probability distribution. Not really an activation in the hidden-layer sense — it's an output normalization.

```python
def softmax(x, dim=-1):
    # Numerically stable version: subtract max first
    x = x - x.max(dim=dim, keepdim=True).values
    exp_x = torch.exp(x)
    return exp_x / exp_x.sum(dim=dim, keepdim=True)
```

**Use when:** Multiclass classification output layer.

**Important:** In PyTorch, `nn.CrossEntropyLoss` applies log-softmax internally. Don't apply softmax before passing to CrossEntropyLoss — you'll get numerically unstable results.

```python
# Wrong — double-softmax
loss = F.cross_entropy(F.softmax(logits, dim=-1), targets)

# Right — logits go directly to cross_entropy
loss = F.cross_entropy(logits, targets)
```

---

### SiLU / Swish — `x * sigmoid(x)`

Smooth, non-monotonic. Used in EfficientNet, many modern vision models.

```python
torch.nn.functional.silu(x)  # x * sigmoid(x)
```

Empirically performs well when GELU does. They're similar — both smooth approximations of ReLU.

---

## Choosing an Activation Function

| Context | Recommended | Why |
|---------|-------------|-----|
| Hidden layers (general) | ReLU | Fast, simple, works |
| Transformer FFN layers | GELU | Standard in the field |
| RNN/LSTM internals | Tanh | Historical standard, built into nn.LSTM |
| Binary classification output | Sigmoid | Need probability in (0, 1) |
| Multiclass output | None (raw logits) | CrossEntropyLoss handles it |
| Deep networks, training instability | GELU or Leaky ReLU | Avoid dead neurons |

**Default rule:** Start with ReLU. If you see dead neurons or training instability, switch to GELU or Leaky ReLU.

---

## Gradient Flow — The Thing That Actually Matters

Activation functions only matter insofar as they affect gradient flow during backprop. Three failure modes:

**1. Vanishing gradients**
Sigmoid/tanh saturate → gradient ≈ 0 at extremes → layers near the input get no signal. Solution: use ReLU/GELU, add residual connections, use careful initialization.

**2. Exploding gradients**
Gradients grow exponentially through layers. Solution: gradient clipping, good initialization, batch normalization.

**3. Dead neurons (ReLU-specific)**
Pre-activation stuck < 0 → gradient = 0 forever. Monitor with:

```python
# After forward pass, check fraction of zeros
dead_fraction = (activations == 0).float().mean()
print(f"Dead neurons: {dead_fraction:.1%}")
```

---

## Implementation Patterns

### In an MLP

```python
class MLP(nn.Module):
    def __init__(self, in_dim, hidden_dim, out_dim):
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(in_dim, hidden_dim),
            nn.ReLU(),
            nn.Linear(hidden_dim, hidden_dim),
            nn.ReLU(),
            nn.Linear(hidden_dim, out_dim),
            # No activation here — loss function handles it
        )
    
    def forward(self, x):
        return self.net(x)
```

### In a Transformer FFN Block (GELU standard)

```python
class FFN(nn.Module):
    def __init__(self, d_model, d_ff):
        super().__init__()
        self.w1 = nn.Linear(d_model, d_ff)
        self.w2 = nn.Linear(d_ff, d_model)
    
    def forward(self, x):
        return self.w2(F.gelu(self.w1(x)))
```

### Custom activation for experimentation

```python
class Swish(nn.Module):
    def forward(self, x):
        return x * torch.sigmoid(x)  # same as SiLU
```

---

## Common Mistakes

**Applying activation after the output layer for classification**
```python
# Wrong — sigmoid before cross_entropy
out = torch.sigmoid(self.fc(x))
loss = F.cross_entropy(out, labels)  # cross_entropy expects raw logits

# Right
out = self.fc(x)  # raw logits
loss = F.cross_entropy(out, labels)
```

**Using sigmoid for hidden layers**
```python
# Wrong — will cause vanishing gradients
nn.Linear(128, 64),
nn.Sigmoid(),

# Right
nn.Linear(128, 64),
nn.ReLU(),
```

**Not accounting for activation in weight initialization**
ReLU cuts half the signal on average. Kaiming/He initialization accounts for this:

```python
# Correct init for ReLU
nn.init.kaiming_normal_(layer.weight, nonlinearity='relu')

# Correct init for tanh
nn.init.xavier_normal_(layer.weight)
```

PyTorch's `nn.Linear` uses Kaiming uniform by default, which is generally fine.
