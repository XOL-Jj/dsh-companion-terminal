# dsh-companion-terminal

把 ESP32「智能体伴侣」的屏幕、喇叭与麦克风接进 DeepSeek Harness（DSH）会话，并在 DSH Web 侧栏提供「伴侣终端」主面板。

- 当前版本：0.1.0
- 开发团队：crazy zoo
- 已在 DSH 0.3.0-rc.3 上验证
- 本仓库包含 DSH 插件端；配套 ESP32 固件（protocol v1）不在此仓库中，需要另行获取或自行实现。

## 功能

- WebSocket 设备服务（默认 9001），支持 `hello / heartbeat / audio.begin / audio.end / device.ack / device.exec` 等设备协议
- ESP32 语音 → DSH `speechToText` → 唤醒门控 → `agents.steer()` 投递到绑定的特殊会话
- 会话工具：`companion_say`、`companion_show`、`companion_emotion`、`companion_sound`、`companion_status`
- 「伴侣终端」主面板：概览、运行监控、声音、人格、提示词库、形象库、WiFi、日志、演示控制
- 多桌宠、独立画像记忆、人格设定、提示词自动补全、声音克隆（可选）、WiFi 配置

## 环境要求

- DSH（已在 0.3.0-rc.3 验证；需要提供 `tools / agents / webServer / sessions` 注入的版本）
- Node.js 18+；依赖 `ws`，见 `package.json`
- Python 3（TTS 用）：`edge-tts`、`av`、`numpy`
- 声音克隆（可选）：Python 3.11 + `sherpa-onnx`、`soundfile`；模型文件需另行下载，放到
  `~/.dsh/plugins-data/dsh-companion-terminal/models/zipvoice/`
  （`decoder.int8.onnx`、`encoder.int8.onnx`、`vocos_24khz.onnx`、`tokens.txt`、`lexicon.txt`、`lexicon-en-us.txt`）
- 一台兼容该协议的 ESP32 设备（屏幕 / 喇叭 / 麦克风）；本仓库不含固件与图片授权不明的第三方形象

### 可选环境变量

这些变量需要在**启动 DSH 的进程环境**中设置，插件不会自动加载 `.env` 文件；`.env.example` 仅作字段说明。

| 变量 | 作用 |
|---|---|
| `COMPANION_PYTHON` | TTS 与音频转换使用的 Python（默认 Windows 为 `py -3`，其他系统为 `python3`） |
| `COMPANION_CLONE_PYTHON` | 声音克隆使用的 Python 3.11（需要 `sherpa-onnx`、`soundfile`） |
| `COMPANION_MEMORY_DIR` | 桌宠人格记忆目录；默认 `~/.dsh/plugins-data/dsh-companion-terminal/memory` |

## 安装

```bash
git clone <你的仓库地址>
cd dsh-companion-terminal
npm install
```

在 DSH 的「插件」页添加本地目录（或通过 `plugin_manager` 的 `install_bundle`），启用后在侧栏打开「伴侣终端」。

首次使用建议顺序：

1. DSH「插件 → 已安装插件 → 伴侣终端」详情页进入「连接设置」，绑定「特殊会话」
2. 设置休眠时唤醒用的「称呼」（默认「小助手」），可选设置额外的「唤醒词」
3. 设备在线后，在「伴侣终端 → WiFi」里填入 WiFi 名称、密码，选择本机服务器地址并点「下发并切换 WiFi」
4. 回到「伴侣终端 → 概览」确认设备在线，再到「人格」创建自己的桌宠

## 语音门控

- 休眠中：语音需包含「称呼」（默认「小助手」）或额外的「唤醒词」，才会唤醒并回复「在！」
- 唤醒后 10 秒内：可直接说问题，不用重复称呼，自动转给绑定的特殊会话
- 录音期间暂停休眠计时；10 秒无交互后休眠并播报「有事再叫我哦」
- 唤醒后的 10 秒窗口可在设置中重新验证

## 数据与隐私

- 插件状态：`~/.dsh/plugins-data/dsh-companion-terminal/state.json`
  （其中可能保存最近使用的 WiFi 信息，请勿提交到版本库）
- 人格记忆：默认存于 `~/.dsh/plugins-data/dsh-companion-terminal/memory/`，可用 `COMPANION_MEMORY_DIR` 覆盖
- 自定义声音：`~/.dsh/plugins-data/dsh-companion-terminal/voices/`；克隆模型：`.../models/zipvoice/`
- 人格页、形象库与提示词库的个人化结果（部分）还保存在浏览器 localStorage 中
- **WebSocket 服务没有身份验证，默认监听 0.0.0.0:9001**。请只在可信局域网使用，或通过防火墙限制该端口

本仓库不包含任何真实 WiFi 密码、个人路径、人格记忆、日志或录音。

## 第三方与素材

- 本仓库只附带默认内置表情和自绘鲸鱼示例（`assets/samples/whale.svg`）
- Petdex 宠物、第三方模型图标等形象因转授权不明确，**未随本仓库分发**；请上传自己拥有授权的 PNG，或替换 `helpers/data/samples.json`
- ZipVoice 模型（ModelScope `roarson/sherpa-onnx-zipvoice-distill-int8-zh-en-emilia` 等）不随仓库提交，下载与使用请遵循原始模型许可
- 依赖与运行时：`ws`（MIT）、`edge-tts`、`sherpa-onnx` 等遵循各自许可证

## 目录

```
index.js            Host：设备 WebSocket、语音识别、TTS、工具、HTTP API
client.js           Client：侧栏入口、主面板、设置页
helpers/            Python worker、提示词库与形象清单
assets/samples/     随包分发的自绘示例形象
locale/             插件元数据
docs/DETAIL.md      实现细节、API 与已知限制
```

## 开发检查

```bash
npm run check       # node --check index.js && node --check client.js
```

## 许可

MIT，见 `LICENSE`。
