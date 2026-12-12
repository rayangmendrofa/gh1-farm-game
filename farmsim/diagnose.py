"""Troubleshooting as an investigation: the greenhouse split into assemblies you can inspect on site.

The player picks an assembly and a way to check it (look, listen, feel, multimeter, hand meters, bucket test, test
run, PLC I/O, trend). Every reading is worked out from the live plant and PLC, and its flag (ok / odd / bad) comes
from a physical comparison (meter against PLC, bucket against the zone reference, DO against feedback, a loop
below 3.6 mA), never from "is this the fault": only where the plant model has no physics for a part (a burnt
coil, a sheared coupling, deposits on drippers) does the reading look at the fault flag, the same way
``Plant.field_checks`` does. That keeps a healthy plant free of false clues and makes every fault provable.

Pure data and pure functions: nothing here runs per tick. ``webdemo.Demo`` keeps the trend, the "usual" dosing
and the last shot of every bed, and calls ``reading(demo, asm, how)``.
"""
from __future__ import annotations

from .faults import FAULT_INFO
from .plant import FAULTS

OK, ODD, BAD = "ok", "odd", "bad"
RANK = {OK: 0, ODD: 1, BAD: 2}

# id -> (name on screen, area, upgrade it needs or None, inspect methods)
ASSEMBLIES = {
    "xv201": ("Refill valve XV-201", "water", None, ("look", "listen", "meter", "plc", "test")),
    "t201": ("Tank T-201", "water", None, ("look", "meter", "plc")),
    "p201": ("Pump P-201", "water", None, ("look", "listen", "feel", "meter", "plc", "test")),
    "strainer": ("Strainer", "water", None, ("look", "gauge", "plc")),
    "pt201": ("Pressure PT-201", "water", None, ("look", "meter", "gauge", "plc")),
    "ft201": ("Flowmeter FT-201", "water", None, ("look", "meter", "gauge", "bucket", "plc", "trend")),
    "main": ("Main line", "water", None, ("look", "trend", "test")),
    "xv301": ("Return valve XV-301", "water", None, ("listen", "feel", "gauge", "plc", "test")),
    "z1": ("Bed 1 drippers", "water", None, ("look", "bucket", "trend", "plc", "test")),
    "z2": ("Bed 2 drippers", "water", None, ("look", "bucket", "trend", "plc", "test")),
    "z3": ("Bed 3 drippers", "water", None, ("look", "bucket", "trend", "plc", "test")),
    "z4": ("Bed 4 drippers", "water", None, ("look", "bucket", "trend", "plc", "test")),
    "ft402": ("Drain sensor FT-402", "water", None, ("look", "meter", "plc")),
    "tka": ("Stock tank A", "feed", None, ("look", "gauge", "plc")),
    "tkb": ("Stock tank B", "feed", None, ("look", "gauge", "plc")),
    "tkac": ("Acid tank", "feed", None, ("look", "plc")),
    "dosing": ("Dosing pumps", "feed", None, ("listen", "meter", "plc", "trend", "test")),
    "ait301": ("EC analyser AIT-301", "feed", None, ("look", "meter", "gauge", "plc")),
    "ph": ("pH probes A and B", "feed", None, ("look", "meter", "gauge", "plc")),
    "sbox": ("Sensor box TT/MT-501", "climate", None, ("look", "feel", "meter", "gauge", "plc", "trend")),
    "at502": ("CO2 analyser AT-502", "climate", None, ("look", "meter", "plc")),
    "vent": ("Roof vent M-511", "climate", None, ("look", "listen", "meter", "plc", "test")),
    "net": ("Shade net M-521", "climate", "net", ("look", "listen", "meter", "plc", "test")),
    "fans": ("Exhaust fans", "climate", "cool", ("look", "listen", "meter", "plc", "test")),
    "pad": ("Pad wall, P-531", "climate", "cool", ("look", "meter", "plc", "test")),
    "fog": ("Fog pump P-541", "climate", "fog", ("look", "listen", "meter", "gauge", "plc", "test")),
    "wx": ("Weather mast", "climate", None, ("look", "meter", "plc")),
    "cab": ("PLC cabinet", "signals", None, ("look", "plc", "trend")),
}
METHODS = {"look": "Look", "listen": "Listen", "feel": "Feel", "meter": "Multimeter", "gauge": "Hand meters",
           "bucket": "Bucket test", "test": "Test run", "plc": "PLC I/O", "trend": "Trend"}
TOOL_OF = {"meter": "multimeter", "gauge": "hand_meters"}      # a method that needs a tool you buy
LADDER = ("vent", "net")                                      # a close look at these needs the ladder
# the set point a missing upgrade parks: an assembly is installed when its set point is not parked
PARKS = {"net": "SP_SCREEN_RAD", "cool": "SP_COOL_T", "fog": "SP_VPD_FOG"}

# the second chooser screen: every real failure mode of the assembly plus a decoy or two (they match no fault)
MODES = {
    "xv201": (("loop", "Signal loop open"), ("passing", "Valve passing"), ("noopen", "Valve does not open")),
    "t201": (("lsl", "Low-level switch LSL-201 reads dry"), ("loop", "Signal loop open (LT-201)"), ("leak", "Tank leaking")),
    "p201": (("welded", "Contactor welded"), ("impeller", "Impeller worn"), ("trip", "Motor protection tripped")),
    "strainer": (("valve", "Header valve left closed"), ("clogged", "Strainer clogged")),
    "pt201": (("high", "Reads high (calibration)"), ("loop", "Signal loop open")),
    "ft201": (("high", "Reads high (calibration)"), ("low", "Reads low"), ("loop", "Signal loop open")),
    "main": (("air", "Air lock"), ("burst", "Burst / split pipe")),
    "xv301": (("passing", "Seat passing (leaks when closed)"), ("stuck", "Stuck closed")),
    "z1": (("clog", "Drippers clogged"), ("lateral", "Lateral off / leak")),
    "z2": (("partclog", "Drippers partly clogged"), ("lateral", "Lateral off / leak")),
    "z3": (("clog", "Drippers clogged"), ("lateral", "Lateral off / leak")),
    "z4": (("clog", "Drippers clogged"), ("lateral", "Lateral off / leak")),
    "ft402": (("gutter", "Gutter blocked"), ("loop", "Signal loop open")),
    "tka": (("strong", "Mixed too strong"), ("weak", "Mixed too weak"), ("empty", "Tank empty")),
    "tkb": (("weak", "Mixed too weak"), ("empty", "Tank empty")),
    "tkac": (("weakacid", "Acid too weak"), ("empty", "Tank empty")),
    "dosing": (("p311", "P-311 (A) tripped"), ("p312", "P-312 (B) tripped"), ("p313", "P-313 (acid) tripped"),
               ("prime", "Pump lost prime")),
    "ait301": (("high", "Reads high (calibration drift)"), ("low", "Reads low"), ("loop", "Signal loop open")),
    "ph": (("adrift", "Probe A drifting"), ("aloop", "Probe A loop open"), ("bdrift", "Probe B drifting"),
           ("bloop", "Probe B loop open")),
    "sbox": (("fan", "Aspiration fan stopped"), ("hloop", "Humidity MT-501 loop open"),
             ("tloop", "Temperature TT-501 loop open"), ("tlow", "Temperature reads low (drift)")),
    "at502": (("filter", "Sample filter blocked"), ("loop", "Signal loop open")),
    "vent": (("jam", "Drive jammed"), ("limit", "Limit switch out of place"), ("trip", "Motor protection tripped"),
             ("zloop", "Position transmitter ZT-511 loop open")),
    "net": (("jam", "Net jammed"), ("trip", "Motor protection tripped")),
    "fans": (("belt", "Belt slipping"), ("f601", "F-601 tripped"), ("f602", "F-602 tripped"), ("f603", "F-603 tripped")),
    "pad": (("trip", "Pad pump tripped"), ("scaled", "Pads scaled"), ("sump", "Sump low (float valve / supply)")),
    "fog": (("trip", "Fog pump tripped"), ("inlet", "Inlet starved (filter / supply)"), ("nozzles", "Nozzles blocked")),
    "wx": (("tloop", "Outside temp/RH loop open"), ("rloop", "Radiation RT-101 loop open"),
           ("rain", "Rain contact wire broken"), ("wloop", "Wind ST-101 loop open")),
    "cab": (("estop", "E-stop pressed / safety circuit open"), ("clock", "I/O clock frozen"), ("stop", "PLC in STOP")),
}

MODES = {k: tuple(sorted(v, key=lambda m: m[1])) for k, v in MODES.items()}     # alphabetical: the order never hints


def _d(asm, mode, decisive, support, par, why):
    return {"asm": asm, "mode": mode, "decisive": tuple(decisive), "support": tuple(support), "par": par, "why": why}


