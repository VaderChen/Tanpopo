// Copyright © 2026 Tanpopo contributors.

import Foundation
import MLX
import MLXLMCommon
import MLXNN

/// 原廠把草稿設定放在主模型 config.json，權重獨立存於 mtp.safetensors。
struct InklingDraftCheckpoint: Decodable {
    struct Network: Decodable {
        let hidden_size, num_hidden_layers, num_attention_heads, num_key_value_heads: Int
        let head_dim, intermediate_size, max_position_embeddings, sliding_window_size: Int
        let local_layer_ids, target_layer_ids: [Int]
        let block_size, markov_rank: Int
        let rms_norm_eps, rope_theta: Float
        let markov_head_type: String
        let q_bias, o_bias: Bool
    }
    struct Text: Decodable {
        struct Loop: Decodable { let core_start, core_end, num_passes: Int }
        let hidden_size, num_hidden_layers, vocab_size, unpadded_vocab_size: Int
        let loop_config: Loop
    }
    let mtp_config: Network
    let text_config: Text

    func validatedVisits() throws -> Int {
        let d = mtp_config, t = text_config, l = t.loop_config
        guard t.num_hidden_layers > 0, l.core_start >= 0, l.core_end > l.core_start,
              l.core_end <= t.num_hidden_layers, l.num_passes > 0,
              d.hidden_size == t.hidden_size, d.hidden_size > 0, d.intermediate_size > 0,
              d.markov_head_type == "rnn_hidden", !d.q_bias, !d.o_bias,
              d.num_hidden_layers > 0, d.markov_rank > 0, d.block_size >= 2,
              d.num_attention_heads > 0, d.num_key_value_heads > 0,
              d.num_attention_heads.isMultiple(of: d.num_key_value_heads),
              d.head_dim > 0, d.head_dim.isMultiple(of: 2), d.max_position_embeddings > 0,
              d.sliding_window_size > 1, d.rope_theta > 0, d.rms_norm_eps > 0,
              t.unpadded_vocab_size > 0, t.vocab_size >= t.unpadded_vocab_size,
              d.local_layer_ids.allSatisfy({ (0..<d.num_hidden_layers).contains($0) })
        else { throw DFlashError.invalidDraftConfiguration("Inkling DSpark 的草稿或循環層設定不相容。") }
        let visits = t.num_hidden_layers + (l.core_end - l.core_start) * (l.num_passes - 1)
        guard !d.target_layer_ids.isEmpty,
              Set(d.target_layer_ids).count == d.target_layer_ids.count,
              d.target_layer_ids.allSatisfy({ (0...visits).contains($0) })
        else { throw DFlashError.invalidDraftConfiguration("Inkling DSpark 的特徵訪次超出範圍或重複。") }
        return visits
    }
}

extension DFlashConfiguration {
    init(inkling checkpoint: InklingDraftCheckpoint, visits: Int) {
        let d = checkpoint.mtp_config
        architectures = ["InklingDSpark"]
        modelType = "inkling2_loop"
        hiddenSize = d.hidden_size
        hiddenLayers = d.num_hidden_layers
        intermediateSize = d.intermediate_size
        attentionHeads = d.num_attention_heads
        kvHeads = d.num_key_value_heads
        headDim = d.head_dim
        vocabularySize = checkpoint.text_config.unpadded_vocab_size
        rmsNormEps = d.rms_norm_eps
        ropeTheta = d.rope_theta
        ropeScaling = nil
        maximumPositions = d.max_position_embeddings
        blockSize = d.block_size
        targetLayerCount = visits
        layerTypes = (0..<d.num_hidden_layers).map {
            d.local_layer_ids.contains($0) ? "sliding_attention" : "full_attention"
        }
        slidingWindow = d.sliding_window_size
        isCausal = false
        finalLogitSoftcapping = nil
        inputEmbeddingScale = 1
        outputMultiplier = 1
        draft = DraftOptions(blockSize: nil, targetLayerIDs: d.target_layer_ids, maskTokenID: 0,
            finalLogitSoftcapping: nil, inputEmbeddingScale: nil, outputMultiplier: nil,
            convolutionKernelSize: nil, convolutionGroupSize: nil, selectorRank: nil, selectorTopK: nil)
    }
}

private final class DSparkMarkovHead: Module {
    @ModuleInfo(key: "markov_w1") var tokenCode: Embedding
    @ModuleInfo(key: "rnn_proj") var projection: Linear
    @ModuleInfo(key: "hidden_out") var output: Linear
    @ModuleInfo(key: "dflare_norm") var contextNorm: RMSNorm

