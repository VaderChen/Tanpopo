import Foundation

extension ServerConfiguration {
    // Worker 僅複製 Target 的載入策略；Draft／KV／生成設定留在主節點。
    func distributedTargetArguments(workerModelPath: String? = nil) -> [String] {
        var arguments = ["--gguf-profile", ggufProfile.rawValue,
            "--gguf-recurrent-promotion", ggufRecurrentPromotion.rawValue]
        if let ggufGroupSize { arguments += ["--gguf-group-size", String(ggufGroupSize)] }
        if let mmprojPath {
            let projector = URL(fileURLWithPath: mmprojPath).standardizedFileURL
            let sourceDirectory = URL(fileURLWithPath: modelPath).standardizedFileURL.deletingLastPathComponent()
            // 同目錄資產跟隨 worker 的模型位置，不把主節點的絕對路徑送到遠端。
            if let workerModelPath, projector.deletingLastPathComponent() == sourceDirectory {
                let workerDirectory = URL(fileURLWithPath: workerModelPath).deletingLastPathComponent()
                arguments += ["--mmproj", workerDirectory.appendingPathComponent(projector.lastPathComponent).path]
            } else {
                arguments += ["--mmproj", mmprojPath]
            }
        }
        return arguments
    }
}

enum ModelKind: String, Sendable {
    case auto
    case text
    case vision
}

/// fastGGUF 的 recurrent 混合精度策略。判斷依據是 GGUF tensor 的語意角色，
/// 不綁定模型名稱；`controls` 僅將 decay／update 控制投影保留為 BF16。
enum GGUFRecurrentPromotionPolicy: String, Sendable {
    case disabled = "off"
    case controls
    case all
}

struct ServerConfiguration: Sendable {
    static let version = "1.5.0-mlxswiftlm-3.31.4-gguf-dflash2-mtp-mmap-fastgguf-cache12-rdma11-splash1-qwen4mtp1-disk1-inkling1-spine1"

    var modelPath = ""
    var mmprojPath: String?
    var host = "0.0.0.0"
    var port = 8080
    var modelKind = ModelKind.auto
    var maximumRequestBytes = 32 * 1_024 * 1_024
    var maximumImageBytes = 25 * 1_024 * 1_024
    var imageAllowedOrigins = Set<String>()
    var maxTokens = 4096
    var maxKVSize: Int?
    var contextSize: Int?
    var kvBits: Int?
    var kvGroupSize = 64
    // KV Cache 量化以節省長 Context 記憶體為主；先讓短 Context 維持 BF16，
    // 避免在最常見的 decode 路徑過早支付量化／反量化成本。
    var quantizedKVStart = 2048
    var kvScheme: String?
    var prefillStepSize = 512
    var temperature: Float = 0.6
    var topP: Float = 1
    var topK = 0
    var minP: Float = 0
    // 保留「使用者是否明確指定」；未指定時可採用模型隨附的 generation
    // 建議值，API 請求與命令列參數仍具有最高優先權。
    var temperatureOverride: Float?
    var topPOverride: Float?
    var topKOverride: Int?
    var minPOverride: Float?
    var repetitionPenalty: Float?
    // 正式運作預設保留模型思考；效能與精確度基準測試明確傳入
    // --no-thinking，避免思考長度污染不同 Runtime 的比較。
    var thinkingEnabled: Bool? = true
    var accessControlPath: String?
    var dflashDraftPath: String?
    var dflashBlockSize = 5
    var mtpEnabled = false
    var mtpDraftPath: String?
    var mtpBlockSize = 2
    // nil 代表自動策略，固定解析為 Group 64。Group 32 只接受使用者明確
    // 指定，維度不相容時直接回報，不做靜默降級。這是資料驅動的全模型
    // 策略，不依賴模型名稱或固定樣本。
    var ggufGroupSize: Int?
    var ggufProfile = GGUFQuantizationProfile.automatic
    var ggufRecurrentPromotion = GGUFRecurrentPromotionPolicy.disabled
    var ggufCacheDirectory: String?
    var ggufCacheEnabled = true
    var inspectGGUFCache = false
    // Tanpopo 進階設定控制是否啟用，Profile 則提供記憶體保留目標。
    var memoryMappingEnabled = false
    var mmapReserveGB = 0
    var diskCacheMB = 0
    var diskTileMB = 32
    var distributed: DistributedConfiguration?
    var distributedRank = 0
    var distributedSmoke = false
    var distributedParentStdin = false