# fault -> where it is, how it failed, the check that proves it (any one of them), checks that back it up,
# how many checks a pro needs, and why: (cause, mechanism, symptom)
DIAG = {
    "estop": _d("cab", "estop", [("cab", "plc")], [("cab", "look")], 1,
                ("An E-stop was pressed, or the safety circuit opened", "safety relay -K0 drops out and cuts every output",
                 "A00, every output off, RESET refused")),
    "lsl201_dry": _d("t201", "lsl", [("t201", "plc")], [("t201", "look")], 1,
                     ("Dirty or failed low-level switch", "LSL-201 reports dry with water in the tank",
                      "A02 trip, P-201 blocked by dry-run protection")),
    "refill_fail": _d("xv201", "noopen", [("xv201", "meter")], [("xv201", "look"), ("xv201", "listen")], 1,
                      ("Burnt solenoid coil on XV-201", "the PLC calls the valve but it never opens",
                       "the tank keeps falling, A03 after 10 min")),
    "clock_frozen": _d("cab", "clock", [("cab", "look")], [("cab", "trend")], 1,
                       ("The I/O coupler lost its time source", "the clock the PLC reads stops counting",
                        "A01 after 150 s, watering falls back to daylight")),
    "lt201_break": _d("t201", "loop", [("t201", "meter")], [("t201", "look")], 1,
                      ("Broken cable or wet junction box", "LT-201 sends 0 mA: an open loop (NE 43)",
                       "A20, level frozen on the HMI, refill blocked")),
    "ft201_break": _d("ft201", "loop", [("ft201", "meter")], [("ft201", "look")], 1,
                      ("Broken cable or flowmeter electronics", "FT-201 sends 0 mA, the PLC loses the flow",
                       "A21 trip: no metering, no dosing")),
    "pt201_break": _d("pt201", "loop", [("pt201", "meter")], [("pt201", "look")], 1,
                      ("Broken cable or failed transmitter", "PT-201 sends 0 mA, pressure protection is lost",
                       "A22 trip, the pump is blocked")),
    "ec_break": _d("ait301", "loop", [("ait301", "meter")], [("ait301", "look")], 1,
                   ("Broken cable from the EC analyser", "AIT-301 sends 0 mA though its display works",
                    "A23 trip, A/B dosing blocked")),
    "ph_a_break": _d("ph", "aloop", [("ph", "meter")], [("ph", "look")], 1,
                     ("Chafed cable on probe A", "AIT-302 sends 0 mA, the PLC runs on probe B alone",
                      "A24 warning, irrigation carries on")),
    "ph_b_break": _d("ph", "bloop", [("ph", "meter")], [("ph", "look")], 1,
                     ("Broken cable on probe B", "AIT-303 sends 0 mA, the PLC runs on probe A alone",
                      "A25 warning, irrigation carries on")),
    "ft402_break": _d("ft402", "loop", [("ft402", "meter")], [("ft402", "look")], 1,
                      ("Drain sensor packed with substrate fines", "FT-402 sends 0 mA",
                       "A27 warning, drain % stops updating")),
    "rt101_break": _d("wx", "rloop", [("wx", "meter")], [("wx", "look")], 1,
                      ("Cable to the pyranometer cut", "RT-101 sends 0 mA, the light sum freezes",
                       "A29, watering only on the longest interval")),
    "st101_break": _d("wx", "wloop", [("wx", "meter")], [("wx", "look")], 1,
                      ("Anemometer cable broken", "fail-safe: no wind signal is taken as a storm",
                       "A30, vents shut and net in on a calm day")),
    "tt101_break": _d("wx", "tloop", [("wx", "meter")], [("wx", "look")], 1,
                      ("Shared cable to the outside sensor cut", "TT-101 and MT-101 both send 0 mA",
                       "A31, outside values frozen")),
    "tt501_break": _d("sbox", "tloop", [("sbox", "meter")], [("sbox", "look")], 1,
                      ("Cable along the truss broken", "TT-501 sends 0 mA, the climate runs on a fallback",
                       "A32, temperature fallback, fogging blocked")),
    "mt501_break": _d("sbox", "hloop", [("sbox", "meter")], [("sbox", "look")], 1,
                      ("Humidity sensor aged out", "MT-501 sends 0 mA",
                       "A33, humidity venting and fogging blocked")),
    "at502_break": _d("at502", "loop", [("at502", "meter")], [("at502", "look")], 1,
                      ("Cable to the CO2 analyser broken", "AT-502 sends 0 mA", "A34, CO2 display frozen")),
    "zt511_break": _d("vent", "zloop", [("vent", "meter")], [("vent", "plc")], 1,
                      ("Position transmitter cable broken", "ZT-511 sends 0 mA, the positioner loses feedback",
                       "A35, the vent only drives to its limits")),
    "burst_pipe": _d("main", "burst", [("main", "look")], [("main", "trend")], 1,
                     ("Old PE main split under a pressure surge", "water escapes before it reaches any bed",
                      "A06: pressure low, flow higher than any bed explains")),
    "blocked_line": _d("strainer", "clogged", [("strainer", "look")], [("strainer", "gauge"), ("strainer", "plc")], 1,
                       ("Sand and algae caked on the screen", "the pump pushes against a closed path",
                        "A05: pressure high with almost no flow")),
    "z3_clogged": _d("z3", "clog", [("z3", "bucket"), ("z3", "look")], [("z3", "trend")], 1,
                     ("Calcium phosphate crust in the drippers", "bed 3 drippers pass about half their flow",
                      "A18 flow low on bed 3, long shots")),
    "z4_leak": _d("z4", "lateral", [("z4", "look"), ("z4", "bucket")], [("z4", "trend")], 1,
                  ("A lateral pulled off its connector", "water pours out of the open end",
                   "A17 flow high on bed 4, a puddle, dry plants")),
    "z2_partly_clogged": _d("z2", "partclog", [("z2", "bucket"), ("z2", "trend")], [("z2", "look")], 2,
                            ("Early deposits in the bed 2 drippers", "bed 2 passes about 18 % less than its reference",
                             "no alarm (needs 25 %), slow shots, midday wilt")),
    "xv301_passing": _d("xv301", "passing", [("xv301", "listen"), ("xv301", "gauge"), ("xv301", "test")],
                        [("ft201", "trend"), ("xv301", "feel")], 2,
                        ("Debris on the XV-301 seat", "part of the pump flow goes back to T-201, FT-201 counts it",
                         "every bed reads about 20 % high, shots end early")),
    "ft201_reads_high": _d("ft201", "high", [("ft201", "gauge")], [("ft201", "bucket"), ("xv301", "listen"),
                                                                    ("ft201", "trend")], 2,
                           ("Wrong K-factor after a swap", "FT-201 counts 120 L for every 100 L",
                            "every bed reads +20 %, but the return line is quiet")),
    "p201_trip": _d("p201", "trip", [("p201", "meter")], [("p201", "look"), ("p201", "plc")], 1,
                    ("Mechanical overload on the pump", "motor protection -Q201 opens, the contactor gets no answer",
                     "A04: P-201 called, no running feedback")),
    "stock_a_empty": _d("tka", "empty", [("tka", "look")], [("tka", "plc")], 1,
                        ("Stock A used up", "LSL-311 drops, A and B dosing stop together",
                         "A11, then EC out of band and A10")),
    "stock_b_empty": _d("tkb", "empty", [("tkb", "look")], [("tkb", "plc")], 1,
                        ("Stock B used up", "LSL-312 drops, A and B dosing stop together",
                         "A12, then EC out of band and A10")),
    "acid_empty": _d("tkac", "empty", [("tkac", "look")], [("tkac", "plc")], 1,
                     ("Acid used up", "LSL-313 drops, acid dosing stops", "A13, pH rises out of band, A10")),
    "stock_a_weak": _d("tka", "weak", [("tka", "gauge")], [("dosing", "trend"), ("ait301", "gauge")], 2,
                       ("Tank A mixed with too much water", "the EC loop makes up with extra A and B",
                        "dosing a third above usual, EC still on set point")),
    "ec_reads_high": _d("ait301", "high", [("ait301", "gauge")], [("dosing", "trend")], 2,
                        ("Fouled conductivity cell", "AIT-301 reads 0.4 high, the loop doses less",
                         "EC on set point on the HMI, the crop gets 0.4 less")),
    "ph_b_drift": _d("ph", "bdrift", [("ph", "gauge")], [("ph", "plc")], 1,
                     ("Ageing glass electrode on probe B", "probe B reads about 0.6 pH off",
                      "A09: the probes disagree, the alarm can't say which")),
    "p311_trip": _d("dosing", "p311", [("dosing", "meter")], [("dosing", "plc")], 1,
                    ("Overcurrent in dosing pump A", "MCB -F311 trips, no running feedback", "A14 lock-out")),
    "p312_trip": _d("dosing", "p312", [("dosing", "meter")], [("dosing", "plc")], 1,
                    ("Overcurrent in dosing pump B", "MCB -F312 trips, no running feedback", "A15 lock-out")),
    "p313_trip": _d("dosing", "p313", [("dosing", "meter")], [("dosing", "plc")], 1,
                    ("Corroded connector on the acid pump", "MCB -F313 trips, no running feedback", "A16 lock-out")),
    "vent_stuck": _d("vent", "jam", [("vent", "look")], [("vent", "listen"), ("vent", "meter")], 1,
                     ("Sheared coupling on the rack drive", "the motor turns, the vent does not",
                      "A36 travel fault: no limit switch reached")),
    "m511_overload": _d("vent", "trip", [("vent", "meter")], [("vent", "listen")], 1,
                        ("Stiff drive overloaded the motor", "-Q511 opens, the motor stops",
                         "A38: the vent cannot move")),
    "net_stuck": _d("net", "jam", [("net", "look")], [("net", "listen"), ("net", "meter")], 1,
                    ("Snagged fabric or a broken pull wire", "the motor runs, the net does not travel",
                     "A37 travel fault after 150 s")),
    "m521_overload": _d("net", "trip", [("net", "meter")], [("net", "listen")], 1,
                        ("Overload from a snagged net", "-Q521 opens, the motor stops", "A39: the net cannot move")),
    "f601_trip": _d("fans", "f601", [("fans", "meter")], [("fans", "look")], 1,
                    ("Bearing seizure in F-601", "-Q601 opens, no running feedback", "A40, the next fan takes over")),
    "f602_trip": _d("fans", "f602", [("fans", "meter")], [("fans", "look")], 1,
                    ("Belt jammed in the F-602 pulley", "-Q602 opens, no running feedback", "A41, the next fan takes over")),
    "f603_trip": _d("fans", "f603", [("fans", "meter")], [("fans", "look")], 1,
                    ("Overload on F-603", "-Q603 opens, no running feedback", "A42 lock-out")),
    "p531_trip": _d("pad", "trip", [("pad", "meter")], [("pad", "look")], 1,
                    ("Blocked impeller in the pad pump", "-Q531 opens, the pads get no water",
                     "A43, pad-and-fan only ventilates")),
    "pad_sump_low": _d("pad", "sump", [("pad", "look")], [("pad", "meter")], 1,
                       ("Float valve stuck shut", "the sump empties, dry-run protection holds P-531",
                        "A44, the pads dry out")),
    "p541_trip": _d("fog", "trip", [("fog", "meter")], [("fog", "listen")], 1,
                    ("Worn seals overloaded the fog pump", "-Q541 opens, no running feedback", "A45 lock-out")),
    "fog_inlet_low": _d("fog", "inlet", [("fog", "gauge")], [("fog", "meter"), ("fog", "look")], 2,
                        ("Fine filter clogged", "the pump's own low-inlet switch stops it",
                         "A45 like a trip, but -Q541 is not tripped")),
    "tt501_reads_low": _d("sbox", "tlow", [("sbox", "gauge")], [("sbox", "feel")], 1,
                          ("TT-501 drifted 3 degrees low", "the PLC thinks the house is cooler than it is",
                           "no alarm, pad-and-fan never starts on hot days")),
    "rain_wire_break": _d("wx", "rain", [("wx", "plc")], [("wx", "look")], 2,
                          ("Wire off in the closed-circuit rain contact", "fail-safe: no signal reads as rain",
                           "vents capped at 10 % on a sunny day, no alarm")),
}
assert set(DIAG) == set(FAULTS), set(DIAG) ^ set(FAULTS)
MODE_FAULT = {(v["asm"], v["mode"]): k for k, v in DIAG.items()}
assert len(MODE_FAULT) == len(DIAG), "every (assembly, mode) names one fault"

