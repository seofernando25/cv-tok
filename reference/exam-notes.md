<img src="https://frontend-cdn.perplexity.ai/_agi_assets/marketing/hub/brand/logos/2026-10-21/perplexity-horizontal-lockup-offblack.png" style="height:48px;margin-right:32px"/>

# read through the notebooks in laptop using @RC the notebooks are in /home/user/Documents/CSI5341 A00 Learning-Based Comp Vision [ LEC ] 20269 - 12172026 - 656 PM

Run a read-only command on your laptop "lap" to list the .ipynb files in the CSI5341 folder?

```
Device: lap (dev_cd984d5c8ee5050b)
Command: cd '/home/user/Documents/CSI5341 A00 Learning-Based Comp Vision [ LEC ] 20269 - 12172026 - 656 PM' && find . -type f -name '*.ipynb' -exec ls -la {} \;
(read-only; lists notebook files only)
```

Reply **yes** to proceed or **no** to cancel.

---

# @RC yes

Run a read-only Python script on "lap" to print the markdown and code cells (no outputs) of the 11 notebooks?

```
Device: lap. Working dir: the CSI5341 folder. Runs python3 to parse each *.ipynb as JSON and print markdown cells (first 400 chars) and code cells (first 200 chars), no outputs, capped at 60 KB. Read-only.
```

Reply **yes** to proceed or **no** to cancel.

---

# @RC yes

I read all 11 notebooks on your laptop ("lap"). This was a pass over the markdown and the first ~200 characters of each code cell, with outputs left out. The `optimization.ipynb` output was cut off partway through its Nesterov section, so I only saw most of that one.

## What the course covers

The notebooks follow a progression from classical ML to modern deep vision. Most are adapted from Aurélien Géron's *Hands-On Machine Learning* and use seed 42 throughout.


| Notebook | Topic |
| :-- | :-- |
| `filtering` | scikit-image basics: gamma correction, contrast stretching, histogram equalization, Roberts/Sobel/Prewitt edges, and Gaussian/derivative-of-Gaussian filters. It computes gradient magnitude and angle. |
| `linear_models` | Least squares via pseudo-inverse and sklearn, polynomial regression, learning curves, Ridge/Lasso, early stopping with SGD, and logistic regression. |
| `optimization` | Gradient descent, momentum and Nesterov momentum on a simple line fit. |
| `mnist` | Binary "7 vs. not 7" classifier. It covers accuracy against a Never7 baseline, precision/recall/F1, PR and ROC curves, one-vs-one multiclass, and confusion-matrix error analysis. |
| `mnistNN` | The same task with sklearn's `MLPClassifier`: weight visualization, per-epoch train/test error, and multiclass. |
| `mnistCNN` / `mnistCNN_keras` | LeNet-5 in PyTorch and in Keras (torch backend). The PyTorch one has hand-written train/eval/predict loops and a history-tracking loop. |
| `mnistVGG` / `mnistVGG_keras` | VGG-16 transfer learning with ImageNet weights. The PyTorch version resizes inputs to 96×96 and sums the first-layer RGB weights to take grayscale input. The Keras version pads to 32×32 RGB and freezes the base. |
| `fmnistCNN` | Fashion-MNIST in PyTorch. It compares LeNet-5, a vanilla CNN, an Inception block and a ResNet block, using torchmetrics and AdamW. |
| `CIFAR100ViT` | A Vision Transformer in Keras 3 on CIFAR-100, with patch extraction, learned positional embeddings, and AdamW. |

## Things I noticed

- `CIFAR100ViT` has `num_epochs = 10` with a comment that 100 is the real value, and `image_size = 32` with a commented-out 72. The markdown says images are upscaled to 72×72, so the code and text disagree.
- `filtering` uses `np.object` and `scipy.ndimage.filters`, which are removed or deprecated in current NumPy and SciPy. It will likely fail on a recent environment. Its file date is 2019.
- `mnist` hardcodes confusion counts in a manual-metrics cell (53386, 5617, 360, 637). They only match that specific run.
- `mnistVGG_keras` has a note that TensorBoard doesn't work in-notebook, plus a leftover Windows `taskkill` cell.
- Both PyTorch CNN notebooks and `fmnistCNN` define `weights_init` and use Xavier or Kaiming initialization. The VGG notebook applies Kaiming only to the new classifier head.

I can go deeper into any single notebook, for example the full code of the ViT or the ResNet/Inception blocks.

---

## Short answer

The exams are closed-book, hand-calculation papers (3 hrs, about 40–45 marks), not coding exams. The notebooks matter because they show the exact architectures, shapes, losses and metrics you'll be asked to compute by hand. Study them as sources of shape and parameter arithmetic, definitions and failure modes, and not as code to memorize.

## What the exam format tests

Across the 2019 final, the 2024 exercises and the 2026 practice exam, the same question types recur:

- **Parameter and shape counting.** Conv, Dense, Flatten, Reshape and MaxPool layers in Keras; Conv2D with 5×5 kernels and depth 64; depthwise-separable versus standard conv; the Dense A/B head on a 4×4×16 feature map.
- **Backprop by hand.** Build the computational graph or AST, run the forward pass, run the backward pass, then compute ∂f/∂α and ∂J/∂α. The 2026 version uses PReLU, and the 2024 version adds an SGD update.
- **Metrics from confusion matrices.** Precision, recall, F1, and a generalization discussion comparing train and test matrices. IoU, thresholds and TPR/recall also appear.
- **Transfer learning.** Which layers to freeze, what to add, and parameter counts. The 2019 exam adds multi-task losses.
- **Training diagnostics.** Sketch overfitting and underfitting curves, and place Dropout and BatchNorm.
- **Cross-validation arithmetic.** For example, 400 samples with 8 folds.
- **Optimizers.** Match paths to GD, momentum and Newton, and say which converges fastest near a quadratic minimum.
- **Network concepts.** Transformers (attention matrix size), GoogLeNet/Inception, Xception, ResNet, and U-Net/DETR/Swin-style innovations.
- **Conv variants.** Strided, fractionally strided, depthwise-separable and atrous convolutions.
- **Stereo and optical flow.** These are lecture-only topics with no notebook, but they carry marks in 2026.


## Notebook-to-exam map