    static func parse(_ arguments: [String]) throws -> Self {
        var result = Self()
        var index = 0
        var distributedData: Data?
        var rankSpecified = false

        func nextValue(for option: String) throws -> String {
            guard index + 1 < arguments.count else {
                throw ConfigurationError.missingValue(option)
            }
            index += 1
            return arguments[index]
        }

        while index < arguments.count {
            let option = arguments[index]
            switch option {
            case "--distributed-config":
                guard distributedData == nil else { throw DistributedError.invalid("分散式設定不可重複。") }
                let path = NSString(string: try nextValue(for: option)).expandingTildeInPath
                let handle = try FileHandle(forReadingFrom: URL(fileURLWithPath: path))
                defer { try? handle.close() }
                distributedData = try handle.read(upToCount: 65_537) ?? Data()
            case "--distributed-config-base64":
                guard distributedData == nil, let data = Data(base64Encoded: try nextValue(for: option)) else {
                    throw DistributedError.invalid("分散式內部設定無效或重複。")
                }
                distributedData = data
            case "--distributed-rank":
                guard !rankSpecified else { throw DistributedError.invalid("Rank 不可重複。") }
                rankSpecified = true
                result.distributedRank = try parseInteger(nextValue(for: option), option: option, range: 0...7)
            case "--distributed-smoke":
                result.distributedSmoke = true
            case "--distributed-parent-stdin":
                result.distributedParentStdin = true
            case "--model", "-m":
                result.modelPath = try nextValue(for: option)
            case "--mmproj":
                let value = try nextValue(for: option).trimmingCharacters(in: .whitespacesAndNewlines)
                guard !value.isEmpty else {
                    throw ConfigurationError.invalidValue(option, value)
                }
                result.mmprojPath = value
            case "--host":
                result.host = try nextValue(for: option)
            case "--port":
                result.port = try parseInteger(nextValue(for: option), option: option, range: 1...65_535)
            case "--model-type":
                let value = try nextValue(for: option)
                guard let kind = ModelKind(rawValue: value) else {
                    throw ConfigurationError.invalidValue(option, value)
                }
                result.modelKind = kind
            case "--max-tokens":
                result.maxTokens = try parseInteger(nextValue(for: option), option: option, range: 1...1_048_576)
            case "--max-kv-size", "--ctx-size":
                result.maxKVSize = try parseInteger(nextValue(for: option), option: option, range: 1...1_048_576)
            case "--context-size":
                result.contextSize = try parseInteger(nextValue(for: option), option: option, range: 1...1_048_576)
            case "--kv-bits":
                let value = try parseInteger(nextValue(for: option), option: option, range: 4...8)
                guard value == 4 || value == 8 else {
                    throw ConfigurationError.invalidValue(option, String(value))
                }
                result.kvBits = value
            case "--kv-group-size":
                result.kvGroupSize = try parseInteger(nextValue(for: option), option: option, range: 16...256)
            case "--quantized-kv-start":
                result.quantizedKVStart = try parseInteger(
                    nextValue(for: option), option: option, range: 0...1_048_576)
            case "--kv-scheme":
                let value = try nextValue(for: option).lowercased()
                guard Self.supportedKVSchemes.contains(value) else {
                    throw ConfigurationError.invalidValue(option, value)
                }
                result.kvScheme = value
            case "--prefill-step-size":
                result.prefillStepSize = try parseInteger(nextValue(for: option), option: option, range: 1...65_536)
            case "--temperature":
                let value = try parseFloat(nextValue(for: option), option: option, range: 0...2)
                result.temperature = value
                result.temperatureOverride = value
            case "--top-p":
                let value = try parseFloat(nextValue(for: option), option: option, range: 0...1)
                result.topP = value
                result.topPOverride = value
            case "--top-k":
                let value = try parseInteger(nextValue(for: option), option: option, range: 0...100_000)
                result.topK = value
                result.topKOverride = value
            case "--min-p":
                let value = try parseFloat(nextValue(for: option), option: option, range: 0...1)
                result.minP = value
                result.minPOverride = value
            case "--repetition-penalty":
                result.repetitionPenalty = try parseFloat(nextValue(for: option), option: option, range: 0...10)
            case "--thinking":
                result.thinkingEnabled = true
            case "--no-thinking", "--disable-thinking":
                result.thinkingEnabled = false
            case "--maximum-request-bytes":
                result.maximumRequestBytes = try parseInteger(nextValue(for: option), option: option, range: 1...1_073_741_824)
            case "--image-allowed-origin":
                let value = try nextValue(for: option)
                guard let origin = ImageSource.origin(value) else {
                    throw ConfigurationError.invalidValue(option, value)
                }
                result.imageAllowedOrigins.insert(origin)
            case "--maximum-image-bytes":
                result.maximumImageBytes = try parseInteger(nextValue(for: option), option: option, range: 1...1_073_741_824)
            case "--openloader-access-control":
                let value = try nextValue(for: option).trimmingCharacters(in: .whitespacesAndNewlines)
                guard !value.isEmpty else {
                    throw ConfigurationError.invalidValue(option, value)
                }
                result.accessControlPath = value
            case "--dflash-draft":
                let value = try nextValue(for: option).trimmingCharacters(in: .whitespacesAndNewlines)
                guard !value.isEmpty else {
                    throw ConfigurationError.invalidValue(option, value)
                }
                result.dflashDraftPath = value
            case "--dflash-block-size":
                result.dflashBlockSize = try parseInteger(
                    nextValue(for: option), option: option, range: 2...256)
            case "--mtp-draft":
                let value = try nextValue(for: option).trimmingCharacters(in: .whitespacesAndNewlines)
                guard !value.isEmpty else {
                    throw ConfigurationError.invalidValue(option, value)
                }
                result.mtpEnabled = true
                result.mtpDraftPath = value
            case "--mtp-block-size":
                result.mtpEnabled = true
                result.mtpBlockSize = try parseInteger(
                    nextValue(for: option), option: option, range: 2...256)
            case "--gguf-group-size":
                let rawValue = try nextValue(for: option).lowercased()
                if rawValue == "auto" {
                    result.ggufGroupSize = nil
                    break
                }
                let value = try parseInteger(rawValue, option: option, range: 32...64)
                guard value == 32 || value == 64 else {
                    throw ConfigurationError.invalidValue(option, rawValue)
                }
                result.ggufGroupSize = value
            case "--gguf-profile":
                let value = try nextValue(for: option).lowercased()
                guard let profile = GGUFQuantizationProfile(rawValue: value) else {
                    throw ConfigurationError.invalidValue(option, value)
                }
                result.ggufProfile = profile
            case "--gguf-recurrent-promotion":
                let value = try nextValue(for: option).lowercased()
                guard let policy = GGUFRecurrentPromotionPolicy(rawValue: value) else {
                    throw ConfigurationError.invalidValue(option, value)
                }
                result.ggufRecurrentPromotion = policy
            case "--gguf-cache-dir":
                let value = try nextValue(for: option)
                    .trimmingCharacters(in: .whitespacesAndNewlines)
                guard !value.isEmpty else {
                    throw ConfigurationError.invalidValue(option, value)
                }
                result.ggufCacheDirectory = value
            case "--no-gguf-cache":
                result.ggufCacheEnabled = false
            case "--inspect-gguf-cache":
                result.inspectGGUFCache = true
            case "--mmap":
                result.memoryMappingEnabled = true
            case "--no-mmap":
                result.memoryMappingEnabled = false
            case "--disk-cache-mb":
                result.diskCacheMB = try parseInteger(nextValue(for: option), option: option, range: 0...131072)
            case "--disk-tile-mb":
                result.diskTileMB = try parseInteger(nextValue(for: option), option: option, range: 1...512)
            case "--mmap-reserve-gb":
                let value = try parseInteger(
                    nextValue(for: option), option: option, range: 0...128)
                guard Self.supportedMMapReserveGB.contains(value) else {
                    throw ConfigurationError.invalidValue(option, String(value))
                }
                result.mmapReserveGB = value
            case "--version", "-v":
                print(Self.version)
                Foundation.exit(EXIT_SUCCESS)
            case "--help", "-h":
                print(usage)
                Foundation.exit(EXIT_SUCCESS)
            default:
                throw ConfigurationError.unknownOption(option)
            }
            index += 1
        }

        if let distributedData { result.distributed = try DistributedConfiguration.decode(distributedData) }
        if rankSpecified || result.distributedSmoke || result.distributedParentStdin {
            guard result.distributed != nil else { throw DistributedError.invalid("需要 --distributed-config。") }
        }
        if result.distributedSmoke { return result }
        result.modelPath = NSString(string: result.modelPath).expandingTildeInPath
        if let mmprojPath = result.mmprojPath {
            result.mmprojPath = NSString(string: mmprojPath).expandingTildeInPath
        }
        if let accessControlPath = result.accessControlPath {
            result.accessControlPath = NSString(string: accessControlPath).expandingTildeInPath
        }
        if let dflashDraftPath = result.dflashDraftPath {
            result.dflashDraftPath = NSString(string: dflashDraftPath).expandingTildeInPath
        }
        if let mtpDraftPath = result.mtpDraftPath {
            result.mtpDraftPath = NSString(string: mtpDraftPath).expandingTildeInPath
        }
        if let ggufCacheDirectory = result.ggufCacheDirectory {
            result.ggufCacheDirectory = NSString(string: ggufCacheDirectory).expandingTildeInPath
        }
        guard !result.modelPath.isEmpty else {
            throw ConfigurationError.missingModel
        }
        var isDirectory: ObjCBool = false
        guard FileManager.default.fileExists(atPath: result.modelPath, isDirectory: &isDirectory) else {
            throw ConfigurationError.invalidModelPath(result.modelPath)
        }
        let modelFilename = URL(fileURLWithPath: result.modelPath).lastPathComponent.lowercased()
        let isGGUF = !isDirectory.boolValue && (
            URL(fileURLWithPath: result.modelPath).pathExtension.lowercased() == "gguf"
                || modelFilename.hasSuffix(".fgguf.json")
        )
        guard isDirectory.boolValue || isGGUF else {
            throw ConfigurationError.invalidModelPath(result.modelPath)
        }
        if result.distributed != nil, result.inspectGGUFCache || !result.ggufCacheEnabled {
            throw DistributedError.invalid("分散式模式需要權重快取，轉換預檢請在建立群組前執行。")
        }
        if let mmprojPath = result.mmprojPath {
            var isMMProjDirectory: ObjCBool = false
            guard isGGUF,
                  FileManager.default.fileExists(atPath: mmprojPath, isDirectory: &isMMProjDirectory),
                  !isMMProjDirectory.boolValue,
                  URL(fileURLWithPath: mmprojPath).pathExtension.lowercased() == "gguf" else {
                throw ConfigurationError.invalidMMProjFile(mmprojPath)
            }
        }
        if let dflashDraftPath = result.dflashDraftPath {
            var isDraftDirectory: ObjCBool = false
            guard FileManager.default.fileExists(
                atPath: dflashDraftPath, isDirectory: &isDraftDirectory),
                isDraftDirectory.boolValue else {
                throw ConfigurationError.invalidDraftDirectory(dflashDraftPath)
            }
        }
        if let mtpDraftPath = result.mtpDraftPath {
            var isDraftDirectory: ObjCBool = false
            guard FileManager.default.fileExists(
                atPath: mtpDraftPath, isDirectory: &isDraftDirectory),
                (isDraftDirectory.boolValue || URL(fileURLWithPath: mtpDraftPath).pathExtension.lowercased() == "gguf") else {
                throw ConfigurationError.invalidDraftDirectory(mtpDraftPath)
            }
        }
        if result.dflashDraftPath != nil, result.mtpDraftPath != nil {
            throw ConfigurationError.conflictingDraftModes
        }
        if result.mmapReserveGB > 0, !result.memoryMappingEnabled {
            throw ConfigurationError.mmapReserveRequiresMMap
        }
        if result.diskCacheMB > 0 {
            guard result.diskCacheMB >= result.diskTileMB * 2 else {
                throw DiskOffloadError.invalid("--disk-cache-mb 至少必須是 --disk-tile-mb 的兩倍。")
            }
            guard result.distributed == nil else {
                throw DiskOffloadError.invalid("磁碟輔助模式目前不能與 TCP Ring／RDMA 同時啟用。")
            }
        }
        return result
    }