    init(_ checkpoint: InklingDraftCheckpoint) {
        let d = checkpoint.mtp_config
        _tokenCode.wrappedValue = Embedding(embeddingCount: checkpoint.text_config.vocab_size, dimensions: d.markov_rank)
        _projection.wrappedValue = Linear(2 * (d.markov_rank + d.hidden_size), 3 * d.markov_rank)
        _output.wrappedValue = Linear(d.markov_rank, d.hidden_size)
        _contextNorm.wrappedValue = RMSNorm(dimensions: d.hidden_size, eps: d.rms_norm_eps)
    }
}

/// 選用的 Inkling 跨層投影。權重只作用於草稿區塊，主模型與已提交的 KV 不受影響。
private struct InklingCrossLayerAdapter {
    struct Projection {
        let norm, down, up: MLXArray
    }
    let projections: [Projection]
    let offset: Int

    init(url: URL, network: InklingDraftCheckpoint.Network) throws {
        let (weights, metadata) = try loadArraysAndMetadata(url: url)
        guard metadata["format"] == "tanpopo-inkling-spine-v1",
              let offset = metadata["source_offset"].flatMap(Int.init), (0...1).contains(offset),
              let rank = metadata["rank"].flatMap(Int.init), rank > 0,
              weights.count == 3 * (network.num_hidden_layers - 1)
        else { throw DFlashError.invalidDraftConfiguration("Inkling 跨層投影格式或來源位置不符。") }
        self.offset = offset
        projections = try (1..<network.num_hidden_layers).map { i in
            let prefix = "blk.\(i).spine_"
            guard let norm = weights[prefix + "norm.weight"], norm.shape == [network.hidden_size],
                  let down = weights[prefix + "down.weight"], down.shape == [rank, network.hidden_size],
                  let up = weights[prefix + "up.weight"], up.shape == [network.hidden_size, rank],
                  [norm, down, up].allSatisfy({ $0.dtype.isFloatingPoint })
            else { throw DFlashError.invalidDraftConfiguration("Inkling 第 \(i) 層的跨層投影權重不符。") }
            return Projection(norm: norm, down: down, up: up)
        }
    }

    func applying(to hidden: MLXArray, layer: Int, eps: Float) -> MLXArray {
        let p = projections[layer - 1]
        let start = 1 - offset
        let source = hidden[0..., start..<(hidden.dim(1) - offset), 0...]
        let h = MLXFast.rmsNorm(source.asType(.float32), weight: p.norm.asType(.float32), eps: eps)
        let delta = matmul(silu(matmul(h, p.down.asType(.float32).T)), p.up.asType(.float32).T)
        let updated = hidden[0..., 1..., 0...] + delta
        return concatenated([hidden[0..., 0..<1, 0...], updated.asType(hidden.dtype)], axis: 1)
    }
}

final class InklingDSpark: Module, DFlashDrafterModel, @unchecked Sendable {
    let dflashDescriptor: DFlashDrafterDescriptor
    private let config: DFlashConfiguration
    private let rank: Int
    private let adapter: InklingCrossLayerAdapter?

    @ParameterInfo(key: "fuse_weight") var fuse: MLXArray
    @ParameterInfo(key: "mask_embed") var maskEmbedding: MLXArray
    @ModuleInfo var layers: [DFlashDecoderLayer]
    @ModuleInfo var norm: RMSNorm
    @ModuleInfo(key: "markov_head") private var head: DSparkMarkovHead

    init(_ checkpoint: InklingDraftCheckpoint, adapterURL: URL? = nil) throws {
        let visits = try checkpoint.validatedVisits()
        let c = DFlashConfiguration(inkling: checkpoint, visits: visits)
        config = c
        adapter = try adapterURL.map { try InklingCrossLayerAdapter(url: $0, network: checkpoint.mtp_config) }
        rank = checkpoint.mtp_config.markov_rank
        dflashDescriptor = DFlashDrafterDescriptor(variant: .dspark, targetModelType: c.modelType,
            targetLayerIDs: c.draft.targetLayerIDs, targetLayerCount: visits, blockSize: c.blockSize, maskTokenID: 0)
        _fuse.wrappedValue = .zeros([c.hiddenLayers + 1, c.draft.targetLayerIDs.count])
        _maskEmbedding.wrappedValue = .zeros([c.hiddenSize])
        _layers.wrappedValue = (0..<c.hiddenLayers).map { DFlashDecoderLayer(c, layerIndex: $0) }
        _norm.wrappedValue = RMSNorm(dimensions: c.hiddenSize, eps: c.rmsNormEps)
        _head.wrappedValue = DSparkMarkovHead(checkpoint)
    }