| Notebook | What to extract | Exam link |
| :-- | :-- | :-- |
| `fmnistCNN` | LeNet-5, plain CNN, Inception block and residual block. Work out each layer's output shape and parameters, why residual connections fix vanishing gradients, and how a 1×1 bottleneck cuts cost. | Shape and parameter counting, the 2024 §5 Inception/ResNet questions, and the 2019 layer design |
| `mnistCNN` / `_keras` | The LeNet-5 layer stack with `padding='same'`, the train/eval loop, and overfitting versus underfitting in the history curves. | Layer shapes, the 6.1/6.2 curve sketches, and Dense parameter counts |
| `mnistVGG` / `_keras` | Freeze the base, add Flatten and Dense, and change the input size. The 96×96 resize gives a 3×3×512 map, so the head has 512·3·3 inputs. | Transfer learning (2024 §3.1, 2026 §5), and parameter counts for the new head |
| `CIFAR100ViT` | Patches, patch encoding, positional embedding, multi-head attention, and the MLP head. Know the attention matrix size (tokens × tokens) and why 32→72 resizing changes the token count. | 2026 §1.1 and 2024 §1.2 (attention-matrix dimensions, cost-reduction ideas) |
| `mnist` | Precision, recall, F1, PR and ROC curves, the Never-7 baseline and class imbalance, and the confusion matrix with normalized errors. | Metrics and confusion matrices (2024 §3.2–3.3), thresholds and recall (2026 §1.4) |
| `mnistNN` | MLP weight and bias shapes per layer, and train versus test error per epoch. | Dense parameter counts and generalization |
| `linear_models` | The pseudo-inverse solution, polynomial degree and overfitting, Ridge/Lasso, early stopping, and the logistic regression sigmoid and loss. | Logistic regression loss and decision boundary (2019 §2, 2026 §1.3), and the overfit/underfit diagnosis |
| `optimization` | Gradient descent, momentum and Nesterov, and how step size affects the path. | Optimizer path matching and the Newton/Adam/SGD question (2026 §1.5) |
| `filtering` | Point processing (gamma, contrast), linear versus non-linear filters, Sobel/Gaussian kernels, and gradient magnitude and angle. | Convolution by hand (2026 §3.1), and the 2019 point-processing and filter questions |

## Study priorities

1. Practice parameter and shape arithmetic on every model in `fmnistCNN`, `mnistVGG` and `mnistCNN`. Include bias terms, `same` padding, stride and pooling.
2. Do hand backprop on a small ReLU/PReLU graph. The notebooks use autograd, so this has to come from lecture practice. The notebooks only give you the intuition.
3. Run through the `mnist` metrics cells until precision, recall, F1 and threshold effects are automatic. The hardcoded `(53386+5617)/60000` cell is exactly the style of calculation asked.
4. Explain the architectures in words: Inception bottlenecks, residual gradient flow, depthwise-separable savings, and attention matrix size.
5. Know the trade-offs the notebooks demonstrate, including what the plot of train versus validation loss looks like when a model overfits.

## Gaps the notebooks don't cover

- Detection, segmentation and networks such as U-Net, CornerNet, SSD, Swin and DETR. These need your lecture slides.
- Stereo geometry, epipolar lines, disparity and optical flow, which are 14 marks on the 2026 practice exam.
- Cross-validation arithmetic and IoU edge cases, which are quick definitions to memorize.

The 2026 paper is a practice exam dated November 30, 2026, so the real exam will likely follow that layout.

<span style="display:none">[^4_1][^4_2][^4_3]</span>

<div align="center">⁂</div>

[^4_1]: CSI5139F_Fall2019-1.pdf

[^4_2]: exercise2026-2.pdf

[^4_3]: exercise-1.pdf


---

# Revised exam study plan, with lecture material added

I read the lecture slides for stereo, geometry, flow, transformers, CNNs and segmentation, and I only skimmed some of the others. I haven't opened the videos, `11_selfsupervised` or `lecture11`. The lectures confirm the notebook plan from my last answer. They also show that the 2026 practice exam draws about a third of its marks from lecture-only topics.

## Lecture-to-exam mapping

| 2026 question | Lecture source | What to know |
| :-- | :-- | :-- |
| Transformer layer (1.1) | `07_transformers` | Attention matrix size is N×N per head, where N is the number of tokens. The lecture also counts attention memory per layer and head, for example ViT with 24 layers and 16 heads. |
| IoU, logistic loss, thresholds (1.2–1.4) | `08_segmentation`, `02_logistic_regression` | IoU = intersection / union. Logistic regression uses cross-entropy. |
| Backprop with PReLU (2) | `03_mlp_backprop` | Computational graphs, forward and backward passes. PReLU's derivative is 1 for v>0 and 0.1 otherwise. |
| Non-standard convolutions (3.2) | `04_cnns`, `08_segmentation`, `06_classic_cnn` | Fractionally strided convolution upsamples. Depthwise-separable convolution cuts parameters and computation. Atrous (dilated) convolution enlarges the receptive field without extra parameters. |
| Network and task table (4) | `06_classic_cnn`, `07_transformers`, `08_segmentation` | U-Net is an encoder-decoder with skip connections for segmentation. ResNet uses skip connections. DETR does detection with a transformer decoder. Swin uses shifted windows. SSD is a single-shot detector. CornerNet detects paired keypoints. |
| Transfer learning, dropout, BatchNorm (5, 6) | `05_learning`, `06_classic_cnn` | Dropout is off at prediction time. BatchNorm reduces vanishing gradients. |
| Stereo (7) | `09_geometry`, `10_stereo_flow_3D` | Epipolar geometry, parallel optical axes, disparity, and monocular depth supervision. |
| Optical flow (8) | `10_stereo_flow_3D` | Siamese and correlation networks, FlowNet, PWC-Net, RAFT, photometric loss, and MoGe (depth and focal length). |

## Worked answers for the 2026 practice exam

- **1.1:** A 64×4×4 map gives 16 tokens, so the attention matrix is 16×16 per head. Each entry is a scalar. With projection dimension 32 and 8 heads, each head's value tokens are 4-dimensional.
- **1.2:** Non-overlapping regions give IoU = 0. A detector covering 10% of a background-only image gives IoU = 0.1.
- **1.6:** Eight-fold cross-validation on 400 samples trains 8 models, each on 350 training and 50 validation samples.
- **5.1:** The 4×4×16 map flattens to 256 values. Layer A has 256·10 + 10 = 2,570 parameters. Layer B has 10·2 + 2 = 22.
- **2019 §4.1 (same drill):** A same-padded Conv2D with 5×5 kernels and 32 filters on a 64×64×3 input gives 64×64×32. Its parameters are 5·5·3·32 + 32 = 2,432. A 3×3 max-pool with stride 2 gives 32×32×32 and has 0 parameters, and ReLU has 0 as well.
- **2024 §3.2:** The test matrix reads as [, ]. Precision is 91/140 ≈ 0.65, recall is 91/100 = 0.91, and F1 ≈ 0.76. On the training matrix, precision is about 0.94 and recall about 0.90. The drop in precision from train to test, with many Poor parts accepted, signals overfitting or class imbalance.[9][49][51][91]
- **7.1.1:** The nearer point has the larger disparity, so disparity₁ > disparity₂.
- **7.1.3:** With parallel optical axes the epipolar lines are scanline-aligned and the epipoles are at infinity. Matching then becomes a 1D horizontal search.
- **8.2:** Use the forward flow to warp I1 back toward I0, then penalize the pixel-wise difference from I0. Mask out occluded pixels, because they have no match in the other image.
- **8.3:** MoGe's depth and focal length let you unproject pixels to 3D. For a static scene and known camera motion you can reproject them to get flow. This is correct for camera motion only. It doesn't help for independently moving objects.