    /// 只有 affine4／affine8 會被 `resolveAffineScheme` 認得；其他字串會靜默地
    /// 不做任何量化，因此在啟動時就擋下來。
    private static let supportedKVSchemes: Set<String> = ["affine4", "affine8"]

    private static let supportedMMapReserveGB: Set<Int> = [
        0, 4, 8, 16, 24, 32, 48, 64, 96, 128
    ]

    private static func parseInteger(
        _ value: String,
        option: String,
        range: ClosedRange<Int>
    ) throws -> Int {
        guard let parsed = Int(value), range.contains(parsed) else {
            throw ConfigurationError.invalidValue(option, value)
        }
        return parsed
    }

    private static func parseFloat(
        _ value: String,
        option: String,
        range: ClosedRange<Float>
    ) throws -> Float {
        guard let parsed = Float(value), range.contains(parsed) else {
            throw ConfigurationError.invalidValue(option, value)
        }
        return parsed
    }

    static let usage = """
    用法：mlx-server --model <MLX 模型目錄或 GGUF 檔案> [選項]

      --host <IP>                 監聽位址，預設 0.0.0.0
      --distributed-config <JSON> 啟用雙節點 JACCL RDMA 或 2–8 節點 TCP Ring
      --distributed-rank <0..7>   預設 0（API 主節點），其他 Rank 執行遠端張量運算
      --distributed-smoke         驗證跨節點通訊與一般／量化線性層，不需要模型
      --distributed-capabilities  顯示本機後端可用性，不啟動通訊
      --port <Port>               監聽連接埠，預設 8080
      --model-type <類型>          auto、text 或 vision，預設 auto
      --mmproj <GGUF 檔案>         GGUF 多模態視覺投影檔
      --gguf-group-size <auto|32|64>
                                   GGUF 權重量化群組大小；auto 固定解析為 64，
                                   Group 32 僅在明確指定時使用
      --gguf-profile <auto|quality|mode1|mode2|mode3>
                                   GGUF 轉換策略，預設 auto。
                                   mode1：K-quant 沿用來源 4-bit block（該張量 group 32），
                                          速度約 +36%
                                   mode2：低位元來源重新量化為 INT8／group 64，保守路徑
                                   mode3：一律重新量化為 INT4／group 32，頻寬最低
                                   （舊名 speed 對應 mode2、speed-passthrough 對應 mode1）
      --gguf-recurrent-promotion <off|controls|all>
                                   recurrent tensor 混合精度策略，預設 off
      --gguf-cache-dir <目錄>      Fast GGUF 的儲存目錄
      --no-gguf-cache              不讀寫 Fast GGUF，僅在本次啟動轉換權重
      --inspect-gguf-cache         只輸出本次轉換與 Fast GGUF 預檢 JSON，不啟動服務
      --mmap                        以檔案映射載入支援的模型權重
      --no-mmap                     關閉模型權重檔案映射（預設）
      --mmap-reserve-gb <數值>      記憶體保留目標：0、4、8、16、24、32、48、64、96 或 128 GB
      --disk-cache-mb <MiB>         磁碟輔助權重快取上限；0 停用，建議 1024
      --disk-tile-mb <MiB>          每次讀取的權重區塊上限，預設 32；快取至少需容納兩塊
      --max-tokens <數量>          預設最大輸出 Token，預設 4096
      --max-kv-size <數量>         KV Cache 最大 Token 數
      --context-size <數量>        請求上下文上限，不改變 KV Cache 類型
      --image-allowed-origin <URL> 授權圖片 HTTPS origin（可重複）；預設只接受 data URL
      --kv-bits <4|8>             KV Cache 量化位元
      --kv-group-size <數量>       KV Cache 量化群組大小，預設 64
      --kv-scheme <affine4|affine8>
                                   KV Cache 壓縮格式，會覆蓋 --kv-bits 與 --kv-group-size
      --quantized-kv-start <數量>  KV Cache 累積超過此 Token 數才開始量化，預設 2048
      --prefill-step-size <數量>   Prompt 預填批次，預設 512
      --temperature <數值>         預設 0.6
      --top-p <數值>               預設 1.0
      --top-k <數量>               預設 0（停用）
      --min-p <數值>               預設 0（停用）
      --repetition-penalty <數值>  重複懲罰
      --thinking                   強制開啟思考
      --no-thinking                強制關閉思考
      --openloader-access-control <檔案>
                                   Tanpopo 金鑰與 IP 白名單策略快照
      --dflash-draft <模型目錄>    依目錄載入 MLX DFlash 1／2、DSpine 或 Inkling DSpark
      --dflash-block-size <數量>   DFlash block size，預設 5，且不超過訓練值
      --mtp-draft <目錄或 GGUF>       啟用原生 MLX Multi-Token Prediction 草稿模型
      --mtp-block-size <數量>      MTP 驗證區塊大小，預設 2，且不超過模型上限
    """
}

