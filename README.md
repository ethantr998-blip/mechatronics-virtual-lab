# Mechatronics Virtual Lab

[![tests](https://github.com/ethantr998-blip/mechatronics-virtual-lab/actions/workflows/tests.yml/badge.svg)](https://github.com/ethantr998-blip/mechatronics-virtual-lab/actions/workflows/tests.yml)

Four training tools for mechatronics that run in the browser: plug a 3D training panel, wire a control cabinet, program a PLC, find faults in a sorting station. English and Vietnamese, nothing to install.

### [Open the lab](https://ethantr998-blip.github.io/mechatronics-virtual-lab/)

[![3D training panel with a running motor starter and its live circuit diagram](docs/images/wiring-lab-3d.png)](https://ethantr998-blip.github.io/mechatronics-virtual-lab/wiring-lab-3d/)

## The tools

**[3D wiring lab](https://ethantr998-blip.github.io/mechatronics-virtual-lab/wiring-lab-3d/).** A complete training panel in 3D, modelled on a real one: stackable 4 mm leads, breakers, contactors, overload relay, timer, motor. 14 exercises, from a single lamp to reversing and star-delta starting. Twelve of them end with an acceptance test in which the bench presses its own buttons and checks every requirement; the other two are fault finding with ten hidden faults, and free practice. X-ray mode shows the armature and contacts moving, and the IEC 60617 diagram is coloured live from the solved voltages.

**[Wiring bench](https://ethantr998-blip.github.io/mechatronics-virtual-lab/wiring-bench/).** Place every wire yourself, switch on 400 V and start a three-phase motor. Measure with a multimeter, clamp meter and insulation tester. Seven guided exercises and six hidden faults.

**[PLC trainer](https://ethantr998-blip.github.io/mechatronics-virtual-lab/plc-trainer/).** Ten ladder logic lessons on a virtual S7-1200, from a single lamp to a traffic light. Live signal flow as in TIA Portal; every program is checked automatically.

**[Sorting station](https://ethantr998-blip.github.io/mechatronics-virtual-lab/sorting-station/).** Program a conveyor that separates metal from plastic. Then a fault is built in, and you diagnose it with a multimeter as in the practical part of the German final exam (AP2), including the electrical safety rules.

| X-ray view of two contactors | Wiring bench |
| :---: | :---: |
| [![Inside two contactors while one is pulled in](docs/images/wiring-lab-3d-xray.png)](https://ethantr998-blip.github.io/mechatronics-virtual-lab/wiring-lab-3d/) | [![Control cabinet with a wired motor starter](docs/images/wiring-bench.png)](https://ethantr998-blip.github.io/mechatronics-virtual-lab/wiring-bench/) |
| **PLC trainer** | **Sorting station** |
| [![Ladder program with live signal flow](docs/images/plc-trainer.png)](https://ethantr998-blip.github.io/mechatronics-virtual-lab/plc-trainer/) | [![Cylinder pushing a metal part off the conveyor](docs/images/sorting-station.png)](https://ethantr998-blip.github.io/mechatronics-virtual-lab/sorting-station/) |

## How the wiring bench works

There are no scripted results. Every wire, contact, coil and motor winding is a resistor in one network, solved ten times per second: AC as phasors, DC separately. So wrong wiring behaves like wrong wiring. A short circuit trips the breaker, swapped phases reverse the motor, a wrong delta connection burns it.

## How the 3D wiring lab works

The same idea, solved as one complex nodal network at 50 Hz. The motor is a three-winding admittance matrix built from symmetrical components, so losing a phase, reversing or a wrong delta connection need no special cases. Contacts open before they close, coils chatter, thermal releases heat up.

Two things came out of the physics rather than the plan. Pressing forward and reverse together only stays safe because normally closed contacts open early in the stroke. And the delayed-start circuit only hands over because an electronic timer releases later than a contactor.

Socket positions and terminal numbers follow photos of a real panel. Coil resistance, motor data and breaker curves are plausible simulation values, not datasheet figures. Thermal protection runs 12 times faster than in reality.

## Tests

```bash
node --test tests/*.test.*js
```

44 tests cover the 3D lab: all twelve acceptance tests pass with correct wiring and fail when any needed lead is missing, all ten hidden faults can be measured, and both languages carry the same content and numbers.

14 tests cover the wiring bench solver: voltages, motor starter, overload, residual current, timer relay, meters, and whether each hidden fault accepts only its own diagnosis. The ten PLC lessons and the sorting station carry their own automatic checker.

## Structure

| Path | Content |
| :--- | :--- |
| `wiring-lab-3d/` | `src/` holds solver, exercises and 3D models; `node build.mjs --public` bundles them into `index.html` (needs `npm install`) |
| `wiring-bench/` | circuit solver and user interface |
| `plc-trainer/`, `sorting-station/` | one self-contained page each |
| `shared/` | language switch and navigation |

Plain HTML, CSS and JavaScript. Only the 3D lab uses a library, [three.js](https://threejs.org) (MIT, see `wiring-lab-3d/THREE-LICENSE.txt`), already bundled. To run it locally, open `index.html`.

Built with AI assistance (Claude Code). The wiring topics follow the PHAN ACADEMY video course on industrial circuits. Learning tools only; they do not replace the safety rules for real equipment.