AREA_HINT = {"water": "Start at the water side: the pump, the pipes and the beds.",
             "feed": "Start at the feed: the stock tanks, the dosing pumps and the analysers.",
             "climate": "Start with the climate gear: the sensors, the vent, the fans and the weather mast.",
             "signals": "Start at the PLC cabinet."}
HOW_HINT = {"look": "Take a close look at", "listen": "Listen at", "feel": "Put a hand on", "meter": "Put the multimeter on",
            "gauge": "Use the hand meters on", "bucket": "Do a bucket test on", "test": "Give a test run to",
            "plc": "Read the PLC I/O for", "trend": "Read the trend for"}

# which assembly an active alarm points at (the HMI points there too); A17/A18 point at the flagged beds
ALARM_ASM = {"A00": "cab", "A01": "cab", "A02": "t201", "A03": "xv201", "A04": "p201", "A05": "strainer", "A06": "main",
             "A07": "ait301", "A08": "ph", "A09": "ph", "A10": "dosing", "A11": "tka", "A12": "tkb", "A13": "tkac",
             "A14": "dosing", "A15": "dosing", "A16": "dosing", "A20": "t201", "A21": "ft201", "A22": "pt201",
             "A23": "ait301", "A24": "ph", "A25": "ph", "A26": "ph", "A27": "ft402", "A28": "ft402", "A29": "wx",
             "A30": "wx", "A31": "wx", "A32": "sbox", "A33": "sbox", "A34": "at502", "A35": "vent", "A36": "vent",
             "A37": "net", "A38": "vent", "A39": "net", "A40": "fans", "A41": "fans", "A42": "fans", "A43": "pad",
             "A44": "pad", "A45": "fog"}

MAX_CLUES = 40
TEST_S = 20                       # a test run: 20 simulated seconds in MAN, then back to AUTO
# AI channels: index, tag, lo, hi, unit, decimals
AI = {"lt201": (0, "LT-201", 0, 100, " %", 0), "ft201": (1, "FT-201", 0, 6000, " L/h", 0),
      "pt201": (2, "PT-201", 0, 6.0, " bar", 2), "ait301": (3, "AIT-301", 0, 5.0, " mS/cm", 2),
      "ait302": (4, "AIT-302 (A)", 0, 14.0, "", 2), "ait303": (5, "AIT-303 (B)", 0, 14.0, "", 2),
      "ft402": (6, "FT-402", 0, 200, " L/h", 0), "rt101": (7, "RT-101", 0, 1500, " W/m²", 0),
      "tt101": (8, "TT-101", 0, 50, " °C", 1), "mt101": (9, "MT-101", 0, 100, " %", 0),
      "st101": (10, "ST-101", 0, 40, " m/s", 1), "tt501": (11, "TT-501", 0, 50, " °C", 1),
      "mt501": (12, "MT-501", 0, 100, " %", 0), "at502": (13, "AT-502", 0, 2000, " ppm", 0),
      "zt511": (14, "ZT-511", 0, 100, " %", 0)}
COIL = {"xv201": 0, "p201": 1, "xv301": 2, "xv401": 3, "xv402": 4, "xv403": 5, "xv404": 6, "p311": 7, "p312": 8,
        "p313": 9, "m511o": 10, "m511c": 11, "m521o": 12, "m521c": 13, "f601": 14, "f602": 15, "f603": 16,
        "p531": 17, "p541": 18}
TRIP = {"p201": "p201_trip", "p311": "p311_trip", "p312": "p312_trip", "p313": "p313_trip", "f601": "f601_trip",
        "f602": "f602_trip", "f603": "f603_trip", "p531": "p531_trip", "p541": "p541_trip"}
AMPS = {"p201": 4.1, "p311": 0.6, "p312": 0.6, "p313": 0.4, "f601": 2.2, "f602": 2.2, "f603": 2.2, "p531": 1.3,
        "p541": 3.4}
STOCK_EC = 2.2                    # diluted test of a correctly mixed stock tank (1:100), mS/cm


def installed(asm: str, park) -> bool:
    need = ASSEMBLIES[asm][2]
    return need is None or PARKS[need] not in park


def _worst(*flags):
    return max(flags, key=RANK.__getitem__)


class _Ctx:
    """Everything one reading needs, read once per inspection."""

    def __init__(self, demo, ladder=True):
        b = demo.b
        self.d, self.p, self.vm, self.f = demo, b.plant, b.vm, b.plant.faults
        self.st = b.status
        self.inp, self.out = self.st["inputs"], self.st["outputs"]
        self.ladder = ladder
        self.active = [a["tag"] for a in self.st["alarm_list"] if a["active"]]

    def coil(self, key):
        return bool(self.p.coils[COIL[key]]) and not self.p.estop

    def ma(self, ch):
        return self.vm[f"%IW{100 + AI[ch][0]}"] * 20.0 / 65535.0

    def loop(self, ch):
        """(flag, text, values) for one 4-20 mA loop measured in series at the -A1 terminal."""
        _i, tag, lo, hi, unit, dec = AI[ch]
        ma = self.ma(ch)
        if ma < 3.6:
            return BAD, f"{tag} {ma:.1f} mA: open loop (a live loop reads 4-20 mA)", {"tag": tag, "ma": round(ma, 1)}
        val = lo + (ma - 4.0) / 16.0 * (hi - lo)
        return OK, f"{tag} {ma:.1f} mA = {val:.{dec}f}{unit}", {"tag": tag, "ma": round(ma, 1), "val": round(val, dec)}

    def eng(self, ch):
        """The PLC's value of a channel, or None when its loop is open."""
        _i, _tag, lo, hi, _u, _d = AI[ch]
        ma = self.ma(ch)
        return None if ma < 3.6 else lo + (ma - 4.0) / 16.0 * (hi - lo)


def _r(key, text, flag=OK, pending=False, **v):
    return {"k": key, "v": v, "text": text, "flag": flag, "pending": pending}


def _loops(c, asm, chans, extra=""):
    parts = [c.loop(ch) for ch in chans]
    flag = _worst(*(p[0] for p in parts))
    txt = "Loop current at -A1: " + "; ".join(p[1] for p in parts) + "." + extra
    return _r(f"dg.{asm}.meter.{'open' if flag == BAD else 'live'}", txt, flag,
              loops=[p[2] for p in parts])


def _motor_meter(c, key, q):
    if TRIP[key] in c.f:
        return BAD, f"{q} tripped: 0 A on L1/L2/L3"
    if c.p.running[key]:
        return OK, f"{q} set, {AMPS[key]} A per phase, balanced"
    if key == "p541" and "fog_inlet_low" in c.f and c.coil("p541"):
        return OK, f"{q} set, not tripped; 0 A: the pump is not running though"
    return OK, f"{q} set, 0 A (not running)"


def _hear(c, key, name):
    coil, run = c.coil(key), c.p.running[key]
    if coil and run:
        return OK, f"{name} hums steadily (the PLC calls it)"
    if coil:
        return BAD, f"{name} is silent although the PLC calls it"
    return OK, f"{name} is quiet: not called"


def _need_shot(asm, what):
    return _r(f"dg.{asm}.{what}.noshot", "No shot through here since the problem began. Start one (Irrigate now) "
              "or give it a test run, then check again.", OK, True)


def _zone(c, z):
    return c.d.shot[z] if c.d.shot[z][0] else None


def _flow_ref(c, z):
    return float(c.vm[f"SP_FLOW_Z{z + 1}"])


def _band(dev, ok_lim, odd_lim):
    a = abs(dev)
    return OK if a < ok_lim else ODD if a <= odd_lim else BAD


# ------------------------------------------------------------------ readings, one function per (assembly, method)
def _xv201_look(c):
    if c.coil("xv201"):
        if c.p.valve["xv201"] > 0.5 and "refill_fail" not in c.f:
            return _r("dg.xv201.look.filling", "Water pours into T-201: the refill valve is open, as the PLC asks.")
        return _r("dg.xv201.look.dry", "The PLC calls the refill valve (DO on) but no water comes in.", BAD)
    return _r("dg.xv201.look.closed", "Refill valve closed, not called. Supply pipe full.")


def _xv201_listen(c):
    if c.coil("xv201"):
        if "refill_fail" in c.f:
            return _r("dg.xv201.listen.none", "No click from the solenoid when it is called.", ODD)
        return _r("dg.xv201.listen.click", "A click, then water rushing into the tank.")
    return _r("dg.xv201.listen.quiet", "Quiet: the valve is not called.")


def _xv201_meter(c):
    if "refill_fail" in c.f:
        return _r("dg.xv201.meter.coil", "24 V reaches the coil when called, but the coil reads open circuit "
                  "(a good one is about 30 Ω).", BAD)
    return _r("dg.xv201.meter.ok", "Coil 31 Ω; 24 V across it when the PLC calls it.")


def _xv201_plc(c):
    return _r("dg.xv201.plc.io", f"DO XV201 {'on' if c.out['XV201'] else 'off'}; level {c.st['level']:.0f} %.")


