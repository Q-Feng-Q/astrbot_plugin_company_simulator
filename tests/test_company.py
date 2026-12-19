import asyncio
import copy
import importlib
import json
import logging
import re
import sys
import tempfile
import types
import unittest
from unittest.mock import patch
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT.parent))
from astrbot_plugin_company_simulator.core import Company, SEATS, SEAT_ROOMS, default_building, default_layout, load_themes, uid


class CoreTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.path = Path(self.temp.name) / 'company.json'
        self.company = Company(self.path, ROOT / 'views/office/themes')
        self.company.state['mode'] = 'open'

    def apply(self, action, data=None):
        self.company.apply({'action':action,'data':data or {},'request_id':uid(),'revision':self.company.state['revision']})

    def task(self):
        self.apply('task', {'title':'编写方案','employee_id':'employee-1'})
        return self.company.state['tasks'][-1]

    def test_dedup_and_stale_write(self):
        payload = {'action':'task','data':{'title':'唯一任务','employee_id':'employee-1'},'request_id':uid(),'revision':self.company.state['revision']}
        self.company.apply(payload); self.company.apply(payload)
        self.assertEqual(len(self.company.state['tasks']),1)
        payload['request_id'] = uid()
        with self.assertRaises(ValueError): self.company.apply(payload)
        self.assertEqual(len(self.company.state['tasks']),1)

    def test_malformed_and_transaction_rollback(self):
        for action, data in [('scene',{'decorations':{'desk-1':[]}}),('settings',{'ambience':[]}),('settings',{'company_name':'不应保存','policy':{'daily_limit':-1}}),('scene',{'layout':[]}),('settings',{'paused':'false'})]:
            before=copy.deepcopy(self.company.state)
            with self.assertRaises(ValueError): self.apply(action,data)
            self.assertEqual(self.company.state,before)

    def test_layout_undo_theme_preserves_people(self):
        original=copy.deepcopy(self.company.state)
        self.apply('boss',{'command':'布置公司迎接春节'})
        self.assertEqual(self.company.state['theme_id'],'spring_festival')
        self.assertEqual(self.company.state['employees'],original['employees'])
        self.apply('undo'); self.assertEqual(self.company.state['decorations'],original['decorations'])
        self.apply('redo'); self.assertEqual(self.company.state['theme_id'],'spring_festival')
        layout=copy.deepcopy(original['layout']); layout['desk-2']=layout['desk-1']
        with self.assertRaises(ValueError): self.apply('scene',{'layout':layout})

    def test_building_and_director_presets(self):
        building=self.company.state['building']
        self.assertEqual(len(building['floors']),3)
        rooms=[room for floor in building['floors'] for room in floor['rooms']]
        teams = [room for room in rooms if room["kind"] == "team-office"]
        self.assertEqual([room["capacity"] for room in teams], [7, 7, 7, 7])
        self.assertEqual([sum(r["kind"] == "team-office" for r in f["rooms"]) for f in building["floors"]], [0, 4, 0])
        self.assertEqual(len(SEAT_ROOMS), 28)
        for target, floor in (("f1-team-b", 2), ("f2-team-c", 2), ("f3-team-d", 2), ("roof-garden", 4), ("f1-atrium", 1)):
            self.apply("chairman", {"op":"move", "scene_id":target})
            self.assertEqual(self.company.state["chairman"]["floor"], floor)
        self.assertEqual(next(room['capacity'] for room in rooms if room['id']=='meeting-room'),12)
        self.assertEqual(building['outdoor']['id'],'parking')
        self.assertEqual(building['rooftop']['id'],'roof-garden')
        self.apply('chairman_move',{'floor':4})
        self.assertEqual(self.company.state['chairman']['scene'],'roof-garden')
        self.apply('chairman_instruction',{'command':'大家好，今天辛苦了','target_scene':'f1-meeting'})
        chairman=self.company.view()['chairman']
        self.assertEqual(chairman['scene'],'meeting-room')
        self.assertEqual(chairman['speech'],'大家好，今天辛苦了')
        self.assertEqual(chairman['floor'],1)
        self.apply('chairman_move',{'floor':0})
        self.assertEqual(self.company.state['chairman']['scene'],'parking')
        self.assertEqual(self.company.state['chairman']['speech'],'大家好，今天辛苦了')
        self.assertEqual(self.company.state['chairman']['current_task'],'前往室外停车区')
        self.assertTrue(any(actor['id']=='chairman' for actor in self.company.view()['actors']))

    def test_scene_catalog_matches_renderer_view_ids(self):
        campus = self.company.state["building"]
        expected = {room["view_id"] for floor in campus["floors"] for room in floor["rooms"]}
        expected.update(campus[key]["view_id"] for key in ("outdoor", "rooftop"))
        source = (ROOT / "views/office/office-layout.js").read_text(encoding="utf-8")
        model = source.split("export const ROOM_PLAN={", 1)[1].split("\n};", 1)[0]
        declared = set(re.findall(r'^\s*"([^"]+)":', model, re.M))
        self.assertEqual(expected, declared)
        self.assertIn("f1-atrium", expected)
        self.assertNotIn("roof-garden", {room["view_id"] for floor in campus["floors"] for room in floor["rooms"]})

    def test_legacy_layout_migration_and_import(self):
        raw=copy.deepcopy(self.company.state)
        raw['schema_version']=2
        raw['layout']={seat:pos for seat,pos in raw['layout'].items() if seat in SEATS[:8]}
        self.path.write_text(json.dumps(raw),encoding='utf-8')
        recovered=Company(self.path,self.company.theme_dir)
        self.assertEqual(set(recovered.state['layout']),set(SEATS))
        self.apply('scene',{'layout':{seat:pos for seat,pos in recovered.state['layout'].items() if seat in SEATS[:8]}})
        self.assertEqual(set(self.company.state['layout']),set(SEATS))

    def test_campus_catalog_upgrades_without_touching_custom_layout(self):
        state = self.company.state
        state["building"]["outdoor"]["capacity"] = 24
        state["decorations"]["desk-12"] = "book"
        expected_layout = copy.deepcopy(state["layout"])
        self.company.persist()
        reopened = Company(self.path, ROOT / "views/office/themes")
        self.assertEqual(reopened.state["building"]["outdoor"]["capacity"], 8)
        self.assertEqual(reopened.state["layout"], expected_layout)
        self.assertEqual(reopened.state["decorations"]["desk-12"], "book")

    def test_upgrade_legacy_layout_preserves_offsets_and_history(self):
        raw = copy.deepcopy(self.company.state)
        raw.pop("layout_version")
        old = {seat: {"x": [5, 17, 29, 41, 53, 65, 77][i % 7],
                      "y": [8, 25, 42, 59][i // 7]} for i, seat in enumerate(SEATS)}
        raw["scene_undo"] = [{"layout": copy.deepcopy(old), "theme_id":raw["theme_id"], "decorations":{}}]
        raw["layout"] = old
        raw["layout"]["desk-15"]["x"] += 2
        raw["decorations"]["desk-15"] = "book"
        self.path.write_text(json.dumps(raw), encoding="utf-8")
        restored = Company(self.path, self.company.theme_dir)
        self.assertEqual(restored.state["layout"]["desk-15"], {"x":11,"y":16})
        self.assertEqual(restored.state["scene_undo"][0]["layout"], default_layout())
        self.assertEqual(restored.state["decorations"]["desk-15"], "book")
        self.assertEqual(restored.state["employees"], raw["employees"])
        self.assertEqual(Company(self.path, self.company.theme_dir).state["layout"], restored.state["layout"])

    def test_upgrade_split_campus_preserves_assignments_and_normalizes_old_floor(self):
        raw = copy.deepcopy(self.company.state)
        raw["layout_version"] = 2
        raw["layout"]["desk-1"] = {"x": 11, "y": 17}
        raw["chairman"].update(scene="f3-team-d", floor=3, position={"x":0,"y":2,"z":0})
        self.path.write_text(json.dumps(raw), encoding="utf-8")
        updated = Company(self.path, self.company.theme_dir)
        self.assertEqual(updated.state["chairman"]["scene"], "team-office-d")
        self.assertEqual(updated.state["chairman"]["floor"], 2)
        self.assertEqual(updated.state["layout"]["desk-1"], {"x":11,"y":17})
        self.assertEqual(updated.state["employees"], raw["employees"])
        self.assertEqual(updated.state["layout_version"], 3)

    def test_layout_overlap_is_local_to_each_team_office(self):
        layout = copy.deepcopy(self.company.state["layout"])
        self.assertEqual(layout["desk-1"], layout["desk-8"])
        self.apply("scene", {"layout":layout, "layout_version":3})
        layout["desk-2"] = layout["desk-1"]
        with self.assertRaises(ValueError):
            self.apply("scene", {"layout":layout, "layout_version":3})

    def test_employee_robot_id_and_old_record_migration(self):
        person = copy.deepcopy(self.company.state['employees'][0])
        person['bot_id'] = 'platform-a'
        person['provider_id'] = 'model-a'
        self.company.employee({**person, 'seat_id':'desk-1'})
        self.assertEqual(self.company.person('employee-1')['bot_id'], 'platform-a')
        self.assertEqual(self.company.person('employee-1')['agent_mode'], 'bot')
        raw = copy.deepcopy(self.company.state)
        for employee in raw['employees']:
            employee.pop('agent_mode', None)
        self.path.write_text(json.dumps(raw), encoding='utf-8')
        recovered = Company(self.path, self.company.theme_dir)
        self.assertEqual(recovered.person('employee-1')['agent_mode'], 'bot')
        self.assertTrue(all(employee['agent_mode'] == ('bot' if employee['id'] == 'employee-1' else 'model') for employee in recovered.state['employees']))
        raw = copy.deepcopy(recovered.state)
        for employee in raw['employees']:
            employee.pop('bot_id', None)
            employee.pop('agent_mode', None)
        self.path.write_text(json.dumps(raw), encoding='utf-8')
        recovered = Company(self.path, self.company.theme_dir)
        self.assertTrue(all(employee['bot_id'] == '' for employee in recovered.state['employees']))
        self.assertTrue(all(employee['agent_mode'] == 'model' for employee in recovered.state['employees']))

    def test_employee_model_mode_does_not_require_robot_identity(self):
        person = copy.deepcopy(self.company.state['employees'][0])
        person.update(provider_id='model-a', bot_id='', agent_mode='model')
        self.company.employee(person)
        saved = self.company.person('employee-1')
        self.assertEqual(saved['provider_id'], 'model-a')
        self.assertEqual(saved['bot_id'], '')
        self.assertEqual(saved['agent_mode'], 'model')

    def test_bulk_provider_assignment_preserves_employee_identity(self):
        identities = {person['id']: person['bot_id'] for person in self.company.state['employees']}
        self.apply('bulk_employee_provider', {'provider_id': 'shared-model'})
        self.assertTrue(all(person['provider_id'] == 'shared-model' for person in self.company.state['employees']))
        self.assertEqual(identities, {person['id']: person['bot_id'] for person in self.company.state['employees']})
        self.apply('bulk_employee_provider', {'provider_id': ''})
        self.assertTrue(all(person['provider_id'] == '' for person in self.company.state['employees']))

    def test_budget_reservation_and_restart(self):
        self.apply('settings',{'policy':{'daily_limit':1}})
        job=self.task(); self.company.reserve(job,self.company.person('employee-1'))
        self.assertEqual(self.company.usage_today()['calls'],1)
        self.assertTrue(self.company.gate(job))
        recovered=Company(self.path,self.company.theme_dir)
        self.assertEqual(recovered.state['tasks'][0]['status'],'interrupted')
        self.assertEqual(recovered.usage_today()['calls'],1)
        self.assertEqual(recovered.state['tasks'][0]['attempts'],1)

    def test_overnight_weekday(self):
        self.company.state['mode']='auto'
        self.company.configure({'start':'22:00','end':'06:00','weekdays':[0],'timezone':'Asia/Shanghai'})
        self.assertEqual(self.company.phase(datetime(2026,12,14,17,tzinfo=timezone.utc)),'open')
        self.assertEqual(self.company.phase(datetime(2026,12,15,17,tzinfo=timezone.utc)),'closed')

    def test_exhausted_task_rejects_handover_and_rework_without_mutation(self):
        job = self.task()
        job.update(status="failed", attempts=20)
        for op, data in [("retry", {}), ("handover", {"employee_id":"employee-2"})]:
            before = copy.deepcopy(self.company.state)
            with self.assertRaisesRegex(ValueError, "20 次步骤尝试上限"):
                self.apply("job", {"id":job["id"],"op":op,**data})
            self.assertEqual(self.company.state, before)
        self.company.state["tasks"][0].update(status="review", output="已有成果")
        before = copy.deepcopy(self.company.state)
        with self.assertRaisesRegex(ValueError, "20 次步骤尝试上限"):
            self.apply("job", {"id":job["id"],"op":"rework","feedback":"请修改"})
        self.assertEqual(self.company.state, before)
        self.apply("job", {"id":job["id"],"op":"accept"})
        self.assertEqual(self.company.state["tasks"][0]["status"], "done")

    def test_plan_dispatch_is_once(self):
        job=self.task(); job.update(kind='plan',status='plan_review',plan=[{'title':'子任务','employee_id':'employee-2'}])
        self.apply('job',{'id':job['id'],'op':'dispatch'})
        self.assertEqual(len(self.company.state['tasks']),2)
        with self.assertRaises(ValueError): self.apply('job',{'id':job['id'],'op':'dispatch'})

    def test_life_events_never_reserve_model_budget(self):
        self.apply('event')
        self.assertEqual(self.company.usage_today()['calls'],0)
        with self.assertRaises(ValueError): self.apply('event')
        self.company.state['next_event']=0
        self.company.state['random_events']=False
        self.assertFalse(self.company.life_event())

    def test_all_themes_and_alpha_colors(self):
        themes=load_themes(self.company.theme_dir)
        self.assertEqual(len(themes),4)
        self.assertTrue(all('shadow' in t['palette'] for t in themes))

    def test_corrupt_file_is_preserved(self):
        self.path.write_text('invalid',encoding='utf-8')
        recovered=Company(self.path,self.company.theme_dir)
        self.assertTrue(recovered.load_warning)
        self.assertTrue(list(self.path.parent.glob('company_state.invalid-*.json')))


def load_plugin():
    for name in ('astrbot','astrbot.api','astrbot.api.event','astrbot.api.star','astrbot.api.web','astrbot.core','astrbot.core.utils','astrbot.core.utils.astrbot_path'):
        sys.modules[name]=types.ModuleType(name)
    sys.modules['astrbot.api'].logger=logging.getLogger('test')
    sys.modules['astrbot.api.event'].AstrMessageEvent=object
    sys.modules['astrbot.api.event'].filter=types.SimpleNamespace(command=lambda *_:lambda fn:fn)
    class Star:
        def __init__(self, context): self.context=context
    sys.modules['astrbot.api.star'].Star=Star
    sys.modules['astrbot.api.star'].Context=object
    sys.modules['astrbot.api.star'].register=lambda *_:lambda cls:cls
    sys.modules['astrbot.api.web'].request=object()
    sys.modules['astrbot.api.web'].json_response=lambda value,**_:value
    sys.modules['astrbot.core.utils.astrbot_path'].get_astrbot_data_path=lambda:'.'
    return importlib.import_module('astrbot_plugin_company_simulator.main').CompanySimulatorPlugin


class Provider:
    def __init__(self, answer='可验收的成果'): self.calls=[]; self.answer=answer; self.wait=None
    async def text_chat(self, **kwargs):
        self.calls.append(kwargs)
        if self.wait: await self.wait.wait()
        return types.SimpleNamespace(completion_text=self.answer)


class WorkerTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.temp=tempfile.TemporaryDirectory(); self.addCleanup(self.temp.cleanup)
        self.provider=Provider()
        self.plugin=load_plugin()(types.SimpleNamespace(get_provider_by_id=lambda _:self.provider))
        self.plugin.company=Company(Path(self.temp.name)/'state.json',ROOT/'views/office/themes')
        self.c=self.plugin.company; self.c.state['mode']='open'
        for p in self.c.state['employees']: p['provider_id']='test'

    def task(self,kind='task'):
        return self.c.new_task({'title':'目标','employee_id':'employee-1','kind':kind})

    async def test_task_review_and_output_limit(self):
        job=self.task(); await self.plugin.execute(job['id'])
        self.assertEqual(job['status'],'review'); self.assertEqual(len(self.provider.calls),1)
        self.assertEqual(self.provider.calls[0]['max_tokens'],800)

    async def test_reservation_write_failure_never_calls_provider_or_charges_quota(self):
        job = self.task()
        before = copy.deepcopy(self.c.state)
        disk_before = self.c.path.read_bytes()
        with patch.object(self.c, "persist", side_effect=OSError("disk unavailable")):
            await self.plugin.execute(job["id"])
        self.assertEqual(self.provider.calls, [])
        self.assertEqual(self.c.state, before)
        self.assertEqual(self.c.path.read_bytes(), disk_before)
        await self.plugin.execute(job["id"])
        saved = json.loads(self.c.path.read_text(encoding="utf-8"))
        self.assertEqual(len(self.provider.calls), 1)
        self.assertEqual(saved["tasks"][0]["attempts"], 1)
        self.assertEqual(self.c.usage_today()["calls"], 1)
        self.assertEqual(saved["revision"], before["revision"] + 2)  # one reservation and one completion

    async def test_legacy_queued_exhausted_task_reports_cap_before_provider_lookup(self):
        job = self.task()
        job.update(attempts=20)
        with patch.object(self.plugin.context, "get_provider_by_id") as lookup:
            await self.plugin.execute(job["id"])
            lookup.assert_not_called()
        self.assertEqual(job["status"], "failed")
        self.assertIn("20 次步骤尝试上限", job["reason"])
        self.assertEqual(self.c.usage_today()["calls"], 0)

    async def test_scheduler_and_view_prioritize_exhausted_attempts_over_quota(self):
        job = self.task()
        job.update(attempts=20)
        self.c.state["policy"]["daily_limit"] = 0
        queued = self.c.view()["tasks"][0]
        self.assertIn("步骤尝试上限", queued["reason"])
        self.assertNotIn("每日调用额度", queued["reason"])
        # Run exactly one scheduler tick, then allow the scheduled worker to finish.
        async def stop_after_tick(_):
            self.plugin.stopping = True
        with patch("astrbot_plugin_company_simulator.main.asyncio.sleep", new=stop_after_tick):
            await self.plugin.scheduler()
        self.assertIn(job["id"], self.plugin.workers)
        await self.plugin.workers[job["id"]]
        snapshot = self.c.view()["tasks"][0]
        self.assertEqual(snapshot["status"], "failed")
        self.assertEqual(snapshot["reason"], queued["reason"])
        self.assertEqual(self.provider.calls, [])
        self.assertEqual(self.c.usage_today()["calls"], 0)

    async def test_no_calls_outside_schedule_or_when_paused(self):
        job=self.task(); self.c.state['mode']='closed'; await self.plugin.execute(job['id'])
        self.c.state['mode']='open'; self.c.state['paused']=True; await self.plugin.execute(job['id'])
        self.assertEqual(self.provider.calls,[])

    async def test_meeting_has_pro_con_judge_and_resume(self):
        self.c._apply('meeting',{'title':'议题','rounds':1,'roles':{'pro':'employee-1','con':'employee-2','judge':'employee-3'}})
        job=self.c.state['meetings'][0]
        for _ in range(3): await self.plugin.execute(job['id'])
        self.assertEqual([t['role'] for t in job['transcript']],['pro','con','judge'])
        self.assertEqual(job['status'],'review'); self.assertEqual(self.c.usage_today()['calls'],3)
        await self.plugin.execute(job['id']); self.assertEqual(len(self.provider.calls),3)

    async def test_employee_daily_quota_queues_and_resumes_next_day(self):
        self.c.state["policy"]["employee_limit"] = 1
        day = datetime(2026, 12, 18, 5, tzinfo=timezone.utc)
        next_day = datetime(2026, 12, 19, 5, tzinfo=timezone.utc)
        completed, waiting = self.task(), self.task()
        with patch("astrbot_plugin_company_simulator.core.now", return_value=day):
            await self.plugin.execute(completed["id"])
            await self.plugin.execute(waiting["id"])
            self.assertEqual(waiting["status"], "queued")
            self.assertEqual(waiting["attempts"], 0)
            snapshot = next(task for task in self.c.view()["tasks"] if task["id"] == waiting["id"])
            self.assertIn("员工每日调用额度", snapshot["reason"])
            self.assertEqual(self.c.usage_today()["calls"], 1)
        with patch("astrbot_plugin_company_simulator.core.now", return_value=next_day):
            await self.plugin.execute(waiting["id"])
            self.assertEqual(waiting["status"], "review")
        self.assertEqual(len(self.provider.calls), 2)

    async def test_meeting_gate_checks_only_next_speaker(self):
        self.c.state["policy"]["employee_limit"] = 1
        completed = self.task()
        await self.plugin.execute(completed["id"])
        self.c._apply("meeting", {"title":"议题", "rounds":1,
            "roles":{"pro":"employee-2", "con":"employee-1", "judge":"employee-3"}})
        meeting = self.c.state["meetings"][0]
        await self.plugin.execute(meeting["id"])
        await self.plugin.execute(meeting["id"])
        self.assertEqual([entry["role"] for entry in meeting["transcript"]], ["pro"])
        self.assertEqual(meeting["status"], "queued")
        self.assertEqual(meeting["attempts"], 1)
        self.assertIn("员工每日调用额度", self.c.view()["meetings"][0]["reason"])
        self.c.state["policy"]["employee_limit"] = 2
        await self.plugin.execute(meeting["id"])
        await self.plugin.execute(meeting["id"])
        self.assertEqual([entry["role"] for entry in meeting["transcript"]], ["pro","con","judge"])
        self.assertEqual(meeting["status"], "review")

    async def test_legacy_employee_quota_blocked_jobs_restore_as_queued(self):
        waiting, missing = self.task(), self.task()
        waiting.update(status="blocked", reason="该员工每日调用额度已用尽")
        missing.update(status="blocked", reason="缺少 Provider")
        self.c.persist()
        restored = Company(self.c.path, self.c.theme_dir)
        jobs = {job["id"]:job for job in restored.jobs()}
        self.assertEqual(jobs[waiting["id"]]["status"], "queued")
        self.assertEqual(jobs[missing["id"]]["status"], "blocked")

    async def test_plan_waits_for_boss(self):
        self.provider.answer=json.dumps({'tasks':[{'title':'写文案','employee_id':'employee-2'}]})
        job=self.task('plan'); await self.plugin.execute(job['id'])
        self.assertEqual(job['status'],'plan_review'); self.assertEqual(len(self.c.state['tasks']),1)

    async def test_concurrent_jobs_respect_hard_budget(self):
        self.c.state['policy']['daily_limit']=1
        a=self.task(); b=self.c.new_task({'title':'另一个','employee_id':'employee-2'})
        await asyncio.gather(self.plugin.execute(a['id']),self.plugin.execute(b['id']))
        self.assertEqual(len(self.provider.calls),1)

    async def test_cancel_does_not_publish_result(self):
        self.provider.wait=asyncio.Event(); job=self.task(); worker=asyncio.create_task(self.plugin.execute(job['id']))
        while not self.provider.calls: await asyncio.sleep(0)
        job['status']='cancelled'; self.provider.wait.set(); await worker
        self.assertEqual(job['output'],''); self.assertEqual(job['status'],'cancelled')

    async def test_missing_provider_blocks_without_charge(self):
        self.c.state['employees'][0]['provider_id']=''
        job=self.task(); await self.plugin.execute(job['id'])
        self.assertEqual(job['status'],'blocked'); self.assertEqual(self.c.usage_today()['calls'],0)

    async def test_provider_only_employee_runs_without_robot_id(self):
        person = self.c.state['employees'][0]
        person.update(provider_id='test', bot_id='', agent_mode='model')
        job = self.task()
        await self.plugin.execute(job['id'])
        self.assertEqual(job['status'], 'review')
        self.assertEqual(len(self.provider.calls), 1)

    async def test_platform_bot_options_use_instance_ids(self):
        class Instance:
            config = {'id':'bot-instance-1','platform':'OneBot V11','name':'客服机器人'}
            def meta(self): return types.SimpleNamespace(id='aiocqhttp', name='OneBot V11')
        manager = types.SimpleNamespace(get_insts=lambda:[Instance()])
        self.plugin.context.platform_manager = manager
        self.assertEqual(self.plugin.bot_options(), [{'id':'bot-instance-1','name':'客服机器人'}])

if __name__ == '__main__': unittest.main()
