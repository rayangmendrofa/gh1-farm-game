"""Browser demo glue (runs in Pyodide in a web worker): the real PLC program (plc/greenhouse.st in the
ST interpreter) wired to the plant model through the test bench, plus the crop game layer.

The worker calls ``Demo.run(n)`` to advance n PLC scans (50 ms each), ``Demo.state()`` for a JSON
snapshot, and ``Demo.command(json)`` for visitor actions.
"""
from __future__ import annotations

import json
import random

from . import diagnose as dg
from . import tags
from .bench import ST_FILE, Bench
from .crops import CROPS, Bed, house_recipe
from .faults import FAULT_INFO
from .i18n import tr
from .plant import FIELD_CHECKS
from .stvm import STMachine
from .weather import SCENARIOS

# faults offered on the page: the ones a visitor can see the effect of within a few minutes
WEB_FAULTS = ("p201_trip", "z3_clogged", "z4_leak", "burst_pipe", "blocked_line", "stock_a_empty", "acid_empty",
              "ph_b_drift", "vent_stuck", "f602_trip", "pad_sump_low", "st101_break", "tt501_break",
              "rain_wire_break", "ec_reads_high", "tt501_reads_low", "ft201_reads_high", "z2_partly_clogged",
              "stock_a_weak", "xv301_passing")
DEFAULT_BEDS = (("tomato", 0), ("cucumber", 0), ("lettuce", 0), ("chili", 0))
TICKS_PER_MIN = 1200          # 50 ms scans
HAND_WATER_L = 40.0           # one watering can over a bed takes this much off its water deficit
TREND_ROWS, TREND_COLS = 30, 12   # 30 sim minutes of flow, press, level, EC, pH, dose A/B/acid, air, vent, drain, clock
ZONE_VALVES = ("xv401", "xv402", "xv403", "xv404")