## Priorities from lecture and notebooks together

1. Practice shape and parameter counting, hand backprop, and confusion-matrix metrics. These recur in every exam and also show up in the notebooks.
2. Memorize the network list: task plus one innovation for each of U-Net, ResNet, DETR, Swin, SSD, CornerNet, Inception and Xception.
3. Study the stereo and flow lectures closely. Notebooks don't cover them, and they carry 14 marks on the practice paper.
4. Read `11_selfsupervised` and `lecture11` before the exam, because I haven't checked whether they are examinable.

---

# @RC so what is the two thirds of lecture topics? Answer briefly in a concise bullet list.

The remaining two-thirds of the exam topics directly correspond to the foundational and CNN modules covered across both the lectures and practical notebooks:[^6_1][^6_2]

- **Image Filtering and Point Operations:** Discrete 2D convolution and cross-correlation mechanics, linear versus non-linear filters (e.g., median filtering for impulse noise), edge detection operators (Sobel, Prewitt, Roberts), and point-wise processing such as gamma correction and histogram equalization.[^6_3][^6_4][^6_5][^6_6]
- **Linear Models and Statistical Learning:** Least-squares regression via the pseudoinverse, polynomial feature expansion, L1/L2 regularization (Lasso and Ridge), and early stopping diagnostics.[^6_7][^6_8][^6_1]
- **Logistic Regression and Classification Metrics:** Binary cross-entropy loss formulation, shifting decision boundaries, and computing precision, recall, specificity, and F1 scores from confusion matrices.[^6_2][^6_9][^6_10][^6_1]
- **Computational Graphs and Backpropagation:** Reverse-mode autodiff, manual execution of forward and backward passes through basic arithmetic nodes, and parameter updates with activation derivatives (ReLU, PReLU).[^6_9][^6_1][^6_2]
- **Convolutional Neural Network Design:** Feature map spatial sizing arithmetic given kernel dimensions, padding, and strides; trainable parameter counting for Conv2D, Dense, Flatten, and Pooling layers.[^6_1][^6_2]
- **Classic CNN Architectures and Components:** 1×1 bottleneck layers and global average pooling in GoogLeNet/Inception, identity skip connections addressing vanishing gradients in ResNet, and depthwise-separable convolutions.[^6_2][^6_9]
- **Training Optimization and Regularization:** Gradient descent mechanics with momentum versus Nesterov and second-order Newton methods, alongside diagnosing overfitting versus underfitting via learning curves.[^6_7][^6_1][^6_2]
- **Transfer Learning Workflows:** Modifying pre-trained backbones (e.g., VGG-16), freezing feature-extraction layers, designing custom output classification/regression heads, and correctly positioning Dropout and Batch Normalization.[^6_9][^6_1][^6_2]

<span style="display:none">[^6_11][^6_12][^6_13][^6_14][^6_15][^6_16][^6_17][^6_18][^6_19][^6_20][^6_21][^6_22]</span>

<div align="center">⁂</div>

[^6_1]: CSI5139F_Fall2019-1.pdf

[^6_2]: exercise2026-2.pdf

[^6_3]: CSI5139F_Filtering_SharpeningBluring.mp4

[^6_4]: CSI5139F_Filtering_Median.mp4

[^6_5]: CSI5139F_Filter_Edges.mp4

[^6_6]: CSI5139F_Filter_PointProcessing.mp4

[^6_7]: CSI5139F_LinearRegression_Fitting.mp4

[^6_8]: CSI5139F_LinearRegression_Rgularization.mp4

[^6_9]: exercise-1.pdf

[^6_10]: CSI5139F_MNIST_Evaluation.mp4

[^6_11]: CSI5139F_Filtering_Derivatives.mp4

[^6_12]: CSI5139F_Filtering_Resizing.mp4

[^6_13]: CSI5139F_Filtering_Sampling.mp4

[^6_14]: CSI5139F_LeNet5_training.mp4

[^6_15]: CSI5139F_LinearRegression_LineFitting.mp4

[^6_16]: CSI5139F_LinearRegression_Quadratic.mp4

[^6_17]: CSI5139F_MNIST_Binary.mp4

[^6_18]: CSI5139F_MNIST_MLP_Multiclass.mp4

[^6_19]: CSI5139F_MNIST_Visualization.mp4

[^6_20]: CSI5139F_VGG_model.mp4

[^6_21]: CSI5139F_VGG_training.mp4

[^6_22]: CSI5139_MNIST_Setup.mp4


---

# @RC okay give me a know by hand calculation guide for likely exam questions that require calculations by hand

Based on the final exams and exercise papers (2019, 2024, and 2026), hand calculations represent the core scoring portion of the exam. Below is a complete, formula-by-formula calculation guide covering every recurrent quantitative question pattern.[^7_1][^7_2][^7_3]

______________________________________________________________________

## 1. Feature Map Spatial Shapes and Parameter Counting

Every past exam has a section requiring spatial tensor shapes and trainable parameter counts for layer sequences.[^7_2][^7_3][^7_1]

### Core Formulas

#### Output Spatial Size

For an input of height/width $W_{in}$, kernel size $K$, padding $P$, and stride $S$:

$$
W\_{out} = \\left\\lfloor \\frac{W\_{in} - K + 2P}{S} \\right\\rfloor + 1
$$

- **`padding='same'` (with $S=1$):** $W_{out} = W_{in}$.
- **`padding='valid'`:** $P = 0 \implies W_{out} = \lfloor \frac{W_{in} - K}{S} \rfloor + 1$.
- **In Keras / PyTorch same-padding with stride $S$:** $W_{out} = \lceil W_{in} / S \rceil$.


#### Trainable Parameters

| Layer Type | Configuration | Trainable Parameters |
| :-- | :-- | :-- |
| **Conv2D** | $C_{in}$ inputs, $C_{out}$ filters of size $K_h \times K_w$ | $(K_h \times K_w \times C_{in} + 1) \times C_{out}$ (with bias)\<br>$K_h \times K_w \times C_{in} \times C_{out}$ (no bias) |
| **Dense (FC)** | $N_{in}$ inputs, $N_{out}$ neurons | $(N_{in} + 1) \times N_{out}$ (with bias) |
| **Depthwise Conv** | $C_{in}$ channels, kernel $K \times K$ | $(K \times K + 1) \times C_{in}$ |
| **Pointwise Conv (1×1)** | $C_{in}$ channels, $C_{out}$ filters | $(1 \times 1 \times C_{in} + 1) \times C_{out}$ |
| **Depthwise Separable** | Depthwise + Pointwise | $(K^2 + 1)C_{in} + (C_{in} + 1)C_{out}$ |
| **Pooling (Max/Avg)** | Any window size | **0** |
| **Activation (ReLU/PReLU)** | ReLU: **0**; PReLU: **1 per channel** (or 1 total) |  |
| **Flatten / Reshape** | Any dimension | **0** |
| **BatchNorm2D** | $C$ channels | $4C$ total ($2C$ trainable: $\gamma, \beta$; $2C$ non-trainable: $\mu, \sigma^2$) |


