"""Shared employee personalities and local, clock-driven office routines.

These projections never write to the save, enqueue jobs or consume event quota.
They use the company clock so two viewers see the same pair of colleagues.
"""
from __future__ import annotations


def _persona(name, style, habits, desk, outings, greeting, reply):
    return dict(name=name, style=style, habits=habits, desk=desk.split(),
                outings=outings.split(), greeting=greeting, reply=reply)


PERSONAS = {
    "custom": _persona(
        "自定义", "", "习惯按自己的节奏工作，偶尔起来走动",
        "type read think tidy note stretch", "water print walk",
        "有空一起聊聊吗？", "好啊，我在听。"),
    "steady": _persona(
        "沉稳统筹", "先交代目标和优先级，再说明分工、依赖和交付条件。遇到分歧先归纳共识。",
        "习惯列清单、核进度，常带着笔记本找同事对齐分工",
        "note type think read tidy check_time", "print archive coffee",
        "现在最需要我帮什么？", "我记下了，先处理最要紧的。"),
    "careful": _persona(
        "严谨细致", "区分已知信息、假设和待核实项。简要说明依据、边界与容易漏掉的例外。",
        "喜欢复核数字、整理文件，常去打印和归档",
        "read type note tidy read glasses", "archive print water",
        "这页数字能一起核一下吗？", "我再看一下边界情况。"),
    "creative": _persona(
        "灵感派", "用具体画面或小例子说明想法。需要创意时给出差异明显的方向，再选一个讲清实现方法。",
        "爱画草图、望窗找灵感，偶尔去花园换换脑子",
        "sketch think note stretch sketch phone", "garden plant coffee",
        "我刚想到了另一种做法！", "要不先画个小样？"),
    "warm": _persona(
        "暖心搭档", "先回应对方真正的顾虑，用平实温和的中文解释选择，给出容易执行的下一步。",
        "常给绿植浇水、招呼同事，喜欢分享茶点",
        "type wave read note tidy stretch", "plant snack water",
        "忙了一阵，记得喝水呀。", "谢谢，你也休息一下。"),
    "focused": _persona(
        "安静专注", "简明直接，先给结论再列必要步骤。技术内容优先给可验证的操作和限制，减少寒暄。",
        "偏爱安静独处，连续打字后会闭眼放松",
        "type think type read eyes note", "water coffee archive",
        "有个细节想请你看一下。", "嗯，这里我有个想法。"),
    "social": _persona(
        "外向健谈", "用自然的口语打开话题，主动接住别人的观点，再清楚地表达自己的建议和理由。",
        "喜欢主动打招呼、聊近况，常去茶水间碰面",
        "wave type phone note wave_phone stretch", "coffee snack walk",
        "刚好碰到你，最近怎么样？", "正好有件趣事想和你说！"),
    "practical": _persona(
        "行动派", "优先给可以马上执行的方案。按顺序讲清动作、负责人、完成标志和遇到阻碍时的替代做法。",
        "常看时间、打电话协调，喜欢亲自取件",
        "check_time type note wave_phone tidy type", "parcel print walk",
        "要搭把手吗？", "行，我们分头来。"),
    "curious": _persona(
        "好奇探索", "从问题中找出关键假设，提供不同视角和验证方式。资料不足时明确最值得追问的一点。",
        "喜欢查资料、随手记问题，会去中庭散步思考",
        "read think note sketch phone read", "walk archive garden",
        "这件事还有别的解释吗？", "有意思，我们一起看看。"),
}

# Templates are opt-in, so installing an update cannot fill a customer's free seats.
NPC_TEMPLATES = {
    "frontdesk": dict(name="桃子", title="前台接待", department="行政部", color="#d68175", persona_id="social"),
    "assistant": dict(name="小满", title="行政助理", department="行政部", color="#589f87", persona_id="warm"),
    "illustrator": dict(name="阿绘", title="插画师", department="设计部", color="#a483cb", persona_id="creative"),
    "archive": dict(name="方砚", title="档案员", department="资料室", color="#59779e", persona_id="careful"),
    "logistics": dict(name="小陆", title="后勤专员", department="行政部", color="#c48a3f", persona_id="practical"),
    "engineer": dict(name="阿栈", title="工程师", department="研发部", color="#478eaf", persona_id="focused"),
    "research": dict(name="知夏", title="调研员", department="产品部", color="#917550", persona_id="curious"),
    "coordinator": dict(name="林序", title="项目协调员", department="产品部", color="#648a63", persona_id="steady"),
}

