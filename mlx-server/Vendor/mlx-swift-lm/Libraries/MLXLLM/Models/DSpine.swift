// Copyright © 2026 Tanpopo contributors.

import Foundation
import MLX
import MLXLMCommon
import MLXNN

/// 保存實際用於提出 token 的條件機率，供主模型做 rejection sampling。
struct ConditionalDraftPath {
    var previous: MLXArray
    private var tokens = [MLXArray]()
    private var rows = [MLXArray]()

    init(anchor: MLXArray) { previous = anchor.flattened() }

    mutating func append(
        logits: MLXArray, candidates: MLXArray? = nil,
        sampling: DFlashSamplingParameters, randomState: MLXRandom.RandomState
    ) {
        let index: MLXArray
        if sampling.isGreedy {
            index = argMax(logits, axis: -1)
        } else {
            let q = dflashSamplingProbabilities(logits: logits, parameters: sampling)
            index = dflashSample(probabilities: q, randomState: randomState)
            rows.append(q)
        }
        previous = candidates.map {
            takeAlong($0, index.expandedDimensions(axis: -1), axis: -1).flattened()
        } ?? index
        tokens.append(previous)
    }

    func proposal(indices: MLXArray? = nil) -> DFlashDraftProposal {
        DFlashDraftProposal(tokens: stacked(tokens, axis: 1),
            probabilities: rows.isEmpty ? nil : stacked(rows, axis: 1),
            probabilityIndices: rows.isEmpty ? nil : indices)
    }
}

/// 只對候選詞列計分，避免每個相鄰位置都重新投影整份詞表。
func dspineCandidateRows(_ ids: MLXArray, head: Linear?, embedding: Embedding) -> MLXArray? {
    let rows = ids.flattened()
    if let head {
        guard head.bias == nil else { return nil }
        if type(of: head) == QuantizedLinear.self, let q = head as? QuantizedLinear {
            return dequantized(q.weight[rows], scales: q.scales[rows], biases: q.biases.map { $0[rows] },
                               groupSize: q.groupSize, bits: q.bits, mode: q.mode)
        }
        return type(of: head) == Linear.self ? head.weight[rows] : nil
    }
    guard type(of: embedding) == Embedding.self || type(of: embedding) == QuantizedEmbedding.self else { return nil }
    return embedding(rows)
}

final class DSpineBridge: Module {
    struct Step {
        let raw: MLXArray
        let rms: MLXArray
        let query: MLXArray
        let hidden: MLXArray
    }

    @ParameterInfo var codebook: MLXArray
    @ParameterInfo(key: "early_read_weights") var earlyRead: MLXArray
    @ParameterInfo(key: "read_weight") var finalRead: MLXArray
    @ParameterInfo(key: "feature_write_weights") var writes: MLXArray
    @ParameterInfo(key: "receiver_bias") var receiverBias: MLXArray
    @ModuleInfo var gate: Linear
    @ModuleInfo(key: "predecessor_gate") var senderGate: Linear
    @ModuleInfo var prev: Linear
    let scale: Float
    let eps: Float
    let lastLayer: Int

    init(_ config: DFlashConfiguration, _ bridge: DFlashConfiguration.CodeBridge) {
        let size = bridge.code_size
        lastLayer = config.hiddenLayers - 1
        scale = sqrt(Float(size))
        eps = bridge.eps
        _codebook.wrappedValue = .zeros([config.vocabularySize, size])
        _earlyRead.wrappedValue = .zeros([config.hiddenLayers - 1, size, config.hiddenSize])
        _finalRead.wrappedValue = .zeros([size, config.hiddenSize])
        _writes.wrappedValue = .zeros([config.hiddenLayers, config.hiddenSize, bridge.rank])
        _receiverBias.wrappedValue = .zeros([bridge.rank])
        _gate.wrappedValue = Linear(size, bridge.rank, bias: false)
        _senderGate.wrappedValue = Linear(size, bridge.rank, bias: false)
        _prev.wrappedValue = Linear(size, bridge.rank, bias: false)
    }

    private func delta(_ query: MLXArray, sender: MLXArray, layer: Int) -> MLXArray {
        let gates = query + senderGate(sender).asType(.float32) + receiverBias.asType(.float32)
        let message = sigmoid(gates) * prev(sender).asType(.float32)
        return matmul(message.asType(writes.dtype), writes[layer].T)
    }

    func write(_ raw: MLXArray, layer: Int, anchor: MLXArray) -> Step {
        let h = raw.asType(.float32)
        let rms = sqrt((h * h).mean(axis: -1, keepDims: true))
        let read = layer == lastLayer ? finalRead : earlyRead[layer]
        let projected = matmul((h / (rms + eps)).asType(read.dtype), read.T).asType(.float32)
        let codes = projected * scale / (sqrt((projected * projected).sum(axis: -1, keepDims: true)) + eps)
        let rows = concatenated([(codebook[anchor].asType(.float32) * scale).asType(codebook.dtype), codes[0..., 1..., 0...].asType(codebook.dtype)], axis: 1)
        let query = gate(rows).asType(.float32)
        let msg = delta(query[0..., 1..., 0...], sender: rows[0..., ..<(rows.dim(1) - 1), 0...], layer: layer)
        let updated = h[0..., 1..., 0...] + msg * rms[0..., 1..., 0...]
        let hidden = concatenated([raw[0..., 0..<1, 0...], updated.asType(raw.dtype)], axis: 1)
        return Step(raw: raw, rms: rms, query: query, hidden: hidden)
    }

    func refine(_ step: Step, anchor: MLXArray, norm: RMSNorm, target: any DFlashTargetModel,
                topK: Int, sampling: DFlashSamplingParameters, randomState: MLXRandom.RandomState
    ) -> DFlashDraftProposal {
        let logits = target.dflashComputeLogits(norm(step.hidden[0..., 1..., 0...]))
        let candidates = argPartition(-logits, kth: topK - 1, axis: -1)[0..., 0..., ..<topK]
        var path = ConditionalDraftPath(anchor: anchor)
        for row in 1..<step.raw.dim(1) {
            let ids = candidates[0..., row - 1, 0...]
            let message = delta(step.query[0..., row, 0...], sender: (codebook[path.previous].asType(.float32) * scale).asType(codebook.dtype), layer: lastLayer)
            let refined = step.raw[0..., row, 0...] + message * step.rms[0..., row, 0...]
            let scores = target.dflashCandidateLogits(norm(refined.asType(step.raw.dtype)), ids: ids)
            path.append(logits: scores, candidates: ids,
                        sampling: sampling, randomState: randomState)
        }
        return path.proposal(indices: candidates)
    }
}
