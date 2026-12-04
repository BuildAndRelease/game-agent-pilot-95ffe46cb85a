import "./style.css";
import type { StarsGame as StarsGameInstance } from "./game/scenes/stars";
import { applyFinishedRun, createEmptyProgress } from "./game/domain/progress";
import { PlatformClient, PlatformError } from "./platform/client";
import { LoginSDK } from "./platform/ms-web-sdk";
import { readActivityLocator, type ActivityLocator } from "./platform/locator";
import type {
  ActivityContext,
  GameSaveData,
  GameSession,
} from "./platform/types";
import { SaveAdapter, userFacingSaveError } from "./save/adapter";

type Screen = "boot" | "entry" | "login" | "game" | "error";
type IdentityMode = "guest" | "formal";

function element<T extends HTMLElement>(selector: string): T {
  const found = document.querySelector<T>(selector);
  if (!found) throw new Error(`缺少页面元素 ${selector}`);
  return found;
}

const views: Record<Screen, HTMLElement> = {
  boot: element("#boot-view"),
  entry: element("#entry-view"),
  login: element("#login-view"),
  game: element("#game-view"),
  error: element("#error-view"),
};
const activityTitle = element<HTMLElement>("#activity-title");
const activityMeta = element<HTMLElement>("#activity-meta");
const environmentBadge = element<HTMLElement>("#environment-badge");
const guestButton = element<HTMLButtonElement>("#guest-button");
const loginButton = element<HTMLButtonElement>("#login-button");
const loginBack = element<HTMLButtonElement>("#login-back");
const loginForm = element<HTMLFormElement>("#login-form");
const phoneInput = element<HTMLInputElement>("#phone");
const codeInput = element<HTMLInputElement>("#verify-code");
const sendCodeButton = element<HTMLButtonElement>("#send-code");
const loginSubmit = element<HTMLButtonElement>("#login-submit");
const loginMessage = element<HTMLElement>("#login-message");
const identityBadge = element<HTMLElement>("#identity-badge");
const roundScore = element<HTMLOutputElement>("#round-score");
const roundTime = element<HTMLOutputElement>("#round-time");
const bestScore = element<HTMLOutputElement>("#best-score");
const completedRuns = element<HTMLOutputElement>("#completed-runs");
const gameContainer = element<HTMLElement>("#game");
const gameStatus = element<HTMLElement>("#game-status");
const saveStatus = element<HTMLElement>("#save-status");
const startGameButton = element<HTMLButtonElement>("#start-game");
const retrySaveButton = element<HTMLButtonElement>("#retry-save");
const leaveGameButton = element<HTMLButtonElement>("#leave-game");
const errorTitle = element<HTMLElement>("#error-title");
const errorMessage = element<HTMLElement>("#error-message");
const retryContextButton = element<HTMLButtonElement>("#retry-context");

let locator: ActivityLocator;
let client: PlatformClient;
let context: ActivityContext;
let loginSDK: LoginSDK | undefined;
let saveAdapter: SaveAdapter | undefined;
let activeGame: StarsGameInstance | undefined;
let formalSession: GameSession | undefined;
let identityMode: IdentityMode = "guest";
let currentData: GameSaveData = createEmptyProgress();
let countdownTimer: number | undefined;

function setScreen(screen: Screen) {
  for (const [name, view] of Object.entries(views)) {
    view.hidden = name !== screen;
  }
}

