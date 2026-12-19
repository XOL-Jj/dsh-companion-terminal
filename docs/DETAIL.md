# 伴侣终端（dsh-companion-terminal）

把 ESP32「智能体伴侣」接进 DeepSeek Harness：ESP32 的麦克风、屏幕和喇叭直接成为 DSH 会话的一双手。

## 它做什么

- **设备服务**：Host 端内嵌一个 WebSocket 服务（默认 `ws://0.0.0.0:9001/ws`，接受旧固件协议 hello / heartbeat / audio.begin / audio.end / device.ack / device.exec）。
- **语音识别 = DSH 语音输入 bundle**：收到 ESP32 上传的 16 kHz PCM 后，封成标准 WAV 交给 `ctx.speechToText`（`@deepseek-ai/dsh-experimental-voice-input-bundle` 的同一套 provider 选择与准备流程；如 DeepSeek 云端 ASR 或 SenseVoice 本地）。识别文本 → `agents.steer()` 把消息投递给设置的「特殊会话」，会话立即开始执行。
- **主动说话工具**：会话里的助手可调用
  - `companion_say`（屏幕显示 + edge-tts 朗读）
  - `companion_show`（只显示）
  - `companion_emotion`（表情）
  - `companion_sound`（提示音）
  - `companion_status`（状态）
- **伴侣终端主面板**：侧栏「自动化任务」之后新增「伴侣终端」。复刻原前端全部可用页面（**已删除「对话」页**）：
  - **概览**：设备预览（当前形象 / 最近屏幕文字）、链路概览、设备服务状态
  - **运行监控**：改为监所选 DSH 会话（标题、运行状态、事件数、上下文压力、最近事件，和已安装的用量挂件同源）
  - **声音**：TTS 音色 / 自动播报；显示 DSH voice-input bundle 里的识别 provider 及当前选择
  - **人格**：展示并维护各只桌宠的独立画像（名字、称呼、语气、兴趣、时段、对话次数、亲密度、最近对话、记住的事），可创建 / 切换 / 删除 / 清空记忆；语音转写与播报也会写入历史
  - **提示词库**：24 个标准模板 + 42 个扩展模板（lib-v3），按类别筛选；搜索、复制模板/好例子、导入并保存自己的提示词（localStorage）；聊天输入框支持提示词自动补全
  - **形象库**：内置默认表情 + 自绘鲸鱼示例形象、上传 PNG（浏览器本地，最多 12 个）、切换/删除/隐藏/恢复、切回内置表情；选中形象会发出 `avatar.set`
  - **日志**：设备事件、语音识别、播报与系统记录
  - **演示控制**：提示音、表情、屏幕文字、让人说话、模拟语音唤醒
- **插件设置页**（插件详情页的配置区）：WS 端口、启动/停止监听、WiFi、唤醒词与称呼、选择「特殊会话」，并显示 ESP32 在线状态、固件版本、caps。
- **设备端**：固件录完音只上传，不再在屏幕上画「录音中…/录音 x/5s」进度 UI（会覆盖顶部信息条和桌宠）。

## 安装

在包目录先执行 `npm install`；之后在 DSH 的 `插件` → `添加插件` → 本地目录选择这个包目录，或由 `plugin_manager` 的 `install_bundle` 安装。

## 设置（插件 → 伴侣终端 → 配置区）

- **WS 端口**：默认 9001，与固件 `SERVER_PORT` 一致。
- **特殊会话**：下拉选择当前 DSH 会话列表中的一个会话。
- 连接状态：ESP32 是否在线、握手固件版本、caps。

## 依赖

- Node：`ws`（通过 `package.json` 的 dependencies 安装：`npm install`）
- Python（3.x）：`edge-tts`、`av`、`numpy`（TTS 用）。**语音识别不再需要 Python/faster-whisper**，由 DSH 语音输入 bundle 提供。
- Python 可执行文件默认 Windows 为 `py -3`，其他系统为 `python3`；可用环境变量 `COMPANION_PYTHON` 覆盖。

## 数据

- 插件状态：`~/.dsh/plugins-data/dsh-companion-terminal/state.json`
- 人格：`~/.dsh/plugins-data/dsh-companion-terminal/memory/<uid>.json`（可用 `COMPANION_MEMORY_DIR` 覆盖）
- 提示词库：`helpers/data/prompt_library.json`（由原 `prompt_library.py` 导出）
- 形象库清单：`helpers/data/samples.json`；图片静态路由 `/esp32-companion/api/samples/<path>` 指向包内 `assets/samples/`
- HTTP API：`/esp32-companion/api/state|config|connect|disconnect|device-exec|say|transcript|session|sessions|logs|persona|persona/clear|library|samples.json|samples/*`

## 已知限制

- 形象库卡片里的图片是静态缩略图；授权不明的第三方示例形象未随仓库分发。
- 提示词库「导入」存在浏览器 localStorage（与原前端一致，不跨浏览器）。
- 旧「网页模拟设备 SIM-DISP-01」不再接入本插件（只服务真实 ESP32）。
- 界面文案目前为中文（未走 DSH 多语言字典）。

## 自定义声音（ZipVoice 零样本克隆）

- 引擎：sherpa-onnx + ZipVoice（distill int8 zh-en emilia）+ vocos_24khz，CPU 推理
- 模型目录：`~/.dsh/plugins-data/dsh-companion-terminal/models/zipvoice`（不随仓库提交）
  - 文件：decoder.int8.onnx、encoder.int8.onnx、vocos_24khz.onnx、tokens.txt、lexicon.txt、lexicon-en-us.txt
  - 来源：ModelScope `roarson/sherpa-onnx-zipvoice-distill-int8-zh-en-emilia` + `roarson/vocos_24khz.onnx`
- 运行时：Python 3.11 + sherpa-onnx、soundfile，通过环境变量 `COMPANION_CLONE_PYTHON` 指定解释器；上传的音频使用 TTS 所用的 Python（PyAV）转成 16k 单声道 WAV
- 上传要求：**1 段**参考音频（建议 6~15 秒、单人、无音乐噪声）+ 这段音频的**准确文字稿**；不需要多段素材
- 存储：voices/voices.json + voices/<id>.wav；音色值形如 `clone:v-xxx`
- 试听：/say 支持临时 voice 参数（用当前选中的音色，无需先保存）；保存后所有播报/唤醒回复使用该音色
- 实测（RTX 5060 Laptop，CPU 推理）：1.86 秒句子合成约 3.6 秒；上传→切换→播报端到端约 8 秒（含首次加载模型）

## 桌宠（多只）与人格设定

- 每只桌宠 = memory/<uid>.json 一份独立画像；新增 `persona_prompt` 字段（真正的人格定义，界面上可编辑）
- 接口：`/pets` 列出桌宠；`/pets/create` 创建并切换；`/persona/set` 保存人格设定
- `steerSession` 每次把 voice 消息交给会话时，都会附带一段【桌宠人格设定】= persona_prompt + 自动画像(memText)，模型按此扮演桌宠
- 旧「自动画像」（名字/称呼/语气/话题/时段/次数/亲密度）由关键词、正则和计数启发式推断，仅供参考，不作为规范

## 语音门控（最新规则）

- 休眠中：语音必须包含「称呼」（默认「小助手」；误识别时可调整称呼）才会唤醒并回复「在！」
- 唤醒后 10 秒内：可直接说问题，不需要重复称呼，自动转给绑定的特殊会话
- 同一句话里「小助手，……」也在唤醒后直接转发余下内容
- 录音期间暂停休眠计时，录完重新计 10 秒
- 10 秒无交互 → 休眠并播报「有事再叫我哦」