def _t201_look(c):
    lvl = c.p.level_pct
    plc = c.eng("lt201")
    v = "no reading" if plc is None else f"{plc:.0f} %"
    flag = OK if plc is None or abs(lvl - plc) <= 10 else ODD
    return _r("dg.t201.look.tube", f"Sight tube: {lvl:.0f} %. HMI level: {v}.", flag, tube=round(lvl), hmi=v)


def _t201_plc(c):
    lsl, lvl = c.inp["LSL201_OK"], c.p.level_pct
    if not lsl and lvl > 10:
        return _r("dg.t201.plc.lsl", f"LSL201_OK LED off (= dry) with {lvl:.0f} % in the tank.", BAD)
    return _r("dg.t201.plc.ok", f"LSL201_OK LED {'on' if lsl else 'off'}; LT-201 {c.st['level']:.0f} %.")


def _p201_look(c):
    if c.coil("p201") and not c.p.running["p201"]:
        return _r("dg.p201.look.still", "Contactor pulled in, but the shaft stands still.", BAD)
    if c.p.running["p201"]:
        return _r("dg.p201.look.turning", "Shaft turning, coupling guard warm.")
    return _r("dg.p201.look.idle", "Shaft still: the pump is not called.")


def _p201_listen(c):
    f, t = _hear(c, "p201", "P-201")
    return _r(f"dg.p201.listen.{f}", t + ".", f)


def _p201_feel(c):
    p = c.p
    if p.running["p201"] and p.pump_spin > 0.9 and p.q_pump < 0.1:
        return _r("dg.p201.feel.deadhead", "Motor hot, discharge pipe still: no water is moving.", ODD)
    if p.running["p201"]:
        return _r("dg.p201.feel.flow", "Light vibration, discharge pipe cold and trembling with flow.")
    return _r("dg.p201.feel.cold", "Motor cool and still.")


def _p201_meter(c):
    f, t = _motor_meter(c, "p201", "-Q201")
    return _r(f"dg.p201.meter.{f}", t + ".", f)


def _p201_plc(c):
    dv = next(d for d in c.st["devices"] if d["key"] == "p201")
    if dv["discrepancy"] or "A04" in c.active:
        return _r("dg.p201.plc.disc", "P201 feedback discrepancy: commanded, no running feedback (A04).", BAD)
    return _r("dg.p201.plc.io", f"DO P201 {'on' if c.out['P201'] else 'off'}, DI P201_FB "
              f"{'on' if c.inp['P201_FB'] else 'off'}: they agree.")


def _strainer_look(c):
    if "blocked_line" in c.f:
        return _r("dg.strainer.look.caked", "Screen caked solid with sand and green algae.", BAD)
    return _r("dg.strainer.look.clean", "Screen clean, header valves open.")


def _strainer_gauge(c):
    p = c.p
    if not p.running["p201"]:
        return _r("dg.strainer.gauge.noflow", "No flow: the ΔP gauge reads 0. Run the pump, then check again.", OK, True)
    if "blocked_line" in c.f:
        return _r("dg.strainer.gauge.high", "ΔP across the strainer 1.4 bar (clean: under 0.3).", BAD)
    return _r("dg.strainer.gauge.ok", "ΔP across the strainer 0.1 bar: clean.")


def _strainer_plc(c):
    if "A05" in c.active:
        return _r("dg.strainer.plc.a05", f"A05 active: PT-201 high ({c.st['press']:.1f} bar) with {c.st['flow']:.0f} L/h.", BAD)
    return _r("dg.strainer.plc.ok", f"PT-201 {c.st['press']:.2f} bar, FT-201 {c.st['flow']:.0f} L/h.")


def _pt201_look(c):
    plc = c.eng("pt201")
    v = "no reading" if plc is None else f"{plc:.2f} bar"
    return _r("dg.pt201.look.gauge", f"Local gauge {c.p.press:.2f} bar; HMI {v}.", OK, gauge=round(c.p.press, 2), hmi=v)


def _pt201_gauge(c):
    plc = c.eng("pt201")
    if plc is None:
        return _r("dg.pt201.gauge.none", f"Test gauge {c.p.press:.2f} bar; PT-201 sends nothing to compare.")
    if c.d._calm < 4:                                     # the transmitter lags a moving needle: wait for it to settle
        return _r("dg.pt201.gauge.settle", f"Test gauge {c.p.press:.2f} bar and still moving: check again once the "
                  "pressure has settled.", OK, True)
    d = c.p.press - plc
    return _r("dg.pt201.gauge.cmp", f"Test gauge {c.p.press:.2f} bar, PT-201 {plc:.2f} bar.", _band(d, 0.3, 0.6))


def _ft201_look(c):
    if "ft201_break" in c.f:
        return _r("dg.ft201.look.dark", "The flowmeter's local display is dark.", BAD)
    return _r("dg.ft201.look.lit", f"Local display {c.st['flow']:.0f} L/h, the same as the HMI.")


def _ft201_gauge(c):
    s = [r for r in c.d.shot if r[0]]
    if s:
        true = sum(r[3] for r in s) / len(s)
        plc = sum(r[2] for r in s) / len(s)
    elif c.p.running["p201"] and c.p.pump_spin > 0.95 and c.eng("ft201") is not None:
        if c.d._calm < 4:                                 # FT-201 lags a changing flow: compare only once it holds still
            return _r("dg.ft201.gauge.settle", f"Clamp-on {c.p.q_pump * 1000.0:.0f} L/h and still changing: check again "
                      "once the flow has settled.", OK, True)
        true, plc = c.p.q_pump * 1000.0, c.eng("ft201")
    else:
        return _need_shot("ft201", "gauge")
    if c.eng("ft201") is None:
        return _r("dg.ft201.gauge.none", f"Clamp-on beside FT-201: {true:.0f} L/h; FT-201 sends nothing to compare.")
    dev = (plc - true) / max(true, 1.0)
    return _r("dg.ft201.gauge.cmp", f"Clamp-on flowmeter beside FT-201: {true:.0f} L/h; FT-201 says {plc:.0f} L/h "
              f"({dev * 100:+.0f} %).", _band(dev, 0.08, 0.14), true=round(true), plc=round(plc), dev=round(dev * 100))


def _ft201_bucket(c):
    s = [(z, r) for z, r in enumerate(c.d.shot) if r[0]]
    if not s:
        return _need_shot("ft201", "bucket")
    z, r = s[-1]
    dev = (r[2] - r[1]) / max(r[1], 1.0)
    return _r("dg.ft201.bucket.cmp", f"Bucket and stopwatch on bed {z + 1}: {r[1]:.0f} L/h; FT-201 said {r[2]:.0f} L/h "
              f"meanwhile ({dev * 100:+.0f} %).", OK if abs(dev) < 0.1 else ODD, bed=z + 1, bucket=round(r[1]),
              plc=round(r[2]))


def _shots_vs_ref(c, col):
    devs = [(z, (r[col] - _flow_ref(c, z)) / _flow_ref(c, z)) for z, r in enumerate(c.d.shot) if r[0]]
    return devs


def _ft201_trend(c):
    devs = _shots_vs_ref(c, 2)
    if not devs:
        return _need_shot("ft201", "trend")
    avg = sum(d for _z, d in devs) / len(devs)
    txt = "Last shots, FT-201 against each bed's reference: " + ", ".join(f"bed {z + 1} {d * 100:+.0f} %" for z, d in devs) + "."
    return _r("dg.ft201.trend.beds", txt, _band(avg, 0.1, 0.25), avg=round(avg * 100))


def _loop_plc(c, asm, ch, alarm):
    _i, tag, *_ = AI[ch]
    raw = c.vm[f"%IW{100 + AI[ch][0]}"]
    if alarm in c.active:
        return _r(f"dg.{asm}.plc.alarm", f"{alarm} active: {tag} signal fault (raw {raw}).", BAD)
    v = c.eng(ch)
    return _r(f"dg.{asm}.plc.ai", f"AI {tag} raw {raw} = {'-' if v is None else round(v, AI[ch][5])}{AI[ch][4]}.")


def _main_look(c):
    if "burst_pipe" in c.f:
        if c.p.running["p201"]:
            return _r("dg.main.look.spray", "Water sprays from a split in the main line, the ground around it soaked.", BAD)
        return _r("dg.main.look.damp", "A damp, sunken patch along the buried main.", BAD)
    return _r("dg.main.look.dry", "The ground along the main line is dry.")


def _main_trend(c):
    flow, press = c.d.trend_avg(0), c.d.trend_avg(1)
    if flow is None or not c.p.running["p201"] and flow < 100:
        return _r("dg.main.trend.idle", "No pumping in the last half hour to read.", OK, True)
    ref = max(_flow_ref(c, z) for z in range(4))
    if flow > 1.3 * ref and press < 1.5:
        return _r("dg.main.trend.high", f"Flow {flow:.0f} L/h at only {press:.1f} bar: more than any bed takes.", BAD)
    return _r("dg.main.trend.ok", f"Flow {flow:.0f} L/h at {press:.1f} bar: in line with the beds.")


def _xv301_flow(c):
    p = c.p
    if not (p.running["p201"] and p.pump_spin > 0.9):
        return None
    if p.valve["xv301"] > 0.05:
        return "open"
    return p.q_ret * 1000.0


def _xv301_listen(c):
    q = _xv301_flow(c)
    if q is None:
        return _r("dg.xv301.listen.nopress", "No pressure on the line: start a shot or a test run to listen.", OK, True)
    if q == "open":
        return _r("dg.xv301.listen.open", "Water rushes back to the tank: XV-301 is open on purpose (DO on).")
    if q > 100:
        return _r("dg.xv301.listen.hiss", "A steady hiss through XV-301, though the PLC has it closed.", BAD)
    return _r("dg.xv301.listen.quiet", "XV-301 closed and quiet.")


def _xv301_feel(c):
    q = _xv301_flow(c)
    if q is None:
        return _r("dg.xv301.feel.nopress", "The return pipe is still: no pressure on the line.", OK, True)
    if q == "open":
        return _r("dg.xv301.feel.open", "Return pipe cold and trembling: XV-301 is open on purpose.")
    if q > 100:
        return _r("dg.xv301.feel.flow", "The return pipe is cold and trembles, as if water passes.", ODD)
    return _r("dg.xv301.feel.still", "Return pipe at air temperature, still.")


