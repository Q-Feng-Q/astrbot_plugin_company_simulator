// A single action catalogue drives the picker, animation, destinations and duration.
function action(group, icon, title, detail, duration, room = "", capacity = 1) {
  return {group, icon, title, detail, duration, room, capacity};
}

export const interactions = {
  type: action("desk", "⌨️", "认真打字", "坐好，双手敲键盘", 6200),
  note: action("desk", "📝", "记要点", "翻开本子写几行字", 6000),
  sketch: action("desk", "✏️", "画草图", "在纸上勾勒新想法", 6200),
  read: action("desk", "📖", "翻阅资料", "拿起文件对照细节", 6000),
  think: action("desk", "💭", "托腮思考", "放下手头的工作想一想", 4800),
  tidy: action("desk", "🗂️", "整理工位", "收拢桌上的资料", 4900),
  check_time: action("desk", "⌚", "看手表", "抬腕确认时间", 3600),
  phone: action("desk", "📱", "看消息", "拿起手机阅读消息", 4700),
  wave_phone: action("desk", "📞", "接电话", "接听电话，点头回应", 5600),
  glasses: action("desk", "👓", "揉揉鼻梁", "调整视线，放松一下", 3800),
  eyes: action("desk", "😌", "闭目养神", "放松眼睛，慢慢呼吸", 4900),
  stretch: action("desk", "🙆", "工位拉伸", "双手上举，活动肩颈", 4900),
  yawn: action("desk", "🥱", "打哈欠", "掩嘴打个哈欠", 4000),
  nod: action("desk", "🙂", "点头回应", "点头示意", 3500),
  sit: action("desk", "🪑", "坐回工位", "回到电脑前，调整坐姿", 4800),
  coffee: action("life", "☕", "冲杯咖啡", "茶水间 · 端杯品尝", 6500, "f1-lounge"),
  water: action("life", "🚰", "喝口水", "茶水间 · 补充水分", 5200, "f1-lounge"),
  lunch: action("life", "🍱", "去吃饭", "食堂 · 就座用餐", 9200, "f1-cafeteria"),
  snack: action("life", "🍪", "吃点心", "茶水间 · 尝一块饼干", 6200, "f1-lounge"),
  nap: action("life", "😴", "午休小憩", "员工休息区 · 放松打盹", 7800, "f2-manager-lounge"),
  print: action("life", "🖨️", "取打印件", "打印与设备间 · 核对页码", 5700, "f2-utility"),
  parcel: action("life", "📦", "拿快递", "收发区 · 双手取件", 5500, "f1-delivery"),
  archive: action("life", "📚", "归还资料", "档案室 · 上架归档", 5700, "f3-archive-room"),
  garden: action("life", "🌿", "花园远眺", "露台 · 换换脑子", 6200, "f3-terrace"),
  plant: action("life", "🪴", "照料绿植", "中庭 · 给植物浇水", 5200, "f1-atrium"),
  walk: action("life", "🚶", "散步", "中庭 · 走动舒展", 5000, "f1-atrium"),
  wash: action("life", "🧼", "洗手", "二楼洗手间 · 洗手整理", 4400, "f2-bathroom"),
  restroom: action("life", "🚻", "去洗手间", "二楼洗手间 · 短暂离开", 5000, "f2-bathroom"),
  arrive: action("life", "👜", "出门接待", "前台 · 招呼访客", 5200, "f1-reception"),
  leave: action("life", "👋", "挥手道别", "前台 · 和同事说再见", 5200, "f1-reception"),
  chat: action("pair", "💬", "茶水间闲聊", "相约碰面，轮流聊几句", 8500, "f1-lounge", 2),
  highfive: action("pair", "🙌", "击掌鼓劲", "员工休息区 · 相向击掌", 5000, "f2-manager-lounge", 2),
  handover: action("pair", "📄", "交接文件", "小会议室 · 递交与接收", 5600, "f2-internal-meeting", 2),
  wave: action("team", "👋", "全员问候", "在各自的工位挥手", 4200, "", 28),
  clap: action("team", "👏", "鼓掌加油", "在各自的工位鼓掌", 4200, "", 28),
  brainstorm: action("team", "💡", "头脑风暴", "小会议室 · 最多 6 人", 7200, "f2-internal-meeting", 6),
  celebrate: action("team", "🎉", "团队庆祝", "中庭 · 最多 24 人", 5600, "f1-atrium", 24),
  photo: action("team", "📸", "集体合照", "中庭 · 最多 24 人", 5400, "f1-atrium", 24)
};

export function availableForAction(person) {
  return ["idle", "break"].includes(person.status) && !person.scene_route?.length;
}

export function participantsFor(action, people, leadId = "", partnerId = "") {
  const available = people.filter(availableForAction);
  const lead = leadId ? available.find(p => p.id === leadId) : available[Math.floor(Math.random() * available.length)];
  if (!lead) return [];
  const others = available.filter(p => p !== lead);
  if (action.group === "pair" && partnerId) {
    const partner = others.find(p => p.id === partnerId);
    return partner ? [lead, partner] : [];
  }
  return [lead, ...others.slice(0, action.capacity - 1)];
}
