"""Persistent company state. No AstrBot imports or model calls in this module."""
from __future__ import annotations

import copy
import json
import math
import re
import secrets
from datetime import datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

if __package__:
    from .daily_life import NPC_TEMPLATES, PERSONAS, routines
else:  # Standalone local preview.
    from daily_life import NPC_TEMPLATES, PERSONAS, routines

VERSION = "0.9.2"
ID = re.compile(r"^[A-Za-z0-9_-]{1,64}$")
COLOR = re.compile(r"^#[0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?$")
DECOS = {"plant", "coffee", "book", "lantern", "photo", "cake",
         "robot", "plush", "pencil_cup", "clock", "trophy", "snacks", "none"}
SEATS = [f"desk-{i}" for i in range(1, 29)]
TEAM_OFFICES = ("public-office", "team-office-b", "team-office-c", "team-office-d")
SEAT_ROOMS = {seat: TEAM_OFFICES[i // 7] for i, seat in enumerate(SEATS)}
# Interior position ranges in world metres; must match seatMap() in office-layout.js.
TEAM_POSITION_RANGES = dict(zip(TEAM_OFFICES, ((13.7, 5.2), (14.7, 5.2), (11.2, 9.2), (11.2, 6.2))))
LAYOUT_VERSION = 3
LIVE = {"queued", "running", "blocked", "interrupted"}
MAX_STEP_ATTEMPTS = 20
STEP_ATTEMPT_LIMIT = f"此任务已达到 {MAX_STEP_ATTEMPTS} 次步骤尝试上限"
EMPLOYEE_QUOTA_LIMIT = "该员工每日调用额度已用尽"
EMPLOYEE_MODES = {"model", "bot", "npc"}
NPC_JOB_ERROR = "NPC 只参与本地日常、互动和巡查，请选择模型员工处理任务或辩论"
EVENTS = [
    ("coffee", "去茶水间接一杯咖啡"), ("water", "去饮水机接水"),
    ("restroom", "暂时离开工位，稍后回来"), ("stretch", "在工位伸个懒腰"),
    ("plant", "去中庭给绿植浇水"), ("tidy", "整理散落的便笺"),
    ("tidy", "擦拭显示器"), ("type", "换上喜欢的桌面壁纸"),
    ("phone", "研究今天吃什么"), ("snack", "打开一包小饼干"),
    ("tidy", "找到一支失踪的笔"), ("sit", "调整座椅的高度"),
    ("wave", "给同事比了个问好手势"), ("check_time", "看了一眼时间"),
    ("wash", "去洗手间洗手"), ("snack", "吃几口切好的水果"),
    ("note", "试写新买的笔"), ("tidy", "把桌面的线缆理整齐"),
    ("plant", "发现中庭的植物长了新叶"), ("wave_phone", "聊了两句周末计划"),
    ("sketch", "在便笺上画一只小猫"), ("tidy", "摆正桌上的相框"),
    ("garden", "去露台看一会儿风景"), ("snack", "尝尝同事送来的小零食"),
    ("archive", "整理书架上的几本书"), ("print", "去取刚打印的资料"),
    ("think", "为午餐选择纠结了一会儿"), ("parcel", "去收发区拿包裹"),
    ("read", "找到昨天记下的灵感"), ("water", "试试新口味的茶"),
    ("tidy", "给桌面的小摆件换个位置"), ("walk", "到中庭散散步"),
]
OUTINGS = {"coffee", "water", "restroom", "plant", "snack", "wash", "garden", "archive", "print", "parcel", "walk"}

# 董事长可移动到的真实公司场景。坐标是 3D 场景使用的逻辑位置，前端可以按楼层
# 重新投影；保存 scene ID 后即使更换视角或主题也不会丢失位置。
# 场景目录的永久 ID 继续用于存档和旧指令；视图 ID 可随楼层重排。
# 每条记录：ID、显示名、容量、用途、视图 ID、旧存档采用的逻辑位置。
FLOOR_CATALOG = (
    ("1F · 公共接待与后勤", (
        ("reception", "主入口及前台", 8, "reception", "f1-reception", (0, 0, 0)),
        ("security", "保安室", 2, "service", "f1-security", (0, 0, 0)),
        ("atrium", "中庭大厅", 24, "atrium", "f1-atrium", (0, 0, 0)),
        ("meeting-room", "访客会议室", 12, "meeting", "f1-meeting", (3.5, 0, -1.4)),
        ("tea-room", "茶水间", 6, "lounge", "f1-lounge", (4.2, 0, 2.2)),
        ("cafeteria", "食堂", 24, "cafeteria", "f1-cafeteria", (5, 0, 4)),
        ("delivery", "收发与后勤区", 3, "service", "f1-delivery", (0, 0, 0)),
        ("restroom", "一楼卫生间", 4, "service", "f1-bathroom", (-3.8, 0, 3.1)),
    )),
    ("2F · 员工办公与管理", (
        ("public-office", "团队办公室 A", 7, "team-office", "f2-open", (0, 1, 0)),
        ("team-office-b", "团队办公室 B", 7, "team-office", "f2-team-b", (0, 1, 0)),
        ("team-office-c", "团队办公室 C", 7, "team-office", "f2-team-c", (0, 1, 0)),
        ("team-office-d", "团队办公室 D", 7, "team-office", "f2-team-d", (0, 1, 0)),
        ("supervisor-office-a", "主管办公室 A", 3, "office", "f2-manager-a", (-2.4, 1, -1.2)),
        ("supervisor-office-b", "主管办公室 B", 3, "office", "f2-manager-b", (2.4, 1, -1.2)),
        ("internal-meeting", "内部小会议室", 6, "meeting", "f2-internal-meeting", (0, 1, 0)),
        ("hr-office", "人事与财务室", 4, "office", "f2-hr", (0, 1, 0)),
        ("manager-lounge", "员工休息区", 8, "lounge", "f2-manager-lounge", (0, 1, 2.2)),
        ("utility", "打印与设备间", 3, "service", "f2-utility", (0, 1, 0)),
        ("restroom-2", "二楼卫生间", 4, "service", "f2-bathroom", (0, 1, 0)),
    )),
    ("3F · 董事长与高管会客", (
        ("chairman-office", "董事长套间", 8, "executive", "f3-chairman", (0, 2, -1)),
        ("secretary-office", "秘书与等候区", 6, "office", "f3-secretary", (0, 2, 0)),
        ("executive-meeting", "高管会议室", 8, "meeting", "f3-executive-meeting", (0, 2, 0)),
        ("executive-lounge", "董事会客厅", 12, "meeting", "f3-executive-lounge", (2.8, 2, 2)),
        ("archive-room", "档案室", 2, "service", "f3-archive-room", (-2.8, 2, 2)),
        ("restroom-3", "三楼卫生间", 4, "service", "f3-bathroom", (0, 2, 0)),
        ("terrace", "三楼退台花园", 12, "terrace", "f3-terrace", (0, 2, 0)),
    )),
)
PARKING = ("parking", "室外停车区", 8, "outdoor", "outdoor-parking", (0, -1, 6))
ROOF = ("roof-garden", "屋顶天台", 16, "roof", "roof-garden", (0, 3, 0))
SCENES = [(index, room) for index, (_, entries) in enumerate(FLOOR_CATALOG, 1)
          for room in entries] + [(0, PARKING), (4, ROOF)]
CHAIRMAN_SCENES = {room[0]: {"floor": floor, "position": dict(zip(("x", "y", "z"), room[5]))}
                   for floor, room in SCENES}
CHAIRMAN_SCENE_ALIASES = {room[4]: room[0] for _, room in SCENES}
CHAIRMAN_SCENE_ALIASES.update({
    "f1-open": "public-office", "f1-team-b": "team-office-b", "f3-team-d": "team-office-d",
    "open": "public-office", "meeting": "meeting-room", "lounge": "tea-room", "roof": "roof-garden",
})


def now():
    return datetime.now(timezone.utc)


def stamp():
    return now().isoformat(timespec="seconds")


def uid():
    return secrets.token_hex(12)


def text(value, limit=200, default=""):
    return value.strip()[:limit] if isinstance(value, str) and value.strip() else default


def employee_mode(value, bot_id=""):
    """Return a supported employee execution mode, inferring old records from bot_id."""
    if isinstance(value, str) and value in EMPLOYEE_MODES:
        return value
    return "bot" if text(bot_id) else "model"


def integer(value, low, high):
    if isinstance(value, bool) or not isinstance(value, int) or not low <= value <= high:
        raise ValueError(f"请输入 {low}–{high} 之间的整数")
    return value


def default_layout():
    # 房间坐标独立，一个小团队办公室有七个工位。
    coords = [(9, 16), (29, 16), (49, 16), (69, 16), (19, 49), (39, 49), (59, 49)]
    return {seat: dict(zip(("x", "y"), coords[i % 7])) for i, seat in enumerate(SEATS)}


def seat_position(value):
    return (isinstance(value, dict) and
            all(not isinstance(value.get(k), bool) and isinstance(value.get(k), (int, float))
                and math.isfinite(value[k]) and 0 <= value[k] <= limit
                for k, limit in (("x", 78), ("y", 65))))


def seat_footprints(seat, x, y):
    width, depth = TEAM_POSITION_RANGES[SEAT_ROOMS[seat]]
    px, pz = x * width / 78, y * depth / 65
    facing = 1 if (int(seat.split("-")[1]) - 1) % 7 < 4 else -1
    return ((px, pz, 1.48, .87), (px, pz + .85 * facing, .57, .54))


def seat_clearances():
    """工位坐标原点在房间西北角往内 1.15、1.4 米处，和前端 seatMap 一致。"""
    areas = {}
    for i, room in enumerate(TEAM_OFFICES):
        width, depth = TEAM_POSITION_RANGES[room]
        # A/B 南门、C 东门、D 西门。预留门内一段通道，桌面和座椅都要避开。
        if i < 2:
            entry = (8 - 1.15, depth + 1.4 - .65, 1.8, 1.3)
        else:
            entry = (width + 1.15 - .65 if i == 2 else .65 - 1.15, 5 - 1.4, 1.3, 1.8)
        areas[room] = {
            "门口通道": entry,
            "墙边白板": (width + 1.15 - .15 if i == 3 else .15 - 1.15, depth / 2, .12, 2.45),
            "角落绿植": (width + 1.15 - .65, depth + 1.4 - .69, .85, .85),
        }
    return areas


SEAT_CLEARANCES = seat_clearances()


def overlaps(seat, x, y, occupied):
    return any(abs(px - ox) < (w + ow) * .5 + .025 and abs(pz - oz) < (d + od) * .5 + .025
               for px, pz, w, d in seat_footprints(seat, x, y) for ox, oz, ow, od in occupied)


def nearest_open(seat, x, y, occupied):
    candidates = ((a, b) for a in range(79) for b in range(66)
                  if not overlaps(seat, a, b, occupied))
    result = min(candidates, key=lambda pair: (pair[0]-x)**2+(pair[1]-y)**2, default=None)
    if result is None:
        raise ValueError("办公室没有足够空间补齐工位")
    return result


def complete_layout(layout, legacy=False, repair=False):
    """补齐新房间布局；旧大办公室坐标按工位相对默认位置迁移。"""
    if not isinstance(layout, dict) or not set(layout).issubset(SEATS):
        raise ValueError(f"布局只能包含 {SEATS[0]} 至 {SEATS[-1]}")
    defaults = default_layout()
    result = {} if legacy or repair else copy.deepcopy(layout)
    occupied = {room: [] for room in TEAM_OFFICES}
    if not legacy and not repair:
        for seat, pos in result.items():
            if not seat_position(pos):
                raise ValueError("工位位置格式无效或超出房间范围")
            group = occupied[SEAT_ROOMS[seat]]
            if overlaps(seat, pos["x"], pos["y"], group):
                raise ValueError("同一办公室的工位相互重叠，请留出空间")
            group.extend(seat_footprints(seat, pos["x"], pos["y"]))

    for i, seat in enumerate(SEATS):
        if seat in result:
            continue
        x, y = defaults[seat]["x"], defaults[seat]["y"]
        if legacy and seat in layout:
            pos = layout[seat]
            if not seat_position(pos):
                raise ValueError("旧布局工位位置格式无效或超出范围")
            x = min(78, max(0, x + pos["x"] - [5, 17, 29, 41, 53, 65, 77][i % 7]))
            y = min(65, max(0, y + pos["y"] - [8, 25, 42, 59][i // 7]))
        elif repair and seat in layout and seat_position(layout[seat]):
            x, y = layout[seat]["x"], layout[seat]["y"]
        group = occupied[SEAT_ROOMS[seat]]
        if overlaps(seat, x, y, group):
            x, y = nearest_open(seat, x, y, group)
        result[seat] = {"x": x, "y": y}
        group.extend(seat_footprints(seat, x, y))
    return result


def default_building():
    """三层室内空间、室外停车及独立屋顶场景。"""
    def room_fields(room):
        return dict(zip(("id", "name", "capacity", "kind", "view_id"), room[:5]))
    return {
        "floors": [{"id": f"floor-{n}", "name": name, "rooms": [room_fields(room) for room in rooms]}
                   for n, (name, rooms) in enumerate(FLOOR_CATALOG, 1)],
        "outdoor": room_fields(PARKING), "rooftop": room_fields(ROOF),
        "footprint": {"width": 52, "depth": 40},
    }


def default_chairman():
    return {
        "id": "chairman", "name": "虚拟董事长", "title": "董事长", "color": "#c58b4b",
        "floor": 3, "scene": "chairman-office", "position": {"x": 0.0, "y": 2.0, "z": -1.0},
        "status": "idle", "current_task": "等待 BOSS 指令", "speech": "欢迎来到公司。",
        "speech_until": 0, "move_until": 0, "updated_at": stamp(),
    }


def default_state():
    people = [("小沐", "主管", "#ee9d68"), ("禾禾", "设计师", "#86b99c"),
              ("阿蓝", "工程师", "#7ea9d5"), ("糖糖", "运营", "#d58eb2")]
    return {"schema_version": 3, "revision": 0, "company_name": "小小机器人公司",
            "theme_id": "cozy_studio", "mode": "auto", "paused": False,
            "random_events": True, "autonomy": True, "reduced_motion": False, "ambience": "natural",
            "layout": default_layout(), "layout_version": LAYOUT_VERSION, "decorations": {"desk-1": "plant", "desk-2": "coffee", "desk-3": "book"},
            "building": default_building(), "chairman": default_chairman(),
            "scene_undo": [], "scene_redo": [], "requests": [], "patrols": {},
            "employees": [{"id": f"employee-{i+1}", "name": n, "title": t,
                           "seat_id": SEATS[i * 7], "color": c, "provider_id": "", "bot_id": "",
                           "agent_mode": "model", "autonomous": True,
                           "persona_id": ("steady", "creative", "focused", "social")[i],
                           "personality": "友善、简洁，认真说明依据", "department": "创意工作室"}
                          for i, (n, t, c) in enumerate(people)],
            "policy": {"timezone": "Asia/Shanghai", "start": "09:00", "end": "18:00",
                       "lunch_start": "12:00", "lunch_end": "13:00", "weekdays": [0, 1, 2, 3, 4],
                       "intensity": "normal", "daily_limit": 40, "hourly_limit": 10,
                       "employee_limit": 20, "meeting_limit": 15, "max_tokens": 800,
                       "timeout": 90, "event_limit": 30},
            "tasks": [], "meetings": [], "activities": [],
            "usage": {"days": {}, "hours": {}}, "life": {}, "event_day": "",
            "event_count": 0, "next_event": 0, "phase": "closed", "updated_at": stamp()}


def load_themes(root):
    result = []
    for file in sorted(Path(root).glob("*/theme.json")):
        try:
            raw = json.loads(file.read_text(encoding="utf-8"))
            if not isinstance(raw, dict) or raw.get("id") != file.parent.name or not ID.fullmatch(file.parent.name):
                continue
            palette = raw.get("palette", {})
            if not isinstance(palette, dict):
                continue
            item = {"id": raw["id"], "name": text(raw.get("name"), 40, raw["id"]),
                    "description": text(raw.get("description"), 160),
                    "style": raw.get("style") if raw.get("style") in ("cozy", "neon", "zen", "festival", "classic") else "classic",
                    "palette": {k: v for k, v in palette.items() if ID.fullmatch(k) and isinstance(v, str) and COLOR.fullmatch(v)},
                    "assets": {}}
            assets = raw.get("assets", {})
            if isinstance(assets, dict):
                for key in ("background", "desk", "avatar"):
                    asset = assets.get(key)
                    if not isinstance(asset, str) or not re.fullmatch(r"[A-Za-z0-9_/-]+\.(png|webp|jpg|svg)", asset):
                        continue
                    path = (file.parent / asset).resolve()
                    if file.parent.resolve() in path.parents and path.is_file():
                        item["assets"][key] = f"themes/{raw['id']}/{asset}"
            item["preview"] = f"themes/{raw['id']}/preview.svg" if (file.parent / "preview.svg").is_file() else ""
            result.append(item)
        except (OSError, ValueError, TypeError):
            continue
    return result


class Company:
    def __init__(self, path: Path, theme_dir: Path):
        self.path = path
        self.theme_dir = theme_dir
        self.state = default_state()
        self.load_warning = ""
        if path.exists():
            try:
                raw = json.loads(path.read_text(encoding="utf-8"))
                if not isinstance(raw, dict) or raw.get("schema_version") not in (1, 2, 3):
                    raise ValueError("unsupported schema")
                if raw["schema_version"] == 1:
                    # Preserve office customizations made by the initial scene preview.
                    for key in ("company_name", "theme_id", "decorations", "random_events", "ambience"):
                        if key in raw:
                            self.state[key] = raw[key]
                    self.state["employees"] = []
                    for p in raw.get("employees", [])[:8]:
                        self.employee(p)
                else:
                    for key in ("employees", "tasks", "meetings", "activities", "requests", "scene_undo", "scene_redo"):
                        if not isinstance(raw.get(key), list):
                            raise ValueError(key)
                    for key in ("policy", "usage", "life", "layout", "decorations"):
                        if not isinstance(raw.get(key), dict):
                            raise ValueError(key)
                    self.state.update(raw)
                    self.state["schema_version"] = 3
                    old_layout_version = raw.get("layout_version", 1)
                    legacy_layout = old_layout_version == 1
                    campus_upgrade = old_layout_version == 2
                    self.state["layout"] = complete_layout(raw["layout"], legacy=legacy_layout, repair=campus_upgrade)
                    if legacy_layout or campus_upgrade:
                        for stack in ("scene_undo", "scene_redo"):
                            for snapshot in self.state[stack]:
                                if isinstance(snapshot, dict) and isinstance(snapshot.get("layout"), dict):
                                    snapshot["layout"] = complete_layout(snapshot["layout"], legacy=legacy_layout, repair=campus_upgrade)
                    self.state["layout_version"] = LAYOUT_VERSION
                    # The catalog describes the shipped campus, not user data.
                    self.state["building"] = default_building()
                    if not isinstance(self.state.get("chairman"), dict):
                        self.state["chairman"] = default_chairman()
                    else:
                        chairman = self.state["chairman"]
                        for key, value in default_chairman().items():
                            chairman.setdefault(key, copy.deepcopy(value))
                        old_scene = chairman.get("scene")
                        if not isinstance(old_scene, str):
                            old_scene = "chairman-office"
                        new_scene = CHAIRMAN_SCENE_ALIASES.get(old_scene, old_scene)
                        if new_scene not in CHAIRMAN_SCENES:
                            new_scene = "chairman-office"
                        target = CHAIRMAN_SCENES[new_scene]
                        if chairman.get("floor") != target["floor"]:
                            chairman["position"] = copy.deepcopy(target["position"])
                        chairman.update(scene=new_scene, floor=target["floor"])
                    if not isinstance(self.state.get("patrols", {}), dict):
                        self.state["patrols"] = {}
                    for employee in self.state.get("employees", []):
                        if isinstance(employee, dict):
                            employee.setdefault("bot_id", "")
                            employee["agent_mode"] = employee_mode(employee.get("agent_mode"), employee.get("bot_id"))
                            if employee["agent_mode"] == "npc":
                                employee.update(bot_id="", provider_id="")
                            if text(employee.get("persona_id")) not in PERSONAS:
                                employee["persona_id"] = "custom"
                            employee.setdefault("autonomous", True)
                for job in self.jobs():
                    if job["status"] == "running":
                        job.update(status="interrupted", reason="插件重启中断，请手动重试；已完成步骤保留")
                    elif job["status"] == "blocked" and job.get("reason") == EMPLOYEE_QUOTA_LIMIT:
                        job.update(status="queued", reason="", active_employee="")
                self.state["life"] = {}
            except (OSError, ValueError, TypeError, KeyError, AttributeError):
                backup = path.with_name(f"company_state.invalid-{uid()}.json")
                path.replace(backup)
                self.state = default_state()
                self.load_warning = f"原数据无法读取，已保留备份：{backup.name}"
        self.persist()

    def jobs(self):
        return self.state["tasks"] + self.state["meetings"]

    def persist(self):
        self.state["revision"] += 1
        self.state["updated_at"] = stamp()
        self.path.parent.mkdir(parents=True, exist_ok=True)
        temp = self.path.with_suffix(".tmp")
        temp.write_text(json.dumps(self.state, ensure_ascii=False, indent=2), encoding="utf-8")
        temp.replace(self.path)

    def activity(self, message, kind="system", person=""):
        self.state["activities"].insert(0, {"id": uid(), "time": stamp(), "text": message, "kind": kind, "person": person})
        del self.state["activities"][300:]

    def local_time(self, dt=None):
        return (dt or now()).astimezone(ZoneInfo(self.state["policy"]["timezone"]))

    def phase(self, dt=None):
        s = self.state
        if s["mode"] != "auto":
            return s["mode"]
        p = s["policy"]; local = self.local_time(dt); clock = local.strftime("%H:%M")
        start, end = p["start"], p["end"]
        overnight = start > end
        workday = local - timedelta(days=1) if overnight and clock < end else local
        inside = (clock >= start or clock < end) if overnight else start <= clock < end
        if not inside or workday.weekday() not in p["weekdays"]:
            return "closed"
        if p["lunch_start"] <= clock < p["lunch_end"]:
            return "lunch"
        return "open"

    def usage_today(self):
        return self.state["usage"]["days"].get(self.local_time().strftime("%Y-%m-%d"), {"calls": 0, "employees": {}, "meetings": 0})

    @staticmethod
    def next_meeting_role(job):
        step = len(job["transcript"])
        return "judge" if step >= job["rounds"] * 2 else "pro" if step % 2 == 0 else "con"

    def gate(self, job):
        participants = job.get("roles", {}).values() if job.get("kind") == "meeting" else [job.get("employee_id")]
        if any(p["agent_mode"] == "npc" and p["id"] in participants for p in self.state["employees"]):
            return NPC_JOB_ERROR
        if job.get("attempts", 0) >= MAX_STEP_ATTEMPTS:
            return STEP_ATTEMPT_LIMIT
        s = self.state; p = s["policy"]; local = self.local_time()
        if s["paused"]:
            return "公司已暂停"
        if self.phase() != "open":
            return "午休或非工作时间；可在策略中手动开门"
        usage = s["usage"]["days"].get(local.strftime("%Y-%m-%d"), {})
        if usage.get("calls", 0) >= p["daily_limit"]:
            return "公司每日调用额度已用尽"
        hour = local.strftime("%Y-%m-%dT%H%z")
        if s["usage"]["hours"].get(hour, 0) >= p["hourly_limit"]:
            return "公司每小时调用额度已用尽"
        employee_id = job.get("employee_id")
        if job.get("kind") == "meeting":
            if usage.get("meetings", 0) >= p["meeting_limit"]:
                return "会议每日调用额度已用尽"
            employee_id = job["roles"][self.next_meeting_role(job)]
        if employee_id and usage.get("employees", {}).get(employee_id, 0) >= p["employee_limit"]:
            return EMPLOYEE_QUOTA_LIMIT
        return ""

    def reserve(self, job, person):
        self.model_person(person["id"])
        reason = self.gate(job)
        if reason:
            raise ValueError(reason)
        p = self.state["policy"]; usage = self.state["usage"]; local = self.local_time()
        day, hour = local.strftime("%Y-%m-%d"), local.strftime("%Y-%m-%dT%H%z")
        if job["attempts"] >= MAX_STEP_ATTEMPTS:
            raise ValueError(STEP_ATTEMPT_LIMIT)
        count = usage["days"].get(day, {}).get("employees", {}).get(person["id"], 0)
        if count >= p["employee_limit"]:
            raise ValueError(EMPLOYEE_QUOTA_LIMIT)
        original = copy.deepcopy(self.state)
        try:
            current = usage["days"].setdefault(day, {"calls": 0, "employees": {}, "meetings": 0})
            current["calls"] += 1
            current["employees"][person["id"]] = count + 1
            current["meetings"] += int(job.get("kind") == "meeting")
            usage["hours"][hour] = usage["hours"].get(hour, 0) + 1
            usage["days"] = dict(sorted(usage["days"].items())[-32:])
            usage["hours"] = dict(sorted(usage["hours"].items())[-72:])
            job.update(status="running", active_employee=person["id"], reason="", attempts=job["attempts"] + 1)
            self.state["life"].pop(person["id"], None)
            self.activity(f"{person['name']}开始处理：{job['title']}", "model", person["id"])
            # The attempt counter and quota reservation must survive or roll back together.
            self.persist()
        except Exception:
            self.state = original
            raise

    def has_work(self, person_id):
        for job in self.jobs():
            if job["status"] not in LIVE | {"failed", "review", "plan_review"}:
                continue
            if job.get("employee_id") == person_id or person_id in job.get("roles", {}).values():
                return True
            if job["status"] == "plan_review" and any(step["employee_id"] == person_id for step in job["plan"]):
                return True
        return False

    def employee(self, raw):
        if not isinstance(raw, dict):
            raise ValueError("员工格式不正确")
        person_id = raw.get("id") or uid(); seat = raw.get("seat_id")
        if not isinstance(person_id, str) or not ID.fullmatch(person_id) or person_id == "chairman" or seat not in SEATS:
            raise ValueError("员工或工位编号无效")
        existing = next((p for p in self.state["employees"] if p["id"] == person_id), {})
        others = [p for p in self.state["employees"] if p["id"] != person_id]
        if any(p["seat_id"] == seat for p in others) or len(others) >= len(SEATS):
            raise ValueError(f"这个工位已被占用，最多容纳 {len(SEATS)} 位员工")
        if any(j["status"] == "running" and (j.get("employee_id") == person_id or person_id in j.get("roles", {}).values()) for j in self.jobs()):
            raise ValueError("员工正在执行模型步骤，请完成后修改资料")
        color = raw.get("color", "#ee9d68")
        if not isinstance(color, str) or not re.fullmatch(r"#[0-9a-fA-F]{6}", color):
            raise ValueError("角色颜色需要六位十六进制颜色")
        mode = employee_mode(raw.get("agent_mode", existing.get("agent_mode")), raw.get("bot_id"))
        if mode == "npc" and self.has_work(person_id):
            raise ValueError("该员工还有任务、待确认分工或辩论，请先完成、交接或取消再改为 NPC")
        persona_id = text(raw.get("persona_id", existing.get("persona_id")), 32, "custom")
        if persona_id not in PERSONAS:
            raise ValueError("请选择已有性格或自定义")
        autonomous = raw.get("autonomous", existing.get("autonomous", True))
        if not isinstance(autonomous, bool):
            raise ValueError("自主日常开关值必须是布尔值")
        person = {"id": person_id, "name": text(raw.get("name"), 24, "新同事"),
                  "title": text(raw.get("title"), 24, "员工"), "seat_id": seat, "color": color,
                  "provider_id": "" if mode == "npc" else text(raw.get("provider_id"), 160),
                  "bot_id": "" if mode == "npc" else text(raw.get("bot_id"), 160),
                  "agent_mode": mode, "persona_id": persona_id, "autonomous": autonomous,
                  "personality": text(raw.get("personality", existing.get("personality")), 600),
                  "department": text(raw.get("department"), 40, "工作室")}
        if existing:
            if mode == "npc" and existing.get("npc_template"):
                person["npc_template"] = existing["npc_template"]
            self.state["employees"][self.state["employees"].index(existing)] = person
        else:
            self.state["employees"].append(person)
        if not autonomous:
            self.state["life"].pop(person_id, None)
        return person

    def hire_npcs(self, keys):
        if not isinstance(keys, list) or not keys or any(not isinstance(k, str) or k not in NPC_TEMPLATES for k in keys):
            raise ValueError("请选择要加入的 NPC")
        employees = self.state["employees"]
        hired = {p.get("npc_template") for p in employees}
        if len(set(keys)) != len(keys) or hired.intersection(keys):
            raise ValueError("选中的 NPC 已在团队里，请刷新后重新选择")
        occupied = {p["seat_id"] for p in employees}
        seats = [seat for seat in SEATS if seat not in occupied]
        if len(keys) > len(seats):
            raise ValueError(f"公司还剩 {len(seats)} 个空工位，请减少招募人数")
        names = []
        for key, seat in zip(keys, seats):
            person = self.employee({**NPC_TEMPLATES[key], "seat_id": seat, "agent_mode": "npc"})
            person["npc_template"] = key
            names.append(person["name"])
        self.activity(f"欢迎 {'、'.join(names)} 加入公司（本地 NPC）", "boss")

    def bulk_employee_provider(self, raw):
        if not isinstance(raw, dict):
            raise ValueError("批量模型设置格式不正确")
        if any(job["status"] == "running" for job in self.jobs()):
            raise ValueError("有员工正在执行模型步骤，请完成后再批量修改 Provider")
        provider_id = text(raw.get("provider_id"), 160)
        people = [p for p in self.state["employees"] if p["agent_mode"] != "npc"]
        for person in people:
            person["provider_id"] = provider_id
        return len(people), provider_id

    def person(self, person_id):
        person = next((p for p in self.state["employees"] if p["id"] == person_id), None)
        if not person:
            raise ValueError("员工不存在")
        return person

    def model_person(self, person_id):
        person = self.person(person_id)
        if person["agent_mode"] == "npc":
            raise ValueError(NPC_JOB_ERROR)
        return person

    def new_task(self, raw, parent=""):
        if len(self.state["tasks"]) >= 100:
            raise ValueError("任务档案已达到 100 条，请导出并删除旧档案")
        person = self.model_person(raw.get("employee_id"))
        title = text(raw.get("title"), 1000)
        if not title:
            raise ValueError("请输入任务目标")
        job = {"id": uid(), "title": title, "employee_id": person["id"],
               "kind": "plan" if raw.get("kind") == "plan" else "task", "parent_id": parent,
               "status": "queued", "reason": "", "created_at": stamp(),
               "output": "", "history": [], "feedback": "", "attempts": 0}
        self.state["tasks"].append(job)
        self.activity(f"BOSS 派发任务：{title[:80]}", "boss")
        return job

    def scene_snapshot(self):
        return copy.deepcopy({k: self.state[k] for k in ("theme_id", "layout", "decorations")})

    def scene_edit(self, data):
        if not isinstance(data, dict):
            raise ValueError("布局文件格式无效")
        theme = data.get("theme_id", self.state["theme_id"])
        if theme not in [t["id"] for t in load_themes(self.theme_dir)]:
            raise ValueError("主题尚未安装")
        layout = data.get("layout", self.state["layout"])
        version = data.get("layout_version", LAYOUT_VERSION)
        if "layout" in data and (type(version) is not int or version not in (1, 2, LAYOUT_VERSION)):
            raise ValueError("不支持该布局文件版本")
        layout = complete_layout(layout, legacy="layout" in data and version == 1,
                                 repair="layout" in data and version == 2)
        # 旧存档允许照常打开、换主题和装饰。仅检查用户新调整的工位。
        if "layout" in data and version == LAYOUT_VERSION:
            for seat, pos in layout.items():
                if pos == self.state["layout"].get(seat):
                    continue
                for name, rect in SEAT_CLEARANCES[SEAT_ROOMS[seat]].items():
                    if overlaps(seat, pos["x"], pos["y"], [rect]):
                        raise ValueError(f"工位 {seat[5:]} 的桌椅碰到{name}，请换个位置")
        decorations = data.get("decorations", self.state["decorations"])
        if not isinstance(decorations, dict) or any(k not in SEATS or not isinstance(v, str) or v not in DECOS for k, v in decorations.items()):
            raise ValueError("未知装饰或工位")
        self.state["scene_undo"].append(self.scene_snapshot()); del self.state["scene_undo"][:-20]
        self.state["scene_redo"] = []
        self.state.update(theme_id=theme, layout=copy.deepcopy(layout), decorations=copy.deepcopy(decorations))

    def configure(self, raw):
        p = self.state["policy"]
        for key in ("start", "end", "lunch_start", "lunch_end"):
            if key in raw:
                if not isinstance(raw[key], str) or not re.fullmatch(r"(?:[01][0-9]|2[0-3]):[0-5][0-9]", raw[key]):
                    raise ValueError("工作时间格式应为 HH:MM")
                p[key] = raw[key]
        if p["start"] == p["end"] or p["lunch_start"] > p["lunch_end"]:
            raise ValueError("上下班时间不能相同，午休开始不能晚于结束")
        if "timezone" in raw:
            try:
                ZoneInfo(raw["timezone"])
            except (ZoneInfoNotFoundError, ValueError, TypeError):
                raise ValueError("无效的 IANA 时区") from None
            p["timezone"] = raw["timezone"]
        if "weekdays" in raw:
            if not isinstance(raw["weekdays"], list) or len(raw["weekdays"]) > 7:
                raise ValueError("工作日格式无效")
            p["weekdays"] = sorted(set(integer(v, 0, 6) for v in raw["weekdays"]))
        for key, bounds in {"daily_limit": (0, 1000), "hourly_limit": (0, 100), "employee_limit": (0, 1000), "meeting_limit": (0, 1000), "max_tokens": (128, 4096), "timeout": (15, 300), "event_limit": (0, 200)}.items():
            if key in raw:
                p[key] = integer(raw[key], *bounds)
        if "intensity" in raw:
            if raw["intensity"] not in ("relaxed", "normal", "busy"):
                raise ValueError("未知工作强度")
            p["intensity"] = raw["intensity"]

    def chairman_scene(self, scene):
        """返回一个有效董事长场景及其楼层和逻辑坐标。"""
        scene = CHAIRMAN_SCENE_ALIASES.get(text(scene, 64), text(scene, 64))
        if scene not in CHAIRMAN_SCENES:
            raise ValueError("董事长目标场景不存在")
        item = CHAIRMAN_SCENES[scene]
        return {"scene": scene, "floor": item["floor"], "position": copy.deepcopy(item["position"])}

    def chairman_move(self, scene, command=""):
        target = self.chairman_scene(scene)
        chairman = self.state.setdefault("chairman", default_chairman())
        current_floor = chairman.get("floor", target["floor"])
        travel_seconds = 3 + abs(target["floor"] - current_floor) * 2.5
        catalog = default_building()
        rooms = [room for floor in catalog["floors"] for room in floor["rooms"]] + [catalog["outdoor"]]
        room_name = next((room["name"] for room in rooms if room["id"] == target["scene"]), target["scene"])
        chairman.update(target, status="walking", current_task=command or f"前往{room_name}",
                        updated_at=stamp(), move_until=now().timestamp() + travel_seconds)
        return chairman

    def chairman_instruction(self, command, target_scene=""):
        command = text(command, 1000)
        if not command:
            raise ValueError("请输入董事长要说的话或要执行的指令")
        chairman = self.state.setdefault("chairman", default_chairman())
        if target_scene:
            self.chairman_move(target_scene, command)
            chairman = self.state["chairman"]
        else:
            chairman.update(status="speaking", current_task=command, updated_at=stamp())
        chairman["speech"] = command
        chairman["speech_until"] = now().timestamp() + 12
        chairman["updated_at"] = stamp()
        self.activity(f"虚拟董事长：{command[:120]}", "chairman", "chairman")
        return chairman

    def apply(self, payload):
        if not isinstance(payload, dict) or not isinstance(payload.get("data", {}), dict):
            raise ValueError("请求必须是 JSON 对象")
        request_id = payload.get("request_id")
        if not isinstance(request_id, str) or not ID.fullmatch(request_id):
            raise ValueError("请求缺少有效的唯一编号")
        if request_id in self.state["requests"]:
            return
        if payload.get("revision") != self.state["revision"]:
            raise ValueError("办公室已更新，请刷新后再操作")
        original = copy.deepcopy(self.state)
        try:
            self._apply(payload.get("action"), payload.get("data", {}))
            self.state["requests"].append(request_id); del self.state["requests"][:-256]
            self.persist()
        except Exception:
            self.state = original
            raise

    def _apply(self, action, data):
        s = self.state
        if action == "settings":
            if "company_name" in data:
                s["company_name"] = text(data["company_name"], 40, "小小机器人公司")
            for key in ("paused", "random_events", "autonomy", "reduced_motion"):
                if key in data:
                    if not isinstance(data[key], bool):
                        raise ValueError("开关值必须是布尔值")
                    s[key] = data[key]
            for key, choices in {"mode": ("auto", "open", "closed"), "ambience": ("quiet", "natural", "lively")}.items():
                if key in data:
                    if data[key] not in choices:
                        raise ValueError("未知模式")
                    s[key] = data[key]
            if "policy" in data:
                if not isinstance(data["policy"], dict):
                    raise ValueError("策略格式错误")
                self.configure(data["policy"])
        elif action == "employee":
            person = self.employee(data)
            self.activity(f"BOSS 更新了 {person['name']} 的岗位与工位", "boss")
        elif action == "hire_npcs":
            self.hire_npcs(data.get("templates"))
        elif action == "bulk_employee_provider":
            count, provider_id = self.bulk_employee_provider(data)
            self.activity(f"BOSS 为 {count} 位员工批量设置了文本 Provider" if provider_id else f"BOSS 清除了 {count} 位员工的文本 Provider", "boss")
        elif action == "remove_employee":
            person = self.person(data.get("id"))
            if self.has_work(person["id"]):
                raise ValueError("员工有未结束的工作，请先完成、交接或取消")
            s["employees"].remove(person)
            s["life"].pop(person["id"], None)
            s.get("patrols", {}).pop(person["id"], None)
        elif action == "instruction":
            person = self.person(data.get("employee_id"))
            title = text(data.get("title"), 1000)
            if not title:
                raise ValueError("请输入要交办的指令")
            if re.search(r"结束巡查|停止巡查|结束巡视|停止巡视|结束巡逻|停止巡逻", title):
                if not s.setdefault("patrols", {}).pop(person["id"], None):
                    raise ValueError(f"{person['name']} 当前没有巡查任务")
                self.activity(f"BOSS 叫停了 {person['name']} 的巡查", "boss", person["id"])
            else:
                if re.search(r"巡查|巡视|巡检|巡逻|巡一圈|检查一下公司", title):
                    s.setdefault("patrols", {})[person["id"]] = {
                        "scene_route": ["f2-open", "f2-manager-a", "f2-internal-meeting", "f2-team-d", "f2-open"],
                        "route_started_at": stamp(), "route_loop_seconds": 48,
                    }
                    self.activity(f"{person['name']}开始巡查公司，镜头可跟随并自动切换场景", "life", person["id"])
                else:
                    self.new_task({"employee_id": person["id"], "title": title})
        elif action == "chairman_instruction":
            self.chairman_instruction(data.get("command"), data.get("target_scene", ""))
        elif action == "chairman_move":
            target = data.get("scene")
            if not target and data.get("floor") is not None:
                floor = integer(data.get("floor"), 0, 4)
                target = next((key for key, value in CHAIRMAN_SCENES.items() if value["floor"] == floor), "")
            chairman = self.chairman_move(target)
            self.activity(f"虚拟董事长{chairman['current_task']}", "chairman", "chairman")
        elif action == "chairman":
            op = data.get("op")
            if op == "move":
                target = data.get("scene_id") or data.get("scene")
                chairman = self.chairman_move(target)
                self.activity(f"虚拟董事长{chairman['current_task']}", "chairman", "chairman")
            elif op == "say":
                self.chairman_instruction(data.get("text") or data.get("command"), data.get("scene_id") or data.get("target_scene") or "")
            else:
                raise ValueError("董事长操作只支持移动或发言")
        elif action == "scene":
            self.scene_edit(data)
            self.activity("BOSS 更新了办公室装修，可撤销", "boss")
        elif action in ("undo", "redo"):
            source, target = ("scene_undo", "scene_redo") if action == "undo" else ("scene_redo", "scene_undo")
            if not s[source]:
                raise ValueError("没有可以恢复的装修记录")
            s[target].append(self.scene_snapshot()); s.update(s[source].pop())
            self.activity("BOSS 撤销/恢复了装修", "boss")
        elif action == "boss":
            command = text(data.get("command"), 500)
            if re.search("春节|过年|新春", command):
                self.scene_edit({"theme_id": "spring_festival", "decorations": {seat: "lantern" for seat in SEATS}})
            elif "整理工位" in command:
                self.scene_edit({"decorations": {}})
            else:
                raise ValueError("装修模板支持“迎接春节”或“整理工位”；其他目标请使用任务或主管拆解入口")
            self.activity(f"BOSS：{command}；已按本地装修模板完成，可撤销", "boss")
        elif action == "task":
            self.new_task(data)
        elif action == "meeting":
            if len(s["meetings"]) >= 50:
                raise ValueError("会议档案已达 50 条，请导出并删除旧档案")
            roles = data.get("roles")
            if not isinstance(roles, dict) or set(roles) != {"pro", "con", "judge"}:
                raise ValueError("请指定正方、反方和裁判")
            for person_id in roles.values():
                self.model_person(person_id)
            if len(set(roles.values())) != 3:
                raise ValueError("正方、反方、裁判需要三位不同员工")
            title = text(data.get("title"), 500)
            if not title:
                raise ValueError("请输入辩题")
            s["meetings"].append({"id": uid(), "kind": "meeting", "title": title, "roles": roles,
                                  "rounds": integer(data.get("rounds", 2), 1, 4), "transcript": [],
                                  "status": "queued", "reason": "", "output": "", "attempts": 0, "created_at": stamp()})
            self.activity(f"BOSS 召集辩论：{title[:80]}", "boss")
        elif action == "job":
            job = next((j for j in self.jobs() if j["id"] == data.get("id")), None)
            if job is None:
                raise ValueError("任务不存在")
            op = data.get("op")
            if op == "cancel" and job["status"] != "done":
                job.update(status="cancelled", reason="BOSS 已取消；已发出的调用可能仍计费")
            elif op == "retry" and job["status"] in {"failed", "interrupted", "blocked"}:
                if job["attempts"] >= MAX_STEP_ATTEMPTS:
                    raise ValueError(STEP_ATTEMPT_LIMIT)
                job.update(status="queued", reason="")
            elif op == "accept" and job["status"] == "review":
                job["status"] = "done"
            elif op == "rework" and job["kind"] == "task" and job["status"] == "review":
                if job["attempts"] >= MAX_STEP_ATTEMPTS:
                    raise ValueError(STEP_ATTEMPT_LIMIT)
                feedback = text(data.get("feedback"), 1000)
                if not feedback or len(job["history"]) >= 5:
                    raise ValueError("请输入返工意见，最多返工 5 次")
                job["history"].append({"output": job["output"], "feedback": feedback, "time": stamp()})
                job.update(feedback=feedback, status="queued")
            elif op == "dispatch" and job["status"] == "plan_review":
                for step in job["plan"]:
                    self.new_task(step, job["id"])
                job["status"] = "done"
            elif op == "handover" and job["kind"] != "meeting" and job["status"] in {"queued", "blocked", "failed", "interrupted"}:
                if job["attempts"] >= MAX_STEP_ATTEMPTS:
                    raise ValueError(STEP_ATTEMPT_LIMIT)
                job["employee_id"] = self.model_person(data.get("employee_id"))["id"]
                job.update(status="queued", reason="")
            elif op == "delete" and job["status"] in {"done", "cancelled", "failed"}:
                s["meetings" if job["kind"] == "meeting" else "tasks"].remove(job)
            else:
                raise ValueError("当前状态不支持该操作")
            self.activity(f"BOSS 更新任务：{job['title'][:60]}（{op}）", "boss")
        elif action in ("event", "coffee"):
            self.life_event(manual=True, coffee=action == "coffee")
        else:
            raise ValueError("未知操作")

    def life_event(self, manual=False, coffee=False):
        s = self.state; current = now().timestamp(); phase = self.phase()
        if phase != "open" or s["paused"]:
            if manual:
                raise ValueError("公司未开门或已暂停")
            return False
        day = self.local_time().strftime("%Y-%m-%d")
        if s["event_day"] != day:
            s.update(event_day=day, event_count=0)
        if s["event_count"] >= s["policy"]["event_limit"] or current < s["next_event"]:
            if manual:
                raise ValueError("日常事件正在冷却或已达到今日上限")
            return False
        if not manual and (not s["random_events"] or not s["autonomy"] or s["ambience"] == "quiet"):
            return False
        active = set(s["patrols"])
        for job in self.jobs():
            if job["status"] == "running":
                active.add(job.get("active_employee"))
                active.update(job.get("roles", {}).values())
        people = [p for p in s["employees"] if p["id"] not in active and p["id"] not in s["life"]
                  and (manual or p.get("autonomous", True))]
        if not people:
            if manual:
                raise ValueError("当前没有空闲同事，请稍后再试")
            return False
        p = secrets.choice(people); key, message = EVENTS[0] if coffee else secrets.choice(EVENTS)
        s["life"][p["id"]] = {"status": "break" if key in OUTINGS else "idle", "key": key, "text": message,
                               "since": current, "until": current + (64 if key in OUTINGS else 18), "manual": manual}
        self.activity(f"{p['name']}{message}。", "life", p["id"])
        s["event_count"] += 1
        interval = {"relaxed": 90, "normal": 180, "busy": 600}[s["policy"]["intensity"]]
        s["next_event"] = current + interval
        return True

    def tick(self):
        changed = False; current = now().timestamp(); s = self.state
        for person_id in list(s["life"]):
            if s["life"][person_id]["until"] <= current:
                del s["life"][person_id]; changed = True
        phase = self.phase()
        if s["phase"] != phase:
            s["phase"] = phase; changed = True
            self.activity({"open": "公司开门，同事到岗，电脑与灯光开启", "closed": "进入下班时段；正在执行的步骤结束后离场关灯", "lunch": "午休开始；当前步骤结束后暂停新调用"}[phase])
        if self.life_event():
            changed = True
        if changed:
            self.persist()

    def view(self):
        local = self.local_time()
        current = local.timestamp()
        result = copy.deepcopy(self.state); phase = self.phase(local); running = [j for j in self.jobs() if j["status"] == "running"]
        result["version"] = VERSION
        result["seat_clearances"] = copy.deepcopy(SEAT_CLEARANCES)
        result["office_open"] = phase != "closed" or bool(running)
        result["lights_on"] = result["office_open"]; result["phase"] = phase
        result["usage_today"] = self.usage_today(); result["warning"] = self.load_warning
        result["personas"] = {key: {field: profile[field] for field in ("name", "style", "habits", "greeting")}
                              for key, profile in PERSONAS.items()}
        result["npc_templates"] = copy.deepcopy(NPC_TEMPLATES)
        for person in result["employees"]:
            active = next((j for j in running if j.get("active_employee") == person["id"]), None)
            meeting = next((j for j in running if person["id"] in j.get("roles", {}).values()), None)
            life = self.state["life"].get(person["id"], {})
            if life.get("until", 0) <= current or self.state["paused"] or (not self.state["autonomy"] and not life.get("manual")):
                life = {}
            patrol = self.state.get("patrols", {}).get(person["id"], {})
            person["status"] = ("meeting" if active and active["kind"] == "meeting" else "thinking") if active else "meeting" if meeting else "patrol" if patrol and phase != "closed" else "off" if phase == "closed" else "break" if phase == "lunch" else life.get("status", "idle")
            person["current_task"] = (active or meeting or {}).get("title") or (
                "已下班" if person["status"] == "off" else "巡查公司" if patrol else
                "午休时间" if phase == "lunch" else life.get("text", "在工位待命"))
            if person["status"] == "patrol":
                person.update(patrol)
            elif phase == "open" and life and not (active or meeting):
                person["routine"] = dict(key=life["key"], title=life["text"], mood="轻松", line="",
                                         since=life["since"], until=life["until"])
        plans = routines(self.state, result["employees"], local, phase)
        for person in result["employees"]:
            plan = plans.get(person["id"])
            if plan:
                person.update(routine=plan, current_task=plan["title"])
        # 董事长是独立于员工编制的特殊角色，可被跟随、移动和发言。
        chairman = result.setdefault("chairman", default_chairman())
        if chairman.get("speech_until", 0) <= current:
            chairman["speech"] = ""
            if chairman.get("status") == "speaking":
                chairman["status"] = "idle"
        if chairman.get("move_until", 0) <= current and chairman.get("status") == "walking":
            chairman["status"] = "idle"
        result["actors"] = [*copy.deepcopy(result["employees"]), copy.deepcopy(chairman)]
        for key in ("requests", "usage", "life", "scene_undo", "scene_redo", "patrols"):
            result.pop(key, None)
        result["can_undo"] = bool(self.state["scene_undo"]); result["can_redo"] = bool(self.state["scene_redo"])
        for job in result["tasks"] + result["meetings"]:
            if job["status"] == "queued":
                job["reason"] = self.gate(job)
        return result