def _xv301_gauge(c):
    q = _xv301_flow(c)
    if q is None:
        return _r("dg.xv301.gauge.nopress", "Clamp-on on the return: nothing to measure without pressure. Run a shot.", OK, True)
    if q == "open":
        return _r("dg.xv301.gauge.open", f"Clamp-on on the return: {c.p.q_ret * 1000:.0f} L/h, XV-301 open on purpose.")
    return _r("dg.xv301.gauge.cmp", f"Clamp-on on the return line: {q:.0f} L/h with XV-301 closed.",
              BAD if q > 100 else OK, q=round(q))


def _xv301_plc(c):
    return _r("dg.xv301.plc.io", f"DO XV301 {'on' if c.out['XV301'] else 'off'}.")


def _zone_look(z):
    asm = f"z{z + 1}"

    def fn(c):
        f, p = c.f, c.p
        wet = p.q_zone[z] > 0.05
        if z == 3 and "z4_leak" in f:
            return _r("dg.z4.look.lateral", "A lateral has come off its connector: " +
                      ("water gushes out of the open end." if wet else "a puddle and soaked soil around it."), BAD)
        if z == 2 and "z3_clogged" in f:
            return _r("dg.z3.look.crust", "White crust on many drippers; some barely wet.", BAD)
        if z == 1 and "z2_partly_clogged" in f:
            return _r("dg.z2.look.faint", "Faint white deposits on a few drippers; some plants droop at midday.", ODD)
        if wet:
            return _r(f"dg.{asm}.look.even", "Every dripper drips evenly.")
        return _r(f"dg.{asm}.look.dry", "Drippers dry between shots, laterals all connected.")
    return fn


def _zone_bucket(z):
    asm = f"z{z + 1}"

    def fn(c):
        r = _zone(c, z)
        if not r:
            return _need_shot(asm, "bucket")
        ref = _flow_ref(c, z)
        dev = (r[1] - ref) / ref
        return _r(f"dg.{asm}.bucket.cmp", f"Bucket test on bed {z + 1}: {r[1]:.0f} L/h against its reference "
                  f"{ref:.0f} L/h ({dev * 100:+.0f} %).", _band(dev, 0.1, 0.25), bed=z + 1, q=round(r[1]),
                  ref=round(ref), dev=round(dev * 100))
    return fn


def _zone_trend(z):
    asm = f"z{z + 1}"

    def fn(c):
        r = _zone(c, z)
        if not r:
            return _need_shot(asm, "trend")
        ref = _flow_ref(c, z)
        dev = (r[2] - ref) / ref
        return _r(f"dg.{asm}.trend.cmp", f"Trend, last bed {z + 1} shot: FT-201 {r[2]:.0f} L/h against the "
                  f"reference {ref:.0f} L/h ({dev * 100:+.0f} %).", _band(dev, 0.1, 0.25), q=round(r[2]),
                  dev=round(dev * 100))
    return fn


def _zone_plc(z):
    asm = f"z{z + 1}"

    def fn(c):
        zd = c.st["zone_diag"][f"Z{z + 1}"]
        tag = f"XV40{z + 1}"
        if zd["flow_high"] or zd["flow_low"]:
            return _r(f"dg.{asm}.plc.flag", f"Bed {z + 1} flagged flow {'high' if zd['flow_high'] else 'low'} "
                      f"(more than 25 % off its reference).", BAD)
        return _r(f"dg.{asm}.plc.io", f"DO {tag} {'on' if c.out[tag] else 'off'}; no flow flag on bed {z + 1}.")
    return fn


def _ft402_look(c):
    if "ft402_break" in c.f:
        return _r("dg.ft402.look.fines", "The gutter sensor is packed with substrate fines, its cable pulled taut.", BAD)
    return _r("dg.ft402.look.ok", "Drain gutter clear, sensor clean.")


def _jug(c, k, asm, name, lsl):
    cfg = c.p.cfg
    full = cfg.acid_l if k == "acid" else cfg.stock_l
    frac = c.p.stock[k] / full
    empty = (k == "a" and "stock_a_empty" in c.f) or (k == "b" and "stock_b_empty" in c.f) or \
        (k == "acid" and "acid_empty" in c.f)
    if empty or frac < 0.05:
        return _r(f"dg.{asm}.look.empty", f"{name} is empty: the suction lance sucks air.", BAD)
    return _r(f"dg.{asm}.look.level", f"{name} {frac * 100:.0f} % full.", OK, pct=round(frac * 100))


def _tk_plc(asm, tag):
    def fn(c):
        on = c.inp[tag]
        return _r(f"dg.{asm}.plc.lsl", f"{tag} LED {'on (enough)' if on else 'off (low)'}.", OK if on else BAD)
    return fn


def _tka_gauge(c):
    ec = STOCK_EC * (0.5 if "stock_a_weak" in c.f else 1.0)
    dev = (ec - STOCK_EC) / STOCK_EC
    return _r("dg.tka.gauge.dil", f"Diluted sample of stock A (1:100): {ec:.2f} mS/cm; the recipe gives "
              f"{STOCK_EC:.2f}.", _band(dev, 0.1, 0.2), ec=round(ec, 2))


def _tkb_gauge(c):
    return _r("dg.tkb.gauge.dil", f"Diluted sample of stock B (1:100): {STOCK_EC:.2f} mS/cm, as the recipe gives.")


def _dosing_listen(c):
    parts = [_hear(c, k, n) for k, n in (("p311", "P-311"), ("p312", "P-312"), ("p313", "P-313"))]
    return _r("dg.dosing.listen", "; ".join(t for _f, t in parts) + ".", _worst(*(f for f, _t in parts)))


def _dosing_meter(c):
    parts = [_motor_meter(c, k, q) for k, q in (("p311", "-F311"), ("p312", "-F312"), ("p313", "-F313"))]
    flag = _worst(*(f for f, _t in parts))
    return _r(f"dg.dosing.meter.{flag}", "; ".join(t for _f, t in parts) + ".", flag)


def _dosing_plc(c):
    bad = [f"A{n}" for n in (14, 15, 16) if f"A{n}" in c.active]
    if bad:
        return _r("dg.dosing.plc.disc", f"{', '.join(bad)}: dosing pump commanded with no running feedback.", BAD)
    d = c.st
    return _r("dg.dosing.plc.io", f"Dosing A {d['dose_a']:.0f} %, B {d['dose_b']:.0f} %, acid {d['dose_acid']:.0f} %; "
              "feedbacks agree.")


def _dosing_trend(c):
    u = c.d.usual
    a, b = c.d.trend_avg(5, dosing=True), c.d.trend_avg(6, dosing=True)
    if not u[3] or a is None or u[0] < 1:
        return _r("dg.dosing.trend.nousual", "Not enough dosing in the trend to compare with the usual yet.", OK, True)
    ra, rb = a / u[0], b / max(u[1], 0.1)
    r = (ra + rb) / 2
    return _r("dg.dosing.trend.cmp", f"A/B dosing over the last half hour: {a:.0f} % / {b:.0f} %, against a usual "
              f"{u[0]:.0f} % / {u[1]:.0f} % ({(r - 1) * 100:+.0f} %).", _band(r - 1, 0.12, 0.25), dev=round((r - 1) * 100))


def _ait_look(c):
    shown = c.p.ec_true + (0.4 if "ec_reads_high" in c.f else 0.0)
    if "ec_break" in c.f:
        return _r("dg.ait301.look.nosig", f"The analyser's own display reads {shown:.2f} mS/cm, but the HMI shows no value.", BAD)
    return _r("dg.ait301.look.disp", f"Analyser display {shown:.2f} mS/cm, the same as the HMI.")


def _ait_gauge(c):
    plc = c.eng("ait301")
    pen = c.p.ec_true
    if plc is None:
        return _r("dg.ait301.gauge.none", f"Hand EC pen at a dripper: {pen:.2f} mS/cm; AIT-301 sends nothing to compare.")
    d = plc - pen
    return _r("dg.ait301.gauge.cmp", f"Hand EC pen at a dripper: {pen:.2f} mS/cm; AIT-301 says {plc:.2f}.",
              _band(d, 0.15, 0.3), pen=round(pen, 2), plc=round(plc, 2))


def _ph_look(c):
    if "ph_a_break" in c.f:
        return _r("dg.ph.look.acable", "Probe A's cable is chafed through where it rubs the frame.", BAD)
    if "ph_b_break" in c.f:
        return _r("dg.ph.look.bcable", "Probe B's cable hangs loose from its gland.", BAD)
    return _r("dg.ph.look.ok", "Both probes wet in the flow cell, cables tidy.")


def _ph_gauge(c):
    pen = c.p.ph_true
    a, b = c.eng("ait302"), c.eng("ait303")
    live = [(n, v) for n, v in (("A", a), ("B", b)) if v is not None]
    if not live:
        return _r("dg.ph.gauge.none", f"Hand pH pen: {pen:.2f}; neither probe sends a value.")
    flag = _worst(*(_band(v - pen, 0.2, 0.4) for _n, v in live))
    txt = f"Hand pH pen: {pen:.2f}. " + ", ".join(f"probe {n} {v:.2f}" for n, v in live) + "."
    return _r("dg.ph.gauge.cmp", txt, flag, pen=round(pen, 2))


def _ph_plc(c):
    if "A09" in c.active:
        return _r("dg.ph.plc.a09", f"A09 active: probes disagree (A {c.st['ph_a']:.2f}, B {c.st['ph_b']:.2f}).", BAD)
    for al, tag in (("A24", "AIT-302"), ("A25", "AIT-303")):
        if al in c.active:
            return _r("dg.ph.plc.alarm", f"{al} active: {tag} signal fault.", BAD)
    return _r("dg.ph.plc.ai", f"pH A {c.st['ph_a']:.2f}, pH B {c.st['ph_b']:.2f}: they agree.")