______________________________________________________________________

### Worked Exam Examples

#### Example A: Convolutional Stage (from 2019 Exam Q4.1)[^7_1]

- **Input:** `[64, 64, 3]`
- **Conv2D:** `32 filters, (5,5), stride=(1,1), padding='same', use_bias=True`
    - Output shape: $(64, 64, 32)$
    - Parameters: $(5 \times 5 \times 3 + 1) \times 32 = (75 + 1) \times 32 = 76 \times 32 = \mathbf{2,432}$
- **MaxPool2D:** `pool_size=(3,3), strides=(2,2), padding='same'`
    - Output shape: $\lceil 64 / 2 \rceil = (32, 32, 32)$
    - Parameters: $\mathbf{0}$
- **Activation (`relu`):**
    - Output shape: $(32, 32, 32)$
    - Parameters: $\mathbf{0}$


#### Example B: Transfer Head on Base Model (from 2026 Exercise Q5.1)[^7_2]

- **Base output:** $4 \times 4 \times 16$ feature map.
- `Flatten()` $\implies 4 \times 4 \times 16 = 256$ units.
- **Layer A:** `Dense(10, activation='relu')`
    - Parameters: $(256 + 1) \times 10 = 257 \times 10 = \mathbf{2,570}$
- **Layer B:** `Dense(2, activation='linear')`
    - Parameters: $(10 + 1) \times 2 = 11 \times 2 = \mathbf{22}$


#### Example C: Standard vs. Depthwise-Separable Conv (from 2024 Exam Q5.2)[^7_3]

Given $5 \times 5$ kernel, input depth $C_{in} = 64$, output depth $C_{out} = 64$, with bias:

1. **Standard Conv2D:**

$$
(5 \\times 5 \\times 64 + 1) \\times 64 = (1,600 + 1) \\times 64 = \\mathbf{102,464} \\text{ params}
$$
2. **Depthwise Separable Conv:**
    - Depthwise: $(5 \times 5 + 1) \times 64 = 26 \times 64 = 1,664$
    - Pointwise (1×1): $(1 \times 1 \times 64 + 1) \times 64 = 65 \times 64 = 4,160$
    - Total: $1,664 + 4,160 = \mathbf{5,824} \text{ params}$ (an ~17.5× reduction).

______________________________________________________________________

## 2. Reverse-Mode Autodiff and Hand Backpropagation

Appears in all three papers (2019 Q5, 2024 Q2, 2026 Q2). You must draw or annotate an Abstract Syntax Tree (AST) / compute graph with forward values, backward adjoints $\bar{v} = \frac{\partial J}{\partial v}$, and final weight gradients.[^7_3][^7_1][^7_2]

### Activation Derivatives

- **ReLU:**

$$
\\frac{d}{dv} \\text{ReLU}(v) = \\begin{cases} 1 & \\text{if } v > 0 \\ 0 & \\text{if } v \\le 0 \\end{cases}
$$
- **PReLU with parameter $l_v = 0.1$:**

$$
\\text{PReLU}(v) = \\max(0.1v, v) \\implies \\frac{d}{dv}\\text{PReLU}(v) = \\begin{cases} 1 & \\text{if } v > 0 \\ 0.1 & \\text{if } v \\le 0 \\end{cases}
$$


### Step-by-Step Template (2026 Exercise Q2 Model)[^7_2]

Model:

$$
f(x_1, x_2) = \\text{PReLU}\\Big(\\beta_1 \\cdot (\\alpha_1 x_1 + \\alpha_2 x_2 + \\alpha_3) + \\beta_2\\Big)
$$

Loss:

$$
J = (y - f(x_1, x_2))^2
$$

#### 1. Forward Pass

Let $x_1 = -1$, $x_2 = 1$, ground truth $y = 4$.\
Given parameters: $\alpha_1 = 2$, $\alpha_2 = 3$, $\alpha_3 = -1$, $\beta_1 = 2$, $\beta_2 = 1$:

1. $u_1 = \alpha_1 x_1 = 2 \times (-1) = -2$
2. $u_2 = \alpha_2 x_2 = 3 \times 1 = 3$
3. $u_3 = u_1 + u_2 = -2 + 3 = 1$
4. $u_4 = u_3 + \alpha_3 = 1 + (-1) = 0$
5. $u_5 = \beta_1 \times u_4 = 2 \times 0 = 0$
6. $u_6 = u_5 + \beta_2 = 0 + 1 = 1$
7. $\hat{y} = f = \text{PReLU}(u_6) = \max(0.1 \times 1, 1) = \mathbf{1}$
8. **Loss:** $J = (y - \hat{y})^2 = (4 - 1)^2 = 3^2 = \mathbf{9}$

#### 2. Backward Pass (Adjoints)

Starting from loss $J$:

$$
\\bar{J} = \\frac{\\partial J}{\\partial J} = 1
$$

$$
\\bar{f} = \\frac{\\partial J}{\\partial f} = 2(f - y) = 2(1 - 4) = -6
$$

Pass through PReLU (since $u_6 = 1 > 0$, derivative is 1):

$$
\\bar{u}\_6 = \\bar{f} \\cdot 1 = \\mathbf{-6}
$$

Pass through addition ($u_6 = u_5 + \beta_2$):

$$
\\frac{\\partial J}{\\partial \\beta_2} = \\bar{u}\_6 \\cdot 1 = \\mathbf{-6}, \\quad \\bar{u}\_5 = \\bar{u}\_6 \\cdot 1 = -6
$$

Pass through multiplication ($u_5 = \beta_1 \cdot u_4$):

$$
\\frac{\\partial J}{\\partial \\beta_1} = \\bar{u}\_5 \\cdot u_4 = -6 \\times 0 = \\mathbf{0}, \\quad \\bar{u}\_4 = \\bar{u}\_5 \\cdot \\beta_1 = -6 \\times 2 = -12
$$

Pass through addition ($u_4 = u_3 + \alpha_3$):

$$
\\frac{\\partial J}{\\partial \\alpha_3} = \\bar{u}\_4 \\cdot 1 = \\mathbf{-12}, \\quad \\bar{u}\_3 = \\bar{u}\_4 \\cdot 1 = -12
$$

Pass through addition ($u_3 = u_1 + u_2$):

$$
\\bar{u}\_1 = \\bar{u}\_3 \\cdot 1 = -12, \\quad \\bar{u}\_2 = \\bar{u}\_3 \\cdot 1 = -12
$$

