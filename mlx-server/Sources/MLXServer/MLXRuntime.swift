import Foundation
import MLX
import MLXHuggingFace
import MLXLLM
import MLXLMCommon
import MLXVLM
import Tokenizers

actor MLXRuntime {
    let modelDirectory: URL
    let modelID: String
    let kind: ModelKind
    let contextLimit: Int?

    private let configuration: ServerConfiguration
    let distributedSession: DistributedTensorSession?
    private let ggufWeightURL: URL?
    private let fastGGUFManifestURL: URL?
    private let ggufMMProjURL: URL?
    private let memoryMapPlan: MLXMemoryMapPlan?
    nonisolated let diskOffloadSession: DiskOffloadSession?
    private let modelGenerationDefaults: ModelGenerationDefaults
    private var container: ModelContainer?
    private var memoryGuard: Task<Void, Never>?
    private var dflashDrafter: (any DFlashDrafterModel)?
    private var mtpDrafterContainer: MTPDrafterContainer?
    // SPEC 要求多人並行；現階段上限為 4，名額與資源預算均依此值計算。
    private let maximumConcurrentGenerations = 4
    private var generationReservations: [UUID: Double] = [:]
    private var generationMemoryBaseline: Double?

    init(configuration: ServerConfiguration, distributedSession: DistributedTensorSession? = nil) throws {
        self.configuration = configuration
        self.distributedSession = distributedSession
        let modelURL = URL(fileURLWithPath: configuration.modelPath)
        let isFastGGUF = modelURL.lastPathComponent.lowercased().hasSuffix(".fgguf.json")
        let isGGUF = modelURL.pathExtension.lowercased() == "gguf" || isFastGGUF
        ggufWeightURL = isGGUF && !isFastGGUF ? modelURL : nil
        fastGGUFManifestURL = isFastGGUF ? modelURL : nil
        ggufMMProjURL = configuration.mmprojPath.map(URL.init(fileURLWithPath:))
        let memoryPlan = configuration.memoryMappingEnabled || configuration.diskCacheMB > 0
            ? try MLXMemoryMapPlan(reserveGB: configuration.mmapReserveGB)
            : nil
        memoryMapPlan = memoryPlan
        diskOffloadSession = configuration.diskCacheMB > 0
            ? try DiskOffloadSession(cacheBytes: configuration.diskCacheMB * DiskOffloadSession.mib,
                tileBytes: configuration.diskTileMB * DiskOffloadSession.mib,
                runtimeBytes: memoryPlan!.runtimeLimitBytes) : nil
        let resolvedModelDirectory = isGGUF ? modelURL.deletingLastPathComponent() : modelURL
        modelDirectory = resolvedModelDirectory
        contextLimit = ModelContextLimit.resolve(
            directory: resolvedModelDirectory,
            ggufWeightURL: ggufWeightURL,
            fastGGUFManifestURL: fastGGUFManifestURL,
            configuredLimit: [configuration.contextSize, configuration.maxKVSize].compactMap { $0 }.min()
        )
        modelGenerationDefaults = ModelGenerationDefaults.load(from: resolvedModelDirectory)
        modelID = isGGUF
            ? modelURL.deletingPathExtension().lastPathComponent
            : resolvedModelDirectory.lastPathComponent
        kind = try Self.resolveModelKind(
            // 分散式文字模式由 LLM registry 載入語言部分；模型附帶 vision_config
            // 不代表必須啟用視覺。未知或只有 VLM 的架構仍由 registry 拒絕。
            requested: configuration.modelKind,
            directory: resolvedModelDirectory,
            isGGUF: isGGUF,
            hasMMProj: ggufMMProjURL != nil || (isFastGGUF && (try MLXGGUFConversionCache.standaloneHasProcessor(manifestURL: modelURL)))
        )
    }

    func prepare() async throws {
        guard container == nil else { return }
        if let diskOffloadSession {
            if configuration.mtpEnabled,
                configuration.mtpDraftPath == nil || URL(fileURLWithPath: configuration.mtpDraftPath!).pathExtension.lowercased() == "gguf" {
                throw DiskOffloadError.invalid("磁碟模式的 MTP 草稿需使用 safetensors；原始 GGUF 草稿轉換尚未提供分塊載入。")
            }
            memoryMapPlan?.applyBeforeLoading()
            try await ModelWeightLoadingContext.$mode.withValue(.eager) {
                try await ModelWeightLoadingContext.$beforeEvaluate.withValue({ model in
                    try diskOffloadSession.prepareModel(model)
                }) {
                    try await DiskWeightLoading.$enabled.withValue(true) { try await prepareModels() }
                }
            }
            memoryMapPlan?.finishLoading()
            memoryGuard = memoryMapPlan?.startMemoryGuard()
            return
        }
        if let distributedSession {
            memoryMapPlan?.applyBeforeLoading()
            // MLX Core 的 safetensors Load 是 lazy；C++ bridge 直接調整讀取範圍，
            // 只實體化本地列，未對齊檔案也不會先複製整份權重。
            try await ModelWeightLoadingContext.$mode.withValue(.eager) {
                try await ModelWeightLoadingContext.$beforeEvaluate.withValue({ model in
                    try distributedSession.prepareModel(model)
                }) {
                    try await DistributedWeightLoading.$enabled.withValue(true) {
                        try await prepareTarget()
                    }
                }
            }
            // 草稿及 KV 只存在主節點，避免再次套用切分 hook 或讓 worker 等待草稿運算。
            if distributedSession.group.rank == 0 { try await prepareDrafts() }
            memoryMapPlan?.finishLoading()
            return
        }
        if let memoryMapPlan {
            memoryMapPlan.applyBeforeLoading()
            try await ModelWeightLoadingContext.$mode.withValue(.memoryMapped) {
                try await prepareModels()
            }
            memoryMapPlan.finishLoading()
            memoryGuard?.cancel()
            memoryGuard = memoryMapPlan.startMemoryGuard()
        } else {
            try await prepareModels()
        }
    }

    func releaseWorkerModel() {
        // Worker 僅保留 session 內的本地線性層分片；不保留完整模型或 Tokenizer。
        if distributedSession?.group.rank != 0 { container = nil; Memory.clearCache() }
    }

    func distributedHealth() async throws {
        guard let distributedSession else { return }
        try await Task.detached { try distributedSession.health() }.value
    }

    private func prepareModels() async throws {
        try await prepareTarget()
        try await prepareDrafts()
    }

    private func prepareTarget() async throws {
        if !modelGenerationDefaults.isEmpty {
            fputs(modelGenerationDefaults.logDescription + "\n", stderr)
        }
        if let fastGGUFManifestURL {
            container = try await MLXGGUFModelLoader.loadFastGGUFContainer(
                from: modelDirectory,
                manifestURL: fastGGUFManifestURL,
                memoryMapped: configuration.memoryMappingEnabled && configuration.diskCacheMB == 0
            )
        } else if let ggufWeightURL {
            switch kind {
            case .text, .auto:
                container = try await MLXGGUFModelLoader.loadContainer(
                    from: modelDirectory,
                    weightURL: ggufWeightURL,
                    quantizationGroupSize: configuration.ggufGroupSize,
                    quantizationProfile: configuration.ggufProfile,
                    recurrentPromotion: configuration.ggufRecurrentPromotion,
                    conversionCacheDirectory: configuration.ggufCacheDirectory,
                    conversionCacheEnabled: configuration.ggufCacheEnabled,
                    memoryMapped: configuration.memoryMappingEnabled && configuration.diskCacheMB == 0
                )
            case .vision:
                guard let ggufMMProjURL else {
                    throw MLXGGUFLoaderError.missingMultimodalProjector(modelDirectory)
                }
                container = try await MLXGGUFModelLoader.loadVLMContainer(
                    from: modelDirectory,
                    weightURL: ggufWeightURL,
                    mmprojURL: ggufMMProjURL,
                    quantizationGroupSize: configuration.ggufGroupSize,
                    quantizationProfile: configuration.ggufProfile,
                    recurrentPromotion: configuration.ggufRecurrentPromotion,
                    conversionCacheDirectory: configuration.ggufCacheDirectory,
                    conversionCacheEnabled: configuration.ggufCacheEnabled,
                    memoryMapped: configuration.memoryMappingEnabled && configuration.diskCacheMB == 0
                )
            }
            let requestedGroupSize = configuration.ggufGroupSize.map(String.init) ?? "auto"
            fputs(
                "GGUF loaded model=\(ggufWeightURL.lastPathComponent) "
                    + "profile=\(configuration.ggufProfile.rawValue) "
                    + "recurrent=\(configuration.ggufRecurrentPromotion.rawValue) "
                    + "requested_group=\(requestedGroupSize)\n",
                stderr
            )
        } else {
            let progressHandler: @Sendable (Int64, Int64) -> Void = { completed, total in
                fputs(
                    "TANPOPO_MODEL_PROGRESS phase=loading "
                        + "completed=\(completed) total=\(total) unit=steps\n",
                    stderr
                )
            }
            try await ModelWeightLoadingContext.$progressHandler.withValue(progressHandler) {
                switch kind {
                case .text, .auto:
                    container = try await LLMModelFactory.shared.loadContainer(
                        from: modelDirectory,
                        using: TextTokenizerLoader()
                    )
                case .vision:
                    container = try await VLMModelFactory.shared.loadContainer(
                        from: modelDirectory,
                        using: #huggingFaceTokenizerLoader()
                    )
                }
            }
        }

    }

    private func prepareDrafts() async throws {
        if let draftPath = configuration.dflashDraftPath {
            guard ggufWeightURL == nil else {
                throw DFlashError.unsupportedGeneration(
                    "GGUF Target 目前使用一般 MLX 生成；DFlash 請搭配 MLX safetensors Target。")
            }
            let draftDirectory = URL(fileURLWithPath: draftPath, isDirectory: true)
            let drafter = try DFlashModelFactory.load(from: draftDirectory)
            guard let container else {
                throw APIError.invalidRequest("MLX target model 尚未載入。")
            }
            _ = try await container.perform(nonSendable: drafter) { context, drafter in
                try drafter.validate(target: context.model)
                return true
            }
            dflashDrafter = drafter
            fputs(
                "DFlash loaded variant=\(drafter.dflashDescriptor.variant.rawValue) draft=\(draftDirectory.lastPathComponent) block_size=\(min(configuration.dflashBlockSize, drafter.dflashDescriptor.blockSize))\n",
                stderr
            )
        }

        if configuration.mtpEnabled {
            await Qwen35TextMTPRegistration.register()
            await Qwen35VLMMTPRegistration.register()
            await Gemma4AssistantRegistration.register()

            let draftContainer: MTPDrafterContainer
            let draftDescription: String
            if let draftPath = configuration.mtpDraftPath, URL(fileURLWithPath: draftPath).pathExtension.lowercased() == "gguf" {
                draftContainer = try await MLXGGUFModelLoader.loadQwen4ExpMTP(weightURL: URL(fileURLWithPath: draftPath), quantizationGroupSize: configuration.ggufGroupSize, quantizationProfile: configuration.ggufProfile, recurrentPromotion: configuration.ggufRecurrentPromotion, memoryMapped: configuration.memoryMappingEnabled && configuration.diskCacheMB == 0)
                draftDescription = URL(fileURLWithPath: draftPath).lastPathComponent
            } else if let draftPath = configuration.mtpDraftPath {
                let draftDirectory = URL(fileURLWithPath: draftPath, isDirectory: true)
                draftContainer = try await MTPDrafterModelFactory.shared.loadContainer(
                    from: draftDirectory,
                    using: #huggingFaceTokenizerLoader())
                draftDescription = draftDirectory.lastPathComponent
            } else if let ggufWeightURL {
                draftContainer = try await MLXGGUFModelLoader.loadEmbeddedMTPDrafterContainer(
                    from: modelDirectory,
                    weightURL: ggufWeightURL,
                    mmprojURL: ggufMMProjURL,
                    quantizationGroupSize: configuration.ggufGroupSize,
                    quantizationProfile: configuration.ggufProfile,
                    recurrentPromotion: configuration.ggufRecurrentPromotion,
                    memoryMapped: configuration.memoryMappingEnabled && configuration.diskCacheMB == 0)
                draftDescription = "embedded:\(ggufWeightURL.lastPathComponent)"
            } else {
                throw MTPCompatibilityError.incompatibleConfiguration(
                    "原生 MLX Target 必須指定 --mtp-draft；內嵌 MTP 僅適用於含預測層的 GGUF")
            }
            guard let container else {
                throw APIError.invalidRequest("MLX target model 尚未載入。")
            }
            _ = try await draftContainer.perform { draftContext in
                try await container.perform(nonSendable: draftContext.model) {
                    targetContext, drafter in
                    try drafter.validate(target: targetContext.model)
                    return true
                }
            }
            mtpDrafterContainer = draftContainer
            fputs(
                "MTP loaded draft=\(draftDescription) requested_block_size=\(configuration.mtpBlockSize)\n",
                stderr)
        }
    }

    func generate(
        messages: [InputMessage],
        options: GenerationOptions
    ) async throws -> GenerationResult {
        let stream = try await generationStream(messages: messages, options: options)
        var reasoning = ""
        var output = ""
        var promptTokens = 0
        var completionTokens = 0
        var tokensPerSecond = 0.0
        var finishReason = "stop"
        var toolCalls: [ToolCall] = []
        for try await event in stream {
            switch event {
            case .reasoning(let text):
                reasoning += text
            case .chunk(let text):
                output += text
            case .info(let info):
                promptTokens = info.promptTokenCount
                completionTokens = info.generationTokenCount
                tokensPerSecond = info.tokensPerSecond
                switch info.stopReason {
                case .length: finishReason = "length"
                case .stop, .cancelled: finishReason = "stop"
                }
                fputs(
                    generationLog(info),
                    stderr
                )
            case .toolCall(let toolCall):
                toolCalls.append(toolCall)
                finishReason = "tool_calls"
            }
        }

        if !toolCalls.isEmpty {
            finishReason = "tool_calls"
        }

        if let stop = firstStop(in: output, candidates: options.stops) {
            output = String(output[..<stop])
            finishReason = "stop"
        }
        return GenerationResult(
            text: output,
            reasoning: reasoning,
            promptTokens: promptTokens,
            completionTokens: completionTokens,
            tokensPerSecond: tokensPerSecond,
            finishReason: finishReason,
            toolCalls: toolCalls
        )
    }

    /// 先取得生成名額，再立即交還串流；Tokenization／Prefill 不得擋住 SSE header。
    /// 超額請求仍在送出 header 前回傳 429，準備階段錯誤則由串流傳回。
    func stream(
        messages: [InputMessage],
        options: GenerationOptions
    ) async throws -> AsyncThrowingStream<Generation, Error> {
        let cancellation = GenerationSafety.cancellation ?? GenerationCancellation()
        try reserveGeneration(cancellation.id)
        return AsyncThrowingStream { continuation in
            let producer = Task {
                defer { cancellation.cancel() }
                do {
                    let upstream = try await withTaskCancellationHandler {
                        try await GenerationSafety.$cancellation.withValue(cancellation) {
                            try await self.cancellableGenerationStream(
                                messages: messages, options: options, cancellation: cancellation)
                        }
                    } onCancel: {
                        cancellation.cancel()
                    }
                    for try await event in upstream {
                        try Task.checkCancellation()
                        if case .terminated = continuation.yield(event) { return }
                    }
                    continuation.finish()
                } catch {
                    continuation.finish(throwing: error)
                }
            }
            continuation.onTermination = { @Sendable _ in
                cancellation.cancel()
                producer.cancel()
            }
        }
    }

    func logCompletion(_ info: GenerateCompletionInfo) {
        fputs(generationLog(info), stderr)
    }

    private func generationStream(
        messages: [InputMessage],
        options: GenerationOptions
    ) async throws -> AsyncThrowingStream<Generation, Error> {
        let cancellation = GenerationSafety.cancellation ?? GenerationCancellation()
        return try await withTaskCancellationHandler {
            try await GenerationSafety.$cancellation.withValue(cancellation) {
                try reserveGeneration(cancellation.id)
                return try await cancellableGenerationStream(
                    messages: messages, options: options, cancellation: cancellation)
            }
        } onCancel: {
            cancellation.cancel()
        }
    }

    private func reserveGeneration(_ id: UUID) throws {
        try GenerationSafety.checkCancellation()
        guard generationReservations.count < maximumConcurrentGenerations else {
            throw MLXRequestError.busy(limit: maximumConcurrentGenerations)
        }
        generationReservations[id] = 0
        fputs("generation accepted request_id=\(id.uuidString) active_requests=\(generationReservations.count)\n", stderr)
    }

    private func cancellableGenerationStream(
        messages: [InputMessage],
        options: GenerationOptions,
        cancellation: GenerationCancellation
    ) async throws -> AsyncThrowingStream<Generation, Error> {
        let generationID = cancellation.id
        var handedOff = false
        defer {
            if !handedOff { finishGeneration(generationID) }
        }
        // 必須先安裝 defer；尚未排到準備工作就取消時，也要釋放已取得的名額。
        try GenerationSafety.checkCancellation()
        try await withError { @Sendable [self] in try await self.prepare() }
        let limits = MLXRequestLimits(
            directory: modelDirectory, contextLimit: contextLimit, memoryMapPlan: memoryMapPlan)
        try limits.checkResources()
        let failure = GenerationFailure()
        let upstream = try await GenerationSafety.$didFinish.withValue({ [self] in
            await self.finishGeneration(generationID)
        }) {
            try await GenerationSafety.$failure.withValue(failure) {
                try await GenerationSafety.$checkResources.withValue({ try limits.checkResources() }) {
                    try await withError { @Sendable [self] in
                        try await self.makeGenerationStream(
                            messages: messages, options: options, limits: limits, generationID: generationID)
                    }
                }
            }
        }
        handedOff = true
        return AsyncThrowingStream { continuation in
            let producer = Task {
                defer { cancellation.cancel() }
                do {
                    for await event in upstream {
                        try Task.checkCancellation()
                        try failure.check()
                        if case .terminated = continuation.yield(event) { return }
                    }
                    try failure.check()
                    continuation.finish()
                } catch {
                    continuation.finish(throwing: error)
                }
            }
            continuation.onTermination = { @Sendable _ in
                cancellation.cancel()
                producer.cancel()
            }
        }
    }

    private func finishGeneration(_ id: UUID) {
        if generationReservations.removeValue(forKey: id) != nil {
            fputs("generation released request_id=\(id.uuidString) active_requests=\(generationReservations.count)\n", stderr)
        }
        if generationReservations.values.allSatisfy({ $0 == 0 }) {
            generationMemoryBaseline = nil
        }
    }

    private func makeGenerationStream(
        messages: [InputMessage],
        options: GenerationOptions,
        limits: MLXRequestLimits,
        generationID: UUID
    ) async throws -> AsyncStream<Generation> {
        guard let container else {
            throw APIError.invalidRequest("MLX 模型尚未載入。")
        }

        let temporaryImages = TemporaryImages()
        defer { temporaryImages.removeAll() }
        var chat = try await makeChat(messages, temporaryImages: temporaryImages)
        let tools = options.toolChoice?.disablesTools == true ? nil : options.tools
        if let instruction = options.toolChoice?.requiredInstruction {
            if let systemIndex = chat.lastIndex(where: { $0.role == .system }) {
                chat[systemIndex].content += "\n\n\(instruction)"
            } else {
                chat.insert(.system(instruction), at: 0)
            }
        }
        var additionalContextValues: [String: any Sendable] = [:]
        if let thinkingEnabled = configuration.thinkingEnabled {
            additionalContextValues["enable_thinking"] = thinkingEnabled
            if thinkingEnabled { additionalContextValues["reasoning_effort"] = "low" }
        }
        if let toolChoice = options.toolChoice {
            additionalContextValues["tool_choice"] = toolChoice.templateValue
        }
        let additionalContext = additionalContextValues.isEmpty ? nil : additionalContextValues
        // UserInput 內含影像列舉，第三方套件尚未標註 Sendable；此值建立後只會
        // 單向交給 ModelContainer.prepare，不會再被本 actor 存取或修改。
        nonisolated(unsafe) let input = UserInput(
            chat: chat,
            tools: tools,
            additionalContext: additionalContext
        )
        // 只在下方 perform 中查詢 shape／媒體種類，await 完成後才單向移交生成。
        nonisolated(unsafe) let prepared = try await container.prepare(input: input)
        try GenerationSafety.checkCancellation()
        guard prepared.text.tokens.ndim == 1
                || (prepared.text.tokens.ndim == 2 && prepared.text.tokens.dim(0) == 1)
        else {
            throw APIError.invalidRequest("目前每個生成請求只接受一組輸入。")
        }
        let promptTokens = prepared.text.tokens.dim(-1)
        let resolvedTemperature = options.temperature
            ?? configuration.temperatureOverride
            ?? modelGenerationDefaults.temperature
            ?? configuration.temperature
        let resolvedTopP = options.topP
            ?? configuration.topPOverride
            ?? modelGenerationDefaults.topP
            ?? configuration.topP
        let resolvedTopK = configuration.topKOverride
            ?? modelGenerationDefaults.topK
            ?? configuration.topK
        let resolvedMinP = configuration.minPOverride
            ?? modelGenerationDefaults.minP
            ?? configuration.minP
        let resolvedRepetitionPenalty = configuration.repetitionPenalty
            ?? modelGenerationDefaults.repetitionPenalty
        var parameters = GenerateParameters(
            maxTokens: max(1, options.maxTokens ?? configuration.maxTokens),
            maxKVSize: configuration.maxKVSize,
            kvBits: configuration.kvBits,
            kvGroupSize: configuration.kvGroupSize,
            quantizedKVStart: configuration.quantizedKVStart,
            kvScheme: configuration.kvScheme,
            temperature: min(max(resolvedTemperature, 0), 2),
            topP: min(max(resolvedTopP, 0), 1),
            topK: resolvedTopK,
            minP: resolvedMinP,
            repetitionPenalty: resolvedRepetitionPenalty,
            repetitionContextSize: 128,
            prefillStepSize: configuration.prefillStepSize,
            seed: options.seed
        )
        let supportsChunking = await container.perform { context in
            context.model.prefillChunkSize(input: prepared, windowSize: 1) == 1
        }
        try GenerationSafety.checkCancellation()
        // 此段不跨 await：以同一份帳本完成估算與預留，避免並行請求重複
        // 使用尚未配置的記憶體。已實際配置的部分不再重複扣除。
        let baseline = generationMemoryBaseline ?? Double(limits.currentMemoryBytes())
        let reservedFloor = baseline + generationReservations.values.reduce(0, +)
        let plan = try limits.plan(
            promptTokens: promptTokens, parameters: parameters, supportsChunking: supportsChunking,
            reservedMemoryFloor: reservedFloor, maximumConcurrentRequests: maximumConcurrentGenerations)
        parameters = plan.parameters
        generationMemoryBaseline = baseline
        generationReservations[generationID] = plan.reservedBytes
        fputs("generation started request_id=\(generationID.uuidString) active_requests=\(generationReservations.count)\n", stderr)
        let wiredMemoryTicket = memoryMapPlan?.inferenceTicket()

        if mtpDrafterContainer != nil,
            let fallbackReason = mtpFallbackReason(parameters: parameters)
        {
            fputs("MTP fallback to standard generation: \(fallbackReason)\n", stderr)
            return try await container.generate(
                input: prepared,
                parameters: parameters,
                wiredMemoryTicket: wiredMemoryTicket)
        }
        if let mtpDrafterContainer {
            return try await container.generate(
                input: prepared,
                parameters: parameters,
                mtpDrafterContainer: mtpDrafterContainer,
                blockSize: configuration.mtpBlockSize,
                wiredMemoryTicket: wiredMemoryTicket)
        }
        if dflashDrafter != nil,
           let fallbackReason = dflashFallbackReason(input: prepared, parameters: parameters) {
            fputs("DFlash fallback to standard generation: \(fallbackReason)\n", stderr)
            return try await container.generate(
                input: prepared,
                parameters: parameters,
                wiredMemoryTicket: wiredMemoryTicket
            )
        }
        if let drafter = dflashDrafter {
            return try await container.generate(
                input: prepared,
                parameters: parameters,
                dflashDrafter: drafter,
                blockSize: configuration.dflashBlockSize,
                wiredMemoryTicket: wiredMemoryTicket
            )
        }
        return try await container.generate(
            input: prepared,
            parameters: parameters,
            wiredMemoryTicket: wiredMemoryTicket
        )
    }

    private func dflashFallbackReason(input: LMInput, parameters: GenerateParameters) -> String? {
        if input.image != nil || input.video != nil || input.audio != nil {
            return "多模態輸入由主模型直接生成"
        }
        if parameters.maxKVSize != nil {
            return "DFlash 目前不支援 rotating target KV Cache"
        }
        if parameters.kvBits != nil || parameters.kvScheme != nil {
            return "DFlash 目前不支援量化 target KV Cache"
        }
        return nil
    }

    private func mtpFallbackReason(parameters: GenerateParameters) -> String? {
        if parameters.maxKVSize != nil {
            return "MTP 目前不支援 rotating target KV Cache"
        }
        if parameters.kvBits != nil || parameters.kvScheme != nil {
            return "MTP 目前不支援量化 target KV Cache"
        }
        return nil
    }

    private func generationLog(_ info: GenerateCompletionInfo) -> String {
        var fields = [
            "generation",
            "prompt_tokens=\(info.promptTokenCount)",
            "completion_tokens=\(info.generationTokenCount)",
            "tokens_per_second=\(String(format: "%.2f", info.tokensPerSecond))"
        ]
        if let proposed = info.proposedDraftTokens,
           let accepted = info.acceptedDraftTokens {
            let rate = proposed > 0 ? Double(accepted) / Double(proposed) : 0
            let prefix = mtpDrafterContainer == nil ? "dflash" : "mtp"
            fields.append("\(prefix)_proposed=\(proposed)")
            fields.append("\(prefix)_accepted=\(accepted)")
            fields.append("\(prefix)_acceptance=\(String(format: "%.3f", rate))")
        }
        return fields.joined(separator: " ") + "\n"
    }

    private func makeChat(
        _ messages: [InputMessage],
        temporaryImages: TemporaryImages
    ) async throws -> [Chat.Message] {
        guard !messages.isEmpty else {
            throw APIError.invalidRequest("messages 不可為空。")
        }
        var result: [Chat.Message] = []
        var systemParts: [String] = []
        for message in messages {
            let parsed = try await parseContent(
                message.content ?? .text(""),
                temporaryImages: temporaryImages
            )
            let role = message.role.lowercased()
            switch role {
            case "system", "developer":
                guard parsed.images.isEmpty else {
                    throw APIError.unsupportedContent("系統指令不支援圖片。")
                }
                if !parsed.text.isEmpty {
                    systemParts.append(parsed.text)
                }
            case "assistant":
                let toolCalls = try message.toolCalls?.map { try $0.mlxToolCall() }
                result.append(
                    .assistant(parsed.text, images: parsed.images, toolCalls: toolCalls)
                )
            case "user":
                result.append(.user(parsed.text, images: parsed.images))
            case "tool":
                result.append(.tool(parsed.text, id: message.toolCallID))
            default:
                throw APIError.invalidRequest("不支援的訊息角色：\(message.role)")
            }
        }
        if !systemParts.isEmpty {
            // OpenAI-compatible clients may emit more than one system/developer
            // message. Many Hugging Face templates only accept one leading
            // system message, so preserve their order and normalize them here.
            result.insert(.system(systemParts.joined(separator: "\n\n")), at: 0)
        }
        return result
    }

    private func parseContent(
        _ content: MessageContent,
        temporaryImages: TemporaryImages
    ) async throws -> (text: String, images: [UserInput.Image]) {
        switch content {
        case .text(let text):
            return (text, [])
        case .parts(let parts):
            var textParts: [String] = []
            var images: [UserInput.Image] = []
            for part in parts {
                switch part.type.lowercased() {
                case "text", "input_text":
                    if let text = part.text { textParts.append(text) }
                case "image_url", "input_image":
                    guard kind == .vision else {
                        throw APIError.unsupportedContent("目前載入的是文生文模型，不能處理圖片。")
                    }
                    guard let value = part.imageURL?.url else {
                        throw APIError.invalidRequest("image_url 缺少 url。")
                    }
                    let image = try await resolveImage(value, temporaryImages: temporaryImages)
                    images.append(.url(image))
                default:
                    throw APIError.unsupportedContent("不支援的 content part：\(part.type)")
                }
            }
            return (textParts.joined(separator: "\n"), images)
        }
    }

    private func resolveImage(
        _ value: String,
        temporaryImages: TemporaryImages
    ) async throws -> URL {
        let data = try await ImageSource.load(
            value, maximumBytes: configuration.maximumImageBytes,
            allowedOrigins: configuration.imageAllowedOrigins
        )
        return try temporaryImages.store(data, maximumBytes: configuration.maximumImageBytes)
    }

    private func firstStop(in text: String, candidates: [String]) -> String.Index? {
        candidates.compactMap { candidate in
            candidate.isEmpty ? nil : text.range(of: candidate)?.lowerBound
        }.min()
    }

    private static func resolveModelKind(
        requested: ModelKind,
        directory: URL,
        isGGUF: Bool,
        hasMMProj: Bool
    ) throws -> ModelKind {
        guard requested == .auto else { return requested }
        if isGGUF {
            return hasMMProj ? .vision : .text
        }
        let configURL = directory.appendingPathComponent("config.json")
        guard let data = try? Data(contentsOf: configURL),
              let object = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else {
            return .text
        }
        let hasVisionConfiguration = object["vision_config"] != nil
            || object["vision_tower"] != nil
            || object["mm_projector_type"] != nil
            || object["image_token_index"] != nil
        let modelType = object["model_type"] as? String ?? ""
        // The Qwen4 MLX checkpoint also ships a vision processor. Only its text tower is registered here.
        if modelType == "qwen4_moe" || modelType == "qwen4_moe_text" { return .text }
        if VLMTypeRegistry.processorsUsingModelConfig[modelType] != nil { return .vision }
        let architectures = object["architectures"] as? [String] ?? []
        let signature = ([modelType] + architectures).joined(separator: " ").lowercased()
        let markers = ["vision", "vl", "llava", "paligemma", "pixtral", "idefics", "florence"]
        let declaresVisionModel = hasVisionConfiguration
            || markers.contains(where: signature.contains)
        guard declaresVisionModel else { return .text }

        // 部分文字用途的衍生 checkpoint 會沿用原始 VLM 的 config.json，卻只保留
        // Tokenizer 與語言權重，沒有任何 Vision Processor 設定。這類目錄若直接走
        // VLMModelFactory，只會在載入 processor_config.json 時失敗；改由 LLM registry
        // 實際判斷其 model_type 是否可作為文字模型載入。
        let processorFiles = ["preprocessor_config.json", "processor_config.json"]
        let hasVisionProcessor = processorFiles.contains { filename in
            FileManager.default.fileExists(
                atPath: directory.appendingPathComponent(filename).path)
        }
        return hasVisionProcessor ? .vision : .text
    }
}

/// swift-jinja reserves "call". Rename only the conflicting loop variable in
/// the Qwen4 compatibility template, leaving model files and prompt text intact.
private struct TextTokenizerLoader: MLXLMCommon.TokenizerLoader {
    func load(from directory: URL) async throws -> any MLXLMCommon.Tokenizer {
        let templateURL = directory.appendingPathComponent("chat_template.jinja")
        guard let template = try? String(contentsOf: templateURL, encoding: .utf8),
            template.contains("for call in message.get('tool_calls')"),
            let config = try JSONSerialization.jsonObject(
                with: Data(contentsOf: directory.appendingPathComponent("config.json"))
            ) as? [String: Any], config["model_type"] as? String == "qwen4_moe"
        else {
            return try await (#huggingFaceTokenizerLoader()).load(from: directory)
        }
        let data = try Data(contentsOf: directory.appendingPathComponent("tokenizer_config.json"))
        guard var tokenizer = try JSONSerialization.jsonObject(with: data) as? [String: Any] else {
            throw MLXGGUFLoaderError.invalidText
        }
        tokenizer["chat_template"] = template
            .replacingOccurrences(of: "for call in message.get('tool_calls')", with: "for tool_entry in message.get('tool_calls')")
            .replacingOccurrences(of: "if call is mapping and call.get", with: "if tool_entry is mapping and tool_entry.get")
            .replacingOccurrences(of: "[call.id | string]", with: "[tool_entry.id | string]")
        return try MLXGGUFEmbeddedAssets.tokenizer(
            tokenizerData: Data(contentsOf: directory.appendingPathComponent("tokenizer.json")),
            tokenizerConfigurationData: JSONSerialization.data(withJSONObject: tokenizer))
    }
}