def _sbox_look(c):
    if "tt501_break" in c.f:
        return _r("dg.sbox.look.tcable", "The temperature sensor's cable has pulled out of its gland.", BAD)
    if "mt501_break" in c.f:
        return _r("dg.sbox.look.hsensor", "The humidity sensor element is green with mould.", BAD)
    return _r("dg.sbox.look.ok", "Box in the shade, aspiration fan spinning.")


def _sbox_feel(c):
    plc = c.eng("tt501")
    if plc is None:
        return _r("dg.sbox.feel.none", f"The air feels about {c.p.t_in:.0f} °C; the HMI shows no temperature.")
    d = c.p.t_in - plc
    if d > 2.0:
        return _r("dg.sbox.feel.hot", f"The air feels hotter than the HMI's {plc:.0f} °C.", ODD)
    return _r("dg.sbox.feel.ok", f"The air feels like the HMI's {plc:.0f} °C.")


def _sbox_gauge(c):
    t, h = c.eng("tt501"), c.eng("mt501")
    parts, flags = [], []
    if t is not None:
        parts.append(f"reference thermometer {c.p.t_in:.1f} °C, TT-501 {t:.1f} °C")
        flags.append(_band(c.p.t_in - t, 1.0, 2.0))
    if h is not None:
        parts.append(f"hygrometer {c.p.rh_in:.0f} %, MT-501 {h:.0f} %")
        flags.append(_band(c.p.rh_in - h, 5.0, 10.0))
    if not parts:
        return _r("dg.sbox.gauge.none", "Neither TT-501 nor MT-501 sends a value to compare.")
    return _r("dg.sbox.gauge.cmp", "In the box: " + "; ".join(parts) + ".", _worst(*flags))


def _sbox_plc(c):
    for al, tag in (("A32", "TT-501"), ("A33", "MT-501")):
        if al in c.active:
            return _r("dg.sbox.plc.alarm", f"{al} active: {tag} signal fault.", BAD)
    return _r("dg.sbox.plc.ai", f"TT-501 {c.st['t_in']:.1f} °C, MT-501 {c.st['rh_in']:.0f} %; climate "
              f"{c.st['clim_state_name']}.")


def _sbox_trend(c):
    t_in, out = c.d.trend_avg(8), c.p.wx.t_out
    if t_in is None:
        return _r("dg.sbox.trend.none", "Nothing in the trend yet.", OK, True)
    if t_in < out - 2.0 and c.p.wx.rad > 300 and not c.p.running["p531"] and not c.p.running["p541"]:
        return _r("dg.sbox.trend.cool", f"TT-501 averaged {t_in:.1f} °C, below the {out:.1f} °C outside, in full sun "
                  "with no cooling running.", ODD)
    return _r("dg.sbox.trend.ok", f"TT-501 averaged {t_in:.1f} °C over the last half hour; outside {out:.1f} °C.")


def _at_look(c):
    if "at502_break" in c.f:
        return _r("dg.at502.look.frozen", "The analyser display is on, but the HMI's CO2 value hasn't moved for ages.", BAD)
    return _r("dg.at502.look.ok", f"Analyser display {c.p.co2:.0f} ppm, matches the HMI.")


def _act_look(c, asm, stuck, pos, label):
    if not c.ladder:
        return _r(f"dg.{asm}.look.ground", f"From the ground you can't see the drive. A ladder gets you up to it. "
                  f"The {label} stands at {pos:.0f} %.", OK, True)
    if stuck in c.f:
        txt = ("The rack has jumped a tooth and the coupling is sheared." if asm == "vent"
               else "The fabric is snagged on a truss bolt and the pull wire has frayed.")
        return _r(f"dg.{asm}.look.jam", txt, BAD)
    return _r(f"dg.{asm}.look.ok", f"Drive, rack and coupling sound; {label} at {pos:.0f} %.")


def _act_listen(c, asm, coils, overload, stuck, d, name):
    called = any(c.coil(k) for k in coils)
    if not called:
        return _r(f"dg.{asm}.listen.quiet", f"{name} quiet: not called.")
    if overload in c.f:
        return _r(f"dg.{asm}.listen.silent", f"{name} silent although the PLC calls it.", BAD)
    if d and stuck in c.f:
        return _r(f"dg.{asm}.listen.stall", f"{name} hums and strains, but nothing moves.", BAD)
    if d:
        return _r(f"dg.{asm}.listen.run", f"{name} runs and the drive ticks over.")
    return _r(f"dg.{asm}.listen.limit", f"{name} stopped at its limit switch.")


def _act_meter(c, asm, overload, stuck, d, q, extra=None):
    if overload in c.f:
        f, t = BAD, f"{q} tripped: 0 A"
    elif d and stuck in c.f:
        f, t = OK, f"{q} set; the motor draws 2.6 A (stalled, high)"
    elif d:
        f, t = OK, f"{q} set, 1.1 A per phase"
    else:
        f, t = OK, f"{q} set, 0 A (not moving)"
    if extra:
        lf, lt, _v = c.loop(extra)
        f, t = _worst(f, lf), f"{t}; loop at -A1: {lt}"
    return _r(f"dg.{asm}.meter.{f}", t + ".", f)


def _vent_plc(c):
    for al, txt in (("A38", "motor protection tripped"), ("A36", "travel fault"), ("A35", "ZT-511 signal fault")):
        if al in c.active:
            return _r("dg.vent.plc.alarm", f"{al} active: {txt}.", BAD)
    if not c.inp["M511_OK"]:
        return _r("dg.vent.plc.mok", "M511_OK LED off: motor protection open.", BAD)
    z = c.eng("zt511")
    return _r("dg.vent.plc.io", f"ZT-511 {'-' if z is None else f'{z:.0f} %'}; ZSO511 {'on' if c.inp['ZSO511'] else 'off'}, "
              f"ZSC511 {'on' if c.inp['ZSC511'] else 'off'}, M511_OK on.")


def _net_plc(c):
    for al, txt in (("A39", "motor protection tripped"), ("A37", "travel fault")):
        if al in c.active:
            return _r("dg.net.plc.alarm", f"{al} active: {txt}.", BAD)
    if not c.inp["M521_OK"]:
        return _r("dg.net.plc.mok", "M521_OK LED off: motor protection open.", BAD)
    return _r("dg.net.plc.io", f"ZSO521 {'on' if c.inp['ZSO521'] else 'off'}, ZSC521 {'on' if c.inp['ZSC521'] else 'off'}, "
              "M521_OK on.")


FANS = (("f601", "F-601"), ("f602", "F-602"), ("f603", "F-603"))


def _fans_look(c):
    parts, flags = [], []
    for k, n in FANS:
        if c.coil(k) and not c.p.running[k]:
            parts.append(f"{n} still though called")
            flags.append(BAD)
        else:
            parts.append(f"{n} {'spinning' if c.p.running[k] else 'still (not called)'}")
            flags.append(OK)
    return _r("dg.fans.look", "; ".join(parts) + ".", _worst(*flags))


def _fans_listen(c):
    parts = [_hear(c, k, n) for k, n in FANS]
    return _r("dg.fans.listen", "; ".join(t for _f, t in parts) + ".", _worst(*(f for f, _t in parts)))


def _fans_meter(c):
    parts = [_motor_meter(c, k, "-Q" + k[1:]) for k, _n in FANS]
    flag = _worst(*(f for f, _t in parts))
    return _r(f"dg.fans.meter.{flag}", "; ".join(t for _f, t in parts) + ".", flag)


def _fans_plc(c):
    bad = [f"A{n}" for n in (40, 41, 42) if f"A{n}" in c.active]
    if bad:
        return _r("dg.fans.plc.disc", f"{', '.join(bad)}: fan commanded with no running feedback.", BAD)
    return _r("dg.fans.plc.io", f"Fan stage {c.st['fan_stage']}; " + ", ".join(
        f"{n} FB {'on' if c.inp[n.replace('-', '') + '_FB'] else 'off'}" for _k, n in FANS) + ".")


def _pad_look(c):
    wet = "wet" if c.p.pad_wet > 0.5 else "dry"
    if "pad_sump_low" in c.f:
        return _r("dg.pad.look.sump", f"The sump is nearly empty and the float valve hangs stuck. Pads {wet}.", BAD)
    return _r("dg.pad.look.ok", f"Sump full, float valve free. Pads {wet}.")


def _pad_meter(c):
    f, t = _motor_meter(c, "p531", "-Q531")
    return _r(f"dg.pad.meter.{f}", t + ".", f)


def _pad_plc(c):
    for al, txt in (("A43", "pad pump feedback discrepancy"), ("A44", "pad sump low")):
        if al in c.active:
            return _r("dg.pad.plc.alarm", f"{al} active: {txt}.", BAD)
    return _r("dg.pad.plc.io", f"LSL531_OK {'on' if c.inp['LSL531_OK'] else 'off'}, P531 "
              f"{'on' if c.out['P531'] else 'off'}, P531_FB {'on' if c.inp['P531_FB'] else 'off'}.",
              OK if c.inp["LSL531_OK"] else BAD)


def _fog_look(c):
    if "fog_inlet_low" in c.f:
        return _r("dg.fog.look.filter", "The fine filter bowl before the pump is brown with silt.", ODD)
    return _r("dg.fog.look.ok", "Fine filter clean, nozzles line dry.")


def _fog_listen(c):
    f, t = _hear(c, "p541", "P-541")
    return _r(f"dg.fog.listen.{f}", t + ".", f)


def _fog_meter(c):
    f, t = _motor_meter(c, "p541", "-Q541")
    return _r(f"dg.fog.meter.{f}", t + ".", f)


def _fog_gauge(c):
    if "fog_inlet_low" in c.f:
        return _r("dg.fog.gauge.low", "Inlet pressure 0.3 bar (the pump needs over 1.5).", BAD)
    return _r("dg.fog.gauge.ok", "Inlet pressure 2.6 bar.")


def _fog_plc(c):
    if "A45" in c.active:
        return _r("dg.fog.plc.a45", "A45 active: P-541 commanded with no running feedback.", BAD)
    return _r("dg.fog.plc.io", f"P541 {'on' if c.out['P541'] else 'off'}, P541_FB {'on' if c.inp['P541_FB'] else 'off'}.")


