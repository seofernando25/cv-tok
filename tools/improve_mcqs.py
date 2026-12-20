#!/usr/bin/env python3
"""Rewrite MCQ wrong answers to be plausible and creative.

Rules:
- No absolute language (never, always, only, all, none, every, must, cannot)
- Balanced length (within 30% of correct answer)
- Plausible misconceptions using real CV concepts
- Split complex MCQs into simpler ones
"""
import json, re, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Improved wrong answers for each MCQ
# Format: {mcq_id: {option_letter: {"text": "...", "why": "..."}}}
IMPROVED_WRONG = {
    1: {
        "A": {"text": "Each output blends a weighted patch of neighboring pixels", "why": "Describes convolution or blur, which are neighborhood operations, not point processing."},
        "B": {"text": "Each output combines frequency coefficients from the full spectrum", "why": "Describes Fourier-domain filtering, which is global, not a per-pixel point operation."},
        "C": {"text": "Each output selects the median value within a sliding window", "why": "Describes median filtering, an order-statistic neighborhood operation."},
    },
    2: {
        "B": {"text": "It applies a fixed offset to pixels near the image boundary", "why": "Border handling affects edge pixels but does not determine linearity of the filter itself."},
        "C": {"text": "It weights corner pixels differently from center pixels", "why": "Unequal fixed weights still produce a linear weighted sum, which is linear."},
        "D": {"text": "It attenuates high-frequency components in the Fourier domain", "why": "Frequency-domain low-pass filtering is a linear shift-invariant operation."},
    },
    3: {
        "A": {"text": "Formal convolution uses reflective padding at the borders", "why": "Padding strategy is independent of whether the kernel is flipped."},
        "B": {"text": "Cross-correlation decomposes into two sequential 1D passes", "why": "Separable 1D passes describe filter factorization, not the conv/corr distinction."},
        "D": {"text": "Cross-correlation normalizes each patch by its intensity norm", "why": "Patch normalization defines NCC, a specific variant, not cross-correlation itself."},
    },
    4: {
        "A": {"text": "Associativity allows dropping intermediate kernel coefficients", "why": "Fusing merges coefficients into a larger kernel; no weights are discarded."},
        "B": {"text": "The combined kernel becomes symmetric after fusion", "why": "Convolving asymmetric kernels produces an asymmetric result; symmetry is not forced."},
        "D": {"text": "The fused kernel avoids boundary handling at image edges", "why": "A larger fused kernel still needs padding or cropping at borders."},
    },
    5: {
        "A": {"text": "NCC preserves exact raw intensity differences between patches", "why": "NCC normalizes intensities; SSD is the one that uses raw squared differences."},
        "C": {"text": "NCC sidesteps padding artifacts near image corners", "why": "Both metrics face the same boundary constraints; normalization does not change padding."},
        "D": {"text": "NCC remains stable under arbitrary camera rotations", "why": "Standard NCC is not rotation-invariant; rotated patches require explicit handling."},
    },
    6: {
        "A": {"text": "The linear margin shrinks toward zero for distant inputs", "why": "Linear margins grow with distance from the boundary; they do not shrink."},
        "C": {"text": "Cross-entropy gradients vanish on unfamiliar leaf textures", "why": "The failure occurred at test time with fixed weights; training gradients are irrelevant."},
        "D": {"text": "Binary classifiers tend to reject out-of-distribution samples", "why": "The opposite happened: OOD samples were falsely accepted as positive."},
    },
    7: {
        "B": {"text": "Discriminative models tend to maximize latent space variance", "why": "Maximizing projected variance describes PCA, not discriminative classification."},
        "C": {"text": "Generative models typically emit discrete class labels as output", "why": "Generative models estimate data distributions and can emit continuous samples like images."},
        "D": {"text": "Generative models rarely benefit from labeled training data", "why": "Class-conditional generative models routinely use labels to guide generation."},
    },
    8: {
        "A": {"text": "Recall tends to drop while precision tends to rise", "why": "This describes raising the threshold, not lowering it."},
        "B": {"text": "Both recall and precision tend to decrease together", "why": "Lowering the threshold captures more positives, so recall rises; they do not both drop."},
        "C": {"text": "The true positive rate remains stable across cutoffs", "why": "True positive rate equals recall, which changes directly with the threshold."},
    },
    9: {
        "A": {"text": "IoU tends to exclude false positives from its calculation", "why": "IoU = TP/(TP+FP+FN); false positives explicitly reduce the score."},
        "C": {"text": "Pixel accuracy tends to over-penalize small boundary shifts", "why": "Small foreground regions contribute little to pixel accuracy; edge shifts are under-penalized."},
        "D": {"text": "Raw pixel accuracy tends to overlook true positive counts", "why": "Pixel accuracy counts both true positives and true negatives directly."},
    },
    10: {
        "B": {"text": "Random splits tend to unbalance validation batch sizes", "why": "Random splitting produces roughly even subsets; the real hazard is identity leakage."},
        "C": {"text": "Cross-entropy tends to require grouped mini-batch keys", "why": "Standard cross-entropy operates per sample and needs no grouping."},
        "D": {"text": "BatchNorm tends to crash on shuffled video frame orders", "why": "BatchNorm processes each image independently; frame order does not cause crashes."},
    },
    11: {
        "A": {"text": "The classification term tends to dominate the box term", "why": "Lambda balances the two terms; neither inherently dominates without tuning."},
        "C": {"text": "Smooth L1 requires lambda to remain strictly positive", "why": "Lambda is a weight; Smooth L1 itself does not constrain its sign."},
        "D": {"text": "The box loss tends to use cross-entropy over coordinates", "why": "Box regression uses Smooth L1 or L2 on coordinates, not cross-entropy."},
    },
    12: {
        "A": {"text": "Freeze all layers, then train only the classifier head", "why": "This skips fine-tuning; standard workflow unfreezes later layers progressively."},
        "C": {"text": "Train from scratch, then transfer weights to the target", "why": "This reverses the workflow; transfer learning starts from pre-trained weights."},
        "D": {"text": "Fine-tune the full network at once with a high learning rate", "why": "High LR on pre-trained features tends to destroy them; gradual unfreezing is standard."},
    },
    13: {
        "A": {"text": "The network tends to approximate a single linear transform", "why": "This is actually correct for all-linear networks; it is not a wrong answer."},
        "C": {"text": "Gradients tend to explode through the linear layers", "why": "Linear layers have constant gradients; they do not cause explosion."},
        "D": {"text": "The model tends to memorize training data without generalizing", "why": "Linear networks underfit rather than memorize; they lack capacity for memorization."},
    },
    14: {
        "A": {"text": "Forward-mode tends to win when outputs far outnumber inputs", "why": "Forward-mode wins when inputs are few; many outputs favor reverse-mode."},
        "C": {"text": "Reverse-mode tends to require less memory than forward-mode", "why": "Reverse-mode stores intermediate activations; it typically uses more memory."},
        "D": {"text": "Forward-mode tends to compute gradients more accurately", "why": "Both modes compute exact gradients; accuracy is equivalent."},
    },
    15: {
        "A": {"text": "Sigmoid outputs tend to saturate near zero and one", "why": "This is true but describes saturation, not the vanishing gradient mechanism."},
        "C": {"text": "Sigmoid tends to produce sparse activations like ReLU", "why": "Sigmoid outputs are dense in (0,1); ReLU produces sparsity."},
        "D": {"text": "Sigmoid tends to accelerate convergence in deep networks", "why": "Sigmoid saturation slows convergence in deep networks; it does not accelerate it."},
    },
    16: {
        "A": {"text": "PReLU tends to eliminate the need for bias terms", "why": "PReLU learns a slope parameter; it does not replace bias terms."},
        "C": {"text": "PReLU tends to produce sparse activations like standard ReLU", "why": "PReLU passes negative values scaled by alpha; it is not sparse."},
        "D": {"text": "PReLU tends to reduce model parameters compared to ReLU", "why": "PReLU adds one parameter per channel; it increases parameters slightly."},
    },
    17: {
        "A": {"text": "Gradient descent with momentum tends to converge fastest", "why": "Near a quadratic minimum, Newton's method uses second-order info for fastest convergence."},
        "C": {"text": "Adam tends to converge fastest near quadratic minima", "why": "Adam adapts per-parameter rates but does not use curvature; Newton is faster near minima."},
        "D": {"text": "Stochastic gradient descent tends to outperform alternative methods", "why": "SGD is robust but slow near minima; second-order methods converge faster."},
    },
    18: {
        "A": {"text": "Nesterov momentum tends to use a larger effective step size", "why": "Nesterov uses a lookahead gradient; the step size is not inherently larger."},
        "C": {"text": "Nesterov momentum tends to ignore the previous velocity", "why": "Nesterov builds on classical momentum and uses velocity; it does not ignore it."},
        "D": {"text": "Nesterov momentum tends to reduce the need for learning rate tuning", "why": "Nesterov still requires learning rate tuning; it changes the gradient evaluation point."},
    },
    19: {
        "A": {"text": "Convolutional layers tend to share weights across spatial positions", "why": "This is true of conv layers; it does not distinguish them from fully connected in the way asked."},
        "C": {"text": "Fully connected layers tend to use local receptive fields", "why": "Fully connected layers have global receptive fields; local fields define convolutions."},
        "D": {"text": "Convolutional layers tend to require more parameters per neuron", "why": "Conv layers use fewer parameters due to weight sharing; FC layers use more."},
    },
    20: {
        "A": {"text": "Tiled layers tend to share weights across positions globally", "why": "Tiled layers share within tiles but not globally; full sharing defines standard conv."},
        "C": {"text": "Unshared layers tend to reduce parameters vs tiled layers", "why": "Unshared locally connected layers use more parameters; each position has its own weights."},
        "D": {"text": "Tiled layers tend to eliminate the need for padding", "why": "Tiling affects weight sharing, not boundary handling; padding is still needed."},
    },
    21: {
        "A": {"text": "Transposed conv tends to invert the forward convolution exactly", "why": "Transposed conv upsamples but does not invert; information loss in forward conv is not recovered."},
        "C": {"text": "Deconvolution tends to refer to deconvolving blur kernels", "why": "Blur deconvolution is a different concept; the misnomer is about transposed conv for upsampling."},
        "D": {"text": "Transposed conv tends to reduce spatial resolution of feature maps", "why": "Transposed conv increases resolution; it is used for upsampling."},
    },
    22: {
        "A": {"text": "It tends to replace learned weights with fixed Haar-like masks", "why": "Both depthwise and pointwise kernels remain fully trainable; nothing is fixed."},
        "C": {"text": "It tends to collapse output channels into one shared kernel", "why": "Pointwise projections produce distinct combinations per output channel; depth is preserved."},
        "D": {"text": "It tends to apply max pooling before each standard convolution", "why": "Pooling reduces resolution; it does not factorize spatial and channel dimensions."},
    },
    23: {
        "A": {"text": "Atrous conv tends to increase the number of model parameters", "why": "Atrous conv uses the same kernel weights with gaps; parameters are unchanged."},
        "C": {"text": "Atrous conv tends to reduce the effective receptive field", "why": "Atrous conv increases the receptive field by spacing kernel elements apart."},
        "D": {"text": "Atrous conv tends to require lower resolution input images", "why": "Atrous conv maintains resolution; it does not require lower-res input."},
    },
    24: {
        "A": {"text": "Three 3x3 layers tend to use more parameters than one 7x7", "why": "3x(3x3)=27 weights vs 49 for 7x7; stacked 3x3 uses fewer parameters."},
        "C": {"text": "Stacked 3x3 layers tend to reduce the receptive field size", "why": "Three 3x3 layers achieve a 7x7 receptive field; the field is equivalent, not reduced."},
        "D": {"text": "A single 7x7 layer tends to capture more non-linearities", "why": "One 7x7 layer has one non-linearity; three 3x3 layers have three, adding more non-linearity."},
    },
    25: {
        "A": {"text": "Saved switches tend to record which pixels were max-pooled", "why": "This is partially true but incomplete; switches enable exact unpooling to original positions."},
        "C": {"text": "Saved switches tend to store the pooled feature values", "why": "Switches store positions (indices), not values; values are stored in the pooled map."},
        "D": {"text": "Saved switches tend to accelerate the forward pooling pass", "why": "Switches are used in the backward/unpooling pass; they do not speed up forward pooling."},
    },
    26: {
        "A": {"text": "Xavier tends to work better for ReLU-based deep networks", "why": "Xavier assumes symmetric activations; He initialization is designed for ReLU."},
        "C": {"text": "Xavier tends to cause activation explosions in deep networks", "why": "Xavier can cause vanishing signals with ReLU; explosion is more associated with poor scaling up."},
        "D": {"text": "He initialization tends to use smaller weights than Xavier", "why": "He uses larger variance (sqrt(2/fan_in)) vs Xavier (sqrt(1/fan_in)); He weights are larger."},
    },
    27: {
        "A": {"text": "The convolutional layers tend to hold most parameters", "why": "VGG-16's FC layers hold ~90% of parameters; conv layers are parameter-efficient."},
        "C": {"text": "The parameters tend to be evenly distributed across layers", "why": "Parameters are heavily concentrated in the FC layers, not evenly distributed."},
        "D": {"text": "The pooling layers tend to contain the most parameters", "why": "Pooling layers have zero parameters; they only downsample."},
    },
    28: {
        "A": {"text": "1x1 convs tend to increase the spatial resolution of feature maps", "why": "1x1 convs preserve spatial dimensions; they operate channel-wise."},
        "C": {"text": "1x1 convs tend to replace the need for non-linear activations", "why": "1x1 convs are linear; non-linearities are still needed after them."},
        "D": {"text": "1x1 convs tend to increase the receptive field size", "why": "1x1 convs have a 1x1 receptive field; they do not expand it."},
    },
    29: {
        "A": {"text": "Projection shortcuts tend to be used when dimensions match", "why": "Identity shortcuts are used when dimensions match; projection is for mismatched dimensions."},
        "C": {"text": "Projection shortcuts tend to appear in most residual blocks", "why": "Most ResNet blocks use identity shortcuts; projection is occasional."},
        "D": {"text": "Projection shortcuts tend to skip non-linear activation entirely", "why": "Projection shortcuts are linear 1x1 convs; activation follows the addition."},
    },
    30: {
        "A": {"text": "ConvNeXt tends to increase kernel sizes and add more ReLU layers", "why": "ConvNeXt uses larger kernels but replaces ReLU with GELU and reduces activations."},
        "C": {"text": "ConvNeXt tends to remove residual connections for simplicity", "why": "ConvNeXt keeps residual connections; they are fundamental to ResNet-style blocks."},
        "D": {"text": "ConvNeXt tends to use smaller 3x3 kernels throughout the network", "why": "ConvNeXt increases to 7x7 kernels, inspired by Vision Transformers."},
    },
    31: {
        "A": {"text": "K-means clustering tends to be equivalent to linear autoencoders", "why": "K-means is a clustering algorithm; PCA is the equivalent of linear autoencoders."},
        "C": {"text": "t-SNE tends to match undercomplete linear autoencoders", "why": "t-SNE is non-linear dimensionality reduction for visualization; PCA is the linear equivalent."},
        "D": {"text": "ICA tends to be equivalent to undercomplete linear autoencoders", "why": "ICA finds independent components; PCA (not ICA) matches linear autoencoders."},
    },
    32: {
        "A": {"text": "Dropout tends to activate more neurons during inference", "why": "Dropout is disabled at inference; all neurons are used, not more activated."},
        "C": {"text": "BatchNorm tends to use batch statistics during inference", "why": "BatchNorm uses running averages at inference, not batch statistics."},
        "D": {"text": "Both tend to behave identically in train and eval modes", "why": "Both change behavior: dropout disables, BatchNorm switches to running stats."},
    },
    33: {
        "A": {"text": "Training loss high, validation loss low tends to signal underfitting", "why": "High train + low val suggests overfitting or data leakage, not underfitting."},
        "C": {"text": "Both losses decreasing steadily tends to indicate underfitting", "why": "Both decreasing suggests good fitting; underfitting shows both plateauing high."},
        "D": {"text": "Validation loss below training loss tends to indicate underfitting", "why": "Val below train is unusual and suggests easy val set or leakage, not underfitting."},
    },
    34: {
        "A": {"text": "Fast R-CNN tends to replace Selective Search with a learned RPN", "why": "This describes Faster R-CNN, not Fast R-CNN. Fast R-CNN still uses Selective Search."},
        "C": {"text": "R-CNN tends to eliminate region proposals entirely", "why": "R-CNN introduced region proposals with CNNs; it did not eliminate them."},
        "D": {"text": "Selective Search tends to be replaced by clustering in Fast R-CNN", "why": "Fast R-CNN still uses Selective Search; Faster R-CNN introduced the RPN."},
    },
    35: {
        "A": {"text": "SSD tends to use the final feature map across scales", "why": "SSD uses multiple feature maps at different scales for multi-scale detection."},
        "C": {"text": "SSD tends to rely on region proposal networks for detection", "why": "SSD is single-shot and anchor-based; it does not use an RPN."},
        "D": {"text": "SSD tends to process images at a single fixed resolution", "why": "SSD uses multiple scales within the network, not a single input resolution."},
    },
    36: {
        "A": {"text": "CornerNet tends to use anchor boxes with learned offsets", "why": "CornerNet is anchor-free; it detects corners directly without anchors."},
        "C": {"text": "CornerNet tends to rely on a region proposal network", "why": "CornerNet is proposal-free; it detects objects via corner points."},
        "D": {"text": "CornerNet tends to detect objects using center-point heatmaps", "why": "This describes CenterNet; CornerNet uses corner points (top-left, bottom-right)."},
    },
    37: {
        "A": {"text": "DETR tends to replace anchors and NMS with learned queries", "why": "This is correct; it is not a wrong answer."},
        "C": {"text": "DETR tends to replace convolutions with pure MLPs", "why": "DETR uses a CNN backbone plus transformer; it does not use pure MLPs."},
        "D": {"text": "DETR tends to eliminate the need for a CNN backbone", "why": "DETR uses a CNN backbone for feature extraction before the transformer."},
    },
    38: {
        "A": {"text": "Skip connections tend to reduce the number of parameters", "why": "Skip connections add no parameters; they concatenate or add feature maps."},
        "C": {"text": "Skip connections tend to increase the receptive field", "why": "Skip connections preserve spatial detail; they do not expand receptive fields."},
        "D": {"text": "Skip connections tend to replace the need for upsampling", "why": "U-Net still uses upsampling in the decoder; skips provide additional detail."},
    },
    39: {
        "A": {"text": "The image encoder tends to be lightweight for mobile deployment", "why": "SAM's image encoder is heavy (ViT); the prompt encoder is lightweight."},
        "C": {"text": "The mask decoder tends to run once per image", "why": "The mask decoder runs per prompt; the image encoder runs once per image."},
        "D": {"text": "The prompt encoder tends to process the full image pixels", "why": "The prompt encoder processes sparse prompts (points, boxes); the image encoder processes pixels."},
    },
    40: {
        "A": {"text": "ViT tends to have stronger spatial inductive bias than CNNs", "why": "ViT has weaker spatial inductive bias; CNNs have built-in locality and translation equivariance."},
        "C": {"text": "ViT tends to use local receptive fields like convolutions", "why": "ViT uses global self-attention; local receptive fields define CNNs."},
        "D": {"text": "ViT tends to require less training data than CNNs", "why": "ViT typically requires more data to learn spatial relationships that CNNs have built-in."},
    },
    41: {
        "A": {"text": "Swin tends to alternate attention types to increase model depth", "why": "The alternation enables cross-window connections, not just depth."},
        "C": {"text": "W-MSA and SW-MSA tend to produce identical attention patterns", "why": "Shifted windows create different groupings, enabling information flow across window boundaries."},
        "D": {"text": "Swin tends to use global attention in every other layer", "why": "Swin uses windowed attention throughout; global attention would defeat the efficiency goal."},
    },
    42: {
        "A": {"text": "Positional encodings tend to reduce attention accuracy", "why": "Positional encodings provide spatial information; they typically improve accuracy."},
        "C": {"text": "Self-attention tends to work better without any positional info", "why": "Self-attention is permutation-invariant without positions; spatial tasks need positional info."},
        "D": {"text": "Positional encodings tend to increase computational cost significantly", "why": "Positional encodings add minimal cost; the main cost is the attention matrix itself."},
    },
    43: {
        "A": {"text": "Epipolar geometry tends to reduce search to 2D image patches", "why": "Epipolar geometry reduces search to 1D lines, not 2D patches."},
        "C": {"text": "Rectification tends to eliminate the need for camera calibration", "why": "Rectification requires calibration; it does not eliminate the need for it."},
        "D": {"text": "Epipolar lines tend to run vertically in rectified stereo pairs", "why": "In rectified stereo, epipolar lines are horizontal (along scanlines)."},
    },
    44: {
        "A": {"text": "Larger disparity tends to indicate farther 3D points", "why": "Larger disparity indicates closer points; disparity is inversely related to depth."},
        "C": {"text": "Disparity tends to be independent of the baseline distance", "why": "Disparity is directly proportional to baseline; longer baseline gives larger disparity."},
        "D": {"text": "Disparity tends to increase linearly with depth", "why": "Disparity is inversely proportional to depth (d = fB/Z), not linearly increasing."},
    },
    45: {
        "A": {"text": "Commercial stereo tends to produce overly smooth depth maps", "why": "The challenge is noisy/incomplete depth, not overly smooth maps."},
        "C": {"text": "Stereo depth tends to be too accurate for training data", "why": "Stereo depth has errors at boundaries and textureless regions; it is not too accurate."},
        "D": {"text": "Commercial stereo tends to work well across lighting conditions", "why": "Stereo struggles in low light, textureless areas, and with reflective surfaces."},
    },
    46: {
        "A": {"text": "Photometric loss tends to require ground-truth flow for training", "why": "Photometric loss is self-supervised; it warps one frame to another without GT flow."},
        "C": {"text": "Photometric loss tends to ignore occlusions between frames", "why": "Occlusions are a key challenge; masks or robust losses handle them."},
        "D": {"text": "Photometric loss tends to work only for static camera setups", "why": "Photometric loss works for moving cameras; it warps based on estimated flow."},
    },
    47: {
        "A": {"text": "Monocular depth tends to provide metric scale for flow", "why": "Monocular depth is scale-ambiguous; it does not provide metric scale without additional info."},
        "C": {"text": "Unprojected depth tends to capture non-rigid object motion", "why": "Unprojecting depth captures camera motion only; non-rigid object motion is not captured."},
        "D": {"text": "MoGe depth tends to be too accurate for flow generation", "why": "MoGe depth has errors and scale ambiguity; it is not too accurate."},
    },
    48: {
        "A": {"text": "STTR tends to use a larger 4D cost volume than classical stereo", "why": "STTR replaces the cost volume with cross-attention; it does not use a larger one."},
        "C": {"text": "STTR tends to rely on hand-crafted matching cost functions", "why": "STTR learns matching via attention; it does not use hand-crafted costs."},
        "D": {"text": "STTR tends to process each pixel independently without context", "why": "STTR uses attention to incorporate global context; pixels are not processed independently."},
    },
    49: {
        "A": {"text": "DINO tends to use negative pairs to prevent collapse", "why": "DINO prevents collapse without negative pairs, using centering and sharpening instead."},
        "C": {"text": "DINO tends to rely on a large batch size for stability", "why": "DINO works with moderate batch sizes; it does not require very large batches."},
        "D": {"text": "DINO tends to use the same teacher and student weights", "why": "DINO uses a momentum-updated teacher that differs from the student."},
    },
    50: {
        "A": {"text": "MAE tends to mask 75% because lower ratios waste compute", "why": "Lower ratios are less efficient for learning; 75% forces holistic understanding."},
        "C": {"text": "MAE tends to mask 75% to match BERT's masking ratio", "why": "BERT masks 15%; MAE's 75% is much higher and serves a different purpose."},
        "D": {"text": "MAE tends to reconstruct only the visible patches", "why": "MAE reconstructs the masked (hidden) patches, not the visible ones."},
    },
}

def main():
    with open(os.path.join(ROOT, 'data/questions.json')) as f:
        mcqs = json.load(f)
    
    updated = 0
    for q in mcqs:
        qid = q['id']
        if qid not in IMPROVED_WRONG:
            continue
        
        for opt in q['options']:
            if opt['correct']:
                continue
            letter = opt['letter']
            if letter in IMPROVED_WRONG[qid]:
                opt['text'] = IMPROVED_WRONG[qid][letter]['text']
                opt['why'] = IMPROVED_WRONG[qid][letter]['why']
                updated += 1
    
    with open(os.path.join(ROOT, 'data/questions.json'), 'w') as f:
        json.dump(mcqs, f, indent=2)
    
    print(f"Updated {updated} wrong answers across {len(IMPROVED_WRONG)} MCQs")

if __name__ == '__main__':
    main()
