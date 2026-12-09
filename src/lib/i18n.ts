import type { Language } from "@/lib/states";

type Dict = Record<string, { en: string; zh: string }>;

/** zh strings are Simplified Chinese. Brand name 小熊樂園 stays Traditional. */
const strings = {
  brand: { en: "Bear Resort: Game Center", zh: "小熊樂園：游戏中心" },
  brandShort: { en: "Game Center", zh: "游戏中心" },
  tagline: {
    en: "Play board games together, even when you are apart.",
    zh: "即使不在同一空间，也能一起下棋。",
  },
  backToResort: { en: "Back to Bear Resort", zh: "返回小熊樂園" },
  bearResort: { en: "Bear Resort", zh: "小熊樂園" },
  bearResortIntro: {
    en: "Bear Resort is a playful shared home for friends — study, stories, and games under one bear banner.",
    zh: "小熊樂園是朋友们共享的小天地——学习、故事与游戏，都在同一面小熊旗帜下。",
  },
  bearResortMore: {
    en: "Game Center is one of its rooms. Hop back anytime to explore the rest of the resort.",
    zh: "游戏中心只是其中一间屋子。随时可以回到乐园，看看别处还有什么。",
  },
  language: { en: "Language", zh: "语言" },
  themeDay: { en: "Day", zh: "日间" },
  themeNight: { en: "Night", zh: "夜间" },
  yourName: { en: "Your name", zh: "你的昵称" },
  namePlaceholder: { en: "Guest player", zh: "访客玩家" },
  saveName: { en: "Save", zh: "保存" },
  games: { en: "Games", zh: "游戏" },
  go: { en: "Go", zh: "围棋" },
  goDesc: {
    en: "Classic 2-player Go over a shared room.",
    zh: "两人通过房间线上对弈围棋。",
  },
  junjianqi: { en: "Naval Strategy", zh: "军舰棋" },
  junjianqiDesc: {
    en: "Coming soon — strategy game for multiple seats.",
    zh: "即将推出 — 多人策略对战。",
  },
  tangdou: { en: "M&M Game", zh: "糖豆游戏" },
  tangdouDesc: {
    en: "Deal a candy pool, pick 10 onto your line, attack by color — clear the whole sequence to win.",
    zh: "系统发糖豆池，选出 10 颗排成序列、点色进攻——清空整条序列即胜。",
  },
  tangdouSetupDesc: {
    en: "Create a room or join with a code.",
    zh: "创建房间，或输入代码加入。",
  },
  bagSize: { en: "Candy pool", zh: "糖豆池" },
  arrangeBag: { en: "Arrange your line", zh: "排列你的糖豆" },
  arrangeBagHint: {
    en: "Pick 10 candies from the tray onto the attack line (top → bottom).",
    zh: "从托盘中选出 10 颗放到进攻序列（上→下）。",
  },
  confirmBag: { en: "Confirm line", zh: "确认排列" },
  waitingArrange: {
    en: "Waiting for both players to finish arranging…",
    zh: "等待双方完成排列…",
  },
  candyTray: { en: "Tray", zh: "托盘" },
  candyLine: { en: "Line", zh: "序列" },
  yourLine: { en: "Your line", zh: "你的序列" },
  attackOrder: {
    en: "Attack order — top is hit first",
    zh: "进攻顺序——从上往下被取",
  },
  attackOrderShort: { en: "Hit", zh: "进攻" },
  pickColor: { en: "Attack a color", zh: "点选进攻颜色" },
  yourPick: { en: "Select a color to attack.", zh: "选择颜色进攻。" },
  opponentPicks: { en: "Waiting on other user…", zh: "等待对方操作…" },
  youRemove: {
    en: "Remove all marked candies.",
    zh: "清掉所有标记的糖豆。",
  },
  theyRemove: {
    en: "Waiting on other user…",
    zh: "等待对方操作…",
  },
  dragMarkedAway: {
    en: "Remove all marked candies.",
    zh: "清掉所有标记的糖豆。",
  },
  waitingRemove: {
    en: "Waiting on other user…",
    zh: "等待对方操作…",
  },
  dragToTrayHint: {
    en: "Drop marked candies here.",
    zh: "把标记的糖豆拖到这里。",
  },
  dragSelectedHint: {
    en: "Hold and drag the selection onto the tray.",
    zh: "按住并拖到托盘上。",
  },
  dragToTray: { en: "Drag to tray", zh: "拖到托盘" },
  clearedColorWin: {
    en: "Sequence cleared!",
    zh: "序列已清空！",
  },
  bagEmptyWin: {
    en: "Whole sequence cleared — attacker wins!",
    zh: "整条序列已清空——进攻方获胜！",
  },
  candyRed: { en: "Red", zh: "红" },
  candyGreen: { en: "Green", zh: "绿" },
  candyYellow: { en: "Yellow", zh: "黄" },
  candyBlue: { en: "Blue", zh: "蓝" },
  candyPurple: { en: "Purple", zh: "紫" },
  undoCandy: { en: "Undo", zh: "撤销" },
  clearBag: { en: "Clear", zh: "清空" },
  comingSoon: { en: "Coming soon", zh: "即将推出" },
  comingSoonDetail: {
    en: "This game is not playable yet. Room setup will land here.",
    zh: "此游戏暂未开放。房间创建与加入将出现在这里。",
  },
  enterGame: { en: "Enter", zh: "进入" },
  goSetupDesc: {
    en: "Create a room or join with a code.",
    zh: "创建房间，或输入代码加入。",
  },
  play: { en: "Play", zh: "开始" },
  createRoom: { en: "Create room", zh: "创建房间" },
  joinRoom: { en: "Join room", zh: "加入房间" },
  roomCode: { en: "Room code", zh: "房间代码" },
  boardSize: { en: "Board size", zh: "棋盘大小" },
  lobby: { en: "Lobby", zh: "大厅" },
  waitingForOpponent: {
    en: "Waiting for opponent…",
    zh: "等待对手加入…",
  },
  players: { en: "Players", zh: "玩家" },
  host: { en: "Host", zh: "房主" },
  you: { en: "You", zh: "你" },
  black: { en: "Black", zh: "黑" },
  white: { en: "White", zh: "白" },
  startGame: { en: "Start game", zh: "开始对局" },
  shareCode: {
    en: "Share this code with your opponent",
    zh: "把这个代码分享给对手",
  },
  copyCode: { en: "Copy code", zh: "复制代码" },
  copied: { en: "Copied", zh: "已复制" },
  backHome: { en: "Back to hub", zh: "返回首页" },
  roomNotFound: { en: "Room not found", zh: "找不到房间" },
  roomFull: { en: "Room is full", zh: "房间已满" },
  tooManyRooms: {
    en: "Too many rooms right now — try again in a few minutes",
    zh: "当前房间已满，请稍后再试",
  },
  invalidCode: { en: "Enter a valid 6-character code", zh: "请输入有效的 6 位代码" },
  needName: { en: "Please enter a display name", zh: "请先输入昵称" },
  yourTurn: { en: "Your turn", zh: "轮到你" },
  opponentTurn: { en: "Opponent's turn", zh: "对手回合" },
  pass: { en: "Pass", zh: "停一手" },
  resign: { en: "Resign", zh: "认输" },
  captures: { en: "Captures", zh: "提子" },
  gameOver: { en: "Game over", zh: "对局结束" },
  winner: { en: "Winner", zh: "胜者" },
  byResign: { en: "by resignation", zh: "（认输）" },
  byDoublePass: { en: "by two passes", zh: "（双方停一手）" },
  spectator: { en: "Spectating", zh: "观战中" },
  observers: { en: "watching", zh: "观战" },
  reconnecting: { en: "Connecting…", zh: "连接中…" },
  errorGeneric: { en: "Something went wrong", zh: "出了点问题" },
  bothSeated: {
    en: "Both players are ready. Host can start.",
    zh: "双方已就位，房主可以开始。",
  },
  onlyHostStarts: {
    en: "Only the host can start the game.",
    zh: "只有房主可以开始对局。",
  },
  playing: { en: "Playing", zh: "对局中" },
  finished: { en: "Finished", zh: "已结束" },
  waiting: { en: "Waiting", zh: "等待中" },
  emptySeat: { en: "Empty seat", zh: "空位" },
  colorAssign: { en: "Color assignment", zh: "执棋颜色" },
  hostBlack: { en: "Host plays Black", zh: "房主执黑" },
  hostWhite: { en: "Host plays White", zh: "房主执白" },
  randomColor: { en: "Random flip", zh: "随机翻子" },
  colorPreview: { en: "At start", zh: "开局时" },
  colorFlipTitle: { en: "Flipping for color…", zh: "翻子定先后…" },
  colorFlipSpinning: { en: "Who gets Black?", zh: "谁执黑？" },
  colorFlipYouBlack: { en: "You play Black", zh: "你执黑" },
  colorFlipYouWhite: { en: "You play White", zh: "你执白" },
  unassigned: { en: "Seated", zh: "已入座" },
  gameSettings: { en: "Play settings", zh: "对局设置" },
  confirmTap: { en: "Two-tap to place", zh: "两次点击落子" },
  confirmTapHint: {
    en: "For phones and tablets: tap once to select, tap again to confirm.",
    zh: "适合手机/平板：先点选位置，再点一次确认落子。",
  },
  confirmTapHintShort: {
    en: "Your turn — tap twice to place",
    zh: "轮到你 — 点两次落子",
  },
  turnTimer: { en: "Turn", zh: "本手" },
  status: { en: "Status", zh: "状态" },
  toPlay: { en: "To play", zh: "行棋" },
  endAndScore: { en: "End & score", zh: "终局计分" },
  proposeDraw: { en: "Offer draw", zh: "提出和棋" },
  byScore: { en: "Chinese rules", zh: "（中国规则）" },
  byDraw: { en: "by agreement", zh: "（双方同意）" },
  draw: { en: "Draw", zh: "和棋" },
  scoreLine: { en: "Score", zh: "得分" },
  territory: { en: "Territory", zh: "目" },
  komi: { en: "Komi", zh: "贴目" },
  offerScorePendingYou: {
    en: "Waiting for opponent to accept scoring…",
    zh: "等待对方同意终局计分…",
  },
  offerDrawPendingYou: {
    en: "Waiting for opponent to accept the draw…",
    zh: "等待对方同意和棋…",
  },
  offerScorePendingThem: {
    en: "Opponent requests end & score (Chinese rules).",
    zh: "对方请求终局计分（中国规则）。",
  },
  offerDrawPendingThem: {
    en: "Opponent offers a draw.",
    zh: "对方提出和棋。",
  },
  acceptOffer: { en: "Accept", zh: "同意" },
  declineOffer: { en: "Decline", zh: "拒绝" },
  cancelOffer: { en: "Cancel request", zh: "取消请求" },
  offerAutoAccept: {
    en: "Auto-accept in {n}s",
    zh: "{n} 秒后自动同意",
  },
  rematchAutoReject: {
    en: "Auto-reject in {n}s",
    zh: "{n} 秒后自动拒绝",
  },
  totalTime: { en: "Total time", zh: "累计用时" },
  opponent: { en: "Opponent", zh: "对方" },
  timeShare: { en: "Time share", zh: "用时对比" },
  playAgain: { en: "Play again", zh: "再来一局" },
  rematchPendingYou: {
    en: "Waiting for opponent to play again…",
    zh: "等待对方同意再来一局…",
  },
  rematchPendingThem: {
    en: "Opponent wants to play again.",
    zh: "对方想再来一局。",
  },
  leaveRoomWarn: {
    en: "You will leave this room and free your seat.",
    zh: "你将退出此房间并释放座位。",
  },
  leaveRoomCloseWarn: {
    en: "This will close the room for everyone.",
    zh: "这将关闭房间，所有人都会退出。",
  },
  leaveResignWarn: {
    en: "Leaving this page will resign the game.",
    zh: "离开此页将认输本局。",
  },
  leaveRoomTitle: { en: "Leave room?", zh: "离开房间？" },
  closeRoomTitle: { en: "Close room?", zh: "关闭房间？" },
  resignConfirmTitle: { en: "Resign and leave?", zh: "认输并离开？" },
  stay: { en: "Stay", zh: "留下" },
  leaveRoom: { en: "Leave room", zh: "离开房间" },
  closeRoom: { en: "Close room", zh: "关闭房间" },
  kick: { en: "Kick", zh: "踢出" },
  kickTitle: { en: "Kick player?", zh: "踢出玩家？" },
  kickWarn: {
    en: "They will be removed from this room.",
    zh: "对方将被移出此房间。",
  },
  kicked: {
    en: "You were removed from the room.",
    zh: "你已被移出房间。",
  },
  roomClosedNotice: {
    en: "The room was closed by the host.",
    zh: "房主已关闭房间。",
  },
  dismiss: { en: "OK", zh: "知道了" },
  errKo: {
    en: "You can’t play there — that point is in ko. Play elsewhere first.",
    zh: "不能下在这里：此处是劫，请先在别处落子。",
  },
  errSuicide: {
    en: "You can’t play there — that move would be suicide.",
    zh: "不能下在这里：这步是自杀棋。",
  },
  errOccupied: {
    en: "That intersection already has a stone.",
    zh: "该交叉点已有棋子。",
  },
  errOutOfBounds: {
    en: "That point is off the board.",
    zh: "落点超出棋盘。",
  },
  errNotYourTurn: {
    en: "It’s not your turn.",
    zh: "还没轮到你。",
  },
  errNotInProgress: {
    en: "The game isn’t in progress.",
    zh: "对局未在进行中。",
  },
  errAlreadyFinished: {
    en: "This game has already ended.",
    zh: "对局已经结束。",
  },
  errAlreadyStarted: {
    en: "This game has already started.",
    zh: "对局已经开始。",
  },
  errNoSeat: {
    en: "You don’t have a seat in this game.",
    zh: "你没有本局座位。",
  },
  errIllegalMove: {
    en: "You can’t place a stone there.",
    zh: "不能下在这里。",
  },
  errOnlyHost: {
    en: "Only the host can do that.",
    zh: "只有房主可以这样做。",
  },
  errCannotKickSelf: {
    en: "You can’t kick yourself.",
    zh: "不能把自己踢出。",
  },
  errNeedTwoPlayers: {
    en: "Need two players to start.",
    zh: "需要两名玩家才能开始。",
  },
  errRematchPending: {
    en: "A rematch request is already pending.",
    zh: "已有再来一局请求待处理。",
  },
  errOfferPending: {
    en: "A request is already pending.",
    zh: "已有请求待处理。",
  },
  errNoPendingOffer: {
    en: "There is no pending request.",
    zh: "没有待处理的请求。",
  },
  errColorNotInBag: {
    en: "That color isn’t in the bag anymore.",
    zh: "袋中已没有这种颜色。",
  },
  errBagColors: {
    en: "Each color must appear at least once.",
    zh: "每种颜色至少要有一颗。",
  },
  errBagLength: {
    en: "The bag doesn’t have the right number of candies.",
    zh: "糖豆数量不对。",
  },
  errOnlyArranger: {
    en: "Only the host can arrange the bag.",
    zh: "只有房主可以排列糖豆。",
  },
  errArrangeOver: {
    en: "The arrange phase is already over.",
    zh: "排列阶段已经结束。",
  },
  errNotTangdou: {
    en: "This isn’t a Tangdou room.",
    zh: "这不是糖豆游戏房间。",
  },
} as const satisfies Dict;

export type StringKey = keyof typeof strings;

export function t(key: StringKey, language: Language): string {
  return strings[key][language];
}