def _wx_look(c):
    w = c.p.wx
    sky = "rain falling" if w.rain else "the sky dry and the rain plate dry"
    flag = ODD if not w.rain and not c.inp["RAIN_DRY"] else OK
    return _r("dg.wx.look", f"Up the mast: {sky}; anemometer cups turning at about {w.wind:.0f} m/s; "
              "pyranometer dome clean.", flag)


def _wx_plc(c):
    rain_di, rain = c.inp["RAIN_DRY"], c.p.wx.rain
    st = c.st
    vals = f"RT-101 {st['rad']:.0f} W/m², ST-101 {st['wind']:.1f} m/s, TT-101 {st['t_out']:.1f} °C"
    if not rain_di and not rain:
        return _r("dg.wx.plc.rain", f"RAIN_DRY LED off (= rain) while it is dry outside. {vals}.", BAD)
    return _r("dg.wx.plc.io", f"RAIN_DRY LED {'on (dry)' if rain_di else 'off (rain)'}, matching the sky. {vals}.")


def _cab_look(c):
    clock_ai = c.vm[f"%IW{100 + 15}"]
    lag = (c.p.clock_min - clock_ai) % 1440
    if c.p.estop:
        return _r("dg.cab.look.estop", "The E-stop on the irrigation panel is latched in; -K0 LEDs dark.", BAD)
    hm = f"{clock_ai // 60:02d}:{clock_ai % 60:02d}"
    if lag >= 2:
        return _r("dg.cab.look.clock", f"HMI clock says {hm}; your watch says {c.p.clock_min // 60:02d}:"
                  f"{c.p.clock_min % 60:02d}.", BAD, hmi=hm)
    return _r("dg.cab.look.ok", f"E-stops out, -K0 LEDs green, HMI clock {hm} matches your watch.")


def _cab_plc(c):
    if not c.inp["ESTOP_OK"]:
        return _r("dg.cab.plc.estop", "ESTOP_OK LED off: safety circuit open; every DO off, red lamp lit.", BAD)
    on = [t for t in ("P201", "XV301", "XV401", "XV402", "XV403", "XV404", "P311", "P312", "P313") if c.out[t]]
    al = ", ".join(c.active) or "none"
    return _r("dg.cab.plc.io", f"ESTOP_OK on. Outputs on: {', '.join(on) or 'none'}. Active alarms: {al}.")


def _cab_trend(c):
    d = c.d
    if d.trend_n < 3:
        return _r("dg.cab.trend.none", "The trend has only just started.", OK, True)
    clocks = d.trend_col(11)
    if len(set(clocks)) == 1 and d.trend_n >= 3:
        return _r("dg.cab.trend.clock", f"CLOCK_MIN flat at {int(clocks[0])} for the last {d.trend_n} minutes.", BAD)
    devs = _shots_vs_ref(c, 2)
    avg = sum(x for _z, x in devs) / len(devs) if devs else 0.0
    txt = f"Last {d.trend_n} min: flow, pressure, EC and pH steady"
    if devs:
        txt += f"; beds against their references {avg * 100:+.0f} % on average"
    return _r("dg.cab.trend.ok", txt + ".", _band(avg, 0.1, 0.25))


def _test_needed(asm):
    def fn(c):
        return _r(f"dg.{asm}.test.ask", "Use Test run: the PLC runs it in MAN for 20 seconds, then back to AUTO.", OK, True)
    return fn


READ = {
    ("xv201", "look"): _xv201_look, ("xv201", "listen"): _xv201_listen, ("xv201", "meter"): _xv201_meter,
    ("xv201", "plc"): _xv201_plc,
    ("t201", "look"): _t201_look, ("t201", "meter"): lambda c: _loops(c, "t201", ("lt201",)), ("t201", "plc"): _t201_plc,
    ("p201", "look"): _p201_look, ("p201", "listen"): _p201_listen, ("p201", "feel"): _p201_feel,
    ("p201", "meter"): _p201_meter, ("p201", "plc"): _p201_plc,
    ("strainer", "look"): _strainer_look, ("strainer", "gauge"): _strainer_gauge, ("strainer", "plc"): _strainer_plc,
    ("pt201", "look"): _pt201_look, ("pt201", "meter"): lambda c: _loops(c, "pt201", ("pt201",)),
    ("pt201", "gauge"): _pt201_gauge, ("pt201", "plc"): lambda c: _loop_plc(c, "pt201", "pt201", "A22"),
    ("ft201", "look"): _ft201_look, ("ft201", "meter"): lambda c: _loops(c, "ft201", ("ft201",)),
    ("ft201", "gauge"): _ft201_gauge, ("ft201", "bucket"): _ft201_bucket,
    ("ft201", "plc"): lambda c: _loop_plc(c, "ft201", "ft201", "A21"), ("ft201", "trend"): _ft201_trend,
    ("main", "look"): _main_look, ("main", "trend"): _main_trend,
    ("xv301", "listen"): _xv301_listen, ("xv301", "feel"): _xv301_feel, ("xv301", "gauge"): _xv301_gauge,
    ("xv301", "plc"): _xv301_plc,
    ("ft402", "look"): _ft402_look, ("ft402", "meter"): lambda c: _loops(c, "ft402", ("ft402",)),
    ("ft402", "plc"): lambda c: _loop_plc(c, "ft402", "ft402", "A27"),
    ("tka", "look"): lambda c: _jug(c, "a", "tka", "Stock tank A", "LSL311_OK"), ("tka", "gauge"): _tka_gauge,
    ("tka", "plc"): _tk_plc("tka", "LSL311_OK"),
    ("tkb", "look"): lambda c: _jug(c, "b", "tkb", "Stock tank B", "LSL312_OK"), ("tkb", "gauge"): _tkb_gauge,
    ("tkb", "plc"): _tk_plc("tkb", "LSL312_OK"),
    ("tkac", "look"): lambda c: _jug(c, "acid", "tkac", "The acid tank", "LSL313_OK"), ("tkac", "plc"): _tk_plc("tkac", "LSL313_OK"),
    ("dosing", "listen"): _dosing_listen, ("dosing", "meter"): _dosing_meter, ("dosing", "plc"): _dosing_plc,
    ("dosing", "trend"): _dosing_trend,
    ("ait301", "look"): _ait_look, ("ait301", "meter"): lambda c: _loops(c, "ait301", ("ait301",)),
    ("ait301", "gauge"): _ait_gauge, ("ait301", "plc"): lambda c: _loop_plc(c, "ait301", "ait301", "A23"),
    ("ph", "look"): _ph_look, ("ph", "meter"): lambda c: _loops(c, "ph", ("ait302", "ait303")), ("ph", "gauge"): _ph_gauge,
    ("ph", "plc"): _ph_plc,
    ("sbox", "look"): _sbox_look, ("sbox", "feel"): _sbox_feel,
    ("sbox", "meter"): lambda c: _loops(c, "sbox", ("tt501", "mt501")), ("sbox", "gauge"): _sbox_gauge,
    ("sbox", "plc"): _sbox_plc, ("sbox", "trend"): _sbox_trend,
    ("at502", "look"): _at_look, ("at502", "meter"): lambda c: _loops(c, "at502", ("at502",)),
    ("at502", "plc"): lambda c: _loop_plc(c, "at502", "at502", "A34"),
    ("vent", "look"): lambda c: _act_look(c, "vent", "vent_stuck", c.p.vent_pos, "vent"),
    ("vent", "listen"): lambda c: _act_listen(c, "vent", ("m511o", "m511c"), "m511_overload", "vent_stuck",
                                              c.p.vent_dir, "M-511"),
    ("vent", "meter"): lambda c: _act_meter(c, "vent", "m511_overload", "vent_stuck", c.p.vent_dir, "-Q511", "zt511"),
    ("vent", "plc"): _vent_plc,
    ("net", "look"): lambda c: _act_look(c, "net", "net_stuck", c.p.net_pos, "net"),
    ("net", "listen"): lambda c: _act_listen(c, "net", ("m521o", "m521c"), "m521_overload", "net_stuck",
                                             c.p.net_dir, "M-521"),
    ("net", "meter"): lambda c: _act_meter(c, "net", "m521_overload", "net_stuck", c.p.net_dir, "-Q521"),
    ("net", "plc"): _net_plc,
    ("fans", "look"): _fans_look, ("fans", "listen"): _fans_listen, ("fans", "meter"): _fans_meter,
    ("fans", "plc"): _fans_plc,
    ("pad", "look"): _pad_look, ("pad", "meter"): _pad_meter, ("pad", "plc"): _pad_plc,
    ("fog", "look"): _fog_look, ("fog", "listen"): _fog_listen, ("fog", "meter"): _fog_meter, ("fog", "gauge"): _fog_gauge,
    ("fog", "plc"): _fog_plc,
    ("wx", "look"): _wx_look, ("wx", "meter"): lambda c: _loops(c, "wx", ("rt101", "st101", "tt101", "mt101")),
    ("wx", "plc"): _wx_plc,
    ("cab", "look"): _cab_look, ("cab", "plc"): _cab_plc, ("cab", "trend"): _cab_trend,
}
for _z in range(4):
    _a = f"z{_z + 1}"
    READ[(_a, "look")], READ[(_a, "bucket")] = _zone_look(_z), _zone_bucket(_z)
    READ[(_a, "trend")], READ[(_a, "plc")] = _zone_trend(_z), _zone_plc(_z)
for _a, (_n, _ar, _need, _ms) in ASSEMBLIES.items():
    if "test" in _ms:
        READ[(_a, "test")] = _test_needed(_a)
    for _m in _ms:
        assert (_a, _m) in READ, (_a, _m)


def reading(demo, asm: str, how: str, ladder: bool = True) -> dict:
    """What inspecting ``asm`` by ``how`` shows right now."""
    if asm not in ASSEMBLIES or how not in ASSEMBLIES[asm][3]:
        raise ValueError(f"can't {how} on {asm}")
    return READ[(asm, how)](_Ctx(demo, ladder))