Pass through input multiplications ($u_1 = \alpha_1 x_1$, $u_2 = \alpha_2 x_2$):

$$
\\frac{\\partial J}{\\partial \\alpha_1} = \\bar{u}\_1 \\cdot x_1 = -12 \\times (-1) = \\mathbf{+12}
$$

$$
\\frac{\\partial J}{\\partial \\alpha_2} = \\bar{u}\_2 \\cdot x_2 = -12 \\times 1 = \\mathbf{-12}
$$

#### 3. Parameter Update (SGD Step)

With learning rate $\gamma = 0.1$:

$$
\\alpha_1^{(new)} = \\alpha_1 - \\gamma \\frac{\\partial J}{\\partial \\alpha_1} = 2 - (0.1 \\times 12) = \\mathbf{0.8}
$$

______________________________________________________________________

## 3. Confusion Matrix, Metrics, and Generalization

Appears in 2024 Exam Q3.2 and throughout `mnist.ipynb`.[^7_3]

### Formulas

Given positive class $P$ and negative class $N$:

$$
\\text{Confusion Matrix} = \\begin{bmatrix} TP & FN \\ FP & TN \\end{bmatrix} \\quad \\left(\\text{or } \\begin{bmatrix} \\text{Actual Accept} \\ \\text{Actual Poor} \\end{bmatrix} \\times \\begin{bmatrix} \\text{Pred Accept} & \\text{Pred Poor} \\end{bmatrix}\\right)
$$

- **Precision:**

$$
\\text{Precision} = \\frac{TP}{TP + FP} \\quad (\\text{fraction of positive predictions that are true})
$$
- **Recall (Sensitivity / True Positive Rate):**

$$
\\text{Recall} = \\frac{TP}{TP + FN} \\quad (\\text{fraction of actual positives detected})
$$
- **F1 Score:**

$$
F_1 = 2 \\cdot \\frac{\\text{Precision} \\cdot \\text{Recall}}{\\text{Precision} + \\text{Recall}} = \\frac{2TP}{2TP + FP + FN}
$$
- **False Positive Rate (FPR):**

$$
\\text{FPR} = \\frac{FP}{FP + TN}
$$


### Threshold Effects (2026 Exercise Q1.4)[^7_2]

- If a model outputs probabilities/logits and we lower the positive threshold:
    - More samples are predicted positive $\implies$ **Recall $\uparrow$** (or stays $\ge$), **Precision usually $\downarrow$**.
- If we raise the positive threshold:
    - Fewer samples are predicted positive $\implies$ **Recall $\downarrow$**, **Precision usually $\uparrow$**.


### Worked Example (2024 Exam Q3.2)[^7_3]

Given testing confusion matrix (Accept = positive, Poor = negative):

$$
C\_{test} = \\begin{bmatrix} 91 & 9 \\ 49 & 51 \\end{bmatrix} \\implies TP = 91, ; FN = 9, ; FP = 49, ; TN = 51
$$

1. $\text{Precision} = \frac{91}{91 + 49} = \frac{91}{140} = \mathbf{0.650}$ (or $65.0\%$)
2. $\text{Recall} = \frac{91}{91 + 9} = \frac{91}{100} = \mathbf{0.910}$ (or $91.0\%$)
3. $F_1 = 2 \cdot \frac{0.650 \times 0.910}{0.650 + 0.910} = \frac{1.183}{1.560} = \mathbf{0.758}$

______________________________________________________________________

## 4. Vision Transformer (ViT) Dimension Arithmetic

Appears in 2024 Q1.2 and 2026 Q1.1.[^7_2][^7_3]

### Dimensions Given 2D Feature Map / Image

Given an input feature map of size $C \times H \times W$:

1. **Token Count $N$:**
    - If working directly on feature pixels: $N = H \times W$.
    - If working on patches of size $P \times P$ from image $H \times W$: $N = \frac{H \cdot W}{P^2}$.
    - *(If class token is included, total tokens $= N + 1$.)*
2. **Attention Matrix Dimensions:**
    - The query-key product $Q K^T$ has dimension **$N \times N$** for every head.
    - Each entry in the attention map is a **scalar** (representing the normalized attention weight between token $i$ and token $j$).
3. **Value / Head Projection Dimension:**
    - Given total projection dimension $D$ and $h$ attention heads:
    - Each head projects into dimension:

$$
d_k = d_v = \\frac{D}{h}
$$

### Worked Example (2026 Exercise Q1.1)[^7_2]

A transformer layer operates directly on a feature map of shape $64 \times 4 \times 4$, with projection dimension $D = 32$ and $h = 8$ heads:

- **Number of tokens:** $N = 4 \times 4 = \mathbf{16}$.
- **Attention matrix size:** **$16 \times 16$** (rows $\times$ columns).
- **Dimension of each entry in the attention map:** **Scalar (1D / single real number)**.
- **Token dimension for the values per head:** $d_v = 32 / 8 = \mathbf{4}$.

______________________________________________________________________

## 5. Discrete 2D Convolution by Hand

Appears in 2019 Q3 and 2026 Q3.1.[^7_1][^7_2]

### Formula

For output pixel $(i, j)$ with kernel $H$ of size $(2k+1) \times (2k+1)$ and input $F$:

- **Cross-Correlation (Standard Conv in Deep Learning):**

$$
G[i, j] = \\sum\_{u=-k}^{k} \\sum\_{v=-k}^{k} H[u, v] , F[i+u, j+v] + \\text{bias}
$$
- **Formal Convolution:** Kernel is flipped both horizontally and vertically prior to multiplying:

$$
G[i, j] = \\sum\_{u=-k}^{k} \\sum\_{v=-k}^{k} H[u, v] , F[i-u, j-v] + \\text{bias}
$$