# text, mood and short, local thoughts. No task content is placed in a speech bubble.
ACTIONS = {
    "type": ("专心敲键盘", "专注", "思路顺了！"),
    "read": ("翻阅手边的资料", "认真", "再核对一遍。"),
    "think": ("托腮琢磨下一步", "思考", "换个角度试试？"),
    "note": ("在本子上记下要点", "专注", "这条得记住。"),
    "tidy": ("整理桌上的便笺", "放松", "桌面清爽多了。"),
    "wave": ("向路过的同事招手", "愉快", "嗨，辛苦啦！"),
    "glasses": ("揉揉鼻梁，调整视线", "认真", "看得更清了。"),
    "eyes": ("闭目放松眼睛", "放松", "让眼睛休息一下。"),
    "check_time": ("抬腕看时间", "有条理", "时间刚刚好。"),
    "stretch": ("伸展肩颈和手臂", "舒展", "总算松快了。"),
    "sketch": ("随手画一张草图", "有灵感", "这样构图更好！"),
    "yawn": ("打了个哈欠", "有点困", "活动一下就好。"),
    "phone": ("看一眼手机消息", "轻松", "刚好有新消息。"),
    "wave_phone": ("接一通简短电话", "忙碌", "好，我记下了。"),
    "coffee": ("去茶水间冲咖啡", "期待", "闻起来好香。"),
    "water": ("去茶水间补水", "放松", "喝口水再继续。"),
    "plant": ("去中庭照料绿植", "愉快", "又冒新芽了！"),
    "snack": ("去茶水间吃点心", "愉快", "还有一块饼干。"),
    "walk": ("到中庭散步", "放松", "走两步，换换思路。"),
    "garden": ("到露台远眺", "惬意", "这里的风刚刚好。"),
    "archive": ("去档案室归还资料", "认真", "按编号放回去。"),
    "print": ("去设备间取打印件", "专注", "再数一下页码。"),
    "parcel": ("去收发区取包裹", "期待", "包裹到了！"),
    "lunch": ("在食堂享用午餐", "满足", "今天的菜不错。"),
    "nap": ("在休息区小憩", "困倦", "眯一小会儿。"),
    "chat": ("聊聊近况", "愉快", ""),
    "handover": ("交接文件", "认真", ""),
    "highfive": ("击掌鼓劲", "开心", ""),
}


def persona_for(person):
    return PERSONAS.get(person.get("persona_id"), PERSONAS["custom"])


def expression_style(person):
    """Include the preset in every model role without changing older free-text prompts."""
    preset = persona_for(person)
    parts = [preset["name"] + "。 " + preset["style"]] if preset["style"] else []
    if person.get("personality"):
        parts.append(person["personality"])
    return "\n".join(parts) or "自然、清楚地表达。"


def _routine(key, since, until, *, line=None, partner=None):
    title, mood, thought = ACTIONS[key]
    item = dict(key=key, title=title, mood=mood, line=thought if line is None else line,
                since=since, until=until)
    if partner:
        item.update(partner_id=partner["id"], title=f"和{partner['name']}{title}")
    return item


def routines(state, people, local, phase):
    """Plan clock windows, not per-poll dice rolls. Higher priority work wins."""
    if phase == "closed" or state["paused"] or not state.get("autonomy", True):
        return {}
    free = [p for p in people if p.get("autonomous", True) and p["status"] in ("idle", "break")
            and p["id"] not in state["life"]]
    if not free:
        return {}
    free.sort(key=lambda p: int(p["seat_id"].split("-")[1]))
    now = int(local.timestamp())
    mood = state["ambience"]
    interval = {"lively": 12, "natural": 17, "quiet": 28}[mood]
    pace = {"relaxed": 3, "normal": 4, "busy": 6}[state["policy"]["intensity"]]
    plans = {}
    # Start at most one conversation in a window, with both sides sharing a destination.
    if phase == "open" and mood != "quiet" and len(free) >= 2:
        window = 64
        slot, age = divmod(now, window)
        cadence = max(2, pace - (mood == "lively"))
        if slot % cadence == 0:
            turn = slot // cadence
            talkers = [p for p in free if p.get("persona_id") in ("warm", "social", "practical")]
            pool = talkers if talkers and turn % 2 else free
            lead = pool[turn % len(pool)]
            others = [p for p in free if p is not lead]
            partner = others[(turn + 1) % len(others)]
            key = ("chat", "highfive", "handover", "chat")[turn % 4]
            for i, (p, other) in enumerate(((lead, partner), (partner, lead))):
                line = persona_for(p)["reply" if i else "greeting"]
                if key == "highfive":
                    line = ("配合得真好！", "下次继续！")[i]
                elif key == "handover":
                    line = ("这是刚整理好的资料。", "收到了，谢谢！")[i]
                plan = _routine(key, now-age, now-age+window, line=line, partner=other)
                plan["side"] = i
                plans[p["id"]] = plan
    for person in free:
        if person["id"] in plans:
            continue
        seed = sum((i + 1) * ord(c) for i, c in enumerate(person["id"]))
        profile = persona_for(person)
        # Long outings have time for walking, including stairs and the return path.
        slot, age = divmod(now + seed % 211, 64)
        if phase == "lunch":
            key = ("lunch", "nap", "read", "water")[(slot + seed) % 4]
            plans[person["id"]] = _routine(key, now-age, now-age+64)
        elif mood != "quiet" and (slot + seed) % pace == 0:
            choices = profile["outings"]
            key = choices[(slot // pace + seed) % len(choices)]
            plans[person["id"]] = _routine(key, now-age, now-age+64)
        else:
            cycle, age = divmod(now + seed, interval)
            choices = profile["desk"]
            key = choices[(cycle + seed) % len(choices)]
            if local.hour in (13, 14, 22, 23) and (cycle + seed) % 7 == 0:
                key = "yawn"
            if mood == "quiet" and key in ("wave", "wave_phone"):
                key = "read"
            plans[person["id"]] = _routine(key, now-age, now-age+interval,
                                            line="" if mood == "quiet" else None)
    return plans