class Demo:
    def __init__(self, clock="07:00", scenario="clear", seed=None, beds=DEFAULT_BEDS):
        self.b = Bench(vm=STMachine(ST_FILE.read_text(encoding="utf-8"), strict=False), clock=clock,
                       scenario=scenario)
        self.beds = [Bed() for _ in range(4)]
        for bed, (crop, var) in zip(self.beds, beds):
            bed.plant(crop, var)
        self.harvested_kg, self.harvests, self.lost = 0.0, 0, 0
        self.ticks = 0
        self.rng = random.Random(seed)
        self.challenge, self.result = None, None
        self.park = {}                  # set point -> value held while its hardware is not installed
        self.light_floor = 0.0          # grow lamps: light the crops get even in the dark
        self.in_season: set = set()     # crops that grow faster this season (the progress layer sets it)
        self.growth = 1.0               # a festival can speed up every crop
        # troubleshooting: a 30-minute trend (one row a sim minute, fixed size), the usual A/B/acid dosing (frozen
        # while a problem runs, so "usual" means before it), the last shot of every bed, and a test run in MAN
        self.trend = [[0.0] * TREND_COLS for _ in range(TREND_ROWS)]
        self.trend_i = self.trend_n = 0
        self.usual = [0.0, 0.0, 0.0, 0]
        self.shot = [[0, 0.0, 0.0, 0.0, 0.0] for _ in range(4)]      # samples, true L/h, FT-201 L/h, pump L/h, return L/h
        self.test = None
        self._steady = 0
        self._calm, self._q_last, self._p_last = 0, 0.0, 0.0   # seconds the pump flow and pressure held still
        self.apply_recipe()
        self.b.run(2.0)                 # analog filters settle, then clear the power-up alarms
        self.b.hmi("reset")
        self.b.run(0.5)

    # ------------------------------------------------------------------ simulation
    def run(self, n: int):
        b, p = self.b, self.b.plant
        for _ in range(n):
            b.tick()
            self.ticks += 1
            if self.test is not None:
                self._test_tick()
            if self.ticks % 20 == 0:                 # once per simulated second
                for i, bed in enumerate(self.beds):
                    if p.q_zone[i] > 0.05:
                        bed.last_ec, bed.last_ph = p.ec_true, p.ph_true
                q, pr = p.q_pump, p.press
                calm = abs(q - self._q_last) < 0.02 * max(q, 0.1) and abs(pr - self._p_last) < 0.05
                self._calm = self._calm + 1 if calm else 0
                self._q_last, self._p_last = q, pr
                if p.running["p201"] and p.pump_spin > 0.95:
                    self._shot_sample(p)
                else:
                    self._steady = 0
            if self.ticks % TICKS_PER_MIN == 0:
                self._trend_sample(p)
                rad_in = p.wx.rad * p.cfg.transmissivity * (1 - p.cfg.net_shading * p.net_pos / 100.0)
                for i, bed in enumerate(self.beds):
                    alive = bed.health > 0
                    g = self.growth * (1.2 if bed.crop in self.in_season else 1.0)
                    bed.step_minute(p.t_in, rad_in, p.deficit[i], light_floor=self.light_floor, growth=g)
                    if alive and bed.crop and bed.health <= 0:
                        self.lost += 1
                        self.apply_recipe()

    # ------------------------------------------------------------------ troubleshooting records (no allocation per tick)
    def _ft_lph(self):
        ma = self.b.vm["%IW101"] * 20.0 / 65535.0
        return 0.0 if ma < 3.6 else (ma - 4.0) / 16.0 * 6000.0

    def _shot_sample(self, p):
        """One bed open alone, the return shut and the flowmeter settled for 4 s: a clean sample of that shot."""
        v = p.valve
        open_z = [z for z in range(4) if v[ZONE_VALVES[z]] > 0.05]
        if len(open_z) != 1 or v[ZONE_VALVES[open_z[0]]] < 0.99 or v["xv301"] > 0.02:
            self._steady = 0
            return
        self._steady += 1
        if self._steady >= 4:
            z = open_z[0]
            r = self.shot[z]
            k = 1.0 if r[0] == 0 else 0.2
            r[0] += 1
            r[1] += (p.q_zone[z] * 1000.0 - r[1]) * k
            r[2] += (self._ft_lph() - r[2]) * k
            r[3] += (p.q_pump * 1000.0 - r[3]) * k
            r[4] += (p.q_ret * 1000.0 - r[4]) * k

    def _trend_sample(self, p):
        vm, row = self.b.vm, self.trend[self.trend_i]
        row[0] = self._ft_lph()
        row[1] = p.pt.y
        row[2] = p.level_pct
        row[3] = p.ec_true
        row[4] = p.ph_true
        row[5] = p.refs[0] * 100.0 / 65535.0
        row[6] = p.refs[1] * 100.0 / 65535.0
        row[7] = p.refs[2] * 100.0 / 65535.0
        row[8] = p.t_in
        row[9] = p.vent_pos
        row[10] = p.drain_lph
        row[11] = vm["%IW115"]
        self.trend_i = (self.trend_i + 1) % TREND_ROWS
        self.trend_n = min(TREND_ROWS, self.trend_n + 1)
        if not self.challenge and row[0] > 500 and p.running["p311"] and row[5] > 0.5:
            u = self.usual
            u[3] += 1
            k = max(1.0 / 1440.0, 1.0 / u[3])
            for i in range(3):
                u[i] += (row[5 + i] - u[i]) * k

    def trend_col(self, col):
        return [self.trend[(self.trend_i - 1 - i) % TREND_ROWS][col] for i in range(self.trend_n)]

    def trend_avg(self, col, dosing=False):
        rows = [self.trend[(self.trend_i - 1 - i) % TREND_ROWS] for i in range(self.trend_n)]
        if dosing:
            rows = [r for r in rows if r[0] > 500 and r[5] > 0.5]
        return sum(r[col] for r in rows) / len(rows) if rows else None

    def _test_tick(self):
        t, b, p = self.test, self.b, self.b.plant
        if t["phase"] == 0:                       # the PLC took the MAN command last scan: now switch the outputs
            t["phase"] = 1
            side, irr, dose, clim, vent = dg.TESTS[t["asm"]]
            if side == "irr":
                if not b.vm["irr_manual"]:
                    t["refused"] = True
                    t["until"] = self.ticks
                else:
                    a, bb, ac = dose or (0.0, 0.0, 0.0)
                    b.manual_irr(*irr, dose_a=a, dose_b=bb, dose_acid=ac)
            else:
                devs = [("NET_DEPLOY" if p.net_pos < 50 else "NET_RETRACT") if d == "NET" else d for d in clim]
                target = (0.0 if p.vent_pos > 50 else 100.0) if vent == "flip" else (vent or 0.0)
                b.manual_clim(*devs, vent=target)
        if self.ticks % 20 == 0:
            t["estop"] = t["estop"] or p.estop
            for k, on in p.running.items():
                if on:
                    t["ran"][k] = True
            for k in ("p311", "p312", "p313"):    # did the PLC call the dosing pumps at all (or hold them on an interlock)?
                if p.coils[dg.COIL[k]] and not p.estop:
                    t["called"][k] = True
            if p.running["p201"] and p.pump_spin > 0.9:
                t["flow"] = max(t["flow"], p.q_pump * 1000.0)
                t["press"] = max(t["press"], p.press)
                t["pmin"] = min(t["pmin"], p.press)
                if p.valve["xv301"] < 0.05:
                    t["qret"] = max(t["qret"], p.q_ret * 1000.0)
                z = t.get("zone")
                if z is not None and p.valve[ZONE_VALVES[z]] > 0.95:
                    t["zn"] += 1
                    t["zq"] += (p.q_zone[z] * 1000.0 - t["zq"]) / t["zn"]
        if self.ticks >= t["until"]:
            side = dg.TESTS[t["asm"]][0]
            if side == "irr":
                b.manual_irr()
                if not t["prev"]:
                    b.hmi("irr_auto")
            else:
                b.manual_clim()
                if not t["prev"]:
                    b.hmi("clim_auto")
            self.test = None
            if t.get("refused"):
                clue = dg._r(f"dg.{t['asm']}.test.busy", tr("The PLC refused MAN: a shot is running. Try again when it ends."),
                             dg.OK, True)
            else:
                clue = dg.test_clue(self, t)
            if self.challenge:
                self._add_clue(t["asm"], "test", clue)

    def _add_clue(self, asm, how, r):
        ch = self.challenge
        clue = {"id": f"{asm}.{how}", "asm": asm, "how": how, **r,
                "t": (self.ticks - ch["start"]) // TICKS_PER_MIN}
        ch["clues"] = [c for c in ch["clues"] if c["id"] != clue["id"]][-(dg.MAX_CLUES - 1):] + [clue]
        return clue

    def apply_recipe(self):
        sp = house_recipe(self.beds) or {"SP_ZONE_EN": 0}
        sp.update(self.park)
        for name, v in sp.items():
            self.b.setpoint(name, v)

    # ------------------------------------------------------------------ visitor actions
    def command(self, msg: str) -> str:
        m = json.loads(msg)
        try:
            out = self._command(m) or {}
            return json.dumps({"ok": True, **out})
        except (KeyError, ValueError, TypeError) as e:
            return json.dumps({"ok": False, "error": str(e)})

    def _command(self, m):
        c, b = m["cmd"], self.b
        if c == "plant":
            self.beds[int(m["zone"])].plant(m["crop"], int(m.get("variant", 0)))
            self.apply_recipe()
        elif c == "harvest":
            bed = self.beds[int(m["zone"])]
            ripe = bed.stage == "ripe"
            kg = bed.harvest()
            if ripe:
                self.harvested_kg += kg
                self.harvests += 1
            self.apply_recipe()
            return {"kg": round(kg)}
        elif c == "hmi":
            if m["name"] not in tags.CMD_BITS:
                raise ValueError(m["name"])
            b.hmi(m["name"])
        elif c == "setpoint":
            tags.SP[m["name"]]                       # KeyError for an unknown name
            if m["name"] in self.park:
                raise ValueError(tr("that hardware is not installed yet"))
            b.setpoint(m["name"], float(m["value"]))
        elif c == "recipe":
            self.apply_recipe()
        elif c == "manual":
            # the farmer at the cabinet: the PLC only takes these outputs in MAN, and its interlocks still apply
            if not b.status["irr_flags"]["manual"]:
                raise ValueError(tr("switch irrigation to MAN first"))
            devs = list(m["devices"])
            for d in devs:
                tags.MAN_IRR_BITS[d]                 # KeyError for an unknown output
            b.manual_irr(*devs)
        elif c == "water":                           # a watering can, by hand
            z = int(m["zone"])
            if not self.beds[z].crop:
                raise ValueError(tr("nothing growing in that bed"))
            p = b.plant
            p.deficit[z] = max(0.0, p.deficit[z] - HAND_WATER_L)
            return {"deficit": round(p.deficit[z], 1)}
        elif c == "refill":                          # a fresh sack or can into a stock jug
            k, cfg = m["tank"], b.plant.cfg
            full = {"a": cfg.stock_l, "b": cfg.stock_l, "acid": cfg.acid_l}[k]
            if b.plant.stock[k] > 0.9 * full:
                raise ValueError(tr("that jug is still full"))
            b.plant.stock[k] = full
        elif c == "weather":
            # the model's rain and storm come only in the afternoon; a visitor gets them now
            look = m["scenario"]
            if look not in SCENARIOS:
                raise ValueError(look)
            b.plant.weather.scenario = look if look in ("clear", "cloudy") else "cloudy"
            b.weather(rain=True if look in ("rain", "storm") else None, wind=18.0 if look == "storm" else None)
        elif c == "skip_night":
            self.skip_night()
        elif c == "fault":
            if self.challenge:
                raise ValueError(tr("faults are locked during the challenge"))
            if m["name"] not in WEB_FAULTS:
                raise ValueError(m["name"])
            b.fault(m["name"], bool(m["on"]))
        elif c == "clear_faults":
            if not self.challenge:
                b.plant.faults.clear()
        elif c == "challenge":
            # a visitor's challenge is always random; a forced fault comes only from the progress layer
            return self._challenge(m["action"], None if m["action"] == "start" else m.get("fault"), m)
        else:
            raise ValueError(tr("unknown command {cmd}", cmd=repr(c)))

    def skip_night(self):
        """Jump to 05:50 the next morning, through midnight so the PLC's daily counters roll over."""
        p = self.b.plant
        if p.clock_min >= 5 * 60 + 50:
            p.set_clock("23:59")
            self.run(2 * TICKS_PER_MIN)           # past midnight: daily rollover in the PLC
        p.set_clock("05:50")
        self.run(2)                               # the PLC publishes the clock it read last scan

    def installed(self, asm):
        return dg.installed(asm, self.park)

    def _challenge(self, action, fault, m=None):
        b, ch, m = self.b, self.challenge, m or {}
        if action == "start":
            if fault is not None and fault not in WEB_FAULTS:
                raise ValueError(fault)
            b.plant.faults.clear()
            self._stop_test()
            self.challenge = {"fault": fault or self.rng.choice(WEB_FAULTS), "start": self.ticks, "hints": 0,
                              "clues": [], "attempts": 0, "lend": False}
            for r in self.shot:                          # bucket tests and trends count from now on
                r[0] = 0
            b.fault(self.challenge["fault"])
            self.result = None
        elif action == "inspect" and ch:
            asm, how = m["asm"], m["how"]
            if asm not in dg.ASSEMBLIES or how not in dg.ASSEMBLIES[asm][3]:
                raise ValueError(tr("can't do that on {asm}", asm=asm))
            if not self.installed(asm):
                raise ValueError(tr("{part} is not installed", part=dg.ASSEMBLIES[asm][0]))
            if how == "test":
                return self._start_test(asm)
            clue = self._add_clue(asm, how, dg.reading(self, asm, how, bool(m.get("ladder", True))))
            return {"clue": clue, "n": dg.counted(ch["clues"])}
        elif action == "test" and ch:
            return self._start_test(m["asm"])
        elif action == "hint" and ch:
            if ch["hints"] >= 3:
                raise ValueError(tr("Kak Yuni has told you all she can: call the technician"))
            ch["hints"] += 1
            h = dg.hint(ch["fault"], ch["hints"], ch["clues"])
            if h.get("lend"):
                ch["lend"] = True
            return {"hint": h}
        elif action in ("answer", "quit") and ch:
            f = ch["fault"]
            guess, asm, label = fault, None, None
            if action == "answer" and m.get("asm") is not None:
                asm, mode = m["asm"], m.get("mode")
                modes = dict(dg.MODES.get(asm, ()))
                if mode not in modes:
                    raise ValueError(tr("pick what failed"))
                guess, label = dg.MODE_FAULT.get((asm, mode)), modes[mode]
                if guess != f and asm == dg.DIAG[f]["asm"] and not ch["attempts"]:
                    ch["attempts"] = 1                   # the right part, the wrong failure: one more look
                    return {"close": True, "attempts": 1, "asm": asm}
            elif action == "answer" and fault not in FAULT_INFO:
                raise ValueError(fault)
            if action == "answer":
                answered = label or FAULT_INFO[fault]["title"]
            else:
                answered = tr("(gave up)")
            self.challenge_fault = f                     # the progress layer keeps a found fault until repaired
            d = dg.DIAG[f]
            self.result = {"correct": guess == f, "answered": answered, **FAULT_INFO[f],
                           "sim_min": (self.ticks - ch["start"]) // TICKS_PER_MIN, "hints": ch["hints"],
                           "fault": f, "asm": d["asm"], "asm_name": dg.ASSEMBLIES[d["asm"]][0],
                           "mode": dict(dg.MODES[d["asm"]])[d["mode"]], "why": list(d["why"]),
                           "clues": ch["clues"], "attempts": ch["attempts"],
                           "score": dg.score(f, ch["clues"], ch["hints"], ch["attempts"], m.get("evidence") or ())
                           if asm is not None else None}
            b.plant.faults.discard(f)
            self._stop_test()
            self.challenge = None
            return {"result": self.result}
        else:
            raise ValueError(tr("challenge {action} not possible now", action=repr(action)))

    def _start_test(self, asm):
        if asm not in dg.TESTS:
            raise ValueError(tr("that has nothing to test-run"))
        if not self.installed(asm):
            raise ValueError(tr("{part} is not installed", part=dg.ASSEMBLIES[asm][0]))
        if self.test:
            raise ValueError(tr("a test run is going already"))
        b, side = self.b, dg.TESTS[asm][0]
        st = b.status
        if side == "irr" and st["irr_step"] not in (0, 99) and not st["irr_flags"]["manual"]:
            raise ValueError(tr("a shot is running: test it when the shot ends"))
        prev = st["irr_flags"]["manual"] if side == "irr" else st["clim_flags"]["manual"]
        p = b.plant
        self.test = {"asm": asm, "phase": 0, "until": self.ticks + dg.TEST_S * 20 + 1, "prev": prev, "estop": p.estop,
                     "ran": {}, "called": {}, "flow": 0.0, "press": 0.0, "pmin": 99.0, "qret": 0.0, "zq": 0.0, "zn": 0,
                     "zone": int(asm[1]) - 1 if asm in ("z1", "z2", "z3", "z4") else 0 if asm == "main" else None,
                     "v0": p.tank_v, "pos0": p.vent_pos if asm == "vent" else p.net_pos}
        b.hmi("irr_manual" if side == "irr" else "clim_manual")
        return {"testing": asm, "secs": dg.TEST_S}

    def _stop_test(self):
        t = self.test
        if t:
            self.test = None
            if dg.TESTS[t["asm"]][0] == "irr":
                self.b.manual_irr()
                if not t["prev"]:
                    self.b.hmi("irr_auto")
            else:
                self.b.manual_clim()
                if not t["prev"]:
                    self.b.hmi("clim_auto")

    # ------------------------------------------------------------------ snapshot
    def state(self) -> str:
        b, p, vm = self.b, self.b.plant, self.b.vm
        st = b.status
        dv = {d["key"]: d for d in st["devices"]}
        sp = {name: vm[name] / scale for name, _mw, _d, scale, *_ in tags.SETPOINTS}
        ch = self.challenge
        s = {
            "clock": st["clock_text"], "clock_min": p.clock_min, "day": p.day + 1, "sim_s": round(b.t),
            "weather": {"scenario": p.weather.scenario, "look": "storm" if p.wx.rain and p.wx.wind > 12 else
                        "rain" if p.wx.rain else p.weather.scenario, "rad": p.wx.rad, "t_out": p.wx.t_out, "rh_out": p.wx.rh_out,
                        "wind": p.wx.wind, "rain": p.wx.rain},
            "plc": {"step": st["irr_step"], "step_name": st["irr_step_name"], "zone": st["zone"],
                    "zone_vol": st["zone_vol"], "rad_sum": st["rad_sum"], "min_since": st["min_since"],
                    "cycles": st["cycles_day"], "water": st["water_day"], "drain": st["drain_day"],
                    "enabled": st["irr_flags"]["enabled"], "manual": st["irr_flags"]["manual"],
                    "clim": st["clim_state_name"], "clim_flags": {k: v for k, v in st["clim_flags"].items() if v},
                    "ec": st["ec"], "ph": st["ph"], "t_in": st["t_in"], "rh": st["rh_in"], "vpd": st["vpd"],
                    "co2": st["co2"], "vent": st["vent_pos"], "fan_stage": st["fan_stage"], "level": st["level"],
                    "flow": st["flow"], "press": st["press"], "dose": [st["dose_a"], st["dose_b"], st["dose_acid"]],
                    "outputs": st["outputs"],
                    "inputs": st["inputs"],
                    "interlocks": {k: v for k, v in st["interlocks"].items() if v},
                    "running": [k for k, d in dv.items() if d.get("running")],
                    "net": "deployed" if dv["m521"]["at_closed"] else "retracted" if dv["m521"]["at_open"] else "moving",
                    "alarms": [{"tag": a["tag"], "text": a["text"], "cls": a["class"], "active": a["active"]}
                               for a in st["alarm_list"]]},
            "sp": sp,
            "zones": [{"crop": bed.crop, "name": bed.spec["name"] if bed.crop else None,
                       "variant": bed.spec["variants"][bed.variant][0] if bed.crop else None,
                       "maturity": round(bed.maturity, 1), "health": round(bed.health, 1), "stage": bed.stage,
                       "stress": bed.stress, "last_ec": bed.last_ec, "last_ph": bed.last_ph,
                       "watering": p.q_zone[i] > 0.05, "deficit": round(p.deficit[i], 1), "pest": bed.pest}
                      for i, bed in enumerate(self.beds)],
            "score": {"kg": round(self.harvested_kg), "harvests": self.harvests, "lost": self.lost},
            "faults": [] if ch else sorted(p.faults),
            "challenge": self._challenge_state(st),
            "result": self.result,
            "field": self.field(),
        }
        return json.dumps(s, default=str)


    def _challenge_state(self, st):
        ch, t = self.challenge, self.test
        if not ch:
            return {"active": False, "hints": 0, "rung": 0, "sim_min": 0, "clues": [], "n": 0, "options": [],
                    "testing": None, "attempts": 0, "lend": False}
        active = [a["tag"] for a in st["alarm_list"] if a["active"]]
        flagged = [z for z in range(4) if any(st["zone_diag"][f"Z{z + 1}"].values())]
        return {"active": True, "hints": ch["hints"], "rung": ch["hints"],
                "sim_min": (self.ticks - ch["start"]) // TICKS_PER_MIN, "clues": ch["clues"],
                "n": dg.counted(ch["clues"]), "options": dg.options(ch["clues"], active, flagged, self.park),
                "testing": t["asm"] if t else None,
                "test_left": round(max(0, t["until"] - self.ticks) / 20) if t else 0,
                "attempts": ch["attempts"], "lend": ch["lend"]}

    def field(self) -> dict:
        """What you would see walking the site (the physical plant, not the PLC's sensors)."""
        p, f, c = self.b.plant, self.b.plant.faults, self.b.plant.cfg
        run = p.running
        return {
            "pump": run["p201"], "pump_trip": "p201_trip" in f,
            "burst": "burst_pipe" in f, "spray": "burst_pipe" in f and run["p201"],
            "blocked": "blocked_line" in f and run["p201"],
            "passing": "xv301_passing" in f and run["p201"],
            "drip": [round(q * 1000.0) for q in p.q_zone],
            "leak": [i == 3 and "z4_leak" in f for i in range(4)],                  # a broken dripper
            "leaking": [i == 3 and "z4_leak" in f and p.valve["xv404"] > 0.5 for i in range(4)],
            "jugs": [0.0 if "stock_a_empty" in f else p.stock["a"] / c.stock_l, p.stock["b"] / c.stock_l,
                     0.0 if "acid_empty" in f else p.stock["acid"] / c.acid_l],
            "vent": round(p.vent_pos, 1), "vent_stuck": "vent_stuck" in f and p.vent_dir != 0,
            "fans": [run["f601"], run["f602"], run["f603"]], "fan_trip": [False, "f602_trip" in f, False],
            "pad_wet": round(p.pad_wet, 2), "pad_dry": "pad_sump_low" in f,
            "fog": run["p541"], "net": round(p.net_pos, 1),
            "wires": [w for w, flt in (("wind", "st101_break"), ("temp", "tt501_break"), ("rain", "rain_wire_break"))
                      if flt in f],
            # what a multimeter, a sight glass or a hand on the pipe tells you, next to what the PLC reads
            "meter": {"level": round(100.0 * p.tank_v / c.tank_l, 1), "press": round(p.press, 2),
                      "flow": round(p.q_pump * 1000.0), "ec": round(p.ec_true, 2), "ph": round(p.ph_true, 2),
                      "t_in": round(p.t_in, 1)},
            "checks": [bool(p.field_checks() >> i & 1) for i in range(len(FIELD_CHECKS))],
        }


def meta() -> str:
    """Static tables for the page."""
    return json.dumps({
        "crops": {k: {"name": v["name"], "short": v["short"], "colour": v["colour"], "recipe": v["recipe"], "comfort": v["comfort"],
                      "variants": [{"name": n, "days": d, "kg_m2": kg} for n, d, kg, _h in v["variants"]]}
                  for k, v in CROPS.items()},
        "faults": [{"id": f, "title": FAULT_INFO[f]["title"], "level": FAULT_INFO[f]["level"]} for f in WEB_FAULTS],
        "diag": dg.meta(),
        "scenarios": list(SCENARIOS),
        "setpoints": [{"name": n, "unit": u, "lo": lo / s, "hi": hi / s, "scale": s}
                      for n, _mw, _d, s, u, lo, hi in tags.SETPOINTS],
    })