enum ConfigurationError: LocalizedError {
    case missingModel
    case invalidModelPath(String)
    case invalidMMProjFile(String)
    case invalidDraftDirectory(String)
    case missingValue(String)
    case invalidValue(String, String)
    case mmapReserveRequiresMMap
    case conflictingDraftModes
    case unknownOption(String)

    var errorDescription: String? {
        switch self {
        case .missingModel:
            "必須使用 --model 指定本機 MLX 模型目錄或 GGUF 檔案。"
        case .invalidModelPath(let path):
            "MLX 模型目錄或 GGUF 檔案不存在：\(path)"
        case .invalidMMProjFile(let path):
            "mmproj 必須是可讀取的 GGUF 檔案，且只能搭配 GGUF 主模型：\(path)"
        case .invalidDraftDirectory(let path):
            "Draft 模型目錄不存在：\(path)"
        case .missingValue(let option):
            "啟動參數 \(option) 缺少數值。"
        case .invalidValue(let option, let value):
            "啟動參數 \(option) 的數值無效：\(value)"
        case .mmapReserveRequiresMMap:
            "--mmap-reserve-gb 必須搭配 --mmap。"
        case .conflictingDraftModes:
            "--dflash-draft 與 --mtp-draft 不可同時使用。"
        case .unknownOption(let option):
            "不支援的啟動參數：\(option)"
        }
    }
}