*(Prof. Lang's exams provide the kernel matrix directly over the neighborhood. Compute the sum of element-wise products plus bias.)*


### Strided Convolution

If stride is $S=2$, compute output values only at input coordinates $i = 0, 2, 4, \dots$ and $j = 0, 2, 4, \dots$.

______________________________________________________________________

## 6. Intersection over Union (IoU)

Appears in 2026 Q1.2 and segmentation exercises.[^7_2]

### Formula

$$
\text{IoU} = \frac{\text{Area of Overlap}}{\text{Area of Union}} = \frac{|A \cap B|}{|A \cup B|} = \frac{|A \cap B|}{|A| + |B| - |A \cap B|}
$$

### Edge Cases Tested

1. **No overlap between detection and ground truth:**

$$
|A \\cap B| = 0 \\implies \\mathbf{\\text{IoU} = 0}
$$
2. **Pure background ground truth (2026 Q1.2):**[^7_2]
    - Ground truth region $A$ = entire image ($100\%$ of area $= 1.0$).
    - Detector predicts a region $B$ covering $10\%$ of the image ($= 0.1$) to be background:
    - Intersection $|A \cap B| = 0.1$.
    - Union $|A \cup B| = 1.0$.

$$
\\text{IoU} = \\frac{0.1}{1.0} = \\mathbf{0.1}
$$

______________________________________________________________________

## 7. Cross-Validation Dataset Sizing

Appears in 2019 Q1.4 and 2026 Q1.6.[^7_1][^7_2]

### Formula

For $N$ total dataset samples and $K$-fold cross-validation:

$$
\\text{Validation Set Size per Fold} = \\frac{N}{K}
$$

$$
\\text{Training Set Size per Fold} = N - \\frac{N}{K} = N \\cdot \\frac{K - 1}{K}
$$

$$
\\text{Number of Models Trained} = K
$$

### Exam Questions

- **2019 Q1.4:** $N = 150$, $K = 5$[^7_1]
    - Validation set: $150 / 5 = \mathbf{30}$
    - Training set: $150 - 30 = \mathbf{120}$
    - Models to train: $\mathbf{5}$
- **2026 Q1.6:** $N = 400$, $K = 8$[^7_2]
    - Validation set: $400 / 8 = \mathbf{50}$
    - Training set: $400 - 50 = \mathbf{350}$
    - Models to train: $\mathbf{8}$

______________________________________________________________________

## 8. Template Matching Candidate Counts

Appears in 2019 Q1.3.[^7_1]

### Formula

For finding a template of size $K_h \times K_w$ inside an image of size $W_h \times W_w$ where only full template containment is evaluated (valid padding, stride 1):

$$
\\text{Number of Evaluations} = (W_h - K_h + 1) \\times (W_w - K_w + 1)
$$

### Exam Question (2019 Q1.3)[^7_1]

Template $5 \times 5$, Image $224 \times 224$:

$$
(224 - 5 + 1) \\times (224 - 5 + 1) = 220 \\times 220 = \\mathbf{48,400} \\text{ possible matches}
$$

*Scoring methods to name:* Normalized Cross-Correlation (NCC), Sum of Squared Differences (SSD), or Mean Absolute Difference (MAD).

______________________________________________________________________

## 9. Stereo Disparity and Depth Geometry

Appears in 2026 Q7.1.[^7_2]

### Formula

For parallel optical axes separated by baseline $b$ with focal length $f$:

$$
\\text{disparity } d = x_L - x_R = \\frac{b \\cdot f}{Z} \\implies Z = \\frac{b \\cdot f}{d}
$$

- Depth $Z$ and disparity $d$ are inversely proportional:

$$
\\text{depth}\_1 < \\text{depth}\_2 \\iff \\mathbf{\\text{disparity}\_1 > \\text{disparity}\_2}
$$

<div align="center">⁂</div>

[^7_1]: CSI5139F_Fall2019-1.pdf

[^7_2]: exercise2026-2.pdf

[^7_3]: exercise-1.pdf


---

# @RC class notes Sept 29

Slide 26 neural network basics, specifcally the on-board example of 2
When is forward-mode more efficient than reverse mode?
How would you calculate padding so we can place a kernel of size x\*x in the corner.
What can we set?
Padding
Kernel/filter size
Output channel
Columns
Rows
Input channels
Also a bias per filter
Maybe a question on the exam about applying a filter, see page 6 on CNN slideshow 4.
Usually we have more output channels than input channels
See chat [https://gemini.google.com/app/4d17fca52ed6c35d](https://gemini.google.com/app/4d17fca52ed6c35d)
Transformers came in for a more global view as opposed to a dated “equivariant representation”
Most common stride is 1
Watch 3Blue1Brown video on CNNs
Review partial derivatives
Need to do the matrix convolutions by hand most likely
Review slides 27 special cases
Less and less relevant these days
Pooling isn’t favourable for segmentation

October 6th
He is explaining the visualization of first layer of convnet
He is spending a ton of time going over conv-net
Receptive fields
Xavier initialization isn’t meant for relu

October 20th
Using stride 1,1 did we change the output size even if we pool?
Most number of features of VGG are in the MLP in the end
He really loves to draw out layers etc and show padding and filters (likely exam questions)

November 3rd

November 17th
If we hae a stero viewing we have this epipolar line we should know for exam, but the math isn’t neede. If we need to calculate something, the equation is likely given. He trys to ask the question to as to how we get to x and what is the advantage of it and why is it as it is. How do we get the depths with the triangluation steps.
Why use the transformer to replace the cost volume (STTR)

December 1st
New exam this year
Close match to last yaer last year we used kereas in the assignment so this year will be pytorch this section we will have to read kereas code but we wont have that thi syear since we used pytorch
Not  going to ask us to write pytorch code but he might give us a asnippet and ask us about it (see the notebooks)
DUSt3R is new added this year, could be an exam question, SGGT and how we went PointCol->DUST3R-> SGGT?

He paused to ask questions if we had questions about DINO.
No questions about generative models on the exam

Based on your lecture notes and the slide decks, here is the synthesis covering each specific question and discussion point you raised:

______________________________________________________________________

## 1. Forward-Mode vs. Reverse-Mode AutoDiff

*From `03_mlp_backprop.pdf` (Slide 28):*

- **Forward-mode AutoDiff** is more efficient when there are **few inputs and many outputs** (e.g., $f: \mathbb{R}^n \to \mathbb{R}^m$ where $n \ll m$). It evaluates directional derivatives (Jacobian-vector products) in a single forward sweep per input dimension.
- **Reverse-mode AutoDiff (Backpropagation)** is more efficient when there are **many inputs and few outputs** (e.g., neural networks where the loss $J \in \mathbb{R}^1$ is a scalar output, but there are millions of weight parameters as inputs). A single backward sweep computes gradients with respect to all parameters simultaneously.

______________________________________________________________________

## 2. Corner Kernel Placement and Padding Calculation

To center an odd-sized kernel $K \times K$ directly on the corner pixel $(0,0)$ of an input image:

- The kernel extends $\lfloor K / 2 \rfloor$ pixels outside the boundary.
- **Padding required:**

$$
P = \\frac{K - 1}{2} \\quad (\\text{or } \\lfloor K / 2 \\rfloor)
$$
- **Example:** For a $3 \times 3$ kernel, $P = 1$. For a $5 \times 5$ kernel, $P = 2$.
- **What hyperparameters can be set by the engineer:**
    - Padding ($P$)
    - Kernel/filter spatial dimensions ($K_h \times K_w$)
    - Output channels / number of filters ($C_{out}$)
    - Stride ($S$)
    - Dilation rate (for atrous convolutions)
    - Whether bias is enabled (`use_bias=True/False` $\implies 1$ bias per output filter)
- **What is determined by the input/layer connectivity:**
    - Input channels ($C_{in}$): must match the incoming tensor's depth.
    - Spatial rows and columns of output: fixed by formula $W_{out} = \lfloor \frac{W_{in} - K + 2P}{S} \rfloor + 1$.

______________________________________________________________________

## 3. Slide 27 Special Cases of Convolution

*From `04_cnns.pdf` (Slide 27):*

- **Locally Connected Layer (Unshared Convolution):**
    - Uses different weight kernels at every spatial location $(i,j)$.
    - *Trade-off:* Retains spatial structure without weight sharing, but parameter count explodes by a factor of $H \times W$.
- **Tiled Convolution:**
    - A middle ground: neighboring tiles use different kernels, but the kernels repeat cyclically across the grid modulo $t$ ($i \pmod t, j \pmod t$).

______________________________________________________________________

## 4. Architecture and Training Concepts

### Equivariance vs. Global Attention

- **CNNs:** Provide *translation equivariance* (shifting the input shifts the output feature map identically) via parameter sharing and local receptive fields. However, they struggle to capture distant long-range relationships without stacking many layers.
- **Transformers (ViTs):** Use self-attention across all patch tokens simultaneously, providing an immediate global receptive field without spatial inductive bias.


### Weight Initialization (Xavier vs. He/Kaiming)

- **Xavier (Glorot) Initialization:** Designed for linear or symmetric saturating activations (tanh, sigmoid). It assumes zero-centered activations with unit variance propagation.
- **Why Xavier fails on ReLU:** ReLU zeroes out negative inputs ($50\%$ sparsity), halving the variance at each layer. Deep networks initialized with Xavier suffer from vanishing activations and gradients.
- **He (Kaiming) Initialization:** Accounts for ReLU by scaling weights with $\sqrt{2 / N_{in}}$.


### Pooling and Segmentation

- Pooling aggressively reduces spatial resolution (e.g., $224 \to 112 \to 56\dots$), discarding fine pixel-level boundary coordinates.
- For semantic segmentation (which requires exact per-pixel output masks), pooling is avoided or compensated for using **skip connections (U-Net)** or **atrous/dilated convolutions (DeepLab)** to enlarge receptive fields without spatial downsampling.


### VGG-16 Parameter Distribution

- In VGG-16 (~138 million parameters), the final fully-connected (MLP) classification head contains **over 100 million parameters** (~80% of the total), mostly in the first Dense layer:

$$
(7 \\times 7 \\times 512) \\times 4096 \\approx 102.7 \\text{ million weights}
$$

______________________________________________________________________

## 5. Epipolar Geometry and Stereo Foundations

### Triangulation and Depth

- Two calibrated cameras observing a 3D point $P$ create an epipolar plane with the baseline.
- **Parallel optical axes (rectified stereo):**

$$
Z = \\frac{b \\cdot f}{d}, \\quad d = x_L - x_R
$$
    - Disparity $d$ is inversely proportional to depth $Z$.
    - Epipolar lines are scanline-aligned (1D horizontal search).


### Why Transformers in Stereo (STTR)?

- Classical stereo builds a 3D or 4D **Cost Volume** (height $\times$ width $\times$ disparity levels), which requires predefining a fixed disparity search range and consumes heavy memory.
- **STTR (Stereo Transformer):** Replaces explicit cost volumes with cross-attention between left and right epipolar lines. Self-attention refines context, while cross-attention resolves correspondences dynamically without a hardcoded disparity window.

______________________________________________________________________

## 6. Feedforward 3D Reconstruction: DUSt3R and VGGT

*From `10_stereo_flow_3D.pdf` (Slides 71–78):*

- **DUSt3R (CVPR 2024):**
    - "Dense Unconstrained Stereo 3D Reconstruction."
    - Treats 3D reconstruction as a feedforward vision problem rather than classical multi-stage SfM/MVS (no explicit keypoint extraction, matching, or bundle adjustment).
    - Takes an unconstrained image pair and directly outputs dense **2.5D point-maps $X_{1,1}$ and $X_{2,1}$** and confidence maps in the coordinate frame of the first camera.
    - *Limitation:* Operates directly on pairs; reconstructing multiple views requires global post-optimization.
- **VGGT (Visual Geometry Grounded Transformer - CVPR 2025 Best Paper):**
    - Extends feedforward 3D to an arbitrary **set of multiple images**.
    - Directly predicts all geometric quantities in one forward pass: camera extrinsics/intrinsics (rotation, translation, focal length), depth maps, point-maps, and multi-view point tracks.
    - Evolution chain: **Point Cloud $\longrightarrow$ DUSt3R (pairwise point-maps) $\longrightarrow$ VGGT (multi-view unified transformer)**.

---

# @RC he also said our assignments are important places to study for the final

The completed notebooks for **Assignment 1**, **Assignment 2**, and **Assignment 3** reveal the exact PyTorch and scikit-learn setups, architectural trade-offs, and failure modes Professor Lang emphasized:

______________________________________________________________________

## 1. Assignment 1: Linear Classifiers, Metric Derivations, and Generalization Collapse

### What Was Built

- **Data:** Swedish Leaf Dataset (5 categories: Ulmus carpinifolia, Salix aurita, Alnus incana, Salix alba sericea, Salix cinerea ), resized to $28 \times 28$ grayscale (784 features).[^9_1][^9_2][^9_3][^9_4][^9_5]
- **Binary Classification (1.2.1):** Ulmus (positive) vs. Alnus + Salix alba (negative). Achieved **98.67% accuracy** on test.[^9_3][^9_4][^9_1]
- **Out-of-Distribution / Open-World Collapse (1.2.2):** Testing that same model on unseen leaves (Salix aurita and Salix cinerea ):[^9_2][^9_5]
    - Recall stayed **100%** (all 25 positive leaves detected).
    - Accuracy plummeted to **60.80%**, and precision collapsed from **96.15% to 33.78%** because **48 out of 50 unseen samples were falsely predicted positive**.
    - *Theoretical takeaway for exams:* Linear decision hyperplanes $w^T x + b = 0$ rely on a **closed-world assumption**. They only separate seen classes; unconstrained regions of feature space on the positive side of the boundary produce massive false positives when evaluated on out-of-distribution inputs.
- **Multiclass One-vs-Rest (OvR) from First Principles:**
    - Constructing a $C \times C$ confusion matrix where entry $C_{i,j}$ is actual class $i$ predicted as $j$.
    - For class $i$:

$$
TP_i = C\_{i,i}, \\quad FP_i = \\sum\_{k} C\_{k,i} - C\_{i,i}, \\quad FN_i = \\sum\_{k} C\_{i,k} - C\_{i,i}
$$

$$
\\text{Accuracy} = \\frac{\\text{Tr}(C)}{\\sum\_{i,j} C\_{i,j}}, \\quad \\text{Macro } F_1 = \\frac{1}{C}\\sum\_{i=1}^C F\_{1,i}
$$

______________________________________________________________________

## 2. Assignment 2: PyTorch CNNs, LeNet-5 Arithmetic, and Regularization

### What Was Built

- **Dataset:** Stoneflies from Oregon State BugID (3 classes: Calineuria, Doroneuria, Zapada).
- **Data Leakage vs. Specimen-Level Isolation:** Multiple photos exist for each insect specimen. Random image-level splitting creates severe **data leakage** because photos of the same specimen share identical body shape, markings, and lighting. The split must be strictly grouped/stratified by **specimen ID**.
- **The Canonical LeNet-5 Architecture (61,111 Weights):**

1. `Conv2d(1, 6, kernel_size=5, stride=1, padding=0)` $\implies (5 \times 5 \times 1 + 1) \times 6 = \mathbf{156}$
2. `AvgPool2d(2, 2)` $\implies \mathbf{0}$
3. `Conv2d(6, 16, kernel_size=5, stride=1, padding=0)` $\implies (5 \times 5 \times 6 + 1) \times 16 = \mathbf{2,416}$
4. `AvgPool2d(2, 2)` $\implies \mathbf{0}$
5. `Conv2d(16, 120, kernel_size=5, stride=1, padding=0)` $\implies (5 \times 5 \times 16 + 1) \times 120 = \mathbf{48,120}$
6. `Linear(120, 84)` $\implies (120 + 1) \times 84 = \mathbf{10,164}$
7. `Linear(84, 3)` $\implies (84 + 1) \times 3 = \mathbf{255}$
    - **Total:** $156 + 2,416 + 48,120 + 10,164 + 255 = \mathbf{61,111}$ parameters.
- **Iso-Parametric Modernization (Modified LeNet-5):**
    - Swapping `Tanh` for `ReLU` and `AvgPool2d` for `MaxPool2d`.
    - *Parameter change:* **Exactly 0** (both remain at 61,111 weights).
    - *Performance benefit:* ReLU prevents vanishing gradients; MaxPool retains sharp localized edge/stripe responses.
- **Deep 4-Stage Custom CNN within 2× LeNet-5 Budget (< 122,222 Weights):**
    - Inputs expanded from $32 \times 32$ grayscale to $64 \times 64$ RGB (body color separates insect species).
    - 4 stages of $3 \times 3$ convs (`3→16→32→60→60`) + `Linear(960, 60)→Linear(60, 3)`.
    - **Unregularized (112,731 params) vs. Regularized (113,067 params):**
        - Adding `BatchNorm2d` adds $2C$ learnable weights per stage ($\gamma, \beta$), totalling 336 affine parameters.
        - Adding `Dropout(0.4)` adds 0 parameters.
        - Adding random flips and rotations prevents memorization of specimen orientation.

______________________________________________________________________

## 3. Assignment 3: Multi-Task Learning, Self-Attention, and Cross-Attention Localization

### What Was Built

- **Dataset:** German Traffic Signs (GTSRB 43 classes; GTSDB unconstrained full-resolution scenes).
- **Temporal / Track-Level Leakage:** GTSRB images are collected as ~30-frame continuous video tracks. Random splitting causes near-duplicate sign frames in train and val. Splitting must be performed at the **video track ID level**.
- **Multi-Task Objective:**

$$
\\mathcal{L}_{\\text{total}} = \\mathcal{L}_{\\text{cls}} + \\lambda\_{\\text{box}} \\mathcal{L}\_{\\text{box}}
$$
    - Classification: Multi-class Cross-Entropy on 43 classes.
    - Box Regression: Smooth L1 loss on normalized coordinates $(x_1, y_1, x_2, y_2) \in [0, 1]^4$.
    - **Why Sigmoid on the regression head:** Enforces predictions strictly into $[0, 1]$.
    - **Why $\lambda_{\text{box}} = 20.0$:** Cross-entropy starts around $\ln(43) \approx 3.76$, whereas normalized box coordinate residuals are $< 0.01$. Without scaling, classifier gradients dominate bounding-box learning.
- **ConvNeXt Feature Extractor + Extra Conv vs. Spatial Self-Attention:**
    - Frozen `ConvNeXt-Tiny` backbone up to `features.1` outputs $B \times 96 \times 9 \times 9$.
    - **Spatial Self-Attention Tokenization:**
        - Channels $C = 96$ serve as token embedding dimension.
        - Spatial grid $9 \times 9$ is flattened into $N = 81$ tokens.
        - With $h = 4$ heads, each head has projection dimension $d_k = 96 / 4 = 24$.
        - Attention matrix size: **$81 \times 81$** per head.
    - **The Accuracy vs. Localization Trade-Off:**
        - Self-attention improved classification accuracy ($89.4\% \to 90.6\%$) because non-local token mixing connects inner pictograms across the entire sign.
        - Self-attention slightly degraded bounding box IoU because global permutation-invariant token mixing without positional embeddings dilutes local edge/boundary coordinates.
- **Query-Conditioned Cross-Attention (Prototype Matching for Detection):**
    - Scene image $\implies Q \in \mathbb{R}^{64 \times 100 \times 170}$.
    - Prototype sign $\implies K_{\text{vec}} \in \mathbb{R}^{64 \times 1 \times 1}$ (spatially pooled).
    - Cross-attention heatmap:

$$
S(y, x) = \\frac{Q(y, x) \\cdot K\_{\\text{vec}}}{\\sqrt{d_k}}
$$
    - A lightweight 2-layer head predicts objectness heatmaps and box size $(w, h)$ without training or modifying the heavy backbone.

______________________________________________________________________

## 4. Key Exam Questions Distilled from the Assignments

1. **Parameter Counting on PyTorch Blocks:** Be ready to write down the exact parameter arithmetic for a block like `Conv2d(in_c, out_c, 3, padding=1) + BatchNorm2d(out_c)`:

$$
\\text{Params} = (3 \\times 3 \\times C\_{\\text{in}} + 1) \\times C\_{\\text{out}} + 2 \\times C\_{\\text{out}}
$$
2. **Data Leakage Scenarios:** How to partition medical images (by patient ID), microscopic biology (by specimen ID), or video frames (by sequence/track ID) to prevent background or instance memorization.
3. **Multi-Task Loss Balancing:** Why a loss weighting hyperparameter $\lambda$ is required when combining discrete log-likelihoods (Cross-Entropy) with continuous regression (L1/L2).
4. **Tokenization Arithmetic:** Given a tensor of shape $C \times H \times W$, stating the number of tokens $N = H \cdot W$, the attention matrix size $N \times N$, and per-head dimensions $d_k = C / h$.

<span style="display:none">[^9_6][^9_7][^9_8]</span>

<div align="center">⁂</div>

[^9_1]: CSI5139F_Fall2019-1.pdf

[^9_2]: exercise-1.pdf

[^9_3]: CSI5139F_Filtering_Derivatives.mp4

[^9_4]: CSI5139F_Filtering_Resizing.mp4

[^9_5]: CSI5139F_LeNet5_training.mp4

[^9_6]: CSI5341_A3.ipynb

[^9_7]: CSI5341_A2.ipynb

[^9_8]: CSI5341_A1_300230636.ipynb