# ------------------------------------------------------------------ test runs: what to switch on in MAN
# asm -> (side, irrigation outputs, dosing %, climate outputs, vent target or None)
TESTS = {
    "p201": ("irr", ("P201", "XV301"), None, (), None),
    "xv201": ("irr", ("XV201",), None, (), None),
    "xv301": ("irr", ("P201", "XV401"), None, (), None),
    "main": ("irr", ("P201", "XV401"), None, (), None),
    "z1": ("irr", ("P201", "XV401"), None, (), None),
    "z2": ("irr", ("P201", "XV402"), None, (), None),
    "z3": ("irr", ("P201", "XV403"), None, (), None),
    "z4": ("irr", ("P201", "XV404"), None, (), None),
    "dosing": ("irr", ("P201", "XV401"), (20.0, 20.0, 10.0), (), None),
    "vent": ("clim", (), None, (), "flip"),
    "net": ("clim", (), None, ("NET",), None),
    "fans": ("clim", (), None, ("F601", "F602", "F603"), 0.0),
    "pad": ("clim", (), None, ("P531",), None),
    "fog": ("clim", (), None, ("P541",), None),
}
for _a in TESTS:
    assert "test" in ASSEMBLIES[_a][3], _a


def test_clue(demo, t: dict) -> dict:
    """The reading a finished test run leaves, from what was seen while it ran."""
    asm, p = t["asm"], demo.b.plant
    if t["estop"]:
        return _r(f"dg.{asm}.test.estop", "No response at all: the safety circuit is open.", BAD)
    if asm == "p201":
        if not t["ran"].get("p201"):
            return _r("dg.p201.test.nostart", "P-201 commanded in MAN for 20 s: no running feedback, shaft still.", BAD)
        return _r("dg.p201.test.ok", f"P-201 started at once: {t['flow']:.0f} L/h at {t['press']:.1f} bar through the return.")
    if asm == "xv201":
        dv = p.tank_v - t["v0"]
        if dv < 3.0:
            return _r("dg.xv201.test.nothing", "XV-201 opened in MAN for 20 s: the tank level did not rise.", BAD)
        return _r("dg.xv201.test.ok", f"XV-201 opened in MAN: {dv:.0f} L came in over 20 s.")
    if asm in ("xv301",) or asm.startswith("z"):
        if not t["ran"].get("p201"):
            return _r(f"dg.{asm}.test.nostart", "P-201 did not start, so the test moved no water.", ODD)
    if asm == "xv301":
        q = t["qret"]
        return _r("dg.xv301.test.cmp", f"P-201 on bed 1 with XV-301 closed: up to {q:.0f} L/h still came back through the "
                  "return line.", BAD if q > 100 else OK, q=round(q))
    if asm == "main":
        if not t["ran"].get("p201"):
            return _r("dg.main.test.nostart", "The pump did not start, so the line got no pressure.", ODD)
        ref = float(demo.b.vm["SP_FLOW_Z1"])
        if t["flow"] > 1.6 * ref and t["pmin"] < 1.5:
            return _r("dg.main.test.loss", f"Pump on bed 1: {t['flow']:.0f} L/h at {t['pmin']:.1f} bar, far more than bed 1 "
                      "takes.", BAD)
        return _r("dg.main.test.ok", f"Pump on bed 1: {t['flow']:.0f} L/h at {t['press']:.1f} bar: the line holds.")
    if asm.startswith("z"):
        z = int(asm[1]) - 1
        if not t["zq"]:
            return _r(f"dg.{asm}.test.noflow", f"No water reached bed {z + 1} in the test.", ODD)
        ref = float(demo.b.vm[f"SP_FLOW_Z{z + 1}"])
        dev = (t["zq"] - ref) / ref
        return _r(f"dg.{asm}.test.cmp", f"Test shot on bed {z + 1}: {t['zq']:.0f} L/h at the drippers against "
                  f"{ref:.0f} L/h ({dev * 100:+.0f} %).", _band(dev, 0.1, 0.25), dev=round(dev * 100))
    if asm == "dosing":
        pumps = (("p311", "P-311"), ("p312", "P-312"), ("p313", "P-313"))
        called = t.get("called") or {}
        state = {k: "ran" if t["ran"].get(k) else "no feedback" if called.get(k) else "not called (interlock)"
                 for k, _n in pumps}                      # DO against feedback: a pump held off by an interlock is no trip
        parts = [f"{n} {state[k]}" for k, n in pumps]
        flag = BAD if "no feedback" in state.values() else ODD if "not called (interlock)" in state.values() else OK
        return _r("dg.dosing.test", "Dosing in MAN with the pump on: " + ", ".join(parts) + ".", flag)
    if asm in ("vent", "net"):
        moved = abs((p.vent_pos if asm == "vent" else p.net_pos) - t["pos0"])
        if moved < 2.0:
            return _r(f"dg.{asm}.test.still", f"Driven in MAN for 20 s: it moved {moved:.0f} %.", BAD)
        return _r(f"dg.{asm}.test.ok", f"Driven in MAN for 20 s: it travelled {moved:.0f} %.")
    keys = {"fans": [k for k, _n in FANS], "pad": ["p531"], "fog": ["p541"]}[asm]
    miss = [k.upper() for k in keys if not t["ran"].get(k)]
    if miss:
        return _r(f"dg.{asm}.test.miss", f"Started in MAN: {', '.join(miss)} gave no running feedback.", BAD)
    return _r(f"dg.{asm}.test.ok", "Started in MAN: every motor ran and gave its feedback.")


# ------------------------------------------------------------------ choosing, hints and the score
def counted(clues) -> int:
    return sum(1 for c in clues if not c.get("pending"))


def options(clues, active_tags, flagged_zones, park) -> list:
    """Assemblies the player can name: those with a clue, plus those an active alarm points at."""
    named = [c["asm"] for c in clues]
    for t in active_tags:
        if t in ("A17", "A18", "A19"):
            named += [f"z{z + 1}" for z in flagged_zones]
        elif t in ALARM_ASM:
            named.append(ALARM_ASM[t])
    out, seen = [], set()
    for a in ASSEMBLIES:                                  # a fixed order, so the list never hints
        if a in named and a not in seen and installed(a, park):
            seen.add(a)
            out.append({"asm": a, "name": ASSEMBLIES[a][0], "modes": [list(m) for m in MODES[a]],
                        "alarm": a not in [c["asm"] for c in clues]})
    return out


def hint(fault: str, rung: int, clues) -> dict:
    """Kak Yuni's ladder: 1 the area, 2 where and how, 3 what the clues mean (and she lends her hand meters)."""
    d, info = DIAG[fault], FAULT_INFO[fault]
    asm = d["asm"]
    if rung == 1:
        txt = AREA_HINT[ASSEMBLIES[asm][1]]
        if info["level"] == 3:
            txt += " Nothing alarms on this one: compare a reading against something you trust."
        return {"rung": 1, "k": f"dg.hint1.{ASSEMBLIES[asm][1]}", "v": {}, "text": txt}
    taken = {(c["asm"], c["how"]) for c in clues if not c.get("pending")}
    nxt = next((x for x in d["decisive"] if x not in taken), d["decisive"][0])
    if rung == 2:
        txt = f"{HOW_HINT[nxt[1]]} {ASSEMBLIES[nxt[0]][0]}."
        if nxt[1] in ("listen", "gauge", "bucket") and nxt[0] in ("xv301", "ft201", "z1", "z2", "z3", "z4"):
            txt += " It only shows while water is moving: run a shot or a test run first."
        return {"rung": 2, "k": "dg.hint2", "v": {"asm": nxt[0], "how": nxt[1]}, "text": txt, "asm": nxt[0], "how": nxt[1]}
    cause, mech, sym = d["why"]
    sym = sym if sym[1:2].isupper() or sym[1:2].isdigit() else sym[0].lower() + sym[1:]   # keep tags like A18
    txt = f"Think it through: {sym}. That happens when {mech}. Here, take my hand meters for one reading."
    return {"rung": 3, "k": "dg.hint3", "v": {"asm": asm}, "text": txt, "asm": asm, "lend": True}


def _moot(c) -> bool:
    """A test run that moved no water because the pump never started proves nothing about the part tested."""
    return c["asm"] != "p201" and str(c.get("k", "")).endswith(".nostart")


def score(fault: str, clues, rung: int, attempts: int, evidence=()) -> dict:
    d = DIAG[fault]
    n, par = counted(clues), d["par"]
    taken = {(c["asm"], c["how"]) for c in clues if not c.get("pending")}
    hit = [c["id"] for c in clues if (c["asm"], c["how"]) in d["decisive"] and not c.get("pending") and c["flag"] != OK
           and not _moot(c)]
    eff = min(1.0, max(0.5, 1.0 - 0.1 * max(0, n - par)))
    rung_k = (1.0, 1.0, 0.9, 0.75)[min(3, rung)]
    close_k = 0.7 if attempts else 1.0
    ev_k = 1.1 if any(e in hit for e in evidence) else 1.0
    stars = 3 if n <= par and rung <= 1 and not attempts else 2 if n <= par + 1 else 1
    if not hit:                                           # a guess with no deciding clue is never a full score
        stars, eff = min(stars, 2), min(eff, 0.8)
    missed = [list(x) for x in d["decisive"] + d["support"] if x not in taken][:3]
    return {"n": n, "par": par, "eff": round(eff, 2), "rung_k": rung_k, "close_k": close_k, "ev_k": ev_k,
            "k": round(eff * rung_k * close_k * ev_k, 3), "stars": stars, "decisive_hit": bool(hit), "your_clues": hit,
            "missed": [{"asm": a, "how": h, "text": f"{METHODS[h]} at {ASSEMBLIES[a][0]}"} for a, h in missed]}


def meta() -> dict:
    """What the page needs to draw and label the window (no fault data: that would name the answers)."""
    return {"asm": {k: {"name": v[0], "area": v[1], "needs": v[2], "methods": list(v[3])} for k, v in ASSEMBLIES.items()},
            "modes": {k: [list(m) for m in v] for k, v in MODES.items()}, "methods": METHODS, "tools": TOOL_OF,
            "ladder": list(LADDER), "test_s": TEST_S}