    static func load(directory: URL, data: Data) throws -> InklingDSpark {
        let checkpoint = try JSONDecoder().decode(InklingDraftCheckpoint.self, from: data)
        let sidecar = directory.appendingPathComponent("spine.safetensors")
        let model = try InklingDSpark(checkpoint,
            adapterURL: FileManager.default.fileExists(atPath: sidecar.path) ? sidecar : nil)
        let url = directory.appendingPathComponent("mtp.safetensors")
        try loadWeights(modelDirectory: directory, model: model, weightFiles: [url])
        return model
    }

    func validate(target: any LanguageModel) throws {
        guard let t = target as? any DFlashTargetModel, t.dflashModelType == config.modelType,
              t.dflashLayerCount == config.targetLayerCount, t.dflashVocabularySize == config.vocabularySize,
              t.dflashHiddenSize == config.hiddenSize else {
            throw DFlashError.incompatibleTarget("Inkling DSpark 需要相同訪次、隱藏維度與詞表的 Inkling 主模型。")
        }
    }

    func newCache() -> [KVCache] {
        config.layerTypes.map { kind -> KVCache in
            if kind == "sliding_attention" { return RotatingKVCache(maxSize: config.slidingWindow! - 1, keep: 0) }
            return KVCacheSimple()
        }
    }

    func propose(target: any DFlashTargetModel, anchorToken: MLXArray, targetHiddenStates: MLXArray,
                 cache: [KVCache], blockSize: Int, sampling: DFlashSamplingParameters,
                 randomState: MLXRandom.RandomState) throws -> DFlashDraftProposal {
        let taps = config.draft.targetLayerIDs.count
        guard (2...config.blockSize).contains(blockSize), cache.count == layers.count, anchorToken.size == 1,
              targetHiddenStates.ndim == 3, targetHiddenStates.dim(0) == 1, targetHiddenStates.dim(1) > 0,
              targetHiddenStates.dim(2) == taps * config.hiddenSize else {
            throw DFlashError.incompatibleTarget("Inkling DSpark 收到不相容的區塊、快取或特徵維度。")
        }
        let features = targetHiddenStates.reshaped(1, -1, taps, config.hiddenSize)
        let weights = softmax(fuse.asType(.float32), axis: -1)
        func mix(_ row: Int, _ features: MLXArray) -> MLXArray {
            (features * weights[row].reshaped(1, 1, taps, 1)).sum(axis: 2).asType(maskEmbedding.dtype)
        }
        let anchor = target.dflashEmbed(anchorToken.reshaped(1, 1)).asType(maskEmbedding.dtype)
        // 非因果草稿必須看見完整訓練區塊，僅在輸出時限制提案數。
        let masks = broadcast(maskEmbedding, to: [1, config.blockSize - 1, config.hiddenSize])
        var hidden = concatenated([anchor, masks], axis: 1)
        for (i, layer) in layers.enumerated() {
            if i > 0, let adapter {
                hidden = adapter.applying(to: hidden, layer: i, eps: config.rmsNormEps)
            }
            hidden = layer(hidden, context: mix(i, features), cache: cache[i])
        }
        hidden = norm(hidden)
        let lastFeatures = features[0..., (features.dim(1) - 1)..., 0..., 0...]
        let context = head.contextNorm(mix(layers.count, lastFeatures)).squeezed(axis: 1)
        var state = MLXArray.zeros([1, rank], dtype: hidden.dtype)
        var path = ConditionalDraftPath(anchor: anchorToken)
        for pos in 1..<blockSize {
            let h = hidden[0..., pos, 0...]
            let joint = concatenated([state, head.tokenCode(path.previous), h, context], axis: -1)
            let parts = head.projection(joint).split(parts: 3, axis: -1)
            let candidate = tanh(parts[1])
            state = candidate + sigmoid(parts[0]) * (state - candidate)
            let corrected = h + head.output(tanh(parts[2]))
            path.append(logits: target.dflashComputeLogits(corrected), sampling: sampling, randomState: randomState)
        }
        return path.proposal()
    }
}