function showError(title: string, message: string) {
  errorTitle.textContent = title;
  errorMessage.textContent = message;
  setScreen("error");
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function renderData(data: GameSaveData) {
  bestScore.value = String(data.leaderboard.best_score);
  completedRuns.value = `${data.state.completed_runs} 局`;
}

function setSaveStatus(message: string, isError = false) {
  saveStatus.textContent = message;
  saveStatus.classList.toggle("error", isError);
}

function setLoginMessage(message: string, success = false) {
  loginMessage.textContent = message;
  loginMessage.classList.toggle("success", success);
}

function setLoginBusy(busy: boolean) {
  loginSubmit.disabled = busy;
  phoneInput.disabled = busy;
  codeInput.disabled = busy;
  if (busy && countdownTimer === undefined) sendCodeButton.disabled = true;
  if (!busy && countdownTimer === undefined) sendCodeButton.disabled = false;
}

function startCodeCountdown(seconds: number) {
  if (countdownTimer !== undefined) window.clearInterval(countdownTimer);
  let remaining = seconds;
  const render = () => {
    sendCodeButton.textContent = `${remaining} 秒后重发`;
    sendCodeButton.disabled = true;
  };
  render();
  countdownTimer = window.setInterval(() => {
    remaining -= 1;
    if (remaining <= 0) {
      if (countdownTimer !== undefined) window.clearInterval(countdownTimer);
      countdownTimer = undefined;
      sendCodeButton.textContent = "重新获取";
      sendCodeButton.disabled = false;
      return;
    }
    render();
  }, 1000);
}

async function enterFormalGame(session: GameSession) {
  formalSession = session;
  identityMode = "formal";
  if (!saveAdapter) {
    saveAdapter = new SaveAdapter(client, locator, context);
  }
  const loaded = await saveAdapter.load();
  currentData = loaded.data;
  renderData(currentData);
  setScreen("game");
  identityBadge.textContent = session.user_public.display_name
    ? `已登录 · ${session.user_public.display_name}`
    : "已登录玩家";
  leaveGameButton.textContent = "退出登录";
  setSaveStatus(
    loaded.exists
      ? "已恢复本次活动存档。"
      : "首次参与，本次活动尚无存档。",
  );
  void prepareGame();
}

async function exchangeExistingToken(sdk: LoginSDK): Promise<boolean> {
  const token = sdk.existingToken();
  if (!token) return false;
  setLoginMessage("正在恢复登录状态…", true);
  setLoginBusy(true);
  try {
    const session = await client.exchangeSession(token);
    await enterFormalGame(session);
    return true;
  } catch (error) {
    if (error instanceof PlatformError && error.status === 401) {
      setLoginMessage("登录已过期，请重新验证手机号。");
      return false;
    }
    setLoginMessage(
      error instanceof Error ? error.message : "登录状态恢复失败，请重试。",
    );
    return false;
  } finally {
    setLoginBusy(false);
  }
}

async function openLogin() {
  if (!context.auth) {
    setLoginMessage("当前活动未配置可用的登录服务，请选择游客游玩。");
    setScreen("login");
    return;
  }
  setScreen("login");
  setLoginMessage("正在准备登录…", true);
  setLoginBusy(true);
  try {
    loginSDK = await LoginSDK.create(context.auth);
    setLoginMessage("");
    const restored = await exchangeExistingToken(loginSDK);
    if (!restored) phoneInput.focus();
  } catch (error) {
    setLoginMessage(error instanceof Error ? error.message : "登录服务初始化失败");
  } finally {
    setLoginBusy(false);
  }
}

async function sendCode() {
  if (!loginSDK) {
    setLoginMessage("登录服务尚未就绪，请稍后重试。");
    return;
  }
  const phone = phoneInput.value.trim();
  if (!/^1\d{10}$/.test(phone)) {
    setLoginMessage("请输入有效的 11 位手机号。");
    phoneInput.focus();
    return;
  }
  sendCodeButton.disabled = true;
  sendCodeButton.textContent = "发送中…";
  setLoginMessage("");
  try {
    await loginSDK.sendCode(phone);
    setLoginMessage("验证码已发送，请查看短信。", true);
    startCodeCountdown(60);
    codeInput.focus();
  } catch (error) {
    sendCodeButton.disabled = false;
    sendCodeButton.textContent = "重新获取";
    setLoginMessage(error instanceof Error ? error.message : "验证码发送失败");
  }
}

async function submitLogin(event: SubmitEvent) {
  event.preventDefault();
  if (!loginSDK) {
    setLoginMessage("登录服务尚未就绪，请稍后重试。");
    return;
  }
  const phone = phoneInput.value.trim();
  const code = codeInput.value.trim();
  if (!/^1\d{10}$/.test(phone) || !code) {
    setLoginMessage("请输入手机号和短信验证码。");
    return;
  }
  setLoginMessage("正在验证并进入活动…", true);
  setLoginBusy(true);
  try {
    const token = await loginSDK.login(phone, code);
    const session = await client.exchangeSession(token);
    await enterFormalGame(session);
  } catch (error) {
    setLoginMessage(error instanceof Error ? error.message : "登录失败，请重试");
  } finally {
    setLoginBusy(false);
  }
}

async function persistFormalRun(durationMS: number) {
  if (!saveAdapter || !formalSession) return;
  startGameButton.disabled = true;
  retrySaveButton.hidden = true;
  setSaveStatus("正在保存活动进度…");
  try {
    const saved = await saveAdapter.saveFinished(durationMS);
    currentData = saved.data;
    renderData(currentData);
    gameStatus.textContent = "收集完成！活动进度已保存。";
    setSaveStatus(
      `已保存 · 最高分 ${saved.data.leaderboard.best_score} · 已完成 ${saved.data.state.completed_runs} 局`,
    );
  } catch (error) {
    currentData = saveAdapter.getData();
    renderData(currentData);
    gameStatus.textContent = "收集完成，但活动进度尚未保存。";
    setSaveStatus(userFacingSaveError(error), true);
    retrySaveButton.hidden = !saveAdapter.hasPendingSave();
    if (error instanceof PlatformError && error.status === 401) {
      formalSession = undefined;
      leaveGameButton.textContent = "返回登录";
    }
  } finally {
    startGameButton.disabled = saveAdapter.hasPendingSave();
  }
}

async function retrySave() {
  if (!saveAdapter) return;
  retrySaveButton.disabled = true;
  setSaveStatus("正在重试保存…");
  try {
    const saved = await saveAdapter.retryPending();
    currentData = saved.data;
    renderData(currentData);
    retrySaveButton.hidden = true;
    startGameButton.disabled = false;
    gameStatus.textContent = "收集完成！活动进度已保存。";
    setSaveStatus(
      `已保存 · 最高分 ${saved.data.leaderboard.best_score} · 已完成 ${saved.data.state.completed_runs} 局`,
    );
  } catch (error) {
    setSaveStatus(userFacingSaveError(error), true);
  } finally {
    retrySaveButton.disabled = false;
  }
}

async function prepareGame() {
  if (identityMode === "formal" && saveAdapter?.hasPendingSave()) return;
  activeGame?.destroy();
  roundScore.value = "0 / 6";
  roundTime.value = "30 秒";
  startGameButton.disabled = true;
  startGameButton.textContent = "重新开始";
  gameStatus.textContent = "点击开始收集。";
  retrySaveButton.hidden = true;
  const { StarsGame } = await import("./game/scenes/stars");
  activeGame = new StarsGame(gameContainer, {
    onReady() {
      startGameButton.disabled = false;
    },
    onProgress(count, seconds) {
      roundScore.value = `${count} / 6`;
      roundTime.value = `${seconds} 秒`;
    },
    onFinish(won, durationMS) {
      startGameButton.disabled = true;
      if (!won) {
        gameStatus.textContent = "时间到了，再试一次吧。";
        startGameButton.disabled = false;
        return;
      }
      if (identityMode === "guest") {
        currentData = applyFinishedRun(currentData, durationMS);
        renderData(currentData);
        gameStatus.textContent = "收集完成！";
        setSaveStatus("游客成绩仅本次有效，不保存、不参与排行榜。");
        startGameButton.disabled = false;
        return;
      }
      void persistFormalRun(durationMS);
    },
  });
}

function beginRound() {
  if (!activeGame) return;
  startGameButton.disabled = true;
  gameStatus.textContent = "点击亮起的星星。";
  activeGame.begin();
}

function beginGuestGame() {
  identityMode = "guest";
  formalSession = undefined;
  saveAdapter = undefined;
  currentData = createEmptyProgress();
  renderData(currentData);
  identityBadge.textContent = "游客";
  leaveGameButton.textContent = "返回选择";
  setSaveStatus("游客进度不保存、不参与排行榜。");
  setScreen("game");
  void prepareGame();
}

async function leaveGame() {
  leaveGameButton.disabled = true;
  try {
    if (formalSession) await client.logout();
  } catch {
    // A revoked/expired session still ends the local game entry path.
  }
  loginSDK?.logout();
  window.location.reload();
}

async function boot() {
  setScreen("boot");
  try {
    locator = readActivityLocator(window.location);
    client = new PlatformClient(locator);
    context = await client.getContext();
    if (
      context.game_id !== locator.gameID ||
      context.activity_id !== locator.activityID
    ) {
      throw new Error("活动上下文与页面定位信息不一致");
    }
    if (!context.release_compatible) {
      throw new Error("当前游戏代码版本与活动不兼容，请重新进入活动");
    }
    activityTitle.textContent = context.title;
    const state = context.activity_writable ? "进行中" : "已截止（只读）";
    activityMeta.textContent = `${formatDate(context.starts_at)} 至 ${formatDate(context.ends_at)} · ${state}`;
    environmentBadge.textContent =
      context.auth?.env === "prod" ? "正式环境" : "测试环境";
    environmentBadge.hidden = false;
    if (!context.auth) loginButton.disabled = true;
    setScreen("entry");
  } catch (error) {
    showError(
      "活动信息不可用",
      error instanceof Error ? error.message : "活动信息读取失败，请重试",
    );
  }
}

guestButton.addEventListener("click", beginGuestGame);
loginButton.addEventListener("click", () => void openLogin());
loginBack.addEventListener("click", () => {
  setLoginMessage("");
  setScreen("entry");
});
sendCodeButton.addEventListener("click", () => void sendCode());
loginForm.addEventListener("submit", (event) => void submitLogin(event));
startGameButton.addEventListener("click", beginRound);
retrySaveButton.addEventListener("click", () => void retrySave());
leaveGameButton.addEventListener("click", () => void leaveGame());
retryContextButton.addEventListener("click", () => window.location.reload());
window.addEventListener("pagehide", () => activeGame?.destroy(), { once: true });

void boot();

/* step3-e2e-1796355063238979000 */

/* step3-e2e-1796358922637546000 */

/* step3-e2e-1796359537741158000 */
